---
title: 'Introducing zprov: one YAML file to provision macOS, Linux and Windows machines'
date: 2026-12-07T06:00:00-06:00
draft: false
ai_assisted: true
description: 'A single-binary provisioner written in Zig. It sets up macOS, Linux and Windows from one YAML file, shows a plan first, and fits throwaway agent sandboxes.'
---

Setting up a new machine always ends the same way: a README full of commands to copy and paste, a
dotfiles repo that only works on the laptop you wrote it on, and a few steps you forget every time.
Today I'm introducing [**zprov**](https://github.com/GRoguelon/zprov), a small tool I built to make that
boring and predictable.

## What zprov does

zprov provisions a macOS, Linux or Windows machine from **one YAML file**. You describe the end state (packages
installed, files in place, commands run, services enabled) and zprov makes the machine match it.

Three ideas drive it:

- **Plan first.** Before touching anything, zprov shows what it will do, with diffs for files, and asks
  for confirmation. No surprises.
- **Idempotent.** Each step checks the machine's current state and only changes what is out of sync.
  Running the same file twice changes nothing the second time.
- **One binary.** zprov is a single executable, statically linked on Linux. No Python, Ruby or agent to
  install first, which matters on a fresh machine that has nothing yet.

## Getting started

Download the archive for your platform (macOS on Apple silicon, Linux or Windows, on x86_64 or arm64)
from the [releases page](https://github.com/GRoguelon/zprov/releases), check it against `SHA256SUMS`,
and put the `zprov` binary on your `PATH`. On WSL, use the Linux archive.

Then write a `~/.zprov.yaml` (zprov also looks for `./zprov.yaml` and `~/.config/zprov/zprov.yaml`, or
takes any path with `-f`):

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

And run it:

```sh
zprov validate   # check the file
zprov plan       # show what would change
zprov apply      # apply it, after confirmation
```

The plan reads at a glance: `✓` in sync, `+` will be created, `~` will change, `○` skipped. The
`creates:` guard on the last action means the installer only runs if mise isn't there yet.

## One file for every operating system

This is the part I care about most. Development environments are rarely all the same: a MacBook for
daily work, Linux servers, containers with Debian or Fedora, a Windows PC with WSL. I wanted **one** file
that describes my environment, with the platform differences written next to each step rather than in
separate scripts.

zprov speaks each system's native tools: Homebrew and casks on macOS, apt, dnf and pacman on Linux,
winget or Chocolatey on Windows. Services go through launchd, systemd or Windows services, and commands
on Windows run in PowerShell by default.

Packages can have a different name per platform and per package manager:

```yaml
- name: Container runtime
  install:
    macos.brew: podman
    linux.apt: podman
    linux.dnf: podman
    default: ~          # nothing elsewhere
```

Steps that only make sense on one system are tagged with `platforms`:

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

For finer rules, `when` takes a condition on facts about the machine:

```yaml
- install: [awscli, terraform]
  when: facts.arch == "arm64" or facts.os == "linux"
```

The most specific selector wins (`linux.ubuntu` before `linux.apt` before `linux` before `default`).
WSL counts as Linux, with its own `wsl`, `wsl.apt` and `wsl.ubuntu` selectors for steps that only make
sense there.
And because you can't test every platform from your own laptop, `--platform` simulates another one:

```sh
zprov plan --platform linux.apt
```

That makes it easy to check, from a Mac, what the file would do on an Ubuntu box.

## Ideal for throwaway environments and agent sandboxes

AI coding agents work best in isolated, disposable environments: a fresh container or VM per task, with
the right tools installed and nothing else. These sandboxes are created and destroyed all the time, so
their setup has to be fast, repeatable and fully automatic. That's exactly what zprov is built for:

- **Nothing to bootstrap.** Copy one binary and one YAML file into the sandbox, and you're done. No
  runtime or package to install first.
- **Non-interactive.** `zprov apply -y` skips the confirmation, for scripts and CI.
- **Scriptable exit codes.** `0` means nothing to change, `1` a failure, and `2` that changes are
  pending (for `plan`) or were applied (for `apply`), with distinct codes for configuration errors and
  missing secrets. `zprov plan` doubles as a drift check: "is this sandbox still what I expect?"
- **Profiles.** A file can hold several profiles that extend each other, for example a minimal `default`
  and a heavier `agent` profile with language toolchains, selected with `-p agent`.
- **LLM-friendly.** The repository ships an [`llms.txt`](https://github.com/GRoguelon/zprov/blob/main/llms.txt)
  that describes the configuration format for language models. Give it to your AI assistant and it can
  write a correct `~/.zprov.yaml` for you, or for the sandbox it's about to work in.
- **Secrets stay secret.** Tokens can come from 1Password, Bitwarden, the macOS Keychain,
  `secret-tool` or a shell command, and are masked in the output:

```yaml
- id: gh-login
  run: gh auth login --with-token
  stdin: "{{ secrets.github_token }}"
  skip_if: gh auth status
```

The same file that sets up my laptop can set up the sandbox an agent works in, so both get the same
tools, with the platform differences handled for me.

## Built with Zig, and with Claude Code

zprov is my first real project in [Zig](https://ziglang.org), and the experience was pretty smooth.
Zig produces small, fast, self-contained binaries and cross-compiles out of the box, which is exactly
what a provisioner needs: the release builds for macOS, Linux and Windows come from the same machine.

I built it with the help of [Claude Code](https://claude.com/claude-code). Zig is a young language
that still changes between versions, and I expected the AI assistant to struggle with it. In
practice, it worked well: I kept ownership of the design and the decisions, and Claude Code helped
with the volume of implementation, tests and documentation. It also made learning a new language much
faster, because I could ask "why" at every step, right in the code.

## Limits, for now

zprov is at version 0.4, and it's honest about what it doesn't do yet: no package upgrades or version
pinning, no file modes, owners or per-user services on Windows, and removing an action from the file
doesn't undo it (use `uninstall` or `delete` for that). The README lists the details.

## Try it

zprov is open source under the MIT license. The repository has a full example file and a complete
reference:

- [zprov on GitHub](https://github.com/GRoguelon/zprov)
- [llms.txt](https://github.com/GRoguelon/zprov/blob/main/llms.txt), to let an LLM write your configuration

Feedback, issues and pull requests are welcome. And if you're setting up sandboxes for AI agents, I'd
love to hear how you do it.
