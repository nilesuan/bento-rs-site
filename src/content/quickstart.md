Run Bento locally, check that PostgreSQL is ready, then call the same API over REST and GraphQL.

## Before you start

Install [Rust](https://rustup.rs/) **{{rustVersion}} or later**, [Docker with Compose](https://docs.docker.com/compose/install/), Git and OpenSSL. The commands use a POSIX shell. If you only want to run the tests, Rust and the build tools are enough.

## 1. Get the code

To explore the example API, clone Bento and follow the steps below. To build your own API, [start a new project](/guides/new-project/) with `cargo bento new`.

```sh
git clone https://github.com/nilesuan/bento-rs.git
cd bento-rs
```

## 2. Set up the environment

Run this once in a fresh checkout. The example enables GraphQL and file uploads for local development. Generate separate keys for signing access tokens and encrypting stored data. Keep `.env` out of version control and keep the encryption key for as long as you use this database.

```sh
cp .env.example .env
echo "AUTH_JWT_SECRET=$(openssl rand -base64 48)" >> .env
echo "APP_ENCRYPTION_KEY=$(openssl rand -base64 48)" >> .env
```

## 3. Start the server

```sh
docker compose up -d
cargo run -p server
```

Compose starts PostgreSQL and the local services. Cargo builds the `bento` binary. On startup, Bento applies migrations, starts the workers and listens on `127.0.0.1:8080`. The first build takes longer while Cargo compiles dependencies.

## 4. Check readiness

Leave the server running. In a second terminal, run the following command.

```sh
curl -i http://localhost:8080/health/ready
```

Look for **HTTP 200**. If the connection fails, check the server output and run `docker compose ps` from the project directory. If a required port is busy, check the ports in `docker-compose.yml` and [your environment variables](/docs/configuration/).

| Local service | What to try |
| --- | --- |
| [GraphiQL](http://localhost:8080/graphql) | Explore the GraphQL schema and run a query |
| [OpenAPI](http://localhost:8080/api/openapi.json) | Inspect the REST operations |
| [Mailpit](http://localhost:8025) | Read the verification email after sign-up |

## Start your own project

Install the CLI from the latest release and create a project that uses Bento as a dependency.

```sh
cargo install --locked --git https://github.com/nilesuan/bento-rs --tag {{release}} cargo-bento
cargo bento new my-api
cd my-api
```

See [Start a new project](/guides/new-project/) for project options and [the upgrade guide](/docs/upgrade/) for later releases.

## Next steps

- [Make your first request](/docs/first-request/) to create an account and place an order.
- [Add a module](/guides/add-a-module/) to build on the example.
- [Give a coding agent a task](/ai/) with the relevant guide and project rules.

To stop the server, press **Ctrl+C** in the server terminal and run `docker compose down`. The database volume persists between runs.
