import MiniSearch from 'minisearch';

type Result = { title: string; heading: string; section: string; url: string };
const split = (text: string) => text.split(/[^\p{L}\p{N}_]+/u).filter(Boolean);
const index = new MiniSearch({
  idField: 'url',
  fields: ['title', 'heading', 'text', 'aliases'],
  storeFields: ['title', 'heading', 'section', 'url'],
  tokenize: text => split(text).flatMap(word => {
    const parts = word.split(/(?<=[a-z])(?=[A-Z])|_/).filter(Boolean);
    return parts.length > 1 ? [word, ...parts] : [word];
  }),
});
const response = await fetch('/search.json');
if (!response.ok) throw new Error('Failed to load search index');
index.addAll(await response.json());

export function find(query: string) {
  const normalized = query.toLowerCase().trim();
  const matches = index.search(normalized.replace(/\b(a|the|to|how|do|i|can|my|in)\b/g, ' '), {
    boost: { title: 7, heading: 7, aliases: 6 },
    prefix: term => term.length > 2,
    fuzzy: term => term.length >= 5 ? 0.16 : false, combineWith: 'AND',
    boostDocument: (id, _, stored) => {
      const label = String(stored?.heading || stored?.title || '');
      if (label.toLowerCase() === normalized) return !stored?.heading ? 150 : id.startsWith('/ai/') ? 6 : 40;
      if (label.toLowerCase().includes(normalized)) return 5;
      if (id.startsWith('/ai/') && id !== '/ai/') return 0.6;
      return id.includes('#') ? 1 : 1.4;
    },
  });
  const seen = new Set<string>();
  const output: Result[] = [];
  for (const { title, heading, section, url } of matches) {
    const pageMatch = title.toLowerCase().includes(normalized);
    const destination = pageMatch ? url.split('#')[0] : url;
    if (seen.has(destination)) continue;
    seen.add(destination);
    output.push({ title, heading: pageMatch ? '' : heading, section, url: destination });
    if (output.length === 12) break;
  }
  return output;
}
