---
title: 'Presentamos zprov: un solo archivo YAML para aprovisionar equipos con macOS, Linux y Windows'
date: 2026-12-07T06:00:00-06:00
draft: false
ai_assisted: true
description: 'Un aprovisionador de un solo binario escrito en Zig. Configura macOS, Linux y Windows desde un archivo YAML, muestra un plan antes y sirve para sandboxes.'
source_hash: 5412f141f36b
machine_translated: true
---

Configurar una computadora nueva siempre termina igual: un README lleno de comandos para copiar y
pegar, un repo de dotfiles que solo funciona en la laptop donde lo escribiste y algunos pasos que
olvidas cada vez. Hoy te presento [**zprov**](https://github.com/GRoguelon/zprov), una pequeña
herramienta que creé para que todo eso sea aburrido y predecible.

## Qué hace zprov

zprov aprovisiona un equipo con macOS, Linux o Windows a partir de **un solo archivo YAML**. Tú
describes el estado final (paquetes instalados, archivos en su lugar, comandos ejecutados, servicios
habilitados) y zprov se encarga de que el equipo coincida con él.

Tres ideas lo guían:

- **Primero el plan.** Antes de tocar cualquier cosa, zprov muestra lo que va a hacer, con diffs de los
  archivos, y pide confirmación. Sin sorpresas.
- **Idempotente.** Cada paso revisa el estado actual del equipo y solo cambia lo que no está
  sincronizado. Ejecutar el mismo archivo dos veces no cambia nada la segunda vez.
- **Un solo binario.** zprov es un único ejecutable, enlazado estáticamente en Linux. No hay que
  instalar antes Python, Ruby ni ningún agente, algo que importa en un equipo recién formateado que
  todavía no tiene nada.

## Primeros pasos

Descarga el archivo comprimido para tu plataforma (macOS en Apple silicon, Linux o Windows, en x86_64 o
arm64) desde la [página de releases](https://github.com/GRoguelon/zprov/releases), verifícalo con
`SHA256SUMS` y pon el binario `zprov` en tu `PATH`. En WSL, usa el archivo de Linux.

Después escribe un `~/.zprov.yaml` (zprov también busca `./zprov.yaml` y `~/.config/zprov/zprov.yaml`,
o acepta cualquier ruta con `-f`):

```yaml
vars:
  email: ada@example.com

actions:
  - install: [git, curl, jq]

  - file: ~/.gitconfig
    template: true
    content: |
      [user]
        email = {{ vars.email }}

  - run: curl -fsSL https://mise.run | sh
    creates: ~/.local/bin/mise
```

Y ejecútalo:

```sh
zprov validate   # check the file
zprov plan       # show what would change
zprov apply      # apply it, after confirmation
```

El plan se entiende de un vistazo: `✓` sincronizado, `+` se creará, `~` cambiará, `○` omitido. La
condición `creates:` en la última acción significa que el instalador solo se ejecuta si mise todavía no
está instalado.

## Un solo archivo para todos los sistemas operativos

Esta es la parte que más me importa. Los entornos de desarrollo rara vez son todos iguales: una MacBook
para el trabajo diario, servidores Linux, contenedores con Debian o Fedora, una PC con Windows y WSL.
Quería **un solo** archivo que describiera mi entorno, con las diferencias entre plataformas escritas
junto a cada paso en lugar de en scripts separados.

zprov habla las herramientas nativas de cada sistema: Homebrew y casks en macOS, apt, dnf y pacman en
Linux, winget o Chocolatey en Windows. Los servicios pasan por launchd, systemd o los servicios de
Windows, y en Windows los comandos se ejecutan en PowerShell de forma predeterminada.

Los paquetes pueden tener un nombre distinto según la plataforma y el gestor de paquetes:

```yaml
- name: Container runtime
  install:
    macos.brew: podman
    linux.apt: podman
    linux.dnf: podman
    default: ~          # nothing elsewhere
```

Los pasos que solo tienen sentido en un sistema se marcan con `platforms`:

```yaml
- install:
    macos.cask: ghostty
  platforms: [macos]

- run: [defaults, write, com.apple.dock, autohide, -bool, "true"]
  platforms: [macos]
  run_if: test "$(defaults read com.apple.dock autohide)" != 1

- service:
    linux.systemd: podman.socket
  platforms: [linux]
```

Para reglas más finas, `when` acepta una condición sobre datos del equipo:

```yaml
- install: [awscli, terraform]
  when: facts.arch == "arm64" or facts.os == "linux"
```

Gana el selector más específico (`linux.ubuntu` antes que `linux.apt`, antes que `linux`, antes que
`default`). WSL cuenta como Linux, con sus propios selectores `wsl`, `wsl.apt` y `wsl.ubuntu` para los
pasos que solo tienen sentido ahí.
Y como no puedes probar todas las plataformas desde tu propia laptop, `--platform` simula otra:

```sh
zprov plan --platform linux.apt
```

Así es fácil revisar, desde una Mac, lo que haría el archivo en un equipo con Ubuntu.

## Ideal para entornos desechables y sandboxes de agentes

Los agentes de programación con IA funcionan mejor en entornos aislados y desechables: un contenedor o
una VM nueva por tarea, con las herramientas correctas instaladas y nada más. Estos sandboxes se crean
y se destruyen todo el tiempo, así que su configuración tiene que ser rápida, repetible y totalmente
automática. Justo para eso está hecho zprov:

- **Nada que preparar.** Copia un binario y un archivo YAML al sandbox, y listo. No hay runtime ni
  paquete que instalar antes.
- **No interactivo.** `zprov apply -y` se salta la confirmación, para scripts y CI.
- **Códigos de salida útiles en scripts.** `0` significa que no hay nada que cambiar, `1` un error y
  `2` que hay cambios pendientes (para `plan`) o que se aplicaron (para `apply`), con códigos distintos
  para errores de configuración y secretos faltantes. `zprov plan` también sirve para detectar
  desviaciones: "¿este sandbox sigue siendo lo que espero?"
- **Perfiles.** Un archivo puede tener varios perfiles que se extienden entre sí, por ejemplo un
  `default` mínimo y un perfil `agent` más completo con las herramientas de cada lenguaje, que se
  selecciona con `-p agent`.
- **Pensado para LLM.** El repositorio incluye un [`llms.txt`](https://github.com/GRoguelon/zprov/blob/main/llms.txt)
  que describe el formato de configuración para modelos de lenguaje. Dáselo a tu asistente de IA y podrá
  escribir un `~/.zprov.yaml` correcto por ti, o el del sandbox en el que está por trabajar.
- **Los secretos siguen siendo secretos.** Los tokens pueden venir de 1Password, Bitwarden, el llavero
  de macOS, `secret-tool` o un comando de shell, y se ocultan en la salida:

```yaml
- id: gh-login
  run: gh auth login --with-token
  stdin: "{{ secrets.github_token }}"
  skip_if: gh auth status
```

El mismo archivo que configura mi laptop puede configurar el sandbox donde trabaja un agente, así que
ambos tienen las mismas herramientas, y las diferencias entre plataformas se resuelven solas.

## Hecho con Zig, y con Claude Code

zprov es mi primer proyecto real en [Zig](https://ziglang.org), y la experiencia fue bastante fluida.
Zig produce binarios pequeños, rápidos y autónomos, y hace compilación cruzada de fábrica, que es
justo lo que necesita un aprovisionador: los builds de release para macOS, Linux y Windows salen de la
misma máquina.

Lo desarrollé con ayuda de [Claude Code](https://claude.com/claude-code). Zig es un lenguaje joven que
todavía cambia entre versiones, y esperaba que el asistente de IA batallara con él. En la práctica,
funcionó bien: yo mantuve el control del diseño y las decisiones, y Claude Code me ayudó con el volumen
de implementación, pruebas y documentación. También hizo mucho más rápido aprender un lenguaje nuevo,
porque podía preguntar "por qué" en cada paso, directamente en el código.

## Limitaciones, por ahora

zprov va en la versión 0.4 y es honesto sobre lo que todavía no hace: no actualiza paquetes ni fija
versiones, no maneja permisos, propietarios de archivos ni servicios por usuario en Windows, y quitar
una acción del archivo no la deshace (para eso usa `uninstall` o `delete`). El README tiene los
detalles.

## Pruébalo

zprov es open source con licencia MIT. El repositorio tiene un archivo de ejemplo completo y una
referencia completa:

- [zprov en GitHub](https://github.com/GRoguelon/zprov)
- [llms.txt](https://github.com/GRoguelon/zprov/blob/main/llms.txt), para que un LLM escriba tu configuración

Tus comentarios, issues y pull requests son bienvenidos. Y si estás configurando sandboxes para
agentes de IA, me encantaría saber cómo lo haces.
