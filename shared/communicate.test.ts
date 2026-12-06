import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { compile, evaluate, initialState } from "./core";
import {
  assumptionReply,
  confidenceCounts,
  quadrantAxis,
  quadrantOf,
  readAssumptions,
  readClaims,
  readConfidence,
  readCorners,
  readQuadrant,
  readRanges,
} from "./core/communicate";
import { toMarkdown } from "./core/markdown";

describe("Assumptions", () => {
  test("reads strings and records, drops empties", () => {
    const r = readAssumptions(["A", { text: "B", why: "because" }, "", { why: "no text" }]);
    expect(r).toEqual({ ok: true, items: [{ text: "A", why: "" }, { text: "B", why: "because" }] });
  });
  test("reply text", () => {
    expect(assumptionReply("staging", "ok")).toBe("Assumption confirmed: staging");
    expect(assumptionReply("staging", "wrong", " prod ")).toBe("Assumption is wrong: staging → prod");
    expect(assumptionReply("staging", "wrong")).toBe("Assumption is wrong: staging");
  });
  test("rejects a non-list", () => expect(readAssumptions("x").ok).toBe(false));
});

describe("Claims", () => {
  test("confidence aliases and numbers", () => {
    expect(readConfidence("High")).toBe("verified");
    expect(readConfidence("medium")).toBe("likely");
    expect(readConfidence(0.95)).toBe("verified");
    expect(readConfidence(70)).toBe("likely");
    expect(readConfidence("nonsense")).toBeNull();
  });
  test("unknown or missing confidence is a guess, never verified", () => {
    const r = readClaims([{ text: "a" }, { text: "b", confidence: "sure-ish" }, "c"]);
    expect(r.ok && r.items.map((c) => c.confidence)).toEqual(["guess", "guess", "guess"]);
  });
  test("evidence, file and line", () => {
    const r = readClaims([{ text: "a", confidence: "verified", evidence: ["x", ""], file: "f.ts", line: "12" }]);
    expect(r.ok && r.items[0]).toEqual({ text: "a", confidence: "verified", evidence: ["x"], file: "f.ts", line: 12 });
    expect(r.ok && confidenceCounts(r.items)).toEqual({ verified: 1, likely: 0, guess: 0 });
  });
});

describe("Quadrant", () => {
  test("score scales keep the midline at middling", () => {
    expect(quadrantAxis([1, 5, 3])).toEqual({ min: 1, max: 5, mid: 3 });
    expect(quadrantAxis([0, 7])).toEqual({ min: 0, max: 10, mid: 5 });
    expect(quadrantAxis([20, 90])).toEqual({ min: 0, max: 100, mid: 50 });
    expect(quadrantAxis([200, 400]).mid).toBe(300);
  });
  test("corners", () => {
    const r = readQuadrant([{ label: "a", x: 4, y: 4 }, { label: "b", x: 1, y: 1 }, { label: "c", x: "x", y: 1 }]);
    expect(r.ok && r.items.length).toBe(2);
    const ax = quadrantAxis([1, 5]);
    expect(r.ok && quadrantOf(r.items[0]!, ax, ax)).toBe(1);
    expect(r.ok && quadrantOf(r.items[1]!, ax, ax)).toBe(2);
    expect(readCorners({ topLeft: "TL", bottomRight: "BR" })).toEqual(["TL", "", "", "BR"]);
    expect(readCorners(["a", "b"])).toEqual(["a", "b", "", ""]);
  });
  test("needs numeric points", () => expect(readQuadrant([{ label: "a" }]).ok).toBe(false));
});

describe("Range", () => {
  test("swaps reversed bounds and reads extras", () => {
    const r = readRanges([{ name: "a", low: 9, high: 3, likely: 5, actual: "4" }, { name: "skip" }]);
    expect(r).toEqual({
      ok: true,
      items: [{ name: "a", low: 3, high: 9, likely: 5, actual: 4, target: null, note: "" }],
    });
  });
});

describe("gallery examples", () => {
  for (const name of ["Assumptions", "Claims", "Quadrant", "Quadrant-risk", "Range", "Range-actuals"]) {
    test(`${name}.ui compiles, evaluates and has a markdown fallback`, () => {
      const src = readFileSync(join(__dirname, "..", "gallery", `${name}.ui`), "utf8");
      const { program, diagnostics } = compile(src);
      expect(diagnostics.filter((d) => d.severity === "error")).toEqual([]);
      const out = evaluate(program!, initialState(program!), new Map());
      expect(out.diagnostics.filter((d) => d.severity === "error")).toEqual([]);
      const md = toMarkdown(out.roots);
      expect(md).not.toMatch(/_\(.*(expects|needs)/);
      expect(md.length).toBeGreaterThan(40);
    });
  }
});
