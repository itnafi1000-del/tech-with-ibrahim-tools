import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  DEFAULT_PINNED_TOOL_IDS,
  SUITE_BY_ID,
  TOOL_BY_ID,
  TOOL_SUITES,
  TOOLS,
  getToolsBySuite,
} from '../../src/data/tools';
import type { ToolSuiteId } from '../../src/types/tool';

const WORKSPACE_ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../..',
);

const EXPECTED_SUITE_COUNTS: Record<ToolSuiteId, number> = {
  studio: 8,
  text: 8,
  pdf: 12,
  image: 14,
  documents: 5,
  cards: 5,
  bd: 4,
  utils: 15,
};

const EXPECTED_DEFAULT_PINS = [
  'photo-print-sheet',
  'id-print-studio',
  'govt-job-pack',
  'toner-saver-enhancer',
  'shop-cash-memo',
  'banglish-to-bangla',
  'nid-to-pdf',
  'document-scanner',
];

describe('71-Tool Registry Completeness & Integrity', () => {
  it('contains all 71 tools across 8 suites with exact suite counts (8+8+12+14+5+5+4+15=71)', () => {
    expect(TOOL_SUITES).toHaveLength(8);
    expect(TOOLS).toHaveLength(71);

    const totalBySuites = Object.entries(EXPECTED_SUITE_COUNTS).reduce(
      (sum, [suiteId, expectedCount]) => {
        const tools = getToolsBySuite(suiteId as ToolSuiteId);
        expect(tools, `Suite "${suiteId}" count mismatch`).toHaveLength(expectedCount);
        return sum + tools.length;
      },
      0,
    );

    expect(totalBySuites).toBe(71);
  });

  it('has unique IDs and slugs matching /tools/:slug and valid suites', () => {
    const ids = new Set<string>();
    const slugs = new Set<string>();

    for (const tool of TOOLS) {
      expect(tool.id).toMatch(/^[a-z0-9-]+$/);
      expect(tool.slug).toBe(tool.id);
      expect(ids.has(tool.id), `Duplicate tool id: ${tool.id}`).toBe(false);
      expect(slugs.has(tool.slug), `Duplicate tool slug: ${tool.slug}`).toBe(false);
      ids.add(tool.id);
      slugs.add(tool.slug);
      expect(SUITE_BY_ID[tool.suite]).toBeDefined();
      expect(TOOL_BY_ID[tool.id]).toEqual(tool);
    }
  });

  it('has exact executionMode split (59 offline + 5 hybrid + 7 online = 71)', () => {
    const offline = TOOLS.filter((t) => t.executionMode === 'offline');
    const hybrid = TOOLS.filter((t) => t.executionMode === 'hybrid');
    const online = TOOLS.filter((t) => t.executionMode === 'online');

    expect(offline).toHaveLength(59);
    expect(hybrid).toHaveLength(5);
    expect(online).toHaveLength(7);
    expect(offline.length + hybrid.length + online.length).toBe(71);
  });

  it('defines exact F1-F8 Shop Mode default pins', () => {
    expect(DEFAULT_PINNED_TOOL_IDS).toHaveLength(8);
    expect(DEFAULT_PINNED_TOOL_IDS).toEqual(EXPECTED_DEFAULT_PINS);
    for (const id of DEFAULT_PINNED_TOOL_IDS) {
      expect(TOOL_BY_ID[id]).toBeDefined();
    }
  });

  it('keeps 100% English titles, descriptions, suite labels, and keywords with zero Coming Soon stubs', () => {
    const banglaRegex = /[\u0980-\u09FF]/;
    const stubRegex = /coming\s*soon|placeholder\s*stub|todo:\s*implement/i;

    for (const suite of TOOL_SUITES) {
      expect(suite.title.trim().length).toBeGreaterThan(3);
      expect(suite.description.trim().length).toBeGreaterThan(10);
      expect(banglaRegex.test(suite.title)).toBe(false);
      expect(banglaRegex.test(suite.description)).toBe(false);
      expect(stubRegex.test(suite.title)).toBe(false);
      expect(stubRegex.test(suite.description)).toBe(false);
    }

    for (const tool of TOOLS) {
      expect(tool.title.trim().length).toBeGreaterThan(3);
      expect(tool.description.trim().length).toBeGreaterThan(15);
      expect(tool.keywords.length).toBeGreaterThanOrEqual(3);
      expect(banglaRegex.test(tool.title)).toBe(false);
      expect(banglaRegex.test(tool.description)).toBe(false);
      expect(stubRegex.test(tool.title)).toBe(false);
      expect(stubRegex.test(tool.description)).toBe(false);
      for (const kw of tool.keywords) {
        expect(banglaRegex.test(kw)).toBe(false);
      }
    }
  });

  it('verifies every tool component file src/tools/<suite>/<id>.tsx exists and has no Coming Soon stub', () => {
    const stubPattern = /coming\s+soon|under\s+construction|not\s+implemented\s+yet/i;

    for (const tool of TOOLS) {
      const filePath = path.join(
        WORKSPACE_ROOT,
        'src',
        'tools',
        tool.suite,
        `${tool.id}.tsx`,
      );
      expect(existsSync(filePath), `Missing tool component: ${filePath}`).toBe(true);

      const content = readFileSync(filePath, 'utf8');
      expect(content.length, `Tool file unexpectedly tiny: ${filePath}`).toBeGreaterThan(300);
      expect(
        content.includes('export default'),
        `Missing default export in ${filePath}`,
      ).toBe(true);
      expect(
        stubPattern.test(content),
        `Found stub marker in ${filePath}`,
      ).toBe(false);
    }
  });
});
