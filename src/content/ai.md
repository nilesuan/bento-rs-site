Point Codex, ChatGPT or Claude at [bento-rs.dev/llms.txt](/llms.txt) to find the right guide for a task. If your assistant cannot fetch URLs, use **Copy page** on any article and paste the Markdown into your conversation.

## Start with a task

Copy a prompt below and adapt the goal to your project. The prompts use the project rules, the matching guide and a concrete way to check the result.

## Choose how much to share

| Resource | When to use it |
| --- | --- |
| [llms.txt](/llms.txt) | Find an individual guide or reference by task |
| [llms-full.txt](/llms-full.txt) | Work offline with all the articles in one text file |
| [Project instructions](/ai/project/) | Check commands, module boundaries and the definition of done |
| [OpenAPI](/openapi.json) and [GraphQL](/schema.graphql) | Generate a client or verify a field against a schema |

Every article has a Markdown URL. Replace the trailing slash with `.md`, for example [the module guide](/guides/add-a-module.md). Each file includes the source revision.

## Check the result

Read the repository's own `AGENTS.md` and the instructions for every folder you touch. The copy in your project takes precedence when it differs from this framework. Ask for a reviewable change and a list of checks that actually ran.

```sh
cargo xtask architecture
cargo test --workspace
```

The workspace tests run without a database by default. See [testing](/docs/testing/) for integration tests and [the decision records](/docs/decisions/) for the reasoning behind the architecture.
