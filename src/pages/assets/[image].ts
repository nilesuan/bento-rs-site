import { readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { files } from '../../lib/source';

export function getStaticPaths() {
  return files.filter(name => name.startsWith('docs/assets/')).map(name => ({
    params: { image: basename(name) }, props: { name },
  }));
}
export function GET({ props }: { props: { name: string } }) {
  return new Response(readFileSync('upstream/' + props.name), { headers: { 'Content-Type': 'image/png' } });
}
