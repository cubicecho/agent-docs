# [0.5.0](https://github.com/cubicecho/agent-docs/compare/v0.4.0...v0.5.0) (2026-12-16)


### Bug Fixes

* read a file's frontmatter as frontmatter, not a setext heading ([e208554](https://github.com/cubicecho/agent-docs/commit/e2085546538138cddffa46b58a1ee94eeb1de65d))


### Features

* **check:** hold skills to the standard and make the package ship them ([aab0865](https://github.com/cubicecho/agent-docs/commit/aab08656d7bb18dfb7640eef0f70862921aca9e2))
* ship the agent-docs skill in skill/ ([ded61c4](https://github.com/cubicecho/agent-docs/commit/ded61c4f23377a261a2f6a846f6f58b9b886cf2d))

# [0.4.0](https://github.com/cubicecho/agent-docs/compare/v0.3.0...v0.4.0) (2026-12-11)


### Features

* fail docs that use a word the domain model retired ([a6528f9](https://github.com/cubicecho/agent-docs/commit/a6528f9c24839f8d1534ce0e3a24fe3ee8f06d67))

# [0.3.0](https://github.com/cubicecho/agent-docs/compare/v0.2.2...v0.3.0) (2026-12-11)


### Bug Fixes

* **check:** read markdown fences, headings and links as CommonMark does ([76150a1](https://github.com/cubicecho/agent-docs/commit/76150a1e27aa7eecf213dde182ef41d2e8e2287f))


### Features

* **cli:** parse llms options with util.parseArgs ([f89c173](https://github.com/cubicecho/agent-docs/commit/f89c173b9f566804035ce7d9c2dede232ab53789))
* read TypeScript with oxc-parser ([31537c1](https://github.com/cubicecho/agent-docs/commit/31537c19c71c0e2551dfd412c743679e8c837183))


### BREAKING CHANGES

* Node 22.12 or later is required, as oxc-parser needs it,
and the package now has one runtime dependency.

## [0.2.2](https://github.com/cubicecho/agent-docs/compare/v0.2.1...v0.2.2) (2026-11-30)


### Bug Fixes

* accept a contents list under a heading of its own ([f5af2c2](https://github.com/cubicecho/agent-docs/commit/f5af2c24fd0af9b824c1705b708478355df7c3fc))
* trace a dist/esm or dist/cjs build back to src ([9114446](https://github.com/cubicecho/agent-docs/commit/91144464260ea301a1529a3c056b98ca10a420c9))

## [0.2.1](https://github.com/cubicecho/agent-docs/compare/v0.2.0...v0.2.1) (2026-11-30)


### Bug Fixes

* fail a generated llms.txt that git still tracks ([9af61e9](https://github.com/cubicecho/agent-docs/commit/9af61e9773a39ece3be5df9db87a938bd64bae04))
* tell split export pages apart and trace names imported to be exported ([d91b09d](https://github.com/cubicecho/agent-docs/commit/d91b09d146c7fd9f2ed1974f978d07c5a65e8f13))

# [0.2.0](https://github.com/cubicecho/agent-docs/compare/v0.1.0...v0.2.0) (2026-11-29)


### Features

* generate llms.txt on pack instead of committing it ([0139013](https://github.com/cubicecho/agent-docs/commit/0139013efebef004a189a98720acbf06b55ae216))
