import { markdown, pages } from '../lib/catalog';
import { revision } from '../lib/source';
export function GET() {
  return new Response('# bento-rs documentation\n\nRevision ' + revision + '\n\n' +
    pages.map(markdown).join('\n---\n\n'), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
