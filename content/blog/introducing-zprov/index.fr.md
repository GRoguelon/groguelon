---
title: 'zprov : un seul fichier YAML pour provisionner des machines macOS, Linux et Windows'
date: 2026-12-07T06:00:00-06:00
draft: false
ai_assisted: true
description: 'Un provisionneur en un seul binaire, écrit en Zig. Il configure macOS, Linux et Windows depuis un fichier YAML, montre un plan avant d''agir. Idéal en sandbox.'
source_hash: 5412f141f36b
machine_translated: true
---

Configurer une nouvelle machine se termine toujours de la même façon : un README rempli de commandes à
copier-coller, un dépôt de dotfiles qui ne fonctionne que sur l'ordinateur où vous l'avez écrit, et
quelques étapes que vous oubliez à chaque fois. Aujourd'hui, je vous présente
[**zprov**](https://github.com/GRoguelon/zprov), un petit outil que j'ai créé pour rendre tout cela
ennuyeux et prévisible.

## Ce que fait zprov

zprov provisionne une machine macOS, Linux ou Windows à partir d'**un seul fichier YAML**. Vous décrivez
l'état final (paquets installés, fichiers en place, commandes exécutées, services activés) et zprov
fait en sorte que la machine y corresponde.

Trois idées le guident :

- **Le plan d'abord.** Avant de toucher à quoi que ce soit, zprov montre ce qu'il va faire, avec les
  diffs des fichiers, et demande confirmation. Pas de mauvaise surprise.
- **Idempotent.** Chaque étape vérifie l'état actuel de la machine et ne modifie que ce qui n'est pas
  synchronisé. Exécuter deux fois le même fichier ne change rien la seconde fois.
- **Un seul binaire.** zprov est un exécutable unique, lié statiquement sous Linux. Pas de Python, de
  Ruby ni d'agent à installer au préalable, ce qui compte sur une machine neuve où il n'y a encore rien.

## Pour commencer

Téléchargez l'archive correspondant à votre plateforme (macOS sur Apple silicon, Linux ou Windows, en
x86_64 ou arm64) depuis la [page des releases](https://github.com/GRoguelon/zprov/releases), vérifiez-la
avec `SHA256SUMS` et placez le binaire `zprov` dans votre `PATH`. Sous WSL, utilisez l'archive Linux.

Écrivez ensuite un fichier `~/.zprov.yaml` (zprov cherche aussi `./zprov.yaml` et
`~/.config/zprov/zprov.yaml`, ou accepte n'importe quel chemin avec `-f`) :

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

Puis lancez-le :

```sh
zprov validate   # check the file
zprov plan       # show what would change
zprov apply      # apply it, after confirmation
```

Le plan se lit d'un coup d'œil : `✓` synchronisé, `+` sera créé, `~` sera modifié, `○` ignoré. La
garde `creates:` sur la dernière action signifie que l'installateur ne s'exécute que si mise n'est pas
encore présent.

## Un seul fichier pour tous les systèmes d'exploitation

C'est la partie qui me tient le plus à cœur. Les environnements de développement sont rarement tous
identiques : un MacBook pour le travail quotidien, des serveurs Linux, des conteneurs sous Debian ou
Fedora, un PC Windows avec WSL. Je voulais **un seul** fichier pour décrire mon environnement, avec les
différences entre plateformes écrites à côté de chaque étape plutôt que dans des scripts séparés.

zprov parle les outils natifs de chaque système : Homebrew et les casks sur macOS, apt, dnf et pacman
sur Linux, winget ou Chocolatey sur Windows. Les services passent par launchd, systemd ou les services
Windows, et les commandes sous Windows s'exécutent par défaut dans PowerShell.

Les paquets peuvent porter un nom différent selon la plateforme et le gestionnaire de paquets :

```yaml
- name: Container runtime
  install:
    macos.brew: podman
    linux.apt: podman
    linux.dnf: podman
    default: ~          # nothing elsewhere
```

Les étapes qui n'ont de sens que sur un seul système sont marquées avec `platforms` :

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

Pour des règles plus fines, `when` accepte une condition portant sur les caractéristiques de la
machine :

```yaml
- install: [awscli, terraform]
  when: facts.arch == "arm64" or facts.os == "linux"
```

Le sélecteur le plus spécifique l'emporte (`linux.ubuntu` avant `linux.apt` avant `linux` avant
`default`). WSL compte comme Linux, avec ses propres sélecteurs `wsl`, `wsl.apt` et `wsl.ubuntu` pour
les étapes qui n'ont de sens que là.
Et comme vous ne pouvez pas tester toutes les plateformes depuis votre ordinateur, `--platform` en
simule une autre :

```sh
zprov plan --platform linux.apt
```

Il devient alors facile de vérifier, depuis un Mac, ce que le fichier ferait sur une machine Ubuntu.

## Idéal pour les environnements jetables et les sandboxes d'agents

Les agents de programmation IA fonctionnent mieux dans des environnements isolés et jetables : un
conteneur ou une VM neuve par tâche, avec les bons outils installés et rien d'autre. Ces sandboxes sont
créées et détruites en permanence, leur configuration doit donc être rapide, reproductible et
entièrement automatique. C'est précisément ce pour quoi zprov a été conçu :

- **Rien à amorcer.** Copiez un binaire et un fichier YAML dans la sandbox, et c'est terminé. Aucun
  runtime ni paquet à installer au préalable.
- **Non interactif.** `zprov apply -y` saute la confirmation, pour les scripts et la CI.
- **Des codes de sortie exploitables.** `0` signifie qu'il n'y a rien à changer, `1` un échec, et `2`
  que des changements sont en attente (pour `plan`) ou ont été appliqués (pour `apply`), avec des codes
  distincts pour les erreurs de configuration et les secrets manquants. `zprov plan` sert aussi à
  détecter les dérives : « cette sandbox est-elle toujours conforme à ce que j'attends ? »
- **Des profils.** Un fichier peut contenir plusieurs profils qui s'étendent les uns les autres, par
  exemple un profil `default` minimal et un profil `agent` plus complet avec les chaînes d'outils des
  langages, sélectionné avec `-p agent`.
- **Pensé pour les LLM.** Le dépôt fournit un [`llms.txt`](https://github.com/GRoguelon/zprov/blob/main/llms.txt)
  qui décrit le format de configuration à l'intention des modèles de langage. Donnez-le à votre
  assistant IA et il pourra écrire pour vous un `~/.zprov.yaml` correct, ou celui de la sandbox dans
  laquelle il s'apprête à travailler.
- **Les secrets restent secrets.** Les jetons peuvent provenir de 1Password, Bitwarden, du trousseau
  macOS, de `secret-tool` ou d'une commande shell, et sont masqués dans la sortie :

```yaml
- id: gh-login
  run: gh auth login --with-token
  stdin: "{{ secrets.github_token }}"
  skip_if: gh auth status
```

Le même fichier qui configure mon ordinateur peut configurer la sandbox dans laquelle travaille un
agent : les deux disposent ainsi des mêmes outils, et les différences entre plateformes sont gérées
pour moi.

## Construit avec Zig, et avec Claude Code

zprov est mon premier vrai projet en [Zig](https://ziglang.org), et l'expérience s'est plutôt bien
passée. Zig produit des binaires petits, rapides et autonomes, et fait de la compilation croisée sans
configuration, ce qui est exactement ce dont un provisionneur a besoin : les builds de release pour
macOS, Linux et Windows sortent de la même machine.

Je l'ai développé avec l'aide de [Claude Code](https://claude.com/claude-code). Zig est un langage
jeune qui change encore d'une version à l'autre, et je m'attendais à ce que l'assistant IA ait du mal.
En pratique, cela a bien fonctionné : j'ai gardé la maîtrise de la conception et des décisions, et
Claude Code m'a aidé à absorber le volume d'implémentation, de tests et de documentation. Il a aussi
rendu l'apprentissage d'un nouveau langage beaucoup plus rapide, car je pouvais demander « pourquoi »
à chaque étape, directement dans le code.

## Limites, pour l'instant

zprov en est à la version 0.4, et il est honnête sur ce qu'il ne fait pas encore : pas de mise à jour
des paquets ni d'épinglage de version, pas de gestion des droits, des propriétaires de fichiers ou des
services par utilisateur sous Windows, et retirer une action du fichier ne l'annule pas (utilisez
`uninstall` ou `delete` pour cela). Le README détaille tout cela.

## Essayez-le

zprov est open source sous licence MIT. Le dépôt contient un fichier d'exemple complet et une
référence exhaustive :

- [zprov sur GitHub](https://github.com/GRoguelon/zprov)
- [llms.txt](https://github.com/GRoguelon/zprov/blob/main/llms.txt), pour laisser un LLM écrire votre configuration

Vos retours, issues et pull requests sont les bienvenus. Et si vous configurez des sandboxes pour des
agents IA, je serais ravi de savoir comment vous vous y prenez.
