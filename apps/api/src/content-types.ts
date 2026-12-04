import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { db, options, contents } from './db';
import {
  contentTypeSchema,
  fieldValuesSchema,
  isBuiltinType,
  canEdit,
  type ContentType,
  type ContentInput,
  type Field,
  type User,
  type Content,
} from '../../../packages/shared/src/index';

export function listContentTypes(user?: User): ContentType[] {
  return db
    .select()
    .from(options)
    .all()
    .filter((o) => o.key.startsWith('content-type-'))
    .map((o) => o.value as ContentType)
    .filter((t) => !user || user.role === 'administrator' || t.roles.includes(user.role));
}
export function getContentType(type: string) {
  return listContentTypes().find((t) => t.id === type);
}
export function canUseContentType(user: User, type: string) {
  return (
    isBuiltinType(type) ||
    !!getContentType(type)?.roles.some((role) => role === user.role) ||
    user.role === 'administrator'
  );
}
export function canAccessContent(user: User, content: Pick<Content, 'type' | 'authorId'>) {
  return canEdit(user, content) && canUseContentType(user, content.type);
}
export function validateContentFields(input: ContentInput, user: User) {
  const type = getContentType(input.type);
  if (!isBuiltinType(input.type) && !type) throw new BadRequestException('Content type not found');
  if (!canUseContentType(user, input.type))
    throw new ForbiddenException('Your role cannot use this content type');
  const values = fieldValuesSchema(
    type?.fields || [],
    input.status !== 'draft' && input.status !== 'trash',
  ).safeParse(input.customFields);
  if (!values.success)
    throw new BadRequestException(
      values.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '),
    );
  input.customFields = values.data;
  function relationships(fields: Field[], data: Record<string, unknown>) {
    for (const field of fields) {
      const value = data[field.key];
      if (field.type === 'relationship' && value) {
        const target = db
          .select()
          .from(contents)
          .where(eq(contents.id, String(value)))
          .get();
        if (
          !target ||
          target.type !== field.relatedType ||
          target.status === 'trash' ||
          !canAccessContent(user, target)
        )
          throw new BadRequestException(`Choose an available ${field.label}`);
      }
      if (field.type === 'repeater' && Array.isArray(value))
        for (const row of value) relationships(field.fields, row as Record<string, unknown>);
    }
  }
  relationships(type?.fields || [], input.customFields);
  return input;
}
export function saveContentType(raw: unknown, typeId?: string, importedTypes: string[] = []) {
  const parsed = contentTypeSchema.safeParse(raw);
  if (!parsed.success)
    throw new BadRequestException(parsed.error.issues.map((i) => i.message).join('; '));
  const input = parsed.data;
  return db.transaction((tx) => {
    const existing = typeId ? getContentType(typeId) : undefined;
    if (typeId && !existing) throw new NotFoundException('Content type not found');
    if (typeId && input.id !== typeId)
      throw new BadRequestException('Content type keys cannot be changed');
    if (!typeId && getContentType(input.id))
      throw new ConflictException('This content type key already exists');
    if (existing && input.version !== existing.version)
      throw new ConflictException('This content type changed. Reload before saving.');
    if (
      listContentTypes().some((t) => t.id !== input.id && t.slug === input.slug) ||
      tx
        .select()
        .from(contents)
        .all()
        .some((c) => isBuiltinType(c.type) && c.slug === input.slug)
    )
      throw new ConflictException('This route prefix is already in use');
    const knownTypes = new Set([
      'post',
      'page',
      input.id,
      ...listContentTypes().map((t) => t.id),
      ...importedTypes,
    ]);
    function checkRelations(fields: Field[]) {
      for (const field of fields) {
        if (field.type === 'relationship' && !knownTypes.has(field.relatedType))
          throw new BadRequestException(`Related type for ${field.label} does not exist`);
        checkRelations(field.fields);
      }
    }
    checkRelations(input.fields);
    for (const content of tx.select().from(contents).where(eq(contents.type, input.id)).all()) {
      const result = fieldValuesSchema(
        input.fields,
        !['draft', 'trash'].includes(content.status),
      ).safeParse(content.data.customFields || {});
      if (!result.success)
        throw new ConflictException(
          `These fields are incompatible with “${content.data.title}”: ${result.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')}. Existing content was kept.`,
        );
    }
    const value = { ...input, version: (existing?.version || 0) + 1 };
    tx.insert(options)
      .values({ key: `content-type-${input.id}`, value })
      .onConflictDoUpdate({ target: options.key, set: { value } })
      .run();
    return value;
  });
}
export function deleteContentType(typeId: string) {
  if (!getContentType(typeId)) throw new NotFoundException('Content type not found');
  if (db.select().from(contents).where(eq(contents.type, typeId)).get())
    throw new ConflictException(
      'Delete all content of this type, including trash, before removing it',
    );
  function references(fields: Field[]): boolean {
    return fields.some(
      (f) => (f.type === 'relationship' && f.relatedType === typeId) || references(f.fields),
    );
  }
  if (listContentTypes().some((t) => t.id !== typeId && references(t.fields)))
    throw new ConflictException('Another content type links to this type');
  db.delete(options)
    .where(eq(options.key, `content-type-${typeId}`))
    .run();
}
export function hasContentReferences(contentId: string) {
  const types = listContentTypes();
  function references(fields: Field[], values: Record<string, unknown>): boolean {
    return fields.some(
      (f) =>
        (f.type === 'relationship' && values[f.key] === contentId) ||
        (f.type === 'repeater' &&
          Array.isArray(values[f.key]) &&
          (values[f.key] as Record<string, unknown>[]).some((row) => references(f.fields, row))),
    );
  }
  return db
    .select()
    .from(contents)
    .all()
    .some(
      (c) =>
        c.id !== contentId &&
        (c.data.parentId === contentId ||
          references(types.find((t) => t.id === c.type)?.fields || [], c.data.customFields || {})),
    );
}
