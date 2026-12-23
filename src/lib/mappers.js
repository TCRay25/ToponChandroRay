// Converts snake_case DB rows to camelCase API objects and attaches `_id` alias for full UI compatibility.

export function snakeToCamelKey(key) {
  return key.replace(/_([a-z])/g, (_, char) => char.toUpperCase());
}

export function camelToSnakeKey(key) {
  return key.replace(/[A-Z]/g, (char) => `_${char.toLowerCase()}`);
}

export function mapRowToApi(row) {
  if (!row || typeof row !== 'object') return row;
  if (Array.isArray(row)) return row.map(mapRowToApi);

  const out = {};
  for (const [key, value] of Object.entries(row)) {
    const camel = snakeToCamelKey(key);
    out[camel] = value;
  }

  if (row.id !== undefined) {
    out._id = row.id;
    out.id = row.id;
  }

  return out;
}

export function mapRowsToApi(rows) {
  if (!Array.isArray(rows)) return [];
  return rows.map(mapRowToApi);
}

export function pickSnakeFields(payload, allowedCamelKeys) {
  const result = {};
  for (const camelKey of allowedCamelKeys) {
    if (Object.prototype.hasOwnProperty.call(payload, camelKey) && payload[camelKey] !== undefined) {
      result[camelToSnakeKey(camelKey)] = payload[camelKey];
    }
  }
  return result;
}

export function mapPublicProfile(row) {
  if (!row) return null;
  const mapped = mapRowToApi(row);
  delete mapped.firebaseUid;
  delete mapped.provider;
  delete mapped.providerId;
  delete mapped.isVerified;
  delete mapped.role;
  return mapped;
}

export function mapSafeUser(row) {
  if (!row) return null;
  const mapped = mapRowToApi(row);
  return mapped;
}
