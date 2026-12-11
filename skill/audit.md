# Audit a repo and write its issue

How to check one repo against the standard and turn the gaps into a GitHub issue that can be worked without this conversation. Also the checklist for reviewing a docs PR.

## Contents

- [Steps](#steps)
- [Issue template](#issue-template)
- [Reviewing a docs PR](#reviewing-a-docs-pr)

## Steps

1. **Find what kind of thing it is:** a published library (npm, haxelib, both), a monorepo of packages, an app or service, or an HA integration. Read the manifest(s), the release config and the CI workflows; `packaging.md` has the case.
2. **Run the tool read-only.** `cd` into the package root and run `npx -y @cubicecho/agent-docs check`, plus `npx -y @cubicecho/agent-docs llms --stdout` to see what the index would be. Both only read; `npx` installs into its own cache, not the repo. Never run plain `llms` in an audit: it writes llms.txt. In a monorepo, run `check` once at the repo root (repo-level rules) and once in each published package. Its output is the start of the checklist; `llms --stdout` also prints `no doc comment on …` for each undocumented export.
3. **Look at what ships**, not only at the config: `npm pack --dry-run --ignore-scripts`, or the plugin's zip rules in `packaging.md`. `--ignore-scripts` keeps a `prepack` build from writing into the repo during an audit. The list then shows whatever `dist/` is already on disk, which may be missing or stale. Say which in the issue.
4. **Read for what the tool can't see:**
   - Is the README for people? API tables, option lists, recipes and agent rules are a finding at any size (`layout.md`). Over about 15 KB also makes it a "slim" item. Long design rationale splits: why the library exists stays as a short README paragraph, how it behaves goes to pages, and history goes to the changelog or `_agents/`.
   - Do AGENTS.md or the notes state a version, a type list, an export list or a release status by hand? Compare each against the code and git history; stale ones are findings with the evidence.
   - Does the repo carry its own `scripts/llms-txt.mjs` or `check-agent-docs.mjs`? Diff `llms --stdout` against its committed llms.txt: missing `## Exports: …/subpath` sections are usually the biggest finding.
   - Are there relative links that leave the repo (`../sibling`)? `check` fails them; note why they passed before (a sibling checkout on the author's machine).
   - Are there consumer pages at all? If not, list the pages the library needs (`layout.md`, "`_agents/docs/` pages"), named.
   - Are there 3–5 likely consumer mistakes, from the types, defaults, tests and issues? Put them in the issue as the seed of `common-mistakes.md`. Each needs a source (a file or test), not a guess. When you find more, keep the ones that fail silently (no error, wrong result) and list the rest in one line under "Found". The example in `layout.md` illustrates the format and is not a finding for any repo.
   - Is there a consumer skill somewhere other than `skill/` (a skills server only, a copy in `.claude/skills/`)? Moving it is an item (`skills.md`).
5. **Write the issue** from the template below, keeping only the items that apply. An item is a concrete change with its file name, not "improve docs".
6. **Hand the issue to the user; file it only when they ask.** Filing is outward-facing, and a request for "an issue body" is a request for text. When they do ask, show the final text first, then `gh issue create -R <owner>/<repo> --title "docs: meet agent documentation standards" --body-file <file>`.

When the repo has no git remote, or the remote's org is unclear, don't file anything. List the repo for the user to resolve.

## Issue template

```markdown
Bring this repo up to the agent documentation standard (the `agent-docs` skill, shipped in `@cubicecho/agent-docs` under `skill/`): a README for people, consumer docs for agents in `_agents/docs/` that ship with the package, and CI that keeps both true.

## Found
<!-- What the audit saw, with evidence: `agent-docs check` output, sizes, stale facts with file:line. -->

## Checklist
- [ ] Move `.agents/` to `_agents/` (`git mv .agents _agents`) and fix links in AGENTS.md: own `docs:` commit
- [ ] README: add the hidden pointer line; keep it to what/why, install, one quick start, Documentation links (absolute URLs)
- [ ] README: move <sections> to `_agents/docs/` (it is <N> KB)
- [ ] AGENTS.md: put the commands first (any other order is a finding); fix the stale facts <file:line, what it says, what is true>; remove hand-written <version/type/export lists>
- [ ] CLAUDE.md → symlink to AGENTS.md or first line `@AGENTS.md` (a file that only links to AGENTS.md doesn't count: the link isn't followed)
- [ ] `_agents/docs/`: write <01-install.md, <concept>.md, …, common-mistakes.md>
- [ ] `common-mistakes.md` seeds: <mistake — source file/test>
- [ ] Doc comments on <N> undocumented exports (`agent-docs llms` lists them)
- [ ] `llms.txt`: `npm i -D @cubicecho/agent-docs`, scripts `llms` / `docs:check` and `"prepack": "npm run build && agent-docs llms"`, `/llms.txt` and `/_agents/docs/exports/` in `.gitignore` (`git rm --cached llms.txt` if committed) <and delete the repo's own `scripts/llms-txt.mjs`> | haxelib: `@semantic-release/exec` `prepareCmd` before `semantic-release-haxelib`
- [ ] README: link llms.txt at `https://cdn.jsdelivr.net/npm/<pkg>/llms.txt` (it isn't in git)
- [ ] Ship it: <`files` += "llms.txt", "_agents/docs"<, "skill"> | haxelib `additionalFiles` += each page | serve from the Pages site>
- [ ] Skill: move <where it is> to `skill/`, leave a pointer in `.claude/skills/<name>/`
- [ ] CI: after the build, run `llms` and `docs:check` (agent-docs), then a package-contents check<, snippet type-check>
- [ ] Optional: `context7.json` with `folders: ["_agents/docs"]`

## Done when
- `agent-docs llms` and `agent-docs check` pass in CI, and llms.txt is gitignored and written by `prepack` (or the release's exec step).
- The built package lists `llms.txt`, every `_agents/docs/` page<, and `skill/`>.
- An agent given only the installed package can complete the quick start and avoid the listed mistakes.
```

For a group of repos that share a template or a CI workflow, file the shared change first and link it from each repo's issue. Otherwise each repo reinvents the same CI step. Look in two places only: a `uses: <org>/.github/...` line in the repo's workflows, and a template repo named in its README or AGENTS.md (`lib_example`). When neither exists, say in the report that several sibling repos would take the same CI step, and leave the decision to the user.

## Reviewing a docs PR

Use the checklist above as the review list, and also:
- `agent-docs llms` and `check` pass, and `llms.txt` isn't committed (except in a git-installed repo, where it was regenerated rather than edited by hand);
- each new page has a title and summary, one concept, and a working snippet;
- nothing agent-only was added to the README;
- a changed skill was changed in `skill/`, not in its `.claude/skills/` pointer;
- the package contents changed as intended (`npm pack --dry-run` in the PR or CI log).
