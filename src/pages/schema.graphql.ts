import { readSource } from '../lib/source';
export function GET() {
  return new Response(readSource('server/schema.graphql') + '\n', { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
