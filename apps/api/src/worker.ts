import 'reflect-metadata';
import { Queue, Worker } from 'bullmq';
import { eq } from 'drizzle-orm';
import pino from 'pino';
import { db, outbox, releases, options, datasets, now } from './db';
import { buildRelease, publishScheduled } from './publishing';
import { generatePage } from './ai';
import {
  generationOwner,
  generationAccess,
  generationTheme,
  generationContext,
} from './ai-service';
import { datasetItem, allowedAiColumns } from './dataset-service';
import { projectDataset, ensureThemeRegistry } from './theme-store';
import { reconcilePublication } from './publication';

const logger = pino({ name: 'zeropress-worker' });
let busy = false;
const connection = process.env.REDIS_URL ? { url: process.env.REDIS_URL } : undefined;
const queue = connection ? new Queue('zeropress-builds', { connection }) : null;
const worker = connection
  ? new Worker('zeropress-builds', (job) => buildRelease(job.data.releaseId), {
      connection,
      concurrency: 1,
    })
  : null;
worker?.on('failed', (job, error) =>
  logger.error({ job: job?.id, error: error.message }, 'Build failed'),
);
worker?.on('error', (error) => logger.error(error));
async function tick() {
  if (busy) return;
  busy = true;
  try {
    publishScheduled();
    const pending = db.select().from(outbox).where(eq(outbox.dispatched, false)).all();
    for (const row of pending) {
      if (queue) {
        await queue.add(
          'build',
          { releaseId: row.releaseId },
          { jobId: row.releaseId, attempts: 3, backoff: { type: 'exponential', delay: 5000 } },
        );
        db.update(outbox).set({ dispatched: true }).where(eq(outbox.id, row.id)).run();
      } else {
        try {
          await buildRelease(row.releaseId);
        } catch (error) {
          logger.error(error);
        }
        db.update(outbox).set({ dispatched: true }).where(eq(outbox.id, row.id)).run();
      }
    }
    const generation = db
      .select()
      .from(options)
      .all()
      .find((o) => o.key.startsWith('generation-') && o.value.status === 'queued');
    if (generation) {
      const request = generation.value;
      const diagnostics: import('./ai-runner').GenerationDiagnostic[] = [];
      db.update(options)
        .set({ value: { ...request, status: 'building' } })
        .where(eq(options.key, generation.key))
        .run();
      try {
        const owner = generationOwner(request),
          source = request.datasetId ? datasetItem(request.datasetId) : undefined;
        const theme = generationTheme(request);
        if (
          theme.checksum !== request.theme?.checksum ||
          theme.revision !== request.theme?.revision
        )
          throw new Error('Active theme changed. Generate again.');
        if (
          source &&
          (source.version !== request.datasetVersion ||
            request.columns.some((column: string) => !allowedAiColumns(source).includes(column)))
        )
          throw new Error('Dataset version or approval changed. Generate again.');
        const dataset = source ? projectDataset(source, request.columns) : undefined;
        const result = await generatePage(
          request.prompt,
          dataset,
          (event) => {
            diagnostics.push(event);
          },
          generationContext(request),
        );
        generationAccess(request, generationOwner(request));
        const latestTheme = generationTheme(request);
        if (
          latestTheme.checksum !== request.theme?.checksum ||
          latestTheme.revision !== request.theme?.revision
        )
          throw new Error('Active theme changed during generation. Generate again.');
        db.update(options)
          .set({
            value: { ...request, diagnostics, status: 'completed', result, completedAt: now() },
          })
          .where(eq(options.key, generation.key))
          .run();
      } catch (error: any) {
        db.update(options)
          .set({
            value: {
              ...request,
              diagnostics,
              status: 'failed',
              error: error.message,
              completedAt: now(),
            },
          })
          .where(eq(options.key, generation.key))
          .run();
      }
    }
  } catch (error) {
    logger.error(error);
  } finally {
    busy = false;
  }
}
// A killed local build is safe to retry because the active release pointer was never changed.
ensureThemeRegistry();
reconcilePublication();
for (const release of db.select().from(releases).where(eq(releases.status, 'building')).all()) {
  const pid = db
    .select()
    .from(options)
    .where(eq(options.key, `build-owner-${release.id}`))
    .get()?.value;
  let alive = !!pid;
  try {
    if (pid) process.kill(pid, 0);
  } catch (error: any) {
    alive = error.code !== 'ESRCH';
  }
  if (!alive)
    db.transaction((tx) => {
      tx.update(releases).set({ status: 'queued' }).where(eq(releases.id, release.id)).run();
      tx.update(outbox).set({ dispatched: false }).where(eq(outbox.releaseId, release.id)).run();
    });
}
for (const generation of db
  .select()
  .from(options)
  .all()
  .filter((o) => o.key.startsWith('generation-') && o.value.status === 'building')) {
  db.update(options)
    .set({
      value: {
        ...generation.value,
        status: 'failed',
        error: 'The worker restarted during generation. Please retry.',
      },
    })
    .where(eq(options.key, generation.key))
    .run();
}
const timer = setInterval(tick, 3000);
void tick();
logger.info({ mode: queue ? 'BullMQ / Redis' : 'SQLite local development' }, 'Worker ready');
async function stop() {
  clearInterval(timer);
  await worker?.close();
  await queue?.close();
  process.exit(0);
}
process.on('SIGTERM', stop);
process.on('SIGINT', stop);
