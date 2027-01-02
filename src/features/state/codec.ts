// Reattach forward-compatible fields after the v2 reader validates known data.
// Match records by identity, never by position after a filter/reorder.
export function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

export function preserveFields<T>(raw: unknown, normalized: T): T {
  if (Array.isArray(raw) && Array.isArray(normalized)) {
    const byId = new Map(raw.filter(record).map(item => [item.id, item]));
    return normalized.map((item, i) => preserveFields(
      record(item) && item.id ? byId.get(item.id) : raw[i], item
    )) as T;
  }
  if (!record(raw) || !record(normalized)) return normalized;
  return { ...raw, ...Object.fromEntries(Object.entries(normalized).map(([key, value]) =>
    [key, preserveFields(raw[key], value)]
  )) } as T;
}

export function readable(raw: Record<string, unknown>) {
  if (record(raw.meta) && Number(raw.meta.schemaVersion) > 2) return false;
  if (raw.luminous !== undefined && (!record(raw.luminous) || raw.luminous.version !== 1)) return false;
  const alternate = record(raw.budget) ? raw.budget.alternate : undefined;
  if (alternate !== undefined && (!record(alternate) || !Array.isArray(alternate.jars) ||
      !Array.isArray(alternate.transactions) || !record(raw.budget) ||
      alternate.currency !== (raw.budget.currency === 'USD' ? 'INR' : 'USD'))) return false;
  const collections: [unknown, string[]][] = [
    [raw, ['tasks','bookshelf','skills','projects','taskCompletionHistory']],
    [raw.today, ['habits','plan','waterHistory','journal','top3','focusHistory','supplements']],
    [raw.week, ['blocks']],
    [raw.health, ['workouts','meals']],
    [raw.budget, ['transactions','jars']],
    [alternate, ['transactions','jars']],
    [raw.journalMoments, ['moments']],
  ];
  return collections.every(([parent, keys]) => parent === undefined ||
    (record(parent) && keys.every(key => {
      const rows = parent[key];
      return rows === undefined || (Array.isArray(rows) && rows.every(record));
    }))) && (!record(raw.journalMoments) || raw.journalMoments.entries === undefined ||
      record(raw.journalMoments.entries));
}
