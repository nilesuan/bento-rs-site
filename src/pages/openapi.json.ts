import { readSource } from '../lib/source';
export function GET() {
  return new Response(readSource('server/openapi.json') + '\n', { headers: { 'Content-Type': 'application/json' } });
}
