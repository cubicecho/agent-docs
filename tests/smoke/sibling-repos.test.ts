import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { planLlms } from '../../src/index.ts';

/** The cubicecho checkout this repo sits in; the siblings exist only on a developer's machine. */
const AI_TOOLS = fileURLToPath(new URL('../../../../ai_tools/', import.meta.url));
const DISCOVERY_CORE = `${AI_TOOLS}discovery-core`;
const MCP_DISCOVERY = `${AI_TOOLS}mcp-discovery`;

/**
 * Plans llms.txt for a sibling repo and checks that doing so changed nothing there.
 *
 * @param root - The sibling repo's root.
 * @returns The llms.txt it would get.
 */
function readOnlyLlms(root: string): string {
  const path = `${root}/llms.txt`;
  // Gitignored in the siblings, so it may not be there.
  const read = (): string | null => (existsSync(path) ? readFileSync(path, 'utf8') : null);
  const before = read();
  const llms = planLlms({ root }).files[0].content;
  expect(read()).toBe(before);
  return llms;
}

describe.skipIf(existsSync(DISCOVERY_CORE) === false)('discovery-core, read-only', () => {
  it('indexes the ./mdns entry the old generator missed', () => {
    const llms = readOnlyLlms(DISCOVERY_CORE);
    expect(llms).toContain('## Exports: @cubicecho/discovery-core\n');
    expect(llms).toContain('## Exports: @cubicecho/discovery-core/mdns\n');
    expect(llms).toContain('- `advertiseService`: ');
  });
});

describe.skipIf(existsSync(MCP_DISCOVERY) === false)('mcp-discovery, read-only', () => {
  it('indexes ./mdns and no longer cuts discoverCatalog at "(e.g."', () => {
    const llms = readOnlyLlms(MCP_DISCOVERY);
    expect(llms).toContain('## Exports: @cubicecho/mcp-discovery/mdns\n');
    expect(llms).toContain(
      "- `discoverCatalog`: Discovers the MCP servers an AI Catalog lists, wherever the catalog is served (e.g. an mDNS host's `catalogUrl`).\n",
    );
    expect(llms).toContain('- Re-exported unchanged from `@cubicecho/discovery-core`, which documents them: ');
  });
});
