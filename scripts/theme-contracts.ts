import { writeFileSync } from 'node:fs';
import { z } from 'zod';
import {
  themeManifestJsonSchema,
  coreBlockJsonSchema,
  themeConfigSchema,
  templateSchema,
} from '../packages/theme-sdk/src/contracts';
for (const [name, schema] of Object.entries({
  theme: themeManifestJsonSchema,
  'theme-config': z.toJSONSchema(themeConfigSchema, { target: 'draft-7' }),
  block: coreBlockJsonSchema,
  template: z.toJSONSchema(templateSchema, { target: 'draft-7' }),
}))
  writeFileSync(`packages/theme-sdk/schemas/${name}.schema.json`, JSON.stringify(schema, null, 2) + '\n');
