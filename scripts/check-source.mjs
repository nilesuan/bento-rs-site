// Recheck after the build so a slower job can't publish over a newer push.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const { revision } = JSON.parse(readFileSync('upstream/source.json', 'utf8'));
const [main] = execFileSync('git', [
  'ls-remote', '--exit-code', 'https://github.com/nilesuan/bento-rs.git', 'refs/heads/main',
], { encoding: 'utf8' }).split(/\s+/);
const { BENTO_SHA: push, GITHUB_REF: ref } = process.env;
if ((ref && ref !== 'refs/heads/main') || (push && push !== revision) || main !== revision ||
    !readFileSync('dist/llms.txt', 'utf8').includes('/tree/' + revision)) {
  throw new Error(`Refusing a stale deploy. Built ${revision}, pushed ${push || 'manually'}, main is ${main}.`);
}
console.log('Verified bento-rs/main at ' + revision);
