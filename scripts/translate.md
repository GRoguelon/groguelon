You are translating Geoffrey Roguelon's personal website (Hugo, in this repository).
English is the source language. Target languages:

- `fr` → **French from France (fr-FR)**. Use "vous" when addressing the reader. French typography: non-breaking space before `: ; ? !`, French quotation marks « … ».
- `es` → **Spanish from Mexico (es-MX)**. Use "tú" when addressing the reader. Prefer Mexican vocabulary and spelling (e.g. "computadora", "celular", "platicar" only where natural).

The report at the end of this prompt lists exactly what to do. Handle every item, then stop.

## Content files (missing or outdated)

1. Read the English source file in full. For an outdated translation, also read the existing translation.
2. Write the target file next to the source (`about.md` → `about.fr.md`, `blog/x/index.md` → `blog/x/index.fr.md`).
3. Front matter:
   - Keep the same format (YAML `---`), the same keys, and the same structure as the source.
   - Translate human-readable values: `title`, `description`, and every text value in nested data (hero, services, experience, skills, testimonials, contact…).
   - Copy technical values unchanged: `date`, `draft`, `layout`, URLs, file paths, numbers, `weight`, list items that are technology or product names (Elixir, PostgreSQL, LLM…).
   - Set `source_hash` to the value given in the report.
   - Set `machine_translated: true`.
   - `description` must stay under 160 characters.
   - Keep YAML comments, translated.
4. Body:
   - Translate the prose naturally, as a native professional writer would — not word for word. Keep the author's voice and tone.
   - Keep the Markdown structure identical: same headings, lists, links, and order.
   - **Never change code** inside code blocks or inline `code`. Code comments may stay in English.
   - Keep link URLs unchanged; translate link text.
   - Keep names of products, libraries, companies, and people unchanged.
5. For an outdated translation marked **human-reviewed**: keep the existing wording wherever the source did not change; only update the parts that differ. Then set `machine_translated: true` and the new `source_hash`.

## External links

A blog entry with `external_url` in its front matter is a link to someone else's article, not a page.
Keep `title` exactly as the original article's title (do not translate it), keep `external_url` and `source`
unchanged, and translate only `description` (the author's note on why it is worth reading).

## UI strings (i18n/*.toml)

Add each missing key to the listed file with a translation of the English value. Keep `{{ . }}` / `{{ .Count }}` placeholders exactly. Keep keys grouped like the English file.

## Finish

1. Run `python3 scripts/translation_status.py` — it must print nothing. Fix anything it still reports.
2. Run `hugo --buildDrafts --destination "$TMPDIR/translate-check"` — it must report no errors.
3. Reply with a short list of the files you created or updated.

Do not modify the English source files, templates, CSS, JS, or configuration.

---

# Report
