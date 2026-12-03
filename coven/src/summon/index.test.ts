// summon/index.test.ts — tests for cell creation
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdirSync, writeFileSync, existsSync, rmSync, mkdtempSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createCell, type WitchCellOptions } from "./index.ts";

describe("createCell", () => {
  let testRoot: string;
  let subjectPath: string;

  beforeEach(() => {
    testRoot = mkdtempSync(join(tmpdir(), "summon-test-"));
  });

  afterEach(() => {
    if (testRoot && existsSync(testRoot)) {
      rmSync(testRoot, { recursive: true, force: true });
    }
    // Clean up any cells created
    const cells = tmpdir();
    for (const name of readdirSync(cells)) {
      if (name.startsWith("coven-cell-")) {
        try {
          rmSync(join(cells, name), { recursive: true, force: true });
        } catch {}
      }
    }
  });

  it("creates a cell for a tabletop game with rulebook.md", async () => {
    subjectPath = join(testRoot, "game");
    mkdirSync(subjectPath, { recursive: true });
    writeFileSync(join(subjectPath, "rulebook.md"), "# Rules");
    writeFileSync(join(subjectPath, "grimoire.json"), "{}");

    const opts: WitchCellOptions = {
      role: "witch",
      letter: "a",
      subject: "test-game",
      subjectPath,
    };

    const cell = await createCell(opts);
    expect(existsSync(join(cell, "inputs", "rulebook.md"))).toBe(true);
    expect(existsSync(join(cell, "inputs", "grimoire.json"))).toBe(true);
    expect(existsSync(join(cell, ".kiro", "coven-cell.json"))).toBe(true);

    rmSync(cell, { recursive: true, force: true });
  });

  it("creates a cell for a promo store with promotions.md and catalog.csv", async () => {
    subjectPath = join(testRoot, "store");
    mkdirSync(subjectPath, { recursive: true });
    writeFileSync(join(subjectPath, "promotions.md"), "# Promotions");
    writeFileSync(join(subjectPath, "catalog.csv"), "sku,name,price\n");
    writeFileSync(join(subjectPath, "grimoire.json"), "{}");

    const opts: WitchCellOptions = {
      role: "witch",
      letter: "b",
      subject: "test-store",
      subjectPath,
    };

    const cell = await createCell(opts);
    expect(existsSync(join(cell, "inputs", "promotions.md"))).toBe(true);
    expect(existsSync(join(cell, "inputs", "catalog.csv"))).toBe(true);
    expect(existsSync(join(cell, "inputs", "grimoire.json"))).toBe(true);
    expect(existsSync(join(cell, "inputs", "rulebook.md"))).toBe(false);
    expect(existsSync(join(cell, ".kiro", "coven-cell.json"))).toBe(true);

    rmSync(cell, { recursive: true, force: true });
  });

  it("does not crash when rulebook.md is missing", async () => {
    subjectPath = join(testRoot, "minimal");
    mkdirSync(subjectPath, { recursive: true });
    writeFileSync(join(subjectPath, "grimoire.json"), "{}");

    const opts: WitchCellOptions = {
      role: "witch",
      letter: "c",
      subject: "minimal",
      subjectPath,
    };

    const cell = await createCell(opts);
    expect(existsSync(join(cell, "inputs", "grimoire.json"))).toBe(true);
    expect(existsSync(join(cell, "inputs", "rulebook.md"))).toBe(false);

    rmSync(cell, { recursive: true, force: true });
  });
});
