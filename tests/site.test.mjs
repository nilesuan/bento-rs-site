import { readdirSync, readFileSync, statSync } from 'node:fs';
import { test } from 'node:test';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { buildSchema, parse, validate } from 'graphql';
import MarkdownIt from 'markdown-it';

const origin = 'https://bento-rs.dev';
const files = readdirSync('dist', { recursive: true }).filter(f => statSync('dist/' + f).isFile());
const read = f => readFileSync('dist/' + f, 'utf8');
const html = new Map(files.filter(f => f.endsWith('.html')).map(f =>
  ['/' + f.replace(/index\.html$/, ''), read(f)]));
const docs = [...html.keys()].filter(path => /^\/(api|docs|guides|ai)\//.test(path));
const anchors = new Map([...html].map(([path, text]) =>
  [path, new Set(Array.from(text.matchAll(/\sid="([^"]+)"/g), m => m[1]))]));
const sitemap = read('sitemap.xml');
const md = new MarkdownIt();

function broken(url) {
  if (url.origin !== origin) return false;
  if (!html.has(url.pathname)) return !files.includes(url.pathname.slice(1));
  return !!url.hash && !anchors.get(url.pathname).has(decodeURIComponent(url.hash.slice(1)));
}

test('Every local page, anchor and search result resolves', () => {
  const errors = new Set();
  for (const [path, page] of html) {
    for (const [, value] of page.matchAll(/(?:href|src)="([^"]+)"/g)) {
      if (broken(new URL(value, origin + path))) errors.add(path + ' → ' + value);
    }
  }
  const rows = JSON.parse(read('search.json'));
  assert.equal(rows.length, new Set(rows.map(row => row.url)).size, 'Search keys must be unique');
  for (const { url } of rows) if (broken(new URL(url, origin))) errors.add('search → ' + url);
  assert.deepEqual([...errors], []);
});

test('Each article has an indexed Markdown equivalent with absolute, valid links', () => {
  const index = read('llms.txt');
  const full = read('llms-full.txt');
  assert.ok(docs.length > 50);
  const bad = new Set();
  for (const route of docs) {
    const alternate = route.slice(0,-1) + '.md';
    assert.ok(index.includes('(' + origin + alternate + ')'), alternate + ' missing from llms.txt');
    assert.ok(html.get(route).includes('type="text/markdown" href="' + origin + alternate + '"'));
    assert.ok(sitemap.includes('<loc>' + origin + route + '</loc>'));
    const body = read(alternate.slice(1));
    assert.ok(full.includes(body));
    for (const token of md.parse(body, {})) {
      for (const child of token.children ?? []) {
        const target = child.attrGet('href');
        if (!target) continue;
        if (!URL.canParse(target) || broken(new URL(target))) bad.add(alternate + ' → ' + target);
      }
    }
  }
  assert.deepEqual([...bad], []);
});

test('All REST operations and GraphQL fields appear and the getting started examples validate', () => {
  for (const path of ['schema.graphql', 'openapi.json']) {
    assert.equal(read(path), readFileSync('upstream/server/' + path, 'utf8'));
  }
  const schema = buildSchema(read('schema.graphql'));
  const full = read('llms-full.txt');
  for (const [path, methods] of Object.entries(JSON.parse(read('openapi.json')).paths)) {
    for (const verb of Object.keys(methods)) {
      const title = '## ' + verb.toUpperCase() + ' ' + path;
      assert.ok(full.includes(title + '\n'), title);
    }
  }
  for (const [root, page] of [[schema.getQueryType(), 'queries'], [schema.getMutationType(), 'mutations']]) {
    const text = read('api/' + page + '.md');
    for (const field of Object.keys(root.getFields())) assert.ok(text.includes('## ' + field + '\n'), field);
    const operations = [...text.matchAll(/\x60{3}graphql\n([\s\S]+?)\x60{3}/g)];
    assert.equal(operations.length, Object.keys(root.getFields()).length);
    for (const [, operation] of operations) assert.deepEqual(validate(schema, parse(operation)), [], operation);
  }
  const examples = [...read('api.md').matchAll(/\x60{3}graphql\n([\s\S]+?)\x60{3}/g),
    ...read('docs/first-request.md').matchAll(/"query":"(.*?)"/g)];
  assert.ok(examples.length >= 2);
  for (const [, example] of examples) assert.deepEqual(validate(schema, parse(example)), []);
});

test('Each REST sample uses the documented verb, path and request fields', () => {
  const spec = JSON.parse(read('openapi.json'));
  const samples = [...read('llms-full.txt').matchAll(/## ([A-Z]+) (\/api\/v1\/\S+)\n[^#]*?\x60{3}sh\n([^`]+)\x60{3}/g)];
  const count = Object.values(spec.paths).reduce((sum, group) => sum + Object.keys(group).length, 0);
  assert.equal(samples.length, count);
  for (const [, verb, path, code] of samples) {
    const operation = spec.paths[path][verb.toLowerCase()];
    const route = path.replace(/\{(\w+)\}/g, (_, name) => '$' + '{' + name.toUpperCase() + ':?}');
    assert.ok(code.includes('-X ' + verb + ' "http://localhost:8080' + route), code);
    const ref = operation.requestBody?.content?.['application/json']?.schema.$ref;
    if (ref) {
      const schema = spec.components.schemas[ref.split('/').pop()];
      if (code.includes('--data-binary @request.json')) {
        assert.ok(read('llms-full.txt').includes('## ' + ref.split('/').pop() + '\n'));
        continue;
      }
      const body = JSON.parse(code.match(/-d '([^']+)'/)[1]);
      for (const key of schema.required || []) assert.ok(key in body, path + ' missing ' + key);
      for (const key of Object.keys(body)) assert.ok(key in schema.properties, path + ' unexpected ' + key);
    }
  }
  execFileSync('sh', ['-n'], { input: samples.map(([, , , sample]) => sample).join('\n') });
});

test('The static build fits the Cloudflare Free plan', () => {
  assert.ok(files.length < 20_000);
  for (const f of files) assert.ok(statSync('dist/' + f).size < 25 * 1024 * 1024, f);
  const config = JSON.parse(readFileSync('wrangler.jsonc', 'utf8'));
  assert.equal(config.main, undefined);
  assert.equal(config.assets.directory, './dist');
  assert.equal('https://' + config.routes[0].pattern, origin);
});

test('Only the .com deployment has the catch-all redirect', () => {
  const redirect = JSON.parse(readFileSync('redirect/wrangler.jsonc', 'utf8'));
  assert.equal(redirect.main, undefined);
  assert.deepEqual(redirect.routes, [{ pattern: 'bento-rs.com', custom_domain: true }]);
  assert.equal(files.includes('_redirects'), false);
  const rule = readFileSync('redirect/' + redirect.assets.directory + '/_redirects', 'utf8').trim();
  assert.equal(rule, '/* ' + origin + '/:splat 301');
});

test('Homepage, AI index, source links and API schema agree with the imported revision', () => {
  const { revision, version, release, files, rustVersion } = JSON.parse(readFileSync('upstream/source.json', 'utf8'));
  assert.match(revision, /^[a-f0-9]{40}$/);
  assert.equal(JSON.parse(read('openapi.json')).info.version, version);
  assert.ok(read('index.html').includes('v' + version));
  assert.ok(read('index.html').includes('/tree/' + revision));
  assert.ok(read('llms.txt').includes('/tree/' + revision));
  assert.ok(read('llms-full.txt').includes('Revision ' + revision));
  assert.ok(read('docs.md').includes('--tag ' + release + ' cargo-bento'));
  assert.ok(read('docs.md').includes(rustVersion));
  for (const key of ['AUTH_JWT_SECRET', 'APP_ENCRYPTION_KEY']) {
    for (const file of ['docs.md', 'index.html']) assert.ok(read(file).includes(key), file + ' missing ' + key);
  }
  for (const file of files.filter(path => path.startsWith('docs/guides/'))) {
    const article = file.slice('docs/'.length);
    assert.ok(read('llms.txt').includes('/' + article + ')'), article);
    assert.ok(read(article).includes('/blob/' + revision + '/' + file));
  }
  for (const file of files.filter(path => path.endsWith('AGENTS.md'))) {
    assert.ok(read('llms-full.txt').includes('/blob/' + revision + '/' + file), file);
  }
});
