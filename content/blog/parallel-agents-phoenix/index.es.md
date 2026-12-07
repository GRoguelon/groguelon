---
title: 'Cómo ejecutar varios agentes de IA en paralelo en un mismo proyecto Phoenix'
date: 2026-12-09T06:00:00-06:00
draft: false
ai_assisted: true
description: 'Unos pequeños cambios para que varios agentes trabajen a la vez en una app Elixir/Phoenix: un puerto libre por servidor y una base de datos por agente.'
source_hash: 430a25012182
machine_translated: true
---

Tener un agente de código trabajando en un proyecto es útil. Tener tres o cuatro al mismo tiempo, cada
uno en su propia tarea, es cuando las cosas se vuelven realmente productivas. Pero un proyecto Phoenix
recién creado no está listo para eso. El primer agente arranca `mix phx.server` en el puerto 4000 y el
segundo falla con `eaddrinuse`. Dos agentes corren `mix test` contra la misma base de datos, y uno de
ellos ejecuta `mix ecto.reset` a la mitad de la suite de pruebas del otro.

Nada de esto es difícil de resolver. Estos son los cambios que hago en mis proyectos Phoenix para que
varios agentes puedan levantar servidores y correr pruebas lado a lado, sin estorbarse entre sí.

## Una copia de trabajo por agente

Antes de tocar el código: dale a cada agente su propia copia del repositorio, con
[git worktrees](https://git-scm.com/docs/git-worktree). Claude Code lo hace por ti con
`claude --worktree`, y la mayoría de los demás agentes tienen algo parecido.

Con un worktree, cada agente tiene sus propios directorios `_build` y `deps`, así que dos agentes nunca
compilan en el mismo lugar al mismo tiempo. El costo es una compilación completa la primera vez en cada
worktree. A partir de ahí, todo lo que sigue trata de los recursos que un worktree *no* aísla: los
puertos de red y las bases de datos.

## Un puerto libre para cada servidor

En `dev`, el endpoint escucha en el puerto 4000, o en `PORT` si está definido. Podrías pedirle a cada
agente que elija un `PORT` distinto, pero los agentes no saben qué puertos usan los demás, y se les
olvida. Es más sencillo dejar que la aplicación encuentre sola un puerto libre antes de arrancar el
endpoint.

Primero, activa este comportamiento solo donde tiene sentido, en `config/dev.exs` y `config/test.exs`:

```elixir
config :my_app, find_free_port: true
```

Producción conserva su puerto fijo: ahí, un puerto ocupado es un problema real, y la app debe fallar de
forma ruidosa en lugar de pasarse discretamente a otro.

Luego, en `lib/my_app/application.ex`, revisa el puerto configurado antes de que arranque el árbol de
supervisión, y pasa al siguiente mientras esté ocupado:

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

El endpoint lee su configuración al arrancar, así que basta con actualizar el entorno de la aplicación
justo antes. Algunos detalles importan:

- **Revisa la misma IP en la que escucha el endpoint.** El `dev.exs` predeterminado de Phoenix escucha en
  `127.0.0.1`; la verificación usa la `ip` de la configuración, así que ambos coinciden.
- **Un `PORT` explícito sigue funcionando.** Se convierte en el punto de partida de la búsqueda en lugar
  de 4000.
- **El agente se entera del puerto por los logs.** Phoenix ya imprime `Running MyAppWeb.Endpoint with
  Bandit 1.x at 127.0.0.1:4001 (http)`, y la línea de log adicional hace evidente el cambio.
- **Si defines `url: [port: ...]`** en la configuración del endpoint, actualízalo también, o las URL
  generadas apuntarán al servidor equivocado.

En `test`, Phoenix no arranca el servidor por defecto (`server: false`), así que esto solo entra en juego
si corres pruebas de navegador con Wallaby o Playwright, que definen `server: true`. Justo cuando lo
necesitas.

### La condición de carrera

Hay una pequeña ventana entre el momento en que la verificación cierra su socket y el momento en que el
endpoint abre el suyo. Si dos agentes arrancan sus servidores exactamente en el mismo instante, ambos
pueden ver el puerto 4001 como libre, y uno de ellos falla con `eaddrinuse`. Es poco probable, y la
solución es trivial: volver a arrancarlo. No agrego un candado para eso; mejor se lo explico a los
agentes, en `CLAUDE.md` (o `AGENTS.md`, o el archivo que lea tu agente):

```markdown
## Running the server

- Start the server with `mix phx.server`. If port 4000 is busy, the app picks the next free port:
  read the actual URL in the "Running MyAppWeb.Endpoint ... at ..." log line.
- If it fails with `eaddrinuse`, another agent grabbed the same port at the same moment. Just start it
  again.
- Only stop the server you started yourself. Never kill processes by port or by name
  (`lsof -ti:4000 | xargs kill`, `pkill beam`): they may belong to another agent.
```

La última regla importa más de lo que parece. Cuando un agente ve un puerto ocupado, su primera idea
suele ser liberarlo, y eso mata el servidor que está usando otro agente.

## Una base de datos para cada agente

Los puertos son fáciles. La base de datos es donde los agentes en paralelo realmente chocan:

- Un agente corre `mix ecto.reset` o `mix ecto.rollback` mientras otro está corriendo sus pruebas o
  usando su servidor de desarrollo.
- Dos ramas tienen migraciones distintas, y cada agente migra la base compartida a su propia forma.
- Los jobs en segundo plano (con Oban, por ejemplo) del servidor de desarrollo de un agente toman jobs
  insertados por otro.

El sandbox SQL de Ecto aísla las pruebas *dentro* de una misma ejecución de `mix test`, pero no dos
ejecuciones de agentes distintos, y no hace nada en `dev`. La solución es darle a cada agente sus propias
bases de datos, con un sufijo leído de una variable de entorno.

Si tus `config/dev.exs` y `config/test.exs` definen el nombre de la base directamente, agrega ahí el
sufijo:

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

Phoenix ya hace lo mismo en `test` con `MIX_TEST_PARTITION`, para ejecuciones de pruebas particionadas en
CI; el sufijo solo agrega un nivel más.

Si también configuras el repo con una `DATABASE_URL` en `dev` y `test`, agrega el sufijo a la ruta de la
URL, no al final de la cadena, para que los parámetros de consulta como `?sslmode=disable` queden
intactos:

```elixir
suffix = System.get_env("DATABASE_SUFFIX", "")
uri = URI.parse(System.get_env("DATABASE_URL", "ecto://postgres:postgres@localhost/my_app_dev"))

config :my_app, MyApp.Repo, url: URI.to_string(%{uri | path: uri.path <> suffix})
```

Deja producción fuera de esto: `config/runtime.exs` lee `DATABASE_URL` tal cual en `prod`, y un
`DATABASE_SUFFIX` olvidado en un servidor nunca debería cambiar la base a la que se conecta.

Cada agente trabaja entonces con `DATABASE_SUFFIX=_agent1`, `_agent2`, y así sucesivamente. Usa solo
letras minúsculas, dígitos y guiones bajos, y mantén el nombre corto: PostgreSQL limita los nombres de
bases de datos a 63 caracteres.

### Definir el sufijo una vez por worktree

No quieres tener que acordarte de anteponer la variable a cada comando. Defínela una vez por worktree,
en un archivo que no se suba al repo:

- con [mise](https://mise.jdx.dev), en un `mise.local.toml`:

  ```toml
  [env]
  DATABASE_SUFFIX = "_agent1"
  ```

- con [direnv](https://direnv.net), en un `.envrc`: `export DATABASE_SUFFIX=_agent1`.

O derívalo de la ruta del worktree, para no tener que definir nada. Algo así al inicio de `dev.exs` y
`test.exs`, y luego usa `suffix` en lugar de `System.get_env("DATABASE_SUFFIX")`:

```elixir
suffix = System.get_env("DATABASE_SUFFIX") || "_#{:erlang.phash2(File.cwd!())}"
```

[`:erlang.phash2/1`](https://www.erlang.org/doc/apps/erts/erlang.html#phash2/1) convierte la ruta
completa en un número estable, como `_48213907`. Siempre da un nombre de base válido y corto, sin
importar los caracteres de la ruta, y dos worktrees con el mismo nombre de directorio en lugares
distintos obtienen bases diferentes. La copia de trabajo principal también recibe un sufijo, y no pasa
nada: es solo una base más.

Un worktree nuevo arranca sin base de datos. En `test`, nada cambia: el alias `test` predeterminado ya
ejecuta `ecto.create` y `ecto.migrate` antes de las pruebas. En `dev`, el agente tiene que correr
`mix ecto.setup` una vez, así que dilo en `CLAUDE.md`:

```markdown
## Database

- Each worktree has its own databases, named with `DATABASE_SUFFIX`. In a new worktree, run
  `mix ecto.setup` before starting the server.
- `mix ecto.reset` and `mix ecto.drop` only touch this worktree's databases. Never connect to or drop
  another database.
```

Cuando elimines un worktree, elimina también sus bases de datos, o se irán acumulando:

```sh
DATABASE_SUFFIX=_agent1 mix ecto.drop
DATABASE_SUFFIX=_agent1 MIX_ENV=test mix ecto.drop
```

Con un sufijo derivado de la ruta, corre `mix ecto.drop` y `MIX_ENV=test mix ecto.drop` desde dentro del
worktree, antes de eliminarlo.

## Otras cosas que chocan

Los puertos y las bases de datos son los dos grandes, pero la misma idea aplica a todo lo que se comparte
en la máquina:

- **Nombres de nodo.** `iex --sname my_app -S mix phx.server` falla para el segundo agente, porque el
  nombre del nodo ya está tomado. No uses un nombre fijo, o agrégale el sufijo.
- **Puertos fijos en las pruebas.** Una prueba que levanta un servidor falso en el puerto 4002 falla en
  cuanto dos agentes la corren. Usa el puerto `0` y deja que el sistema elija uno, como hace
  [Bypass](https://hex.pm/packages/bypass).
- **Archivos fuera del worktree.** Archivos subidos que se escriben en una ruta absoluta fija, un
  directorio `/tmp/my_app` compartido, un archivo SQLite en tu directorio personal: mantenlos dentro del
  proyecto, o agrégales el sufijo.
- **Otros servicios compartidos.** Una instancia de Redis, un bucket S3 en un MinIO local, un capturador
  de correos: usa un prefijo de llave, un nombre de bucket o un índice de base por agente, a partir del
  mismo `DATABASE_SUFFIX` (o de un `AGENT_ID` más general).

## En resumen

Ninguno de estos cambios afecta producción, y no estorban cuando trabajas solo: el puerto sigue siendo
4000 cuando está libre, y la base solo recibe un sufijo cuando lo pides. Pero convierten un proyecto que
soporta un agente en uno que soporta tantos como aguante tu máquina, con una sección corta en
`CLAUDE.md` para explicar las reglas.

Si has encontrado otras cosas que chocan cuando corres agentes en paralelo, me encantaría que me
platicaras.
