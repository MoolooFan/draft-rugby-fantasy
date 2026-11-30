// Run: npx tsx scripts/tests/trades.test.ts — who each team has after a trade (lib/trades/swap.ts;
// Ethan, 30 Nov 2026): uneven trades, the squad limit, and fit IR players being tradeable.
import { tradeSizeProblem, tradeSwap, type TradeSide } from "../../lib/trades/swap";

let failures = 0;
const check = (name: string, ok: boolean, extra = "") => {
  if (!ok) failures++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${extra ? `  — ${extra}` : ""}`);
};

const squad = (prefix: string, n: number) => Array.from({ length: n }, (_, i) => `${prefix}${i + 1}`);
const fit = new Set(["aIrFit", "bIrFit"]);
const fitInIr = (id: string) => fit.has(id);
const A: TradeSide = { active: squad("a", 20), ir: ["aIrFit"] };
const B: TradeSide = { active: squad("b", 19), ir: ["bIrHurt"] };

{
  const r = tradeSwap(A, B, ["a1", "a2"], ["b1"], fitInIr);
  check("2-for-1: the side giving two goes down to 19", r.ok && r.from.active.length === 19 && !r.from.active.includes("a1") && r.from.active.includes("b1"));
  check("2-for-1: the side getting two goes up by one (19 -> 20, fine)", r.ok && r.to.active.length === 20 && tradeSizeProblem(r.to, 20, false) === null);
}
{
  const r = tradeSwap(B, A, ["b1", "b2"], ["a1"], fitInIr);
  check("2-for-1 into a full team of 20: over the limit", r.ok && r.to.active.length === 21 && (tradeSizeProblem(r.to, 20, false) ?? "").includes("21 players"));
}
{
  const r = tradeSwap(A, B, ["aIrFit"], ["b1"], fitInIr);
  check("a fit IR player can be traded: he joins their squad", r.ok && r.to.active.includes("aIrFit") && !r.to.active.includes("b1"));
  check("...and his old team's IR spot is free", r.ok && r.from.ir.length === 0 && r.movedFromIr.join() === "aIrFit");
  check("...his old team now has 21 (20 + the player it got): over the limit", r.ok && r.from.active.length === 21 && tradeSizeProblem(r.from, 20, true) !== null);
}
{
  const r = tradeSwap({ active: squad("a", 19), ir: ["aIrFit"] }, B, ["aIrFit"], ["b1"], fitInIr);
  check("fit IR player for one of theirs, from a team of 19: both fine", r.ok && r.from.active.length === 20 && r.to.active.length === 19);
}
{
  const r = tradeSwap(A, B, ["a1"], ["bIrHurt"], fitInIr);
  check("a player still injured in IR can't be traded", !r.ok && r.error.includes("injured in IR"));
}
{
  const r = tradeSwap(A, B, ["zz"], ["b1"], fitInIr);
  check("a player the team doesn't have can't be offered", !r.ok);
}
{
  const r = tradeSwap(A, B, ["a1"], ["b1"], fitInIr);
  check("having a fit player in IR doesn't stop a 1-for-1", r.ok && r.from.ir.join() === "aIrFit" && r.from.active.length === 20);
}

console.log(failures ? `\n${failures} FAILED` : "\nAll passed");
process.exit(failures ? 1 : 0);
