export function groupBy<T>(rows: T[], key: (row: T) => string): Map<string, T[]> {
  const map = new Map<string, T[]>();
  for (const row of rows) {
    const group = key(row);
    const list = map.get(group);
    if (list) list.push(row);
    else map.set(group, [row]);
  }
  return map;
}
