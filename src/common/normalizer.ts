const ignored = new Set(['folio', 'timestamp', 'createdAt', 'updatedAt', 'idBitacoraAlta', 'idConsumidor', 'idCorrelacion', 'requestId', 'traceId']);

export function normalizeForParity(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(normalizeForParity);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value as Record<string, unknown>)
      .filter(([key]) => !ignored.has(key))
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, item]) => [key, normalizeForParity(item)]));
  }
  return value;
}

export function equalForParity(left: unknown, right: unknown): boolean {
  return JSON.stringify(normalizeForParity(left)) === JSON.stringify(normalizeForParity(right));
}
