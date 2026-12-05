# Personal website: common tasks.

# Claude Code profile used by `just translate` (same as the `gr-claude` alias).
# Override for one run with: CLAUDE_CONFIG_DIR=~/.config/claude/other just translate
export CLAUDE_CONFIG_DIR := env("CLAUDE_CONFIG_DIR", home_directory() / ".config/claude/geoffrey")
# The Claude Code binary itself (a plain `claude` on PATH may be a guard wrapper).
claude_bin := env("CLAUDE_BIN", "/opt/homebrew/bin/claude")

# Show the available commands
default:
    @just --list --unsorted

# Run the local development server, drafts and future posts included (http://localhost:1313)
serve:
    hugo server --buildDrafts --buildFuture --disableFastRender --navigateToChanged

# Translate missing or outdated pages and UI strings into French and Spanish with Claude Code (--check: only report, fail if anything is missing)
translate *flags:
    #!/usr/bin/env bash
    set -euo pipefail
    check=false
    for flag in {{ flags }}; do
        case "$flag" in
            --check) check=true ;;
            *) echo "Unknown option: $flag (supported: --check)" >&2; exit 2 ;;
        esac
    done
    if report="$(python3 scripts/translation_status.py)"; then
        echo "✓ Everything is translated."
        exit 0
    fi
    echo "$report"
    if $check; then
        echo "✗ Translations are missing or outdated. Run: just translate" >&2
        exit 1
    fi
    echo "→ Asking Claude Code to translate…"
    "{{ claude_bin }}" --print "$(cat scripts/translate.md)"$'\n\n'"$report" \
        --permission-mode acceptEdits \
        --allowedTools "Read" "Write" "Edit" "Glob" "Grep" \
            "Bash(python3 scripts/translation_status.py)" "Bash(hugo --buildDrafts --destination *)"
    echo
    if report="$(python3 scripts/translation_status.py)"; then
        echo "✓ All translations are up to date. Review them with: just serve"
    else
        echo "✗ Some items are still not translated:"
        echo "$report"
        exit 1
    fi

# Publish to production: checks translations, then pushes main (GitHub Actions builds and deploys to GitHub Pages)
publish: (translate "--check")
    #!/usr/bin/env bash
    set -euo pipefail
    if [ "$(git branch --show-current)" != "main" ]; then
        echo "✗ Switch to the main branch to publish." >&2; exit 1
    fi
    if [ -n "$(git status --porcelain)" ]; then
        echo "✗ Commit or stash your changes first:" >&2; git status --short >&2; exit 1
    fi
    git fetch --quiet origin main
    if [ "$(git rev-list --count origin/main..main)" = "0" ]; then
        echo "✓ Nothing new to publish: GitHub already has the latest commit."; exit 0
    fi
    hugo --gc --minify --destination "${TMPDIR:-/tmp}/site-publish-check" --quiet
    echo "✓ Site builds. Pushing to GitHub…"
    git push origin main
    echo "✓ Pushed. Follow the deployment with: gh run watch"
