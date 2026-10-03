export async function boundedMap<T, R>(items: T[], limit: number, read: (item: T) => Promise<R>): Promise<R[]> {
  const result: R[] = new Array(items.length);
  let next = 0;
  await Promise.all(Array.from({length: Math.min(limit, items.length)}, async () => {
    while (next < items.length) { const index = next++; result[index] = await read(items[index]); }
  }));
  return result;
}

