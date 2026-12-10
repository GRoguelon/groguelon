#!/usr/bin/env python3
"""Report what is missing or outdated in the site's translations.

The default language (English) is the source. For every source content file
(`about.md`, `blog/x/index.md`, `blog/_index.md`, ...) each other language
must have a sibling (`about.fr.md`, `blog/x/index.es.md`, ...).

A translation records the fingerprint of the source it was made from in its
front matter (`source_hash`). When the source changes, the fingerprint no
longer matches and the translation is reported as outdated.

Also checks that every UI string in i18n/<default>.toml exists in the other
languages' files.

Prints nothing and exits 0 when everything is up to date; otherwise prints a
report and exits 1. Exits 2 on an unsupported Python. `--hash FILE` prints the fingerprint of one file.
"""

import hashlib
import re
import sys

try:
    import tomllib
except ModuleNotFoundError:
    sys.stderr.write(f"translation_status.py needs Python 3.11+ (tomllib); this is {sys.version.split()[0]} at {sys.executable}.\n")
    sys.exit(2)
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CONTENT = ROOT / "content"
I18N = ROOT / "i18n"


def load_languages():
    config = tomllib.loads((ROOT / "hugo.toml").read_text(encoding="utf-8"))
    default = config.get("defaultContentLanguage", "en")
    languages = config.get("languages", {})
    targets = sorted((code for code in languages if code != default), key=lambda c: languages[c].get("weight", 0))
    locales = {code: languages[code].get("locale", code) for code in languages}
    return default, targets, locales


def fingerprint(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()[:12]


def front_matter_value(path: Path, key: str):
    text = path.read_text(encoding="utf-8")
    match = re.match(r"^(---|\+\+\+)\s*\n(.*?)\n\1\s*$", text, re.S | re.M)
    if not match:
        return None
    value = re.search(rf"^{re.escape(key)}\s*[:=]\s*['\"]?([^'\"#\n]*?)['\"]?\s*(#.*)?$", match.group(2), re.M)
    return value.group(1).strip() if value else None


def is_source(path: Path, all_codes) -> bool:
    # about.md, index.md, _index.md: no language suffix before .md
    parts = path.name.split(".")
    return len(parts) == 2 or parts[-2] not in all_codes


def main():
    default, targets, locales = load_languages()
    all_codes = set(targets) | {default}

    if len(sys.argv) == 3 and sys.argv[1] == "--hash":
        print(fingerprint(Path(sys.argv[2])))
        return 0

    missing, outdated, i18n_missing = [], [], []

    for source in sorted(CONTENT.rglob("*.md")):
        if not is_source(source, all_codes):
            continue
        current = fingerprint(source)
        for code in targets:
            target = source.with_name(f"{source.stem}.{code}.md")
            rel_source, rel_target = source.relative_to(ROOT), target.relative_to(ROOT)
            if not target.exists():
                missing.append((rel_source, rel_target, locales[code], current))
                continue
            recorded = front_matter_value(target, "source_hash")
            if recorded != current:
                reviewed = (front_matter_value(target, "machine_translated") or "").lower() == "false"
                outdated.append((rel_source, rel_target, locales[code], current, recorded, reviewed))

    default_strings = tomllib.loads((I18N / f"{default}.toml").read_text(encoding="utf-8"))
    for code in targets:
        path = I18N / f"{code}.toml"
        strings = tomllib.loads(path.read_text(encoding="utf-8")) if path.exists() else {}
        for key in default_strings:
            if key not in strings:
                i18n_missing.append((path.relative_to(ROOT), locales[code], key))

    if not (missing or outdated or i18n_missing):
        return 0

    if missing:
        print("## Missing translations")
        for source, target, locale, current in missing:
            print(f"- {target} ({locale}) from {source} — source_hash: {current}")
        print()
    if outdated:
        print("## Outdated translations (source changed since translation)")
        for source, target, locale, current, recorded, reviewed in outdated:
            note = "human-reviewed: update only what changed" if reviewed else "machine-translated"
            print(f"- {target} ({locale}) from {source} — source_hash: {current} (recorded: {recorded or 'none'}; {note})")
        print()
    if i18n_missing:
        print("## Missing UI strings")
        for path, locale, key in i18n_missing:
            print(f"- {path} ({locale}): `{key}` = {default_strings[key]!r}")
        print()
    return 1


if __name__ == "__main__":
    sys.exit(main())
