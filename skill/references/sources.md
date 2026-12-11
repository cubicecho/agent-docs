# Sources

Where the rules in this skill come from. Checked 2026-12-11. When a source is newer than this skill and disagrees, fix the skill and update the date.

| Source | What it backs |
|---|---|
| [llmstxt.org](https://llmstxt.org/) and its [changelog](https://raw.githubusercontent.com/AnswerDotAI/llms-txt/main/nbs/changes.qmd) | v2.1 format; "Optional" section dropped (Nov 2026); `Base URL`; markdown twins and discovery (v2) |
| [agents.md](https://agents.md/) | AGENTS.md as the cross-tool contributor file; nearest file wins |
| [Claude Code memory](https://code.claude.com/docs/en/memory) | Only CLAUDE.md is read when both exist; `@AGENTS.md` import; keep it short |
| [GitHub: lessons from 2,500 agents.md files](https://github.blog/ai-and-ml/github-copilot/how-to-write-a-great-agents-md-lessons-from-over-2500-repositories/) | Commands first, real snippets, Always / Ask first / Never |
| [ETH Zurich, arXiv 2602.11988](https://arxiv.org/abs/2602.11988) | Long context files cost >20% more with no gain in success |
| [Vercel: AGENTS.md outperforms skills](https://vercel.com/blog/agents-md-outperforms-skills-in-our-agent-evals) and [Next.js AI agents guide](https://nextjs.org/docs/app/guides/ai-agents) | Version-matched docs shipped in the package plus a small always-loaded index beat a skill alone (vendor evals, not replicated); pages first, a skill only for workflows |
| [Context7: adding libraries](https://context7.com/docs/adding-libraries) and [library owners](https://context7.com/docs/library-owners) | `context7.json` fields (`folders`, `excludeFiles`, `rules`, limits) |
| [Ahrefs llms.txt study](https://ahrefs.com/blog/llmstxt-study/) | Crawlers rarely fetch llms.txt; its value is as an index once an agent is pointed at it |
| [TanStack: from docs to agents](https://tanstack.com/blog/from-docs-to-agents) | Skills shipped in packages; "common mistakes" sections; staleness checks |
| [Agent Skills specification](https://agentskills.io/specification) | `SKILL.md` frontmatter: `name` in lower-case letters, digits and hyphens, at most 64 characters, matching its folder; `description` required |
| [Anthropic: skill authoring best practices](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices) | One default, no time-sensitive prose, consistent terms, contents list over ~100 lines, progressive disclosure through topic files |
| [`@cubicecho/agent-docs`](https://github.com/cubicecho/agent-docs) `_agents/docs/` | What the tool reads, writes and fails on; its pages win over this skill on tool facts |
| Local: `libs/server-kit/skill/` and `cubeui/skill/` with their `.claude/skills/` pointers | The shipped-skill layout and pointer |
| Local: `semantic-release-haxelib/src/prepare.js` | What the haxelib zip contains |
| Local, now replaced by this package: cubeui's `scripts/check-skill-files.mjs` and agent-core's `scripts/llms-txt.mjs` | Where the 25 KB page limit, the link check and generating llms.txt from exports started |
| Baseline runs, 2026-11-29 (graphql-better-auth, dropecho.ds, without this skill) | The gotchas: agent rules put in the README, docs left out of packages, relative README links, stale hand-written inventories |
