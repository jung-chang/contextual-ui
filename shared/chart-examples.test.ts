import { expect, test } from "vitest";
import { compile, evaluate, initialState } from "./core";
import { AGENT_INSTRUCTIONS } from "./instructions";

const specs = [
  ...[...AGENT_INSTRUCTIONS.matchAll(/```ui\n([\s\S]*?)```/g)].map((m) => m[1]!),
  'Card("x", [Chart("area", ["a","b","c"], {x: [1,2,3], y: [2,1,4]}, stacked: true), Chart("scatter", ["1","2","5"], {pts: [3,1,4]}), Chart("radar", ["Speed","Cost","Ops"], {A: [4,2,5], B: [3,5,2]}), Button("Ghost", variant: "ghost"), Button("Out", variant: "outline")])',
];
test.each(specs.map((s, i) => [i, s]))("spec %i compiles and evaluates", (_, src) => {
  const { program, diagnostics } = compile(src as string);
  expect(diagnostics.filter((d) => d.severity === "error")).toEqual([]);
  const out = evaluate(program!, initialState(program!), new Map());
  expect(out.diagnostics.filter((d) => d.severity === "error")).toEqual([]);
});
