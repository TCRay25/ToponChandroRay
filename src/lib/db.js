import { Pool } from 'pg';

export function getPool() {
  if (globalThis.__portfolioPgPool) {
    return globalThis.__portfolioPgPool;
  }

  const connectionString = process.env.DATABASE_URL || process.env.SUPABASE_DB_URL;
  if (!connectionString) {
    throw new Error(
      'Database is not configured. Please set DATABASE_URL (your Supabase PostgreSQL connection string) in .env'
    );
  }

  const isLocal =
    connectionString.includes('localhost') || connectionString.includes('127.0.0.1');

  const pool = new Pool({
    connectionString,
    ssl: isLocal ? false : { rejectUnauthorized: false },
    max: isLocal ? 5 : 2,
    idleTimeoutMillis: 10000,
    connectionTimeoutMillis: 10000,
  });

  globalThis.__portfolioPgPool = pool;
  return pool;
}

export async function query(text, params = []) {
  const pool = getPool();
  return pool.query(text, params);
}

export async function queryRows(text, params = []) {
  const res = await query(text, params);
  return res.rows;
}

export async function queryOne(text, params = []) {
  const res = await query(text, params);
  return res.rows[0] || null;
}

const VALID_IDENT = /^[a-z_][a-z0-9_]*$/i;

function safeIdent(name) {
  if (!VALID_IDENT.test(name)) {
    throw new Error(`Invalid SQL identifier: ${name}`);
  }
  return `"${name}"`;
}

export async function insertRow(table, dataObj) {
  const entries = Object.entries(dataObj).filter(([, v]) => v !== undefined);
  if (!entries.length) throw new Error('No fields provided for insert.');

  const cols = entries.map(([k]) => safeIdent(k)).join(', ');
  const placeholders = entries.map((_, i) => `$${i + 1}`).join(', ');
  const values = entries.map(([, v]) =>
    v !== null && typeof v === 'object' && !(v instanceof Date) ? JSON.stringify(v) : v
  );

  return queryOne(
    `INSERT INTO public.${safeIdent(table)} (${cols}) VALUES (${placeholders}) RETURNING *`,
    values
  );
}

export async function updateRow(table, id, dataObj, extraWhere = '') {
  const entries = Object.entries(dataObj).filter(([, v]) => v !== undefined);
  if (!entries.length) {
    return queryOne(`SELECT * FROM public.${safeIdent(table)} WHERE id = $1 ${extraWhere}`, [id]);
  }

  const setClause = entries.map(([k], i) => `${safeIdent(k)} = $${i + 1}`).join(', ');
  const values = entries.map(([, v]) =>
    v !== null && typeof v === 'object' && !(v instanceof Date) ? JSON.stringify(v) : v
  );
  values.push(id);

  return queryOne(
    `UPDATE public.${safeIdent(table)} SET ${setClause} WHERE id = $${values.length} ${extraWhere} RETURNING *`,
    values
  );
}
