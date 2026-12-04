import { BadRequestException } from '@nestjs/common';
import ExcelJS from 'exceljs';
import { readThemeZip } from './theme-package';

export function parseCsv(source: string): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [],
    value = '',
    quoted = false;
  for (let i = 0; i < source.length; i++) {
    const ch = source[i];
    if (ch === '"') {
      if (quoted && source[i + 1] === '"') {
        value += '"';
        i++;
      } else quoted = !quoted;
    } else if (ch === ',' && !quoted) {
      row.push(value);
      value = '';
    } else if ((ch === '\n' || ch === '\r') && !quoted) {
      if (ch === '\r' && source[i + 1] === '\n') i++;
      row.push(value);
      if (row.some(Boolean)) rows.push(row);
      row = [];
      value = '';
    } else value += ch;
  }
  if (quoted) throw new BadRequestException('CSV has an unclosed quoted field');
  row.push(value);
  if (row.some(Boolean)) rows.push(row);
  const headers = rows.shift()?.map((v) => v.replace(/^\uFEFF/, '').trim());
  if (!headers?.length || headers.some((v) => !v) || new Set(headers).size !== headers.length)
    throw new BadRequestException('Dataset needs unique, nonempty column names');
  return rows.map((values) => {
    if (values.length !== headers.length)
      throw new BadRequestException('CSV rows must match the header width');
    return Object.fromEntries(headers.map((h, i) => [h, values[i]]));
  });
}
export async function parseDataset(buffer: Buffer, filename: string) {
  let rows: unknown;
  if (/\.csv$/i.test(filename)) rows = parseCsv(buffer.toString('utf8'));
  else if (/\.json$/i.test(filename)) {
    try {
      rows = JSON.parse(buffer.toString('utf8'));
    } catch {
      throw new BadRequestException('Invalid JSON file');
    }
  } else if (/\.xlsx$/i.test(filename)) {
    try {
      readThemeZip(buffer, {
        maxArchive: 10000000,
        maxExpanded: 30000000,
        maxFile: 20000000,
        maxFiles: 256,
        stripRoot: false,
        office: true,
      });
    } catch (error) {
      throw new BadRequestException(
        error instanceof Error ? error.message : 'Invalid workbook ZIP',
      );
    }
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(buffer as any);
    const sheet = workbook.worksheets[0];
    if (!sheet) throw new BadRequestException('Workbook has no sheets');
    const headers = (sheet.getRow(1).values as unknown[])
      .slice(1)
      .map((v) => String(v || '').trim());
    if (headers.some((v) => !v) || new Set(headers).size !== headers.length)
      throw new BadRequestException('Use unique column headers');
    rows = [];
    sheet.eachRow((row, index) => {
      if (index > 1)
        (rows as any[]).push(
          Object.fromEntries(headers.map((h, i) => [h, row.getCell(i + 1).text])),
        );
    });
  } else throw new BadRequestException('Choose a CSV, JSON, or XLSX file');
  if (
    !Array.isArray(rows) ||
    rows.length === 0 ||
    rows.length > 10000 ||
    rows.some((row) => !row || typeof row !== 'object' || Array.isArray(row))
  )
    throw new BadRequestException('Use 1–10,000 objects with consistent columns');
  const columns = [...new Set(rows.flatMap((row) => Object.keys(row)))];
  if (
    columns.length > 100 ||
    columns.some(
      (c) => !c || c.length > 100 || ['__proto__', 'constructor', 'prototype'].includes(c),
    )
  )
    throw new BadRequestException('Dataset has invalid or too many columns');
  if (JSON.stringify(rows).length > 5000000)
    throw new BadRequestException('Dataset must be smaller than 5 MB');
  return { columns, rows: rows as Record<string, unknown>[] };
}
