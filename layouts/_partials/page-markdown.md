{{- /* Markdown rendering of one page, for LLMs. Used by page.markdown.md and llms-full.txt. */ -}}
{{- $p := . -}}
# {{ .Title }}
{{ with .Description }}
> {{ . }}
{{ end }}
- URL: {{ .Permalink }}
- Language: {{ site.Language.Locale }}
{{- if eq .Section "blog" }}
- Author: {{ site.Title }}
- Published: {{ .Date.Format "2006-01-02" }}
{{- end }}
{{ if eq .Layout "about" -}}
{{- with .Params.hero }}
## Summary

{{ .headline }}

{{ .lead }}
{{ with .availability }}
Status: {{ . }}
{{ end -}}
{{ end -}}
{{ with .Params.highlights }}
## Key facts
{{ range . }}
- {{ .value }} {{ .label }}
{{- end }}
{{ end -}}
{{ with .Params.services }}
## What I do
{{ range . }}
### {{ .title }}

{{ .text }}
{{ with .example }}
Example: {{ . }}
{{ end -}}
{{ end -}}
{{ end -}}
{{ with .Params.experience }}
## Experience
{{ range . }}
### {{ .role }}, {{ .company }} ({{ .period }})
{{ with .summary }}
{{ . }}
{{ end -}}
{{ range .achievements }}
- {{ . }}
{{- end }}
{{ end -}}
{{ end -}}
{{ with .Params.skills }}
## Skills
{{ range . }}
- **{{ .group }}**{{ with .plain }}: {{ . }}{{ end }} ({{ delimit .items ", " }})
{{- end }}
{{ end -}}
{{ with .Params.facts }}
## Quick facts
{{ range . }}
- **{{ .label }}:** {{ if .url }}[{{ .value }}]({{ .url }}){{ else }}{{ .value }}{{ end }}
{{- end }}
{{ end -}}
{{ with .Params.testimonials }}
## Testimonials
{{ range . }}
> {{ .quote }}
> — {{ .name }}, {{ .role }}
{{ end -}}
{{ end -}}
{{ with .RawContent | replaceRE `(?s)<!--.*?-->` "" | strings.TrimSpace }}
## About me

{{ . }}
{{ end -}}
{{ else if eq .Layout "contact" -}}
{{ with .Params.lead }}
{{ . }}
{{ end -}}
{{ with .Params.topics }}
Reasons to get in touch:
{{ range . }}
- {{ . }}
{{- end }}
{{ end }}
- Contact form: {{ .Permalink }}
{{ with site.Params.linkedin }}- LinkedIn: {{ . }}
{{ end -}}
{{ with site.Params.github }}- GitHub: {{ . }}
{{ end -}}
{{ else -}}
{{ with .RawContent | strings.TrimSpace }}
{{ . }}
{{ end -}}
{{ end -}}
