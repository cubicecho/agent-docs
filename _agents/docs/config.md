# _agents/llms.json

`_agents/llms.json` is the optional overrides file both commands read; without it, every field takes its default.

```json
{
  "title": "dropecho.ds (haxelib) / @dropecho/ds (npm)",
  "summary": "One line that replaces the manifest's description.",
  "sections": { "guides": "How-to guides", "api": "API reference" },
  "extra": "## Elsewhere\n\n- [Site](https://example.com/): the human docs.",
  "docsDir": "skill",
  "exports": false
}
```

| Field | Type | Default | Does |
|---|---|---|---|
| `title` | string | the manifest's `name` | The `# H1` of llms.txt |
| `summary` | string | the manifest's `description` | The `>` line; whitespace collapses to single spaces |
| `sections` | object of strings | none | Heading text per docs subfolder name |
| `extra` | string | none | Markdown appended after the generated sections |
| `docsDir` | string | `_agents/docs` | Where the pages are, relative to the package root. `check` reads it too, and then wants it in `package.json` `files` |
| `exports` | boolean | `true` | `false` turns the TypeScript export index off |

A field of the wrong type fails both commands with a line naming it. A dual haxelib and npm package sets `title` to name both, since the npm name would win otherwise.
