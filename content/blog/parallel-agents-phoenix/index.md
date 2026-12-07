---
title: 'Running several AI agents in parallel on one Phoenix project'
date: 2026-12-09T06:00:00-06:00
draft: false
ai_assisted: true
description: 'A few small changes that let several coding agents work on the same Elixir/Phoenix app at once: a free port for each server and a database for each agent.'
---

Running one coding agent on a project is useful. Running three or four at the same time, each on its
own task, is where things get really productive. But a fresh Phoenix project isn't ready for that. The
first agent starts `mix phx.server` on port 4000, and the second one fails with `eaddrinuse`. Two agents
run `mix test` against the same database, and one of them runs `mix ecto.reset` in the middle of the
other's test suite.

None of this is hard to fix. Here are the changes I make to my Phoenix projects so that several agents
can start servers and run tests side by side, without stepping on each other.

## One checkout per agent

Before touching any code: give each agent its own copy of the repository, with
[git worktrees](https://git-scm.com/docs/git-worktree). Claude Code does this for you with
`claude --worktree`, and most other agents have something similar.

With a worktree, each agent gets its own `_build` and `deps` directories, so two agents never compile
into the same place at the same time. The cost is a full compilation the first time in each worktree.
After that, everything below is about the resources a worktree *doesn't* isolate: network ports and
databases.

## A free port for each server

In `dev`, the endpoint listens on port 4000, or on `PORT` if it is set. You could ask each agent to pick
a different `PORT`, but agents don't know which ports the other agents use, and they forget. It's simpler
to let the application find a free port by itself before it starts the endpoint.

First, turn the behavior on only where it makes sense, in `config/dev.exs` and `config/test.exs`:

```elixir
config :my_app, find_free_port: true
```

Production keeps its fixed port: there, a busy port is a real problem, and the app should fail loudly
rather than quietly move to another one.

Then, in `lib/my_app/application.ex`, check the configured port before the supervision tree starts, and
move to the next one while it is taken:

```elixir
defmodule MyApp.Application do
  use Application

  require Logger

  @impl true
  def start(_type, _args) do
    maybe_find_free_port()

    children = [
      MyAppWeb.Telemetry,
      MyApp.Repo,
      {Phoenix.PubSub, name: MyApp.PubSub},
      MyAppWeb.Endpoint
    ]

    Supervisor.start_link(children, strategy: :one_for_one, name: MyApp.Supervisor)
  end

  defp maybe_find_free_port do
    config = Application.get_env(:my_app, MyAppWeb.Endpoint, [])
    http = Keyword.get(config, :http, [])

    if Application.get_env(:my_app, :find_free_port, false) and http[:port] do
      ip = Keyword.get(http, :ip, {127, 0, 0, 1})
      port = find_free_port(ip, http[:port])

      if port != http[:port] do
        Logger.info("Port #{http[:port]} is busy, using #{port} instead")
      end

      new_config = Keyword.put(config, :http, Keyword.put(http, :port, port))
      Application.put_env(:my_app, MyAppWeb.Endpoint, new_config)
    end
  end

  defp find_free_port(ip, port, attempts \\ 20)

  defp find_free_port(_ip, port, 0) do
    raise "no free port found below #{port}"
  end

  defp find_free_port(ip, port, attempts) do
    family = if tuple_size(ip) == 8, do: [:inet6], else: []

    case :gen_tcp.listen(port, [ip: ip] ++ family) do
      {:ok, socket} ->
        :gen_tcp.close(socket)
        port

      {:error, :eaddrinuse} ->
        find_free_port(ip, port + 1, attempts - 1)
    end
  end
end
```

The endpoint reads its configuration when it starts, so updating the application environment just before
is enough. A few details matter:

- **Check the same IP the endpoint binds to.** The default Phoenix `dev.exs` binds to `127.0.0.1`; the
  check uses the `ip` from the config, so both agree.
- **An explicit `PORT` still works.** It becomes the starting point of the search instead of 4000.
- **The agent learns the port from the logs.** Phoenix already prints `Running MyAppWeb.Endpoint with
  Bandit 1.x at 127.0.0.1:4001 (http)`, and the extra log line makes the change obvious.
- **If you set `url: [port: ...]`** in your endpoint config, update it too, or generated URLs will point
  to the wrong server.

In `test`, Phoenix doesn't start the server by default (`server: false`), so this only kicks in if you
run browser tests with Wallaby or Playwright, which set `server: true`. That's exactly when you need it.

### The race condition

There is a small window between the moment the check closes its socket and the moment the endpoint
opens its own. If two agents start their servers at the exact same instant, both can see port 4001 as
free, and one of them fails with `eaddrinuse`. It's unlikely, and the fix is trivial: start again. I
don't add a lock for that; I tell the agents instead, in `CLAUDE.md` (or `AGENTS.md`, or whatever file
your agent reads):

```markdown
## Running the server

- Start the server with `mix phx.server`. If port 4000 is busy, the app picks the next free port:
  read the actual URL in the "Running MyAppWeb.Endpoint ... at ..." log line.
- If it fails with `eaddrinuse`, another agent grabbed the same port at the same moment. Just start it
  again.
- Only stop the server you started yourself. Never kill processes by port or by name
  (`lsof -ti:4000 | xargs kill`, `pkill beam`): they may belong to another agent.
```

The last rule matters more than it looks. When an agent sees a busy port, its first idea is often to free
it, which kills the server another agent is using.

## A database for each agent

Ports are easy. The database is where parallel agents really collide:

- One agent runs `mix ecto.reset` or `mix ecto.rollback` while another is running its tests or using its
  dev server.
- Two branches have different migrations, and each agent migrates the shared database to its own shape.
- Background jobs (with Oban, for example) from one agent's dev server pick up jobs inserted by another.

The Ecto SQL sandbox isolates tests *within* one `mix test` run, but not two runs from different
agents, and it does nothing for `dev`. The fix is to give each agent its own databases, with a suffix
read from an environment variable.

If your `config/dev.exs` and `config/test.exs` set the database name directly, append the suffix there:

```elixir
# config/dev.exs
config :my_app, MyApp.Repo,
  database: "my_app_dev#{System.get_env("DATABASE_SUFFIX")}",
  # ...

# config/test.exs
config :my_app, MyApp.Repo,
  database: "my_app_test#{System.get_env("DATABASE_SUFFIX")}#{System.get_env("MIX_TEST_PARTITION")}",
  # ...
```

Phoenix already does the same thing in `test` with `MIX_TEST_PARTITION`, for partitioned test runs in
CI; the suffix just adds one more level.

If you configure the repo with a `DATABASE_URL` in `dev` and `test` too, add the suffix to the path of
the URL, not to the end of the string, so query parameters like `?sslmode=disable` stay intact:

```elixir
suffix = System.get_env("DATABASE_SUFFIX", "")
uri = URI.parse(System.get_env("DATABASE_URL", "ecto://postgres:postgres@localhost/my_app_dev"))

config :my_app, MyApp.Repo, url: URI.to_string(%{uri | path: uri.path <> suffix})
```

Keep production out of it: `config/runtime.exs` reads `DATABASE_URL` as is in `prod`, and a stray
`DATABASE_SUFFIX` on a server should never change which database it talks to.

Each agent then works with `DATABASE_SUFFIX=_agent1`, `_agent2`, and so on. Stick to lowercase letters,
digits and underscores, and keep the name short: PostgreSQL limits database names to 63 characters.

### Setting the suffix once per worktree

You don't want to remember to prefix every command. Set the variable once per worktree, in a file that
isn't committed:

- with [mise](https://mise.jdx.dev), in a `mise.local.toml`:

  ```toml
  [env]
  DATABASE_SUFFIX = "_agent1"
  ```

- with [direnv](https://direnv.net), in an `.envrc`: `export DATABASE_SUFFIX=_agent1`.

Or derive it from the worktree's path, so there is nothing to set at all. Something like this at the top
of `dev.exs` and `test.exs`, then use `suffix` in place of `System.get_env("DATABASE_SUFFIX")`:

```elixir
suffix = System.get_env("DATABASE_SUFFIX") || "_#{:erlang.phash2(File.cwd!())}"
```

[`:erlang.phash2/1`](https://www.erlang.org/doc/apps/erts/erlang.html#phash2/1) turns the full path into
a stable number, like `_48213907`. It's always a valid and short database name, whatever characters
the path contains, and two worktrees with the same directory name in different places still get
different databases. The main checkout gets a suffix too, which is fine: it's just one more database.

A new worktree starts with no database. In `test`, nothing changes: the default `test` alias already runs
`ecto.create` and `ecto.migrate` before the tests. In `dev`, the agent has to run `mix ecto.setup` once,
so say it in `CLAUDE.md`:

```markdown
## Database

- Each worktree has its own databases, named with `DATABASE_SUFFIX`. In a new worktree, run
  `mix ecto.setup` before starting the server.
- `mix ecto.reset` and `mix ecto.drop` only touch this worktree's databases. Never connect to or drop
  another database.
```

When you remove a worktree, drop its databases too, or they pile up:

```sh
DATABASE_SUFFIX=_agent1 mix ecto.drop
DATABASE_SUFFIX=_agent1 MIX_ENV=test mix ecto.drop
```

With a suffix derived from the path, run `mix ecto.drop` and `MIX_ENV=test mix ecto.drop` from inside the
worktree, before you remove it.

## Other things that collide

Ports and databases are the big two, but the same idea applies to anything shared on the machine:

- **Node names.** `iex --sname my_app -S mix phx.server` fails for the second agent, because the node
  name is taken. Don't use a fixed name, or add the suffix to it.
- **Hardcoded ports in tests.** A test that starts a fake server on port 4002 fails as soon as two agents
  run it. Use port `0` and let the system pick one, like [Bypass](https://hex.pm/packages/bypass) does.
- **Files outside the worktree.** Uploads written to a fixed absolute path, a shared `/tmp/my_app`
  directory, a SQLite file in your home: keep them inside the project, or add the suffix.
- **Other shared services.** A Redis instance, an S3 bucket in a local MinIO, a mail catcher: use a key
  prefix, a bucket name or a database index per agent, from the same `DATABASE_SUFFIX` (or a more
  general `AGENT_ID`).

## Wrapping up

None of these changes affect production, and they stay out of the way when you work alone: the port is
still 4000 when it's free, and the database only gets a suffix when you ask for one. But they turn a
project that supports one agent into one that supports as many as your machine can handle, with a short
section in `CLAUDE.md` to explain the rules.

If you've found other things that collide when you run agents in parallel, I'd love to hear about them.
