Bento exposes REST and GraphQL from one Rust binary. They share use cases, permission checks, and camelCase field names. Both examples below place the same order. Run one of them with the access token from [your first request](/docs/first-request/).

## REST

Send JSON to `/api/v1` and include the bearer token for authenticated requests. See the [order endpoints](/api/orders/) for inputs and response types.

```sh
curl -i http://localhost:8080/api/v1/orders \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"totalCents":4200}'
```

Expect `201 Created`. A REST error usually includes a stable `code` in the problem details. The OAuth token endpoint uses its own error format.

## GraphQL

Send a JSON body containing `query` and any `variables` to `POST /graphql`. For local exploration, open [GraphiQL](http://localhost:8080/graphql) and add your bearer token under Headers. Use a local test account because GraphiQL can retain headers in history.

```graphql
mutation {
  placeOrder(input: { totalCents: 4200 }) {
    id
    totalCents
    status
  }
}
```

GraphQL exposes [queries](/api/queries/), [mutations](/api/mutations/) and [types](/api/types/). File uploads use [REST](/api/files/).

## Contracts

Read the [OpenAPI document](/openapi.json) or [GraphQL schema](/schema.graphql) directly to generate a client. The files on this site describe the pinned Bento revision. For a customized project, use the snapshots in your own `server/` directory.

See [error handling](/docs/errors/) and [the HTTP surface](/docs/http/) for shared behavior, pagination and the built-in policies.
