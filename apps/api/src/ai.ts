import { BadRequestException } from '@nestjs/common';
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import pino from 'pino';
import { db, options, dataDir } from './db';
import { runGeneration, type GenerationDiagnostic } from './ai-runner';
const logger = pino({ name: 'zeropress-ai' });
export const providerSchema = z.object({
  provider: z.enum(['openai', 'anthropic', 'codex', 'gemini', 'ollama', 'compatible']),
  model: z.string().min(1).max(100),
  endpoint: z.url().refine((value) => /^https?:/.test(value)),
  apiKey: z.string().max(500).optional(),
  outputMode: z.enum(['auto', 'schema', 'json', 'text']).default('auto'),
  monthlyTokenLimit: z.number().int().min(1000).max(100000000).default(1000000),
});
function secretKey() {
  if (process.env.AI_SECRET_KEY) {
    if (!/^[a-f0-9]{64}$/i.test(process.env.AI_SECRET_KEY))
      throw new Error('AI_SECRET_KEY must be 64 hex characters');
    return Buffer.from(process.env.AI_SECRET_KEY, 'hex');
  }
  const path = join(dataDir, 'ai.key');
  if (!existsSync(path)) {
    try {
      writeFileSync(path, randomBytes(32), { mode: 0o600, flag: 'wx' });
    } catch (error: any) {
      if (error.code !== 'EEXIST') throw error;
    }
  }
  return readFileSync(path);
}
function encrypt(value: string) {
  const iv = randomBytes(12),
    cipher = createCipheriv('aes-256-gcm', secretKey(), iv);
  const data = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
  return [iv, cipher.getAuthTag(), data].map((buffer) => buffer.toString('base64')).join('.');
}
function decrypt(value: string) {
  const [iv, tag, data] = value.split('.').map((part) => Buffer.from(part, 'base64'));
  const cipher = createDecipheriv('aes-256-gcm', secretKey(), iv);
  cipher.setAuthTag(tag);
  return Buffer.concat([cipher.update(data), cipher.final()]).toString('utf8');
}
export function getProvider() {
  const item = db.select().from(options).where(eq(options.key, 'ai-provider')).get()?.value;
  return item ? { ...item, apiKey: undefined, hasKey: !!item.apiKey } : null;
}
export function setProvider(raw: unknown) {
  const input = providerSchema.parse(raw),
    current = db.select().from(options).where(eq(options.key, 'ai-provider')).get()?.value;
  const value = {
    ...input,
    apiKey: input.apiKey
      ? encrypt(input.apiKey)
      : current?.provider === input.provider && current?.endpoint === input.endpoint
        ? current?.apiKey || ''
        : '',
  };
  db.insert(options)
    .values({ key: 'ai-provider', value })
    .onConflictDoUpdate({ target: options.key, set: { value } })
    .run();
  return getProvider();
}
export async function generatePage(
  prompt: string,
  dataset?: { id: string; name: string; columns: string[]; rows: unknown[] },
  onDiagnostic?: (event: GenerationDiagnostic) => void,
  context?: ReturnType<typeof import('./ai-service').aiThemeContext>,
) {
  const config = db.select().from(options).where(eq(options.key, 'ai-provider')).get()?.value;
  if (!config) throw new BadRequestException('Connect an AI provider in Providers first.');
  const usageKey = `ai-usage-${new Date().toISOString().slice(0, 7)}`;
  const account = (actual?: number) =>
    db.transaction(() => {
      const usage = db.select().from(options).where(eq(options.key, usageKey)).get()?.value || {
        tokens: 0,
        generations: 0,
      };
      if (actual === undefined && usage.tokens + 6000 > config.monthlyTokenLimit)
        throw new BadRequestException('Monthly token budget reached');
      const value = {
        tokens: usage.tokens + (actual === undefined ? 6000 : actual - 6000),
        generations: usage.generations + (actual === undefined ? 1 : 0),
      };
      db.insert(options)
        .values({ key: usageKey, value })
        .onConflictDoUpdate({ target: options.key, set: { value } })
        .run();
    });
  return runGeneration(
    config,
    config.apiKey ? decrypt(config.apiKey) : '',
    prompt,
    dataset,
    account,
    (event) => {
      if (process.env.NODE_ENV !== 'production') logger.info(event, 'AI generation attempt');
      onDiagnostic?.(event);
    },
    context,
  );
}
