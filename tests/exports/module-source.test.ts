import { describe, expect, it } from 'vitest';
import { parseModule } from '../../src/exports/module-source.ts';
import { AgentDocsError } from '../../src/index.ts';

describe('parseModule', () => {
  it('lists every name a destructuring export binds, each overload, and declare const as a value', () => {
    const source = [
      '/** Overload one. */',
      'export function f(a: string): void;',
      'export function f(a?: string): void {}',
      '/** Two names. */',
      'export const { a, b: [c] } = pair;',
      'export declare const d: number;',
      '/** A type. */',
      'export type T = string;',
    ].join('\n');
    const declarations = parseModule('m.ts', source).declarations.map(({ name, isType, summary }) => ({
      name,
      isType,
      summary,
    }));
    expect(declarations).toEqual([
      { name: 'f', isType: false, summary: 'Overload one.' },
      { name: 'f', isType: false, summary: '' },
      { name: 'a', isType: false, summary: 'Two names.' },
      { name: 'c', isType: false, summary: 'Two names.' },
      { name: 'd', isType: false, summary: '' },
      { name: 'T', isType: true, summary: 'A type.' },
    ]);
  });

  it('reads string export names, default imports, and reports what it cannot index', () => {
    const source = [
      "import thing from './thing.ts';",
      "export { thing as 'a-thing' };",
      'export import Alias = Other.Name;',
      'export as namespace Global;',
    ].join('\n');
    const module = parseModule('m.ts', source);
    expect(module.statements[0].names).toEqual([{ local: 'thing', exported: 'a-thing', isType: false }]);
    expect(module.imports.get('thing')).toEqual({ imported: 'default', specifier: './thing.ts' });
    expect(module.unreadLines).toEqual([3, 4]);
  });

  it('throws with the file and line when the file does not parse', () => {
    const read = (): unknown => parseModule('src/bad.ts', 'const a = 1;\n/** never closes\nexport const b = 2;\n');
    expect(read).toThrow(AgentDocsError);
    expect(read).toThrow(/^src\/bad\.ts:2 doesn't parse: /);
  });
});
