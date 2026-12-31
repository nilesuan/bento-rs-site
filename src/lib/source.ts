import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import source from '../../upstream/source.json';

export const { revision, version, release, rustVersion, files } = source;
export const site = 'https://bento-rs.dev';
export const repo = 'https://github.com/nilesuan/bento-rs';
export const pinned = `${repo}/blob/${revision}`;
export const tree = `${repo}/tree/${revision}`;
export const links = [
  { title: 'Docs', href: '/docs/' },
  { title: 'Guides', href: '/guides/' },
  { title: 'API reference', href: '/api/' },
  { title: 'AI tools', href: '/ai/' },
];
export const readSource = (name: string) =>
  readFileSync(join('upstream', name.replace('AGENTS.md', 'instructions.md')), 'utf8').trimEnd();
export const readPage = (name: string) =>
  readFileSync(join('src/content', name + '.md'), 'utf8').trimEnd()
    .replaceAll('{{release}}', release).replaceAll('{{rustVersion}}', rustVersion);

export type Page = {
  slug: string;
  group: string;
  title: string;
  description: string;
  body: string;
  source?: string;
};
export const href = (slug: string) => `/${slug}/`;
export const markdownUrl = (slug: string) => `/${slug}.md`;
