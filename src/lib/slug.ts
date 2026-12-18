export function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}

export function assignStableIds<T extends { title: string; artist: string }>(
  items: T[],
): (T & { id: string })[] {
  const seen = new Map<string, number>();
  return items.map((item) => {
    const base = slugify(`${item.artist}-${item.title}`) || 'track';
    const count = seen.get(base) ?? 0;
    seen.set(base, count + 1);
    const id = count === 0 ? base : `${base}-${count + 1}`;
    return { ...item, id };
  });
}
