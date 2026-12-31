// Never build production from a developer's cached origin/main or uncommitted files.
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

const url = 'https://github.com/nilesuan/bento-rs.git';
const [local, ref] = process.argv.slice(2);
const expected = process.env.BENTO_SHA;
if (expected && process.env.GITHUB_REF && process.env.GITHUB_REF !== 'refs/heads/main') {
  throw new Error('Only main can publish documentation.');
}
if (local && (!ref || expected)) throw new Error('For offline imports supply a checkout and a revision, outside CI.');
const checkout = local || mkdtempSync(join(tmpdir(), 'bento-docs-'));
const git = (...args) => execFileSync('git', ['-C', checkout, ...args], { encoding: 'utf8' }).trimEnd();

try {
  if (!local) {
    // Full ancestry and tags are needed even when the CI checkout is shallow.
    git('clone', '--quiet', '--no-checkout', '--single-branch', '--branch', 'main', url, '.');
  }
  const revision = git('rev-parse', '--verify', '--end-of-options', (ref || 'HEAD') + '^{commit}');
  if (expected && revision !== expected) throw new Error(`main moved to ${revision}. Refusing to publish ${expected}.`);
  const release = git('describe', '--tags', '--abbrev=0', '--match', 'v[0-9]*', revision);
  const read = path => execFileSync('git', ['-C', checkout, 'show', revision + ':' + path], { maxBuffer: 25 * 1024 * 1024 });
  const workspace = read('Cargo.toml').toString().split('[workspace.package]')[1].split('\n[')[0];
  const version = workspace.match(/^version\s*=\s*"([^"]+)"/m)?.[1];
  const rustVersion = workspace.match(/^rust-version\s*=\s*"([^"]+)"/m)?.[1];
  if (!version || !rustVersion) throw new Error('Missing workspace version or Rust version');
  const paths = git('ls-tree', '-r', '--name-only', revision).split('\n');
  const files = [
    'LICENSE', 'docs/architecture.md', 'docs/conventions.md', 'docs/decide-first.md',
    'docs/testing.md', 'docs/adr/README.md', 'docs/commands.md', 'docs/glossary.md',
    'docs/whats-included.md', 'framework/UPGRADE.md', 'server/openapi.json', 'server/schema.graphql',
    ...paths.filter(path => /^docs\/guides\/[a-z0-9-]+\.md$/.test(path) || /(^|\/)AGENTS\.md$/.test(path)),
  ];
  const snapshot = new Map(files.map(path => [path, read(path)]));
  const articles = files.filter(path => path.endsWith('.md')).map(path => snapshot.get(path).toString()).join('\n');
  for (const path of paths.filter(p => /^docs\/assets\/[a-z0-9-]+\.png$/.test(p))) {
    if (!articles.includes(path.slice('docs/'.length))) continue;
    files.push(path);
    snapshot.set(path, read(path));
  }
  // Avoid importing Rust instructions as active instructions for the site project.
  const target = path => join('upstream', path.replace('AGENTS.md', 'instructions.md'));
  const previous = JSON.parse(readFileSync('upstream/source.json', 'utf8')).files;
  for (const [path, contents] of snapshot) {
    mkdirSync(dirname(target(path)), { recursive: true });
    writeFileSync(target(path), contents);
  }
  for (const file of previous) {
    if (!snapshot.has(file) && !file.includes('..')) rmSync(target(file), { force: true });
  }
  writeFileSync('upstream/source.json', JSON.stringify({ revision, version, rustVersion, release, files }, null, 2) + '\n');
  console.log(`Imported ${files.length} files at ${revision} (workspace ${version}, last release ${release}).`);
} finally {
  if (!local) rmSync(checkout, { recursive: true, force: true });
}
