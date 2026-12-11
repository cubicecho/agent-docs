# What check enforces

`agent-docs check` holds a package to eleven rules and prints one line per broken one, saying what to change. A private workspace root (`private: true` with `workspaces`) is held to the repo-level rules only: links, CLAUDE.md, `.agents/` and retired words.

1. **Page size.** Each page in the docs folder is at most 25 KB. Skills servers and file tools truncate larger reads.
2. **Contents list.** A page over 100 lines lists every `##` heading as a `(#anchor)` link above its first `##`. The list may have a heading of its own (`## Contents`, `## Table of contents` or `## On this page`).
3. **Links.** Every relative link in the pages, `llms.txt` and `AGENTS.md` stays inside the repo, names a file that exists and, with `#anchor`, a heading in it. Inline links, images and reference definitions (`[label]: ./page.md`) are all checked. Anchors follow GitHub: links, emphasis and code in the heading reduced to their text, lower case, everything but letters, digits, `_`, `-` and spaces dropped, spaces to hyphens, and a repeated heading gets `-1`. Underlined headings (`===`, `---`) count as well as `#` ones. `README.md` has no relative links except `#anchor`s, because npm and haxelib render it away from the repo. Links in code spans and in fences of backticks or tildes are ignored.
4. **README.** `README.md` exists and contains `<!-- AI agents:`, the hidden pointer to the agent docs.
5. **CLAUDE.md.** If present, it is a symlink to `AGENTS.md` or contains `@AGENTS.md`. A file that only links to AGENTS.md hides it.
6. **No hidden `.agents/`.** Only `.agents/skills/` may exist, because search tools skip dot-folders.
7. **`files`.** A published `package.json` with a `files` list includes `llms.txt` and the docs folder, and not all of `_agents`.
8. **LICENSE.** A published package has a `LICENSE`, `LICENCE` or `COPYING` file, and a package that is not a workspace root has at least one page.
9. **haxelib.** With `haxelib.json` and a `.releaserc.json`, the `semantic-release-haxelib` plugin's `additionalFiles` lists `llms.txt` and every page, every listed file exists, and `LICENSE.md` exists. The plugin takes files, not folders, and skips a missing path silently. A missing `llms.txt` is fine when a release step writes it (rule 10).
10. **Generated on pack.** A published `package.json` that ships `llms.txt` has a `prepack` (or `prepublishOnly`) that runs `agent-docs llms`, directly or through `npm run`; `--check` and `--stdout` don't count. A semantic-release-haxelib release lists an `@semantic-release/exec` `prepareCmd` that runs it before the haxelib plugin. Either way, git ignores `llms.txt`, through any `.gitignore` above it, and doesn't track it. A package that nothing packs commits llms.txt instead, and this rule leaves it alone.
11. **Retired words.** When `_agents/domain-model.md` has a `## Retired words` table, no doc uses a word in its first column. The first column lists the retired forms, separated by commas (`login, logins`); the second, the word to use instead. The README, `AGENTS.md`, the pages and the notes directly in `_agents/` are read, as whole words in any case; code fences, code spans and link targets are skipped, because code may still use an old name during a rename. The domain model, the ledger (`_agents/coding-standards-todos.md`) and `_agents/decisions/` name old words on purpose and are not read. A row missing either column is reported.

   ```markdown
   ## Retired words

   | Retired | Use instead |
   |---|---|
   | login, logins | Session |
   ```

`agent-docs llms` fails on its own problems: a page without a `# Title` or a summary paragraph, a manifest without a name or description, an `exports` entry whose `src/` file is missing, a re-export of a missing module, a source file that doesn't parse, an `export` statement it can't read (such as `export =`), and an llms.txt over 25 KB.
