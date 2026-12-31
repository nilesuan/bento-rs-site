// Publish a version of the existing Worker. Domain and DNS management stay outside CI.
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';

const { revision } = JSON.parse(readFileSync('upstream/source.json', 'utf8'));
const { BENTO_SHA: push, GITHUB_REF: ref } = process.env;
const dry = process.argv.includes('--dry-run');

function verifySource() {
  const [main] = execFileSync('git', [
    'ls-remote', '--exit-code', 'https://github.com/nilesuan/bento-rs.git', 'refs/heads/main',
  ], { encoding: 'utf8' }).split(/\s+/);
  if ((ref && ref !== 'refs/heads/main') || (push && push !== revision) || main !== revision ||
      !readFileSync('dist/llms.txt', 'utf8').includes('/tree/' + revision)) {
    throw new Error(`Refusing a stale deploy. Built ${revision}, pushed ${push || 'manually'}, main is ${main}.`);
  }
  console.log('Verified bento-rs/main at ' + revision);
}

const tag = 'docs-' + revision.slice(0, 10) + '-' + randomUUID().slice(0, 8);
const message = 'bento-rs/main at ' + revision;
const versions = (...args) => execFileSync('wrangler', ['versions', ...args], { stdio: 'inherit' });

verifySource();
versions('upload', '--strict', '--tag', tag, '--message', message, ...(dry ? ['--dry-run'] : []));
if (!dry) {
  // A newer push might have arrived during the asset upload. Only deploy this run's version.
  verifySource();
  versions('deploy', '--version-tag', tag + '@100', '--message', message, '--yes');
}
