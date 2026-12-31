Create an account over REST, place an order and read it back with GraphQL. Use the server from the [quickstart](/docs/) and a shell with [jq](https://jqlang.org/) installed.

## Create an account

This example keeps the access token in your shell. Run the following blocks in the same terminal and use a fresh test address if you have run this before.

```sh
SESSION=$(curl -fsS http://localhost:8080/api/v1/auth/sign-up \
  -H 'Content-Type: application/json' \
  -d '{"email":"ada@example.com","name":"Ada","password":"correct horse battery staple"}')
TOKEN=$(printf '%s' "$SESSION" | jq -er '.accessToken')
```

A successful sign-up returns `201 Created` and a [session](/api/schemas/#sessiondto). Open [Mailpit](http://localhost:8025) to see the verification email. The link in that email is for your frontend.

If the address already exists, use [sign-in](/api/auth/#post-apiv1authsign-in) with the email and password to get a new session.

## Place an order

The server gets the customer ID from the token. You only supply the total in cents.

```sh
curl -fsS http://localhost:8080/api/v1/orders \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"totalCents":4200}' | jq '{totalCents, status}'
```

Expect a new order with these fields.

```json
{
  "totalCents": 4200,
  "status": "PLACED"
}
```

## Read it over GraphQL

The `orders` field returns a connection. Select `nodes` for the records and `pageInfo` for the next cursor.

```sh
curl -fsS http://localhost:8080/graphql \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"query":"{ orders(first: 1) { nodes { totalCents status } pageInfo { endCursor hasNextPage } } }"}'
```

You should see the same total under `data.orders.nodes`. Check the `errors` array too. GraphQL can return an error in a successful HTTP response.

## Follow the code

Start in `modules/orders/api`. REST handlers and GraphQL resolvers call the same application layer. The use case checks the caller's permissions, and the repository stores the order in its own schema. See [how dependencies work](/docs/layers/) or [add a use case](/guides/add-a-use-case/).

When you finish, remove the sample session from the shell.

```sh
unset SESSION TOKEN
```
