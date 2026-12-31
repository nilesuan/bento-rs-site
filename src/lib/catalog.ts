import { posix } from 'node:path';
import { slug as anchor } from 'github-slugger';
import { graphqlReference, restReference } from './api';
import { readPage, readSource, files, pinned, tree, href, site, markdownUrl, type Page } from './source';

const architecturePath = 'docs/architecture.md';
const chapters = readSource(architecturePath).split(/(?=^## )/m);
const chapterStarts: [string, string, string, string][] = [
  ['architecture', 'Architecture', 'Overview', 'How Bento organizes modules, their data and the shared crates.'],
  ['layers', 'Layers and dependencies', 'The dependency rule', 'Keep framework code out of the domain and connect modules through ports.'],
  ['security', 'Authentication and access', 'Security', 'How caller identity, permissions and IAM-style policies work together.'],
  ['switches', 'Switches', 'Switches', 'Enable GraphQL, file storage and your own modules.'],
  ['features', 'Feature flags', 'Feature flags', 'Declare a feature and control its rollout.'],
  ['notifications', 'Email notifications', 'Notifications', 'Queue messages, deliver them and handle retries.'],
  ['jobs', 'Background jobs', 'Background jobs', 'Run durable tasks and manage jobs that fail.'],
  ['files', 'File storage', 'Files', 'Store uploads locally or in S3 with metadata in PostgreSQL.'],
  ['erasure', 'User erasure', 'Erasing a user', 'How deletion flows through each module.'],
  ['composition', 'Application wiring', 'Composition root', 'Register project modules and choose adapters in the application.'],
  ['data', 'Databases and caching', 'Data', 'Schemas, migrations, read replicas and per-module caches.'],
  ['errors', 'Errors', 'Errors', 'Handle stable error codes in REST and GraphQL.'],
  ['telemetry', 'Telemetry', 'Telemetry', 'Inspect logs, metrics and traces in a running application.'],
  ['http', 'HTTP and pagination', 'HTTP surface', 'Check routes, callers, built-in policies and pagination conventions.'],
  ['configuration', 'Configuration', 'Configuration', 'Environment variables, defaults, and per-module overrides.'],
  ['scope', 'Project scope', 'Not included (yet)', 'Features outside the framework and choices left to your project.'],
];
const chapterLinks = new Map<string, string>();
function architecture(): Page[] {
  const starts = chapterStarts.map(([, , heading], index) => {
    if (!index) return 0;
    const start = chapters.findIndex(ch => ch.startsWith('## ' + heading + '\n'));
    if (start < 0) throw new Error('Missing architecture section ' + heading);
    return start;
  });
  return chapterStarts.map(([id, title, , description], i) => {
    const slug = 'docs/' + id;
    const body = chapters.slice(starts[i], starts[i+1]).join('').replace(/^# .+\n/, '').trim();
    for (const [, heading] of body.matchAll(/^#{2,4} (.+)$/gm)) {
      chapterLinks.set(anchor(heading), slug);
    }
    return { slug, title, description, body, source: architecturePath, group: i < chapterStarts.findIndex(([id]) => id === 'errors') ? 'Concepts' : 'Reference' };
  });
}

const guideInfo = [
  ['try-the-api', 'Try the API', 'Sign up, place an order, upload a file and change a policy.'],
  ['new-project', 'Start a new project', 'Create an API with cargo bento new and keep the framework up to date.'],
  ['add-a-module', 'Add a module', 'Generate a billing module with its own tables, endpoints and tests.'],
  ['add-a-use-case', 'Add a use case', 'Read an invoice through REST and GraphQL.'],
  ['change-the-database-schema', 'Change the database schema', 'Write migrations that work during a rolling deployment.'],
  ['cache-what-a-module-reads', 'Cache a read', 'Cache results and invalidate them after a change.'],
  ['run-work-in-the-background', 'Run background jobs', 'Queue work, retry failures and inspect dead jobs.'],
  ['prove-a-function', 'Prove a function', 'Express a contract and check it with Verus.'],
  ['encrypt-sensitive-data', 'Encrypt sensitive data', 'Protect stored values and rotate the encryption key.'],
  ['decide-who-is-an-admin', 'Choose your admins', 'Restrict administrator access and check who has it.'],
  ['change-the-default-policies', 'Change the default policies', 'Set permissions for the callers of your API.'],
  ['let-people-connect-apps', 'Connect apps with OAuth', 'Let people authorize apps to call the API on their behalf.'],
  ['use-an-identity-provider', 'Use an identity provider', 'Connect Firebase, Auth0, Cognito, Entra ID, Okta or Keycloak.'],
  ['call-the-api-from-another-service', 'Use a service account', 'Call the API from another program and rotate its credentials.'],
  ['send-email', 'Send email', 'Configure SMTP or a transactional email provider.'],
  ['observability', 'Set up observability', 'Export traces, logs and metrics to a telemetry backend.'],
  ['run-the-image', 'Deploy the image', 'Run the API and its workers with Docker or Kubernetes.'],
];

function article(slug: string, group: string, title: string, description: string, source: string): Page {
  return { slug, group, title, description, source, body: readSource(source).replace(/^# .+\n/, '').trim() };
}

// Hand-picked labels and order are optional. A new guide on main appears on the next build.
const guideFiles = new Set(files.filter(f => f.startsWith('docs/guides/')));
const guides: Page[] = [];
let guideGroup = 'Development';
for (const [id, title, description] of guideInfo) {
  if (id === 'decide-who-is-an-admin') guideGroup = 'Access and identity';
  if (id === 'call-the-api-from-another-service') guideGroup = 'Integrations and deployment';
  const file = 'docs/guides/' + id + '.md';
  if (guideFiles.delete(file)) guides.push(article('guides/' + id, guideGroup, title, description, file));
}
for (const file of guideFiles) {
  const id = posix.basename(file, '.md');
  const source = readSource(file);
  const title = source.match(/^# (.+)$/m)?.[1] || id.replaceAll('-', ' ');
  const intro = source.split(/\n\n/)[1]?.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/[\x60*_\n]/g, ' ');
  guides.push(article('guides/' + id, 'More guides', title,
    intro?.match(/^.{20,155}?[.!?](?=\s|$)/)?.[0] || 'A step-by-step guide from the Bento repository.', file));
}

function directory(pages: Page[]) {
  return Array.from(new Set(pages.map(p => p.group))).map(group =>
    '## ' + group + '\n\n' + pages.filter(page => page.group === group)
      .map(page => `- [${page.title}](${href(page.slug)}) — ${page.description}`).join('\n')
  ).join('\n\n');
}

const tasks = [
  ['Add a module', 'guides/add-a-module', 'Add a billing module for invoices. Use the generator, keep data owned by the module, and test both REST and GraphQL, including access by another user.'],
  ['Trace a request', 'docs/layers', 'Trace POST /api/v1/orders from the handler through authorization and persistence. Show the corresponding GraphQL operation and cite source files. Do not edit code.'],
  ['Review a change', 'docs/testing', 'Review my current diff for module boundary violations, missing authorization and changes to the API contracts. Report concrete findings with file paths and tests that would catch them.'],
];
const taskPrompts = tasks.map(([title, slug, task]) => [
  '### ' + title, '```prompt', task,
  `Use ${site}${markdownUrl(slug)} and ${site}/ai/project.md. Follow the local AGENTS.md files. Check the project revision before applying the guide and report what you verified.`,
  '```',
].join('\n')).join('\n\n');

const agentPaths = [
  ['project', 'Project instructions', ''], ['modules', 'Modules', 'modules'],
  ['server', 'Server', 'server'], ['framework', 'Framework', 'framework'],
  ['shared', 'Shared crates', 'shared'], ['access', 'Access', 'modules/access'],
  ['identity', 'Identity', 'modules/identity'], ['notifications', 'Notifications', 'modules/notifications'],
  ['cargo-bento', 'Project CLI', 'cargo-bento'], ['xtask', 'Build tools', 'xtask'], ['docs', 'Documentation', 'docs'], ['ci', 'GitHub workflows', '.github'],
];
for (const path of files.filter(file => file.endsWith('/AGENTS.md'))) {
  const folder = posix.dirname(path);
  if (!agentPaths.some(([, , dir]) => dir === folder)) {
    agentPaths.push([anchor(folder.replaceAll('/', '-')), folder, folder]);
  }
}
const agents = agentPaths.filter(([, , dir]) => files.includes(dir ? dir + '/AGENTS.md' : 'AGENTS.md')).map(([id, title, folder]) => {
  const source = folder ? folder + '/AGENTS.md' : 'AGENTS.md';
  return article('ai/' + id, 'Repository instructions', title, 'Bento coding agent rules from ' + source + '.', source);
});

export const pages: Page[] = [
  { slug: 'docs', group: 'Getting started', title: 'Quickstart',
    description: 'Start Bento locally with Rust and Docker and verify that your API is running.', body: readPage('quickstart') },
  { slug: 'docs/first-request', group: 'Getting started', title: 'Your first request',
    description: 'Create an account, place an order and query it with GraphQL.', body: readPage('first-request') },
  article('docs/whats-included', 'Getting started', 'What’s included', 'Explore the framework, built-in modules and tools.', 'docs/whats-included.md'),
  ...architecture(),
  article('docs/commands', 'Reference', 'Commands', 'Commands for new projects, development and operations.', 'docs/commands.md'),
  article('docs/glossary', 'Reference', 'Glossary', 'Bento terminology for users, developers and operators.', 'docs/glossary.md'),
  article('docs/upgrade', 'Reference', 'Upgrade guide', 'Update your project and review changes for each release.', 'framework/UPGRADE.md'),
  article('docs/decide-first', 'Development', 'Plan a feature', 'Decide what to build before writing code.', 'docs/decide-first.md'),
  article('docs/conventions', 'Development', 'Conventions', 'Bento naming, modeling, logging, and dependency conventions.', 'docs/conventions.md'),
  article('docs/testing', 'Development', 'Testing', 'Run unit and integration tests and check architectural rules.', 'docs/testing.md'),
  article('docs/decisions', 'Development', 'Decision records', 'Explore the design decisions behind Bento.', 'docs/adr/README.md'),
  { slug: 'guides', group: 'Guides', title: 'All guides',
    description: 'Step-by-step guides for extending, integrating and deploying Bento.',
    body: 'Follow a worked example, from your first module to deploying the server. New to Bento? [Run it locally](/docs/) first.\n\n' + directory(guides) },
  ...guides,
  { slug: 'api', group: 'API reference', title: 'API overview',
    description: 'REST and GraphQL examples, error handling, and downloadable API contracts.', body: readPage('api') },
  ...restReference(), ...graphqlReference(),
  { slug: 'ai', group: 'AI tools', title: 'Work with AI agents',
    description: 'Use Bento with Codex, ChatGPT and Claude. Get Markdown, project rules and task prompts.',
    body: readPage('ai').replace('## Choose how much', taskPrompts + '\n\n## Choose how much') },
  ...agents,
];

const sourcePages = new Map(pages.filter(p => p.source && p.slug.split('/')[0] !== 'api')
  .map(p => [p.source, p.slug]));
const localPaths = new Set(pages.map(p => href(p.slug)));
function resolveLink(target: string, from: Page, plain: boolean) {
  if (/^[a-z]+:|^\/\//i.test(target)) return target;
  const [path, id] = target.split('#');
  const fragment = id ? '#' + id : '';
  const local = (slug: string) => (plain ? site + markdownUrl(slug) : href(slug)) + fragment;
  if (target.startsWith('/')) {
    if (plain && localPaths.has(path)) return local(path.slice(1, -1));
    return (plain ? site : '') + target;
  }
  if (!path && from.source !== architecturePath) return plain ? local(from.slug) : target;
  if (!from.source) return target;
  const file = path ? posix.join(posix.dirname(from.source), path) : from.source;
  if (file.startsWith('docs/assets/') && files.includes(file)) return (plain ? site : '') + '/assets/' + posix.basename(file);
  if (file === architecturePath) return local(chapterLinks.get(id) ?? 'docs/architecture');
  if (file === 'docs/adr/') return local('docs/decisions');
  if (file === 'docs/guides/') return local('guides');
  if (file === 'README.md' && id === 'quick-start') return (plain ? site + markdownUrl('docs') : href('docs'));
  if (file === 'docs/' || file === 'docs/README.md') return local('docs');
  if (file === 'server/schema.graphql' || file === 'server/openapi.json') {
    return (plain ? site : '') + '/' + posix.basename(file) + fragment;
  }
  const match = sourcePages.get(file);
  if (match) return local(match);
  if (file === './' || file === 'README.md') return tree + fragment;
  return (file.endsWith('/') ? tree : pinned) + '/' + file + fragment;
}

export function content(page: Page, plain = false) {
  // Leave examples and code strings exactly as supplied by Bento.
  // Import the screenshot and its alt text without enabling raw HTML from the repository.
  const body = page.body.replace(/<p align="center">\s*<picture>[\s\S]*?<img src="([^"]+)"[^>]*alt="([^"]*)"[^>]*>\s*<\/picture>\s*<\/p>/g, '![$2]($1)');
  return body.split(/^(\x60{3}[\s\S]*?^\x60{3} *$)/m).map((part, index) => index % 2 ? part :
    part.replace(/\]\(([^\s)]+)\)/g, (_, target) => '](' + resolveLink(target, page, plain) + ')')).join('');
}

export function markdown(page: Page) {
  const source = page.source ? `${pinned}/${page.source}` : tree;
  const body = content(page, true);
  const duplicate = '## ' + page.title + '\n';
  return `# ${page.title}\n\n> bento-rs · [Source](${source}) · [Web page](${site}${href(page.slug)})\n\n${body.startsWith(duplicate) ? body.slice(duplicate.length).trimStart() : body}\n`;
}
