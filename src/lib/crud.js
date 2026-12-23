import { NextResponse } from 'next/server';
import { queryOne, queryRows, insertRow, updateRow } from './db';
import { mapRowToApi, mapRowsToApi, pickSnakeFields } from './mappers';

const VALID_IDENT = /^[a-z_][a-z0-9_]*$/i;
function safeIdent(name) {
  if (!VALID_IDENT.test(name)) throw new Error(`Invalid SQL identifier: ${name}`);
  return `"${name}"`;
}

export function jsonOk(data, message = 'Success', status = 200, extra = {}) {
  return NextResponse.json({ success: true, message, data, ...extra }, { status });
}

export function jsonError(message = 'Server Error', status = 500) {
  return NextResponse.json({ success: false, message }, { status });
}

export async function listTableRows({
  table,
  filters = {},
  orderBy = 'created_at',
  ascending = false,
  softDelete = true,
}) {
  const conditions = [];
  const params = [];

  if (softDelete) conditions.push('deleted_at IS NULL');

  for (const [col, val] of Object.entries(filters)) {
    if (val !== undefined) {
      params.push(val);
      conditions.push(`${safeIdent(col)} = $${params.length}`);
    }
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const dir = ascending ? 'ASC' : 'DESC';
  const rows = await queryRows(
    `SELECT * FROM public.${safeIdent(table)} ${where} ORDER BY ${safeIdent(orderBy)} ${dir}`,
    params
  );

  return mapRowsToApi(rows);
}

export async function getTableRowById({ table, id, softDelete = true }) {
  const extra = softDelete ? 'AND deleted_at IS NULL' : '';
  const row = await queryOne(
    `SELECT * FROM public.${safeIdent(table)} WHERE id = $1 ${extra}`,
    [id]
  );
  return mapRowToApi(row);
}

export async function createTableRow({ table, payload, allowedKeys, extraSnake = {} }) {
  const snakeData = { ...pickSnakeFields(payload, allowedKeys), ...extraSnake };
  const row = await insertRow(table, snakeData);
  return mapRowToApi(row);
}

export async function updateTableRow({ table, id, payload, allowedKeys, extraSnake = {} }) {
  const snakeData = { ...pickSnakeFields(payload, allowedKeys), ...extraSnake };
  const row = await updateRow(table, id, snakeData);
  return mapRowToApi(row);
}

export async function deleteTableRow({ table, id, softDelete = true }) {
  if (softDelete) {
    const row = await queryOne(
      `UPDATE public.${safeIdent(table)} SET deleted_at = NOW() WHERE id = $1 RETURNING id`,
      [id]
    );
    return Boolean(row);
  }

  const row = await queryOne(
    `DELETE FROM public.${safeIdent(table)} WHERE id = $1 RETURNING id`,
    [id]
  );
  return Boolean(row);
}
