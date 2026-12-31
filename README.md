# bento-rs.dev

The static marketing site and developer documentation for [bento-rs](https://github.com/nilesuan/bento-rs). Astro renders the articles, API examples, search data and diagrams at build time. The browser loads the search index on the first search. Fonts, images, and search are all served from the same origin.

## Run locally

Use Node 24 and npm. The site builds from a checked-in snapshot and works without a Bento checkout, a Rust installation or any API keys.

```sh
npm ci
npm run dev
```

Open [localhost:4321](http://localhost:4321/). Use `⌘ K`, `Ctrl K` or `/` to search. `npm run build` writes the production site to `dist/`.

## Check changes

```sh
npm run check
npm test
npx playwright install chromium
npm run test:browser
```

`npm test` builds the site and checks links, anchors, search targets, Markdown coverage, OpenAPI request fields, shell syntax, GraphQL operations and Cloudflare limits. The browser suite uses that build, starts Wrangler locally on port 8789 and checks routes, headers, search, copy controls, mobile navigation, diagrams, no-JavaScript reading and selected accessibility rules. It does not contact a Bento server.

## Refresh the documentation

The checked-in [snapshot](upstream/source.json) supports offline development. Every production build imports a fresh copy of `nilesuan/bento-rs` from GitHub. The documentation is pinned to one commit. The workspace version and minimum Rust version come from `Cargo.toml`. CLI install examples point to the latest reachable release tag. The imported files are covered by the [Bento MIT license](upstream/LICENSE).

```sh
npm run build:docs
```

This refreshes the snapshot, checks types, builds the site and runs the content tests. A failed fetch stops the build. To inspect a particular commit offline, use `npm run sync -- ../bento-rs <commit>` followed by `npm test`. The import reads Git objects and leaves the Rust working tree alone.

- Edit site-specific articles in `src/content/` and navigation in `src/lib/catalog.ts`.
- Change embedded docs in the Rust repository and reimport them. Its `AGENTS.md` files are stored as `instructions.md` here to keep the two projects’ instructions separate.
- `src/lib/api.ts` and `src/lib/examples.ts` derive the reference from `server/openapi.json` and `server/schema.graphql`. Update examples when the input types change.
- `src/pages/index.astro` contains the homepage. Shared layout, components and styles live under `src/`.

## Use with coding agents

Start with [the compact index](https://bento-rs.dev/llms.txt), then fetch just the linked Markdown article for the task. For example, the [module guide](https://bento-rs.dev/guides/add-a-module/) is also available as [Markdown](https://bento-rs.dev/guides/add-a-module.md). Every article advertises both its alternate Markdown file and the index in its HTML.

| Path | Contents |
| --- | --- |
| `/ai/` | Copyable task prompts and repository instructions |
| `/llms.txt` | Task index with absolute Markdown links |
| `/llms-full.txt` | Every article in one text file |
| `/openapi.json` | Original OpenAPI contract |
| `/schema.graphql` | Original GraphQL SDL |
| `/sitemap.xml` | Public HTML routes |

## Deploy on Cloudflare

[Workers Static Assets](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/) serves static requests for free. The site uses no Worker script, database, paid search, or model calls. Local builds also avoid hosted build minutes. Domain registration is separate.

[wrangler.jsonc](wrangler.jsonc) serves `dist/` at the [custom domain](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/) `bento-rs.dev`. Review any existing DNS record at the apex before publishing. Run the following from an account that owns the zone. The dry run checks packaging locally. The last command publishes the site and binds the domain.

```sh
npm test
npx wrangler deploy --dry-run
npx wrangler login
npm run deploy
```

### Publish from the framework repository

The [Publish documentation workflow](https://github.com/nilesuan/bento-rs/actions/workflows/docs-site.yml) runs on pushes to `nilesuan/bento-rs`’s `main` branch. It can also be started from the Actions tab on `main` to retry a deployment. The workflow pins the website source from this repository by its full Git commit. Update `SITE_COMMIT` in the upstream workflow to adopt site design or build-tool changes. Content comes from the triggering Rust commit on every build.

The job uses Node 24, `npm ci`, `npm run build:docs` and `npm run deploy:built`. `BENTO_SHA` identifies the triggering commit. Before upload and again before deployment, `scripts/publish.mjs` compares the built AI index, the imported revision, the push and GitHub’s current `main`. An outdated job stops. The job uploads a uniquely tagged Worker version and deploys that version without publishing triggers or changing custom domains. The previous deployment stays live if validation fails.

The `bento-rs.dev` GitHub environment permits deployments from `main` only. Its `CLOUDFLARE_ACCOUNT_ID` variable and `CLOUDFLARE_API_TOKEN` secret are available to the deploy step. Use a [Worker-scoped token](https://developers.cloudflare.com/workers/authorization/) for `bento-rs-site` only. The custom domains and the separate redirect are already provisioned. No secret goes into the site, the repository or a pull request.

To reproduce the GitHub banners from the site's artwork and fonts, run `npm run banners` with Playwright Chromium installed. The resulting PNGs in `banners/` go in Bento's `docs/assets/`.

### Redirect bento-rs.com

The separate [`bento-rs-redirect` deployment](redirect/wrangler.jsonc) serves only `bento-rs.com`. Its [static redirect rule](redirect/public/_redirects) sends every path to the same path on `https://bento-rs.dev` with HTTP 301 and retains the query string. Both deployments use static assets only.

Cloudflare [matches static redirect rules by path](https://developers.cloudflare.com/workers/static-assets/redirects/). Keeping the catch-all rule on the separate hostname prevents a redirect loop on the main site. Routine documentation releases only need `npm run deploy`.

To update the redirect, deploy its own configuration and check the response.

```sh
npm run deploy:redirect
curl -IL 'https://bento-rs.com/guides/add-a-module/?ref=docs'
```

Expect one 301 to `https://bento-rs.dev/guides/add-a-module/?ref=docs` followed by a 200.
