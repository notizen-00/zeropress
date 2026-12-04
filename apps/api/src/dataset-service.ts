import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { db, datasets, datasetVersions, themeSettings, id, now, log } from './db';
import { parseDataset } from './dataset';
import { assertSiteWritable } from './publication';
import { blockDatasetIds, makeSnapshot, queueRelease } from './publishing';
import { listContent } from './content';
import {
  datasetWithPolicy,
  projectDataset,
  ensureThemeRegistry,
  latestDatasetVersion,
} from './theme-store';
import { requireRole } from './auth';
import type { User, Dataset } from '../../../packages/shared/src/index';

export function datasetItem(datasetId: string) {
  ensureThemeRegistry();
  const row = db.select().from(datasets).where(eq(datasets.id, datasetId)).get();
  if (!row) throw new NotFoundException('Dataset not found');
  return datasetWithPolicy(row);
}
export function visibleDatasets(user: User) {
  ensureThemeRegistry();
  return db
    .select()
    .from(datasets)
    .all()
    .map((row) => {
      const item = datasetWithPolicy(row);
      return ['administrator', 'designer', 'editor'].includes(user.role)
        ? item
        : {
            ...projectDataset(item, item.publicColumns || []),
            publicColumns: item.publicColumns || [],
            aiColumns: (item.aiColumns || []).filter((column) =>
              item.publicColumns?.includes(column),
            ),
          };
    });
}
export function allowedAiColumns(item: Dataset) {
  return (item.aiColumns || []).filter((column) => item.publicColumns?.includes(column));
}
export async function importDataset(
  buffer: Buffer,
  filename: string,
  user: User,
  datasetId?: string,
  expectedVersion?: number,
) {
  requireRole(user, 'administrator', 'designer', 'editor');
  const parsed = await parseDataset(buffer, filename);
  const existing = datasetId ? datasetItem(datasetId) : undefined;
  if (existing && expectedVersion !== existing.version)
    throw new ConflictException('Dataset version changed. Reload before refreshing.');
  const item: Dataset = {
    id: existing?.id || id(),
    name: existing?.name || filename.slice(0, 200),
    ...parsed,
    version: (existing?.version || 0) + 1,
    createdAt: existing?.createdAt || now(),
    publicColumns: (existing?.publicColumns || []).filter((column) =>
      parsed.columns.includes(column),
    ),
    aiColumns: (existing?.aiColumns || []).filter((column) => parsed.columns.includes(column)),
  };
  db.transaction((tx) => {
    assertSiteWritable();
    if (existing && latestDatasetVersion(item.id)?.version !== expectedVersion)
      throw new ConflictException('Dataset changed');
    const { version, publicColumns, aiColumns, ...row } = item;
    tx.insert(datasets)
      .values(row)
      .onConflictDoUpdate({ target: datasets.id, set: { columns: item.columns, rows: item.rows } })
      .run();
    tx.insert(datasetVersions)
      .values({
        id: id(),
        datasetId: item.id,
        version: item.version!,
        data: row,
        publicColumns: item.publicColumns!,
        aiColumns: item.aiColumns!,
        createdAt: now(),
      })
      .run();
    log(user.id, existing ? 'dataset.refreshed' : 'dataset.imported', `${item.id}@${item.version}`);
    if (existing && makeSnapshot().datasets.some((dataset) => dataset.id === item.id))
      queueRelease(`Dataset refreshed: ${item.name}`);
  });
  return item;
}
export function setDatasetPolicy(
  datasetId: string,
  user: User,
  version: number,
  publicColumns: string[],
  aiColumns: string[],
) {
  requireRole(user, 'administrator');
  const item = datasetItem(datasetId);
  if ([...publicColumns, ...aiColumns].some((column) => !item.columns.includes(column)))
    throw new BadRequestException('Choose existing dataset columns');
  if (item.version !== version) throw new ConflictException('Dataset version changed');
  db.transaction((tx) => {
    assertSiteWritable();
    if (latestDatasetVersion(datasetId)?.version !== version)
      throw new ConflictException('Dataset changed');
    tx.insert(datasetVersions)
      .values({
        id: id(),
        datasetId,
        version: version + 1,
        data: {
          id: item.id,
          name: item.name,
          columns: item.columns,
          rows: item.rows,
          createdAt: item.createdAt,
        },
        publicColumns: [...new Set(publicColumns)],
        aiColumns: [...new Set(aiColumns)],
        createdAt: now(),
      })
      .run();
    if (
      JSON.stringify(item.publicColumns) !== JSON.stringify(publicColumns) &&
      makeSnapshot().datasets.some((dataset) => dataset.id === datasetId)
    )
      queueRelease(`Dataset approvals updated: ${item.name}`);
  });
  log(user.id, 'dataset.policy.updated', `${datasetId}@${version + 1}`);
  return datasetItem(datasetId);
}
export function removeDataset(datasetId: string, user: User) {
  requireRole(user, 'administrator', 'designer', 'editor');
  const used =
    listContent().some((item) => blockDatasetIds(item.blocks).includes(datasetId)) ||
    db
      .select()
      .from(themeSettings)
      .all()
      .some((state) =>
        [state.draft, state.published].some((draft) => JSON.stringify(draft).includes(datasetId)),
      );
  if (used) throw new ConflictException('Dataset is referenced by content or a theme');
  db.transaction((tx) => {
    assertSiteWritable();
    tx.delete(datasets).where(eq(datasets.id, datasetId)).run();
  });
  log(user.id, 'dataset.deleted', datasetId);
  return { deleted: true };
}
