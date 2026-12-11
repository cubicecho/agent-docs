import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { checkAgentDocs, LIMIT_DEFAULTS } from '../../src/index.ts';
import { copyFixture, fixture } from '../fixture.ts';

/**
 * A copy of the passing fixture, changed by one edit.
 *
 * @param change - Edits the copy in place.
 * @returns The problems the checker reports for it.
 */
function problemsAfter(change: (root: string) => void): string[] {
  const root = copyFixture('check-valid');
  change(root);
  return checkAgentDocs(root).problems;
}

/**
 * Runs git in a fixture copy.
 *
 * @param cwd - Where to run it.
 * @param args - The command line.
 */
function git(cwd: string, ...args: string[]): void {
  execFileSync('git', args, { cwd, stdio: 'ignore' });
}

/**
 * Rewrites a JSON file in a fixture copy.
 *
 * @param path - Absolute path of the file.
 * @param edit - Returns the new value from the old.
 */
function editJson(path: string, edit: (value: Record<string, unknown>) => Record<string, unknown>): void {
  writeFileSync(path, JSON.stringify(edit(JSON.parse(readFileSync(path, 'utf8')))));
}

describe('a package that meets the standard', () => {
  it('passes, counting its pages', () => {
    expect(checkAgentDocs(copyFixture('check-valid'))).toEqual({ problems: [], pageCount: 1, skillCount: 0 });
  });

  it('resolves anchors with underscores, repeated headings, code spans and fences as GitHub does', () => {
    const agents = readFileSync(join(fixture('check-valid'), 'AGENTS.md'), 'utf8');
    expect(agents).toContain('#snake_case-names');
    expect(agents).toContain('#usage-1');
    expect(checkAgentDocs(copyFixture('check-valid')).problems).toEqual([]);
  });
});

describe('rule 1: page size', () => {
  it('fails a page over the limit', () => {
    const size = (LIMIT_DEFAULTS.pageLimitKb + 1) * 1024;
    expect(
      problemsAfter((root) => writeFileSync(join(root, '_agents/docs/big.md'), `# Big\n\n${'x'.repeat(size)}\n`)),
    ).toEqual(['_agents/docs/big.md is 26 KB, over 25 KB: split it by task.']);
  });
});

describe('rule 2: contents list on a long page', () => {
  const longPage = (contents: string): string =>
    `# Long\n\nA long page.\n\n${contents}\n## First part\n\n${'line\n'.repeat(LIMIT_DEFAULTS.contentsAfterLines)}\n## Second part\n\nEnd.\n`;

  it('fails when the contents list lacks a heading', () => {
    expect(
      problemsAfter((root) => writeFileSync(join(root, '_agents/docs/long.md'), longPage('- [First](#first-part)\n'))),
    ).toEqual([
      '_agents/docs/long.md is 113 lines; its contents list lacks #second-part: list each "##" heading above the first one.',
    ]);
  });

  it('passes when it links every ## heading', () => {
    const contents = '- [First](#first-part)\n- [Second](#second-part)\n';
    expect(problemsAfter((root) => writeFileSync(join(root, '_agents/docs/long.md'), longPage(contents)))).toEqual([]);
  });
});

describe('rule 2: a contents list under its own heading', () => {
  const page = (heading: string, list: string): string =>
    `# Long\n\nA long page.\n\n## ${heading}\n\n${list}\n## First part\n\n${'line\n'.repeat(LIMIT_DEFAULTS.contentsAfterLines)}\n## Second part\n\nEnd.\n`;
  const full = '- [First](#first-part)\n- [Second](#second-part)\n';

  it.each(['Contents', 'Table of contents', 'On this page'])('accepts "## %s"', (heading) => {
    expect(problemsAfter((root) => writeFileSync(join(root, '_agents/docs/long.md'), page(heading, full)))).toEqual([]);
  });

  it('still fails a list that lacks a heading', () => {
    const text = page('Contents', '- [First](#first-part)\n');
    const problems = problemsAfter((root) => writeFileSync(join(root, '_agents/docs/long.md'), text));
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain('its contents list lacks #second-part:');
  });

  it('does not take the first heading of a page for one', () => {
    const problems = problemsAfter((root) =>
      writeFileSync(join(root, '_agents/docs/long.md'), page('Overview', `${full}- [Overview](#overview)\n`)),
    );
    expect(problems[0]).toContain('its contents list lacks #overview, #first-part, #second-part:');
  });
});

describe('rule 3: links', () => {
  it('fails a link to a missing file', () => {
    expect(problemsAfter((root) => writeFileSync(join(root, '_agents/docs/a.md'), '# A\n\nSee [b](b.md).\n'))).toEqual([
      '_agents/docs/a.md links to b.md, which does not exist: fix the link or add the file.',
    ]);
  });

  it('fails a link to a missing heading', () => {
    expect(
      problemsAfter((root) => writeFileSync(join(root, '_agents/docs/a.md'), '# A\n\nSee [x](01-install.md#nope).\n')),
    ).toEqual([
      '_agents/docs/a.md links to 01-install.md#nope; _agents/docs/01-install.md has no such heading: fix the anchor or the heading.',
    ]);
  });

  it('fails a link that leaves the repo', () => {
    expect(
      problemsAfter((root) => writeFileSync(join(root, '_agents/docs/a.md'), '# A\n\nSee [up](../../../x.md).\n')),
    ).toEqual([
      '_agents/docs/a.md links to ../../../x.md, outside the repo: it breaks on GitHub and in the package. Use an absolute URL.',
    ]);
  });

  it('fails a relative link in the README, and allows an anchor', () => {
    expect(
      problemsAfter((root) =>
        writeFileSync(
          join(root, 'README.md'),
          `${readFileSync(join(root, 'README.md'), 'utf8')}\n[agents](AGENTS.md)\n`,
        ),
      ),
    ).toEqual([
      'README.md links to AGENTS.md relatively: npm and haxelib render the README away from the repo, so use an absolute URL.',
    ]);
  });

  it('checks links in llms.txt', () => {
    expect(
      problemsAfter((root) => writeFileSync(join(root, 'llms.txt'), '# x\n\n- [Gone](_agents/docs/gone.md): gone.\n')),
    ).toEqual(['llms.txt links to _agents/docs/gone.md, which does not exist: fix the link or add the file.']);
  });
});

describe('rule 4: the README', () => {
  it('fails without the hidden pointer', () => {
    expect(problemsAfter((root) => writeFileSync(join(root, 'README.md'), '# valid\n'))).toEqual([
      'README.md lacks the hidden pointer: add <!-- AI agents: read llms.txt and _agents/docs/ for the full, version-matched API. --> as its first line.',
    ]);
  });

  it('fails without a README', () => {
    expect(problemsAfter((root) => rmSync(join(root, 'README.md')))).toEqual([
      'README.md is missing: write one for people, starting with the hidden pointer line.',
    ]);
  });
});

describe('rule 5: CLAUDE.md', () => {
  it('passes a symlink to AGENTS.md', () => {
    expect(problemsAfter((root) => symlinkSync('AGENTS.md', join(root, 'CLAUDE.md')))).toEqual([]);
  });

  it('passes a file that imports @AGENTS.md', () => {
    expect(problemsAfter((root) => writeFileSync(join(root, 'CLAUDE.md'), '@AGENTS.md\n'))).toEqual([]);
  });

  it('fails a separate copy', () => {
    expect(problemsAfter((root) => writeFileSync(join(root, 'CLAUDE.md'), 'See [AGENTS.md](AGENTS.md).\n'))).toEqual([
      'CLAUDE.md is a separate file: make it a symlink to AGENTS.md, or import it with "@AGENTS.md".',
    ]);
  });
});

describe('rule 6: hidden .agents/', () => {
  it('fails a .agents/ folder with notes in it', () => {
    expect(
      problemsAfter((root) => {
        mkdirSync(join(root, '.agents', 'plans'), { recursive: true });
        mkdirSync(join(root, '.agents', 'skills'));
      }),
    ).toEqual(['.agents/ holds plans: move it with "git mv .agents _agents".']);
  });

  it('passes .agents/skills alone', () => {
    expect(problemsAfter((root) => mkdirSync(join(root, '.agents', 'skills'), { recursive: true }))).toEqual([]);
  });
});

describe('rule 7: package.json files', () => {
  it('fails when llms.txt and the pages are not shipped', () => {
    expect(
      problemsAfter((root) => editJson(join(root, 'package.json'), (pkg) => ({ ...pkg, files: ['dist'] }))),
    ).toEqual([
      'package.json "files" lacks "llms.txt", so it never ships: add it.',
      'package.json "files" lacks "_agents/docs", so it never ships: add it.',
    ]);
  });

  it('fails when all of _agents ships', () => {
    expect(
      problemsAfter((root) =>
        editJson(join(root, 'package.json'), (pkg) => ({ ...pkg, files: ['llms.txt', '_agents/docs', '_agents'] })),
      ),
    ).toEqual(['package.json "files" ships all of "_agents": list "_agents/docs" instead.']);
  });

  it('asks for the docsDir folder when llms.json moves the pages', () => {
    expect(
      problemsAfter((root) => {
        mkdirSync(join(root, 'skill'));
        writeFileSync(join(root, 'skill', 'use.md'), '# Use\n\nHow to use it.\n');
        mkdirSync(join(root, '_agents'), { recursive: true });
        writeFileSync(join(root, '_agents', 'llms.json'), JSON.stringify({ docsDir: 'skill' }));
      }),
    ).toEqual(['package.json "files" lacks "skill", so it never ships: add it.']);
  });

  it('passes a package with no files list', () => {
    expect(problemsAfter((root) => editJson(join(root, 'package.json'), ({ files: _files, ...pkg }) => pkg))).toEqual(
      [],
    );
  });
});

describe('rule 8: license and pages', () => {
  it('fails a published package without a LICENSE', () => {
    expect(problemsAfter((root) => rmSync(join(root, 'LICENSE')))).toEqual([
      'No LICENSE file: the published package carries no license text. Add one.',
    ]);
  });

  it('fails a package with no pages', () => {
    expect(
      problemsAfter((root) => {
        rmSync(join(root, '_agents'), { recursive: true });
        rmSync(join(root, 'AGENTS.md'));
        writeFileSync(join(root, 'llms.txt'), '# x\n');
      }),
    ).toEqual(['_agents/docs/ has no pages: write the agent docs there, starting with 01-install.md.']);
  });

  it('holds a private workspace root to the repo-level rules only', () => {
    expect(checkAgentDocs(fixture('monorepo-root'))).toEqual({ problems: [], pageCount: 0, skillCount: 0 });
  });

  it('still checks a workspace root for a hidden .agents/', () => {
    const root = copyFixture('monorepo-root');
    mkdirSync(join(root, '.agents', 'notes'), { recursive: true });
    expect(checkAgentDocs(root).problems).toEqual(['.agents/ holds notes: move it with "git mv .agents _agents".']);
  });
});

describe('rule 9: haxelib', () => {
  const haxelibAfter = (change: (root: string) => void): string[] => {
    const root = copyFixture('haxelib');
    change(root);
    return checkAgentDocs(root).problems;
  };

  it('passes when additionalFiles lists llms.txt and every page', () => {
    expect(checkAgentDocs(copyFixture('haxelib')).problems).toEqual([]);
  });

  it('fails a page missing from additionalFiles', () => {
    expect(haxelibAfter((root) => writeFileSync(join(root, '_agents/docs/new.md'), '# New\n\nA new page.\n'))).toEqual([
      '.releaserc.json semantic-release-haxelib "additionalFiles" lacks "_agents/docs/new.md", so the haxelib zip won\'t contain it: add it.',
    ]);
  });

  it('fails a listed file that does not exist', () => {
    expect(haxelibAfter((root) => rmSync(join(root, '_agents/docs/common-mistakes.md')))).toEqual([
      'llms.txt links to _agents/docs/common-mistakes.md, which does not exist: fix the link or add the file.',
      '.releaserc.json lists "_agents/docs/common-mistakes.md" in "additionalFiles", but it doesn\'t exist (the plugin skips it silently): fix or remove the entry.',
    ]);
  });

  it('fails without LICENSE.md', () => {
    expect(haxelibAfter((root) => rmSync(join(root, 'LICENSE.md')))).toEqual([
      'LICENSE.md is missing: the haxelib zip only takes a license file by that exact name.',
    ]);
  });

  it('reports a release config that is not JSON', () => {
    expect(haxelibAfter((root) => writeFileSync(join(root, '.releaserc.json'), 'branches: [main]\n'))).toEqual([
      ".releaserc.json is not JSON, so the haxelib file list can't be checked: write it as JSON.",
    ]);
  });
});

describe('rule 10: llms.txt generated on pack, not committed', () => {
  const haxelibAfter = (change: (root: string) => void): string[] => {
    const root = copyFixture('haxelib');
    change(root);
    return checkAgentDocs(root).problems;
  };
  const withoutExec = (root: string): void =>
    editJson(join(root, '.releaserc.json'), (release) => ({
      ...release,
      plugins: (release.plugins as unknown[]).filter((p) => {
        const isExec = Array.isArray(p) && p[0] === '@semantic-release/exec';
        return isExec === false;
      }),
    }));

  it('follows npm run from prepack to the script that writes llms.txt', () => {
    expect(problemsAfter(() => {})).toEqual([]);
  });

  it('fails a published package whose prepack does not write llms.txt', () => {
    expect(
      problemsAfter((root) =>
        editJson(join(root, 'package.json'), (pkg) => ({ ...pkg, scripts: { prepack: 'npm run build' } })),
      ),
    ).toEqual([
      'package.json has no prepack that writes llms.txt, so a publish can ship a stale one: add "prepack": "npm run build && agent-docs llms".',
    ]);
  });

  it('does not count llms --check as writing llms.txt', () => {
    expect(
      problemsAfter((root) =>
        editJson(join(root, 'package.json'), (pkg) => ({ ...pkg, scripts: { prepack: 'agent-docs llms --check' } })),
      ),
    ).toHaveLength(1);
  });

  it('fails a generated llms.txt that git still tracks', () => {
    expect(problemsAfter((root) => writeFileSync(join(root, '.gitignore'), 'dist\n'))).toEqual([
      'llms.txt is generated when the package is packed, so git shouldn\'t track it: add it to .gitignore and run "git rm --cached llms.txt".',
    ]);
  });

  it('fails an llms.txt that is ignored but still tracked', () => {
    const root = copyFixture('check-valid');
    git(root, 'init', '-q');
    git(root, 'add', '--force', 'llms.txt');
    expect(checkAgentDocs(root).problems).toEqual([
      'llms.txt is generated when the package is packed, but git still tracks it: run "git rm --cached llms.txt".',
    ]);
    git(root, 'rm', '-q', '--cached', 'llms.txt');
    expect(checkAgentDocs(root).problems).toEqual([]);
  });

  it('accepts an ignore rule in the .gitignore of a monorepo root', () => {
    const repo = mkdtempSync(join(tmpdir(), 'agent-docs-'));
    git(repo, 'init', '-q');
    const root = join(repo, 'packages', 'valid');
    cpSync(fixture('check-valid'), root, { recursive: true, verbatimSymlinks: true });
    rmSync(join(root, '.gitignore'));
    expect(checkAgentDocs(root).problems).toHaveLength(1);
    writeFileSync(join(repo, '.gitignore'), 'packages/*/llms.txt\n');
    expect(checkAgentDocs(root).problems).toEqual([]);
  });

  it('leaves a private package alone', () => {
    expect(
      problemsAfter((root) => {
        editJson(join(root, 'package.json'), (pkg) => ({ ...pkg, private: true, scripts: {} }));
        rmSync(join(root, '.gitignore'));
      }),
    ).toEqual([]);
  });

  it('fails a haxelib release that writes no llms.txt before the zip', () => {
    expect(haxelibAfter(withoutExec)).toEqual([
      '.releaserc.json writes no llms.txt before semantic-release-haxelib zips: add ["@semantic-release/exec", { "prepareCmd": "npx -y @cubicecho/agent-docs llms" }] before it, and "@semantic-release/exec" to devDependencies.',
    ]);
  });

  it('accepts a haxelib clone without llms.txt when the release writes it', () => {
    expect(haxelibAfter((root) => rmSync(join(root, 'llms.txt')))).toEqual([]);
  });

  it('still fails a missing llms.txt when nothing writes it', () => {
    expect(
      haxelibAfter((root) => {
        withoutExec(root);
        rmSync(join(root, 'llms.txt'));
      }),
    ).toContain(
      '.releaserc.json lists "llms.txt" in "additionalFiles", but it doesn\'t exist (the plugin skips it silently): fix or remove the entry.',
    );
  });
});

describe('rule 11: retired words', () => {
  const MODEL = [
    '# Domain model',
    '',
    '## Glossary',
    '',
    '#### Session (visit)',
    '',
    'A signed-in visit. Owner: `src/sessions/store.ts::SessionStore`.',
    '',
    '## Retired words',
    '',
    '| Retired | Use instead |',
    '|---|---|',
    '| `login`, logins | Session |',
    '| sign on | Session |',
    '',
    '## Explain test',
    '',
    'A login here is not checked: the domain model names its own retired words.',
    '',
  ].join('\n');

  /**
   * The passing fixture with the domain model above, plus one more edit.
   *
   * @param change - Edits the copy in place, after the model is written.
   * @returns The problems the checker reports for it.
   */
  function retiredAfter(change: (root: string) => void): string[] {
    return problemsAfter((root) => {
      writeFileSync(join(root, '_agents/domain-model.md'), MODEL);
      change(root);
    });
  }

  it('passes when no doc uses a retired word, the domain model included', () => {
    expect(retiredAfter(() => {})).toEqual([]);
  });

  it('fails a retired word in the README, a page and a note, in any case, with its line and replacement', () => {
    expect(
      retiredAfter((root) => {
        writeFileSync(
          join(root, 'README.md'),
          `${readFileSync(join(root, 'README.md'), 'utf8')}\nYour Login lasts a day.\n`,
        );
        writeFileSync(
          join(root, '_agents/docs/sessions.md'),
          '# Sessions\n\nHow logins end.\n\nUse single  sign\non here.\n',
        );
        writeFileSync(join(root, '_agents/traps.md'), '# Traps\n\n## Expiry\n\n- **Cause:** the login cookie.\n');
      }),
    ).toEqual([
      expect.stringMatching(/^README\.md:\d+ uses "login", which the domain model retired: write "Session" instead\.$/),
      '_agents/docs/sessions.md:3 uses "logins", which the domain model retired: write "Session" instead.',
      '_agents/traps.md:5 uses "login", which the domain model retired: write "Session" instead.',
    ]);
  });

  it('skips code, link targets, longer words, the ledger and decision records', () => {
    expect(
      retiredAfter((root) => {
        writeFileSync(
          join(root, '_agents/docs/sessions.md'),
          '# Sessions\n\nCall `login()` for now; see [the session](./login.md#sessions-older).\n\nA relogin or login_id is fine.\n\n```ts\nlogin();\n```\n',
        );
        writeFileSync(join(root, '_agents/docs/login.md'), '# Sessions, older\n\nHow sessions end.\n');
        writeFileSync(
          join(root, '_agents/coding-standards-todos.md'),
          '# Ledger\n\n### R1 — rename login to Session\n',
        );
        mkdirSync(join(root, '_agents/decisions'));
        writeFileSync(join(root, '_agents/decisions/0001-login.md'), '# Logins are cookies\n');
      }),
    ).toEqual([]);
  });

  it('fails a table row that lacks a column', () => {
    expect(
      problemsAfter((root) =>
        writeFileSync(
          join(root, '_agents/domain-model.md'),
          '# M\n\n## Retired words\n\n| Retired | Use instead |\n|---|---|\n| login |  |\n',
        ),
      ),
    ).toEqual([
      '_agents/domain-model.md:7 has a "Retired words" row without both a retired word and the word to use: fill in both columns.',
    ]);
  });

  it('does nothing without a domain model or its section', () => {
    expect(
      problemsAfter((root) => writeFileSync(join(root, '_agents/domain-model.md'), '# M\n\n## Glossary\n\nA login.\n')),
    ).toEqual([]);
  });
});

describe('rule 12: skills', () => {
  const SKILL =
    '---\nname: sample\ndescription: >\n  Does the sample work.\n  Load it for samples.\n---\n\n# Sample\n\nSee [setup](setup.md).\n';

  /**
   * Adds the shipped skill, listed in package.json "files".
   *
   * @param root - The fixture copy.
   * @param skill - SKILL.md's text.
   */
  function shipSkill(root: string, skill = SKILL): void {
    mkdirSync(join(root, 'skill'));
    writeFileSync(join(root, 'skill/SKILL.md'), skill);
    writeFileSync(join(root, 'skill/setup.md'), '# Setup\n\nHow to set it up.\n');
    editJson(join(root, 'package.json'), (pkg) => ({ ...pkg, files: [...(pkg.files as string[]), 'skill'] }));
  }

  /**
   * Adds an in-repo skill a client loads.
   *
   * @param root - The fixture copy.
   * @param folder - Its folder under .claude/skills/.
   * @param skill - SKILL.md's text.
   */
  function clientSkill(root: string, folder: string, skill: string): void {
    mkdirSync(join(root, '.claude/skills', folder), { recursive: true });
    writeFileSync(join(root, '.claude/skills', folder, 'SKILL.md'), skill);
  }

  it('passes a shipped skill and its in-repo pointer, counting both', () => {
    const root = copyFixture('check-valid');
    shipSkill(root);
    clientSkill(
      root,
      'sample',
      '---\nname: sample\ndescription: "Router to skill/."\n---\n\nRead [the skill](../../../skill/SKILL.md).\n',
    );
    expect(checkAgentDocs(root)).toEqual({ problems: [], pageCount: 1, skillCount: 2 });
  });

  it('fails a shipped skill that package.json "files" leaves out', () => {
    expect(
      problemsAfter((root) => {
        shipSkill(root);
        editJson(join(root, 'package.json'), (pkg) => ({ ...pkg, files: ['llms.txt', '_agents/docs'] }));
      }),
    ).toEqual(['package.json "files" lacks "skill", so it never ships: add it.']);
  });

  it('fails a SKILL.md without frontmatter, or without a name or description', () => {
    expect(problemsAfter((root) => shipSkill(root, '# Sample\n\nNo frontmatter.\n'))).toEqual([
      'skill/SKILL.md has no frontmatter: open it with a "---" block holding "name" and "description".',
    ]);
    expect(problemsAfter((root) => shipSkill(root, '---\nname: sample\n---\n# Sample\n'))).toEqual([
      'skill/SKILL.md has no "description" in its frontmatter: say what the skill does and when to load it.',
    ]);
    expect(problemsAfter((root) => shipSkill(root, "---\ndescription: 'It''s a sample.'\n---\n# Sample\n"))).toEqual([
      'skill/SKILL.md has no "name" in its frontmatter: add the skill\'s name.',
    ]);
  });

  it('fails a name clients refuse, and an in-repo skill named apart from its folder', () => {
    expect(problemsAfter((root) => shipSkill(root, '---\nname: Sample_Skill\ndescription: x\n---\n'))).toEqual([
      'skill/SKILL.md is named "Sample_Skill": use lower-case letters, digits and single hyphens, at most 64 characters.',
    ]);
    expect(problemsAfter((root) => clientSkill(root, 'other', '---\nname: sample\ndescription: x\n---\n'))).toEqual([
      '.claude/skills/other/SKILL.md is named "sample" in .claude/skills/other/: rename the folder or the skill so the two match.',
    ]);
  });

  it('checks the links in every skill file', () => {
    expect(
      problemsAfter((root) => {
        shipSkill(root);
        clientSkill(root, 'sample', '---\nname: sample\ndescription: x\n---\n\n[gone](../../../skill/gone.md)\n');
      }),
    ).toEqual([
      '.claude/skills/sample/SKILL.md links to ../../../skill/gone.md, which does not exist: fix the link or add the file.',
    ]);
  });

  it('fails a skill file over the page limit', () => {
    expect(
      problemsAfter((root) => {
        shipSkill(root);
        writeFileSync(join(root, 'skill/big.md'), `# Big\n\n${'x'.repeat(LIMIT_DEFAULTS.pageLimitKb * 1024 + 10)}\n`);
      }),
    ).toEqual(['skill/big.md is 25 KB, over 25 KB: split it into topic files SKILL.md routes to.']);
  });

  it('holds skill files to the retired words too', () => {
    expect(
      problemsAfter((root) => {
        shipSkill(root);
        writeFileSync(
          join(root, '_agents/domain-model.md'),
          '# M\n\n## Retired words\n\n| Retired | Use instead |\n|---|---|\n| login | Session |\n',
        );
        writeFileSync(join(root, 'skill/setup.md'), '# Setup\n\nEnd the login.\n');
      }),
    ).toEqual(['skill/setup.md:3 uses "login", which the domain model retired: write "Session" instead.']);
  });
});
