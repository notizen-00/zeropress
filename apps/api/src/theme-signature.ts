import { createHash, createPublicKey, sign, verify, type KeyObject } from 'node:crypto';
import { z } from 'zod';
import type { ThemeFiles } from './theme-package';

const signatureSchema = z
  .object({
    schemaVersion: z.literal(1),
    algorithm: z.literal('Ed25519'),
    keyId: z.string().regex(/^[a-f0-9]{64}$/),
    signature: z.string().regex(/^[A-Za-z0-9+/]{86}==$/),
  })
  .strict();
const publicKey = (key: string | KeyObject) =>
  typeof key === 'string'
    ? createPublicKey(key)
    : key.type === 'public'
      ? key
      : createPublicKey(key);
export function themeKeyId(key: string | KeyObject) {
  return createHash('sha256')
    .update(publicKey(key).export({ type: 'spki', format: 'der' }))
    .digest('hex');
}
function payload(files: ThemeFiles) {
  const digest = createHash('sha256');
  for (const [path, data] of [...files]
    .filter(([path]) => path !== 'signature.json')
    .sort(([a], [b]) => Buffer.compare(Buffer.from(a), Buffer.from(b))))
    digest.update(path).update('\0').update(data).update('\0');
  return digest.digest();
}
export function signThemeFiles(files: ThemeFiles, privateKey: string | KeyObject): ThemeFiles {
  const keyId = themeKeyId(privateKey);
  const result = new Map(files);
  result.set(
    'signature.json',
    Buffer.from(
      JSON.stringify({
        schemaVersion: 1,
        algorithm: 'Ed25519',
        keyId,
        signature: sign(null, payload(files), privateKey).toString('base64'),
      }),
    ),
  );
  return result;
}
export function verifyThemeSignature(files: ThemeFiles, trustedKeys: string[], required = false) {
  const raw = files.get('signature.json');
  if (!raw) {
    if (required) throw new Error('This server requires signed theme packages');
    return null;
  }
  if (raw.length > 4096) throw new Error('Invalid theme signature');
  const signature = signatureSchema.parse(JSON.parse(raw.toString()));
  const key = trustedKeys.find((key) => themeKeyId(key) === signature.keyId);
  if (!key) throw new Error('Theme signing key is not trusted by this server');
  if (
    publicKey(key).asymmetricKeyType !== 'ed25519' ||
    !verify(null, payload(files), key, Buffer.from(signature.signature, 'base64'))
  )
    throw new Error('Theme signature verification failed');
  return signature.keyId;
}
