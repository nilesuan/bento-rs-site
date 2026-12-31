import { pages } from '../lib/catalog';
import { links, markdownUrl, site, repo, revision, version, release } from '../lib/source';
export function GET() {
  const sections = links.map(link => {
    const entries = pages.filter(p => link.href === '/' + p.slug.split('/')[0] + '/');
    return '## ' + link.title + '\n\n' + entries.map(p =>
      `- [${p.title}](${site}${markdownUrl(p.slug)}): ${p.description}`).join('\n');
  });
  return new Response(`# bento-rs

> A Rust API framework with independent modules, shared REST and GraphQL use cases, and one binary.

These docs cover Bento ${version} at [commit ${revision.slice(0, 8)}](${repo}/tree/${revision}). Latest release at build time: [${release}](${repo}/releases/tag/${release}). Prefer the local project’s AGENTS.md files and schemas if they differ. Read the project instructions before making changes and use the relevant guide for each task.

## Start here

- [Quickstart](${site}/docs.md): Run the API with Docker and Rust.
- [Project rules](${site}/ai/project.md): Architecture, commands, conventions and checks.
- [Module guide](${site}/guides/add-a-module.md): Generate and extend a module.
- [OpenAPI 3.1](${site}/openapi.json): REST operations and schemas.
- [GraphQL SDL](${site}/schema.graphql): Queries, mutations and types.

${sections.join('\n\n')}

## Optional

- [Full documentation](${site}/llms-full.txt): All articles in one Markdown file.
- [Source code](${repo}/tree/${revision}): Rust implementation and tests.
`, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
