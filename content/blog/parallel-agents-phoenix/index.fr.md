---
title: 'Faire tourner plusieurs agents IA en parallèle sur un même projet Phoenix'
date: 2026-12-09T06:00:00-06:00
draft: false
ai_assisted: true
description: 'Quelques petits changements pour que plusieurs agents travaillent en même temps sur une app Elixir/Phoenix : un port libre par serveur, une base par agent.'
source_hash: 430a25012182
machine_translated: true
---

Faire tourner un agent de code sur un projet, c'est utile. En faire tourner trois ou quatre en même
temps, chacun sur sa propre tâche, c'est là que l'on devient vraiment productif. Mais un projet Phoenix
tout neuf n'est pas prêt pour ça. Le premier agent lance `mix phx.server` sur le port 4000, et le
deuxième échoue avec `eaddrinuse`. Deux agents lancent `mix test` sur la même base de données, et l'un
d'eux exécute `mix ecto.reset` en plein milieu de la suite de tests de l'autre.

Rien de tout cela n'est difficile à corriger. Voici les changements que j'apporte à mes projets Phoenix
pour que plusieurs agents puissent lancer des serveurs et exécuter des tests côte à côte, sans se marcher
sur les pieds.

## Une copie de travail par agent

Avant de toucher au code : donnez à chaque agent sa propre copie du dépôt, avec les
[worktrees git](https://git-scm.com/docs/git-worktree). Claude Code le fait pour vous avec
`claude --worktree`, et la plupart des autres agents proposent quelque chose d'équivalent.

Avec un worktree, chaque agent dispose de ses propres répertoires `_build` et `deps`, si bien que deux
agents ne compilent jamais au même endroit au même moment. Le prix à payer : une compilation complète la
première fois dans chaque worktree. Ensuite, tout ce qui suit concerne les ressources qu'un worktree
*n'isole pas* : les ports réseau et les bases de données.

## Un port libre pour chaque serveur

En `dev`, l'endpoint écoute sur le port 4000, ou sur `PORT` s'il est défini. Vous pourriez demander à
chaque agent de choisir un `PORT` différent, mais les agents ne savent pas quels ports utilisent les
autres, et ils oublient. Il est plus simple de laisser l'application trouver elle-même un port libre
avant de démarrer l'endpoint.

D'abord, activez ce comportement uniquement là où il a du sens, dans `config/dev.exs` et
`config/test.exs` :

```elixir
config :my_app, find_free_port: true
```

La production garde son port fixe : là-bas, un port occupé est un vrai problème, et l'application doit
échouer bruyamment plutôt que de passer discrètement à un autre port.

Ensuite, dans `lib/my_app/application.ex`, vérifiez le port configuré avant le démarrage de l'arbre de
supervision, et passez au suivant tant qu'il est pris :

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

L'endpoint lit sa configuration au démarrage, donc mettre à jour l'environnement de l'application juste
avant suffit. Quelques détails comptent :

- **Vérifiez la même IP que celle sur laquelle l'endpoint écoute.** Le `dev.exs` par défaut de Phoenix
  écoute sur `127.0.0.1` ; la vérification utilise l'`ip` de la configuration, donc les deux concordent.
- **Un `PORT` explicite fonctionne toujours.** Il devient le point de départ de la recherche à la place
  de 4000.
- **L'agent découvre le port dans les logs.** Phoenix affiche déjà `Running MyAppWeb.Endpoint with
  Bandit 1.x at 127.0.0.1:4001 (http)`, et la ligne de log supplémentaire rend le changement évident.
- **Si vous définissez `url: [port: ...]`** dans la configuration de l'endpoint, mettez-le aussi à jour,
  sinon les URL générées pointeront vers le mauvais serveur.

En `test`, Phoenix ne démarre pas le serveur par défaut (`server: false`), donc ce mécanisme n'entre en
jeu que si vous lancez des tests navigateur avec Wallaby ou Playwright, qui définissent `server: true`.
C'est précisément là que vous en avez besoin.

### La situation de concurrence

Il existe une petite fenêtre entre le moment où la vérification ferme sa socket et celui où l'endpoint
ouvre la sienne. Si deux agents démarrent leur serveur exactement au même instant, tous deux peuvent voir
le port 4001 comme libre, et l'un d'eux échoue avec `eaddrinuse`. C'est peu probable, et la solution est
triviale : relancer. Je n'ajoute pas de verrou pour ça ; je préviens plutôt les agents, dans `CLAUDE.md`
(ou `AGENTS.md`, ou n'importe quel fichier que lit votre agent) :

```markdown
## Running the server

- Start the server with `mix phx.server`. If port 4000 is busy, the app picks the next free port:
  read the actual URL in the "Running MyAppWeb.Endpoint ... at ..." log line.
- If it fails with `eaddrinuse`, another agent grabbed the same port at the same moment. Just start it
  again.
- Only stop the server you started yourself. Never kill processes by port or by name
  (`lsof -ti:4000 | xargs kill`, `pkill beam`): they may belong to another agent.
```

La dernière règle compte plus qu'il n'y paraît. Quand un agent voit un port occupé, son premier réflexe
est souvent de le libérer, ce qui tue le serveur qu'utilise un autre agent.

## Une base de données pour chaque agent

Les ports, c'est facile. C'est sur la base de données que les agents en parallèle entrent vraiment en
collision :

- Un agent lance `mix ecto.reset` ou `mix ecto.rollback` pendant qu'un autre exécute ses tests ou
  utilise son serveur de dev.
- Deux branches ont des migrations différentes, et chaque agent migre la base partagée selon sa propre
  forme.
- Les jobs en arrière-plan (avec Oban, par exemple) du serveur de dev d'un agent récupèrent des jobs
  insérés par un autre.

Le sandbox SQL d'Ecto isole les tests *au sein* d'une même exécution de `mix test`, mais pas deux
exécutions lancées par des agents différents, et il ne fait rien pour `dev`. La solution consiste à donner
à chaque agent ses propres bases de données, avec un suffixe lu depuis une variable d'environnement.

Si vos `config/dev.exs` et `config/test.exs` définissent directement le nom de la base, ajoutez-y le
suffixe :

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

Phoenix fait déjà la même chose en `test` avec `MIX_TEST_PARTITION`, pour les exécutions de tests
partitionnées en CI ; le suffixe ajoute simplement un niveau de plus.

Si vous configurez aussi le repo avec une `DATABASE_URL` en `dev` et en `test`, ajoutez le suffixe au
chemin de l'URL, pas à la fin de la chaîne, afin que les paramètres de requête comme `?sslmode=disable`
restent intacts :

```elixir
suffix = System.get_env("DATABASE_SUFFIX", "")
uri = URI.parse(System.get_env("DATABASE_URL", "ecto://postgres:postgres@localhost/my_app_dev"))

config :my_app, MyApp.Repo, url: URI.to_string(%{uri | path: uri.path <> suffix})
```

Laissez la production en dehors de tout ça : `config/runtime.exs` lit `DATABASE_URL` telle quelle en
`prod`, et une variable `DATABASE_SUFFIX` égarée sur un serveur ne doit jamais changer la base à laquelle
il se connecte.

Chaque agent travaille alors avec `DATABASE_SUFFIX=_agent1`, `_agent2`, et ainsi de suite. Tenez-vous-en
aux lettres minuscules, aux chiffres et aux underscores, et gardez un nom court : PostgreSQL limite les
noms de bases à 63 caractères.

### Définir le suffixe une fois par worktree

Vous ne voulez pas devoir penser à préfixer chaque commande. Définissez la variable une fois par
worktree, dans un fichier qui n'est pas commité :

- avec [mise](https://mise.jdx.dev), dans un `mise.local.toml` :

  ```toml
  [env]
  DATABASE_SUFFIX = "_agent1"
  ```

- avec [direnv](https://direnv.net), dans un `.envrc` : `export DATABASE_SUFFIX=_agent1`.

Ou dérivez-le du chemin du worktree, pour n'avoir rien à définir du tout. Quelque chose comme ceci en
haut de `dev.exs` et `test.exs`, puis utilisez `suffix` à la place de `System.get_env("DATABASE_SUFFIX")` :

```elixir
suffix = System.get_env("DATABASE_SUFFIX") || "_#{:erlang.phash2(File.cwd!())}"
```

[`:erlang.phash2/1`](https://www.erlang.org/doc/apps/erts/erlang.html#phash2/1) transforme le chemin
complet en un nombre stable, comme `_48213907`. Cela donne toujours un nom de base valide et court, quels
que soient les caractères du chemin, et deux worktrees portant le même nom de répertoire à des endroits
différents obtiennent quand même des bases différentes. La copie de travail principale reçoit elle aussi
un suffixe, ce qui ne pose aucun problème : c'est juste une base de plus.

Un nouveau worktree démarre sans base de données. En `test`, rien ne change : l'alias `test` par défaut
exécute déjà `ecto.create` et `ecto.migrate` avant les tests. En `dev`, l'agent doit lancer
`mix ecto.setup` une fois, alors précisez-le dans `CLAUDE.md` :

```markdown
## Database

- Each worktree has its own databases, named with `DATABASE_SUFFIX`. In a new worktree, run
  `mix ecto.setup` before starting the server.
- `mix ecto.reset` and `mix ecto.drop` only touch this worktree's databases. Never connect to or drop
  another database.
```

Quand vous supprimez un worktree, supprimez aussi ses bases de données, sinon elles s'accumulent :

```sh
DATABASE_SUFFIX=_agent1 mix ecto.drop
DATABASE_SUFFIX=_agent1 MIX_ENV=test mix ecto.drop
```

Avec un suffixe dérivé du chemin, lancez `mix ecto.drop` et `MIX_ENV=test mix ecto.drop` depuis le
worktree, avant de le supprimer.

## Autres sources de collision

Les ports et les bases de données sont les deux plus gros points, mais la même idée s'applique à tout ce
qui est partagé sur la machine :

- **Les noms de nœuds.** `iex --sname my_app -S mix phx.server` échoue pour le deuxième agent, parce que
  le nom de nœud est déjà pris. N'utilisez pas de nom fixe, ou ajoutez-y le suffixe.
- **Les ports codés en dur dans les tests.** Un test qui démarre un faux serveur sur le port 4002 échoue
  dès que deux agents l'exécutent. Utilisez le port `0` et laissez le système en choisir un, comme le fait
  [Bypass](https://hex.pm/packages/bypass).
- **Les fichiers hors du worktree.** Des uploads écrits dans un chemin absolu fixe, un répertoire
  `/tmp/my_app` partagé, un fichier SQLite dans votre répertoire personnel : gardez-les dans le projet, ou
  ajoutez le suffixe.
- **Les autres services partagés.** Une instance Redis, un bucket S3 dans un MinIO local, un intercepteur
  d'e-mails : utilisez un préfixe de clé, un nom de bucket ou un index de base par agent, à partir du même
  `DATABASE_SUFFIX` (ou d'un `AGENT_ID` plus général).

## En résumé

Aucun de ces changements n'affecte la production, et ils restent discrets quand vous travaillez seul : le
port reste 4000 quand il est libre, et la base ne reçoit un suffixe que si vous en demandez un. Mais ils
transforment un projet qui supporte un seul agent en un projet qui en supporte autant que votre machine
peut en encaisser, avec une courte section dans `CLAUDE.md` pour expliquer les règles.

Si vous avez trouvé d'autres sources de collision quand vous faites tourner des agents en parallèle, je
serais ravi d'en entendre parler.
