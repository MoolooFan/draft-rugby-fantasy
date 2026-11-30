// lib/trades/swap.ts
// Who each team has after a trade (Ethan, 30 Nov 2026):
// - Trades don't need the same number of players each side (a 2-for-1 is fine), as long as
//   neither team ends up with more than the squad's limit (not counting IR) and both keep the
//   position rules (checked with lib/league/rosterChange.ts rosterProblem).
// - A player in IR can be traded like anyone else, fit or still injured: he joins the other
//   team's squad (they can put him in their own IR) and his old team's IR spot is free.
// - Having a fit player in IR doesn't stop a team trading.
// - The team accepting can drop players to make room (Ethan, 30 Nov 2026; tradeDropNeed). The
//   team proposing can't go over the limit.
// Pure, so the server routes and the tests use the same rules.

export type TradeSide = {
  /** the team's players not in IR */
  active: string[];
  /** its players in IR */
  ir: string[];
};

export type TradeSwapResult =
  | { ok: true; from: TradeSide; to: TradeSide; movedFromIr: string[] }
  | { ok: false; error: string };

/** The two teams after the trade. `from` offers `offered`, `to` gives `requested`. */
export function tradeSwap(
  from: TradeSide,
  to: TradeSide,
  offered: string[],
  requested: string[],
  nameOf: (id: string) => string = (id) => id
): TradeSwapResult {
  const check = (side: TradeSide, ids: string[], whose: string): string | null => {
    for (const id of ids) if (!side.active.includes(id) && !side.ir.includes(id)) return `${whose} doesn't have ${nameOf(id)}`;
    return null;
  };
  const fromErr = check(from, offered, "Your team");
  if (fromErr) return { ok: false, error: fromErr };
  const toErr = check(to, requested, "The other team");
  if (toErr) return { ok: false, error: toErr };

  const nextFrom: TradeSide = {
    active: [...from.active.filter((id) => !offered.includes(id)), ...requested.filter((id) => !from.active.includes(id))],
    ir: from.ir.filter((id) => !offered.includes(id)),
  };
  const nextTo: TradeSide = {
    active: [...to.active.filter((id) => !requested.includes(id)), ...offered.filter((id) => !to.active.includes(id))],
    ir: to.ir.filter((id) => !requested.includes(id)),
  };
  const movedFromIr = [...offered.filter((id) => from.ir.includes(id)), ...requested.filter((id) => to.ir.includes(id))];
  return { ok: true, from: nextFrom, to: nextTo, movedFromIr };
}

/**
 * The team accepting a trade that would put it over the limit drops players to make room: how
 * many, and who it can choose from (its own players staying, not the ones coming in).
 */
export function tradeDropNeed(toAfter: TradeSide, incoming: string[], max: number): { count: number; candidates: string[] } {
  const count = Math.max(0, toAfter.active.length - max);
  return { count, candidates: count ? toAfter.active.filter((id) => !incoming.includes(id)) : [] };
}

/** Why a team would have too many players after a trade, or null. */
export function tradeSizeProblem(after: TradeSide, max: number, mine: boolean): string | null {
  if (after.active.length <= max) return null;
  return mine
    ? `You'd have ${after.active.length} players - the most is ${max} (not counting IR)`
    : `They'd have ${after.active.length} players - the most is ${max} (not counting IR)`;
}
