---
name: agent-docs
description: Router to the agent-docs skill, whose text lives in skill/. Read before adding, fixing, auditing or reviewing a repo's README, AGENTS.md, llms.txt, _agents/docs pages or shipped skill, wiring @cubicecho/agent-docs into a repo or CI, or fixing an agent-docs llms or check failure.
---

# agent-docs

**The skill is [skill/SKILL.md](../../../skill/SKILL.md). Read that, and the topic files its table routes to.**
This file is a pointer, so that the text a consumer reads and the text an agent reads in this repo are the
same files rather than two copies that drift.

- [skill/SKILL.md](../../../skill/SKILL.md): the layout, the minimum for a published library, the gotchas
- [skill/layout.md](../../../skill/layout.md): README, AGENTS.md and `_agents/docs/` pages
- [skill/llms-txt.md](../../../skill/llms-txt.md): the llms.txt format and generating it
- [skill/packaging.md](../../../skill/packaging.md): making the docs ship, per ecosystem
- [skill/ci.md](../../../skill/ci.md): the checks in CI, and moving a repo onto the tool
- [skill/skills.md](../../../skill/skills.md): shipping a skill with a package
- [skill/audit.md](../../../skill/audit.md): auditing a repo and writing its issue

Working *on* the tool rather than with it? [AGENTS.md](../../../AGENTS.md) governs that.
