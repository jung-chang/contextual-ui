// Contextual UI's communication components: what an agent assumes (Assumptions),
// how sure it is (Claims), where options sit on two measures (Quadrant) and how
// uncertain a number is (Range). Pure readers, shared by the renderer and the
// markdown fallback, so both read a spec the same way.
import { isPlainObject } from "./evaluate";
import type { Value } from "./types";

type Rec = { readonly [key: string]: Value };

function asRec(value: Value | undefined): Rec | null {
  return value !== undefined && isPlainObject(value) ? (value as Rec) : null;
}

function str(value: Value | undefined): string {
  if (value === undefined || value === null) return "";
  if (typeof value === "object") return "";
  return String(value).trim();
}

function num(value: Value | undefined): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value === "string" && value.trim() !== "") {
    const n = Number(value.trim());
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

function items(value: Value | undefined): readonly Value[] {
  return Array.isArray(value) ? value : [];
}

type Read<T> = { readonly ok: true; readonly items: readonly T[] } | { readonly ok: false; readonly error: string };

// ── Assumptions ────────────────────────────────────────────────────────────

export interface Assumption {
  readonly text: string;
  readonly why: string;
}

/** Strings or {text, why?}; empty texts are dropped. */
export function readAssumptions(value: Value | undefined): Read<Assumption> {
  if (!Array.isArray(value)) return { ok: false, error: "Assumptions expects a list of strings or {text, why?}" };
  const out = items(value).flatMap((raw): Assumption[] => {
    const item = asRec(raw);
    const text = item ? str(item.text ?? item.title) : str(raw);
    return text === "" ? [] : [{ text, why: item ? str(item.why ?? item.detail) : "" }];
  });
  return { ok: true, items: out };
}

export function assumptionReply(text: string, verdict: "ok" | "wrong", correction = ""): string {
  if (verdict === "ok") return `Assumption confirmed: ${text}`;
  return correction.trim() === ""
    ? `Assumption is wrong: ${text}`
    : `Assumption is wrong: ${text} → ${correction.trim()}`;
}

// ── Claims ─────────────────────────────────────────────────────────────────

export type Confidence = "verified" | "likely" | "guess";

export const CONFIDENCE_ORDER: readonly Confidence[] = ["verified", "likely", "guess"];

export const CONFIDENCE_LABEL: Readonly<Record<Confidence, string>> = {
  verified: "Verified",
  likely: "Likely",
  guess: "Guess",
};

const CONFIDENCE_ALIASES: Readonly<Record<string, Confidence>> = {
  verified: "verified",
  confirmed: "verified",
  checked: "verified",
  proven: "verified",
  high: "verified",
  certain: "verified",
  likely: "likely",
  probable: "likely",
  medium: "likely",
  moderate: "likely",
  guess: "guess",
  low: "guess",
  unverified: "guess",
  unknown: "guess",
  speculative: "guess",
};

export function readConfidence(value: Value | undefined): Confidence | null {
  if (typeof value === "number" && Number.isFinite(value)) {
    const ratio = value > 1 ? value / 100 : value;
    return ratio >= 0.9 ? "verified" : ratio >= 0.6 ? "likely" : "guess";
  }
  return CONFIDENCE_ALIASES[str(value).toLowerCase()] ?? null;
}

export interface Claim {
  readonly text: string;
  readonly confidence: Confidence;
  readonly evidence: readonly string[];
  readonly file: string;
  readonly line: number | null;
}

/** {text, confidence, evidence?, file?, line?}; a missing or unknown confidence reads as a guess, never as verified. */
export function readClaims(value: Value | undefined): Read<Claim> {
  if (!Array.isArray(value)) return { ok: false, error: "Claims expects a list of {text, confidence, evidence?}" };
  const out = items(value).flatMap((raw): Claim[] => {
    const item = asRec(raw);
    if (!item) {
      const text = str(raw);
      return text === "" ? [] : [{ text, confidence: "guess", evidence: [], file: "", line: null }];
    }
    const text = str(item.text ?? item.claim ?? item.title);
    if (text === "") return [];
    const evidence = Array.isArray(item.evidence)
      ? item.evidence.map(str).filter((e) => e !== "")
      : str(item.evidence) === ""
        ? []
        : [str(item.evidence)];
    const line = num(item.line);
    return [
      {
        text,
        confidence: readConfidence(item.confidence ?? item.status) ?? "guess",
        evidence,
        file: str(item.file),
        line: line === null ? null : Math.max(1, Math.round(line)),
      },
    ];
  });
  return { ok: true, items: out };
}

export function confidenceCounts(claims: readonly Claim[]): Readonly<Record<Confidence, number>> {
  const counts: Record<Confidence, number> = { verified: 0, likely: 0, guess: 0 };
  for (const c of claims) counts[c.confidence] += 1;
  return counts;
}

// ── Quadrant ───────────────────────────────────────────────────────────────

export interface QuadrantItem {
  readonly label: string;
  readonly x: number;
  readonly y: number;
  readonly note: string;
  readonly tone: string;
}

export interface QuadrantAxis {
  readonly min: number;
  readonly max: number;
  readonly mid: number;
}

/**
 * The axis domain for scores: the usual 1–5, 0–10 or 0–100 when every value fits, so the
 * middle line means "middling"; other data gets its own range, padded so no point sits on the rim.
 */
export function quadrantAxis(values: readonly number[]): QuadrantAxis {
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  for (const [min, max] of [
    [1, 5],
    [0, 5],
    [0, 10],
    [0, 100],
  ] as const) {
    if (lo >= min && hi <= max) return { min, max, mid: (min + max) / 2 };
  }
  const pad = (hi - lo || Math.abs(hi) || 1) * 0.1;
  return { min: lo - pad, max: hi + pad, mid: (lo + hi) / 2 };
}

export function readQuadrant(value: Value | undefined): Read<QuadrantItem> {
  if (!Array.isArray(value)) return { ok: false, error: "Quadrant expects a list of {label, x, y, note?}" };
  const out = items(value).flatMap((raw): QuadrantItem[] => {
    const item = asRec(raw);
    if (!item) return [];
    const x = num(item.x);
    const y = num(item.y);
    if (x === null || y === null) return [];
    return [{ label: str(item.label ?? item.name ?? item.title), x, y, note: str(item.note ?? item.detail), tone: str(item.tone) }];
  });
  if (out.length === 0) return { ok: false, error: "Quadrant needs items with numeric x and y" };
  return { ok: true, items: out };
}

/** Corner names [top-left, top-right, bottom-left, bottom-right] from a list or {topLeft, topRight, bottomLeft, bottomRight}. */
export function readCorners(value: Value | undefined): readonly [string, string, string, string] {
  if (Array.isArray(value)) return [str(value[0]), str(value[1]), str(value[2]), str(value[3])];
  const rec = asRec(value);
  if (rec) return [str(rec.topLeft), str(rec.topRight), str(rec.bottomLeft), str(rec.bottomRight)];
  return ["", "", "", ""];
}

/** Which corner a point is in: 0 top-left, 1 top-right, 2 bottom-left, 3 bottom-right; on a midline counts as high. */
export function quadrantOf(item: QuadrantItem, x: QuadrantAxis, y: QuadrantAxis): 0 | 1 | 2 | 3 {
  const right = item.x >= x.mid;
  const top = item.y >= y.mid;
  return top ? (right ? 1 : 0) : right ? 3 : 2;
}

// ── Range ──────────────────────────────────────────────────────────────────

export interface RangeItem {
  readonly name: string;
  readonly low: number;
  readonly high: number;
  readonly likely: number | null;
  readonly actual: number | null;
  readonly target: number | null;
  readonly note: string;
}

/** {name, low, high, likely?, actual?, target?}; low and high are swapped when reversed. */
export function readRanges(value: Value | undefined): Read<RangeItem> {
  if (!Array.isArray(value)) return { ok: false, error: "Range expects a list of {name, low, high, likely?, actual?}" };
  const out = items(value).flatMap((raw): RangeItem[] => {
    const item = asRec(raw);
    if (!item) return [];
    const a = num(item.low ?? item.min);
    const b = num(item.high ?? item.max);
    if (a === null || b === null) return [];
    return [
      {
        name: str(item.name ?? item.label ?? item.title),
        low: Math.min(a, b),
        high: Math.max(a, b),
        likely: num(item.likely ?? item.mid ?? item.expected),
        actual: num(item.actual),
        target: num(item.target),
        note: str(item.note ?? item.detail),
      },
    ];
  });
  if (out.length === 0) return { ok: false, error: "Range needs items with numeric low and high" };
  return { ok: true, items: out };
}

/** Every number a Range draws, for its shared axis. */
export function rangeValues(ranges: readonly RangeItem[]): number[] {
  return ranges.flatMap((r) => [r.low, r.high, r.likely, r.actual, r.target].filter((v): v is number => v !== null));
}
