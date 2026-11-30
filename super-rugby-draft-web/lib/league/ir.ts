// lib/league/ir.ts
// Injury reserve (IR), agreed with Ethan (Nov 2026):
// - One IR spot per team. Stored in rosters.data.irIds (playerIds = the rest of the team).
// - An IR player doesn't count towards the 20 or the position rules, isn't in any lineup and
//   doesn't score. He's still owned (nobody else can add or claim him) but can't be traded.
// - Only injured players, or players out for other reasons (personal reasons, etc.), can go in
//   IR - not Suspended / Starting / Sub / not named. Nobody is added straight into IR.
// - Moving a player to IR is allowed any time (a locked week's lineup doesn't change).
// - Once the IR player is healthy again, the team can't add free agents or trade (propose or
//   accept) until he's activated. Lineups and declining trades are still fine.
// - Waiver claims (Ethan, 30 Nov 2026): in the waiver week he turns fit, claims are made and
//   processed as usual (whether made before or after his status changed). From the next waiver
//   week on, no claims until he's activated. The week he was first seen fit is kept in
//   rosters.data.irFitSince ({ playerId: week }), noted by the 5-minute job (recordIrFitWeeks)
//   and cleared when he's injured again or leaves IR.
// - Activating: drop a player in the same move (no drop needed if the team has a free place),
//   or swap him with another injured player.
// - IR moves aren't listed in the Transactions tab.
import type { SupabaseClient } from "@supabase/supabase-js";
import { rosterSize, STANDARD_SQUAD, type SquadFormat } from "@/lib/league/squad";
import { rosterProblem, type RosterPlayer } from "@/lib/league/rosterChange";
import { currentStatusWeek, statusKind } from "@/lib/status/kind";
import { waiverProcessFromMs } from "@/lib/league/deadlines";
import { getSeason, SEASONS, totalFantasyWeeks } from "@/lib/season";

/** Standard's IR spots (a league's own: its squad format's `ir`). */
export const IR_SPOTS = 1;

/** rosters.data (old rows may have other shapes, so everything is optional). */
type RosterData = { playerIds?: unknown; irIds?: unknown; irFitSince?: unknown } | null | undefined;

const ids = (x: unknown): string[] =>
  Array.isArray(x) ? [...new Set(x.map((v) => String(v ?? "").trim()).filter(Boolean))] : [];

/** The team's players in IR (from rosters.data). */
export function irIdsOf(data: RosterData): string[] {
  return ids(data?.irIds);
}

/** For each IR player who is fit again: the waiver week he was first seen fit (rosters.data.irFitSince). */
export function irFitWeeksOf(data: RosterData): Record<string, number> {
  const raw = data?.irFitSince;
  const out: Record<string, number> = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
  for (const [id, w] of Object.entries(raw as Record<string, unknown>)) if (Number.isFinite(Number(w))) out[id] = Number(w);
  return out;
}

/** The irFitSince to save with a roster that's being rewritten (only players still in IR). */
export function keepIrFitSince(data: RosterData, ir: string[]): { irFitSince?: Record<string, number> } {
  const kept = Object.fromEntries(Object.entries(irFitWeeksOf(data)).filter(([id]) => ir.includes(id)));
  return Object.keys(kept).length ? { irFitSince: kept } : {};
}

/** The waiver week at a moment: the first fantasy week whose waiver deadline is still to come. */
export function waiverWeekAt(season: number, nowMs: number): number {
  if (!SEASONS[season]) return 1;
  const n = totalFantasyWeeks(getSeason(season));
  for (let w = 1; w <= n; w++) {
    const from = waiverProcessFromMs(season, w);
    if (from != null && from > nowMs) return w;
  }
  return n + 1;
}

/** The team's players not in IR (from rosters.data). */
export function activeIdsOf(data: RosterData): string[] {
  const ir = new Set(irIdsOf(data));
  return ids(data?.playerIds).filter((id) => !ir.has(id));
}

/** Everyone the team owns, IR included (for "is this player taken?"). */
export function ownedIdsOf(data: RosterData): string[] {
  return [...new Set([...ids(data?.playerIds), ...irIdsOf(data)])];
}

/** Can a player with this status go in IR? Injured, or out for another reason. */
export function irEligible(status: string | null | undefined): boolean {
  const k = statusKind(status);
  return k === "injured" || k === "out" || k === "questionable";
}

export type IrAction =
  | { action: "move"; playerId: string } // active -> IR
  | { action: "activate"; playerId: string; dropPlayerId?: string | null } // IR -> active (dropping someone if full)
  | { action: "swap"; playerId: string; swapPlayerId: string }; // IR player <-> another injured player

export type IrResult =
  | { ok: true; active: string[]; ir: string[]; dropped: string | null; toIr: string | null; fromIr: string | null }
  | { ok: false; error: string };

const nameOf = (players: Map<string, RosterPlayer>, id: string) => {
  const p = players.get(id);
  return p ? `${p.firstName} ${p.lastName}` : id;
};

/**
 * The roster after an IR move, or why it isn't allowed.
 * statusOf(id): the player's status right now (this week's team list / injury list, else his card).
 */
export function applyIrAction(
  input: { active: string[]; ir: string[] },
  a: IrAction,
  players: Map<string, RosterPlayer>,
  statusOf: (id: string) => string | null,
  format: SquadFormat = STANDARD_SQUAD
): IrResult {
  const active = [...input.active];
  const ir = [...input.ir];
  const notEligible = (id: string) =>
    `Only injured players (or players out for reasons like personal leave) can go in IR - ${nameOf(players, id)} isn't`;

  if (a.action === "move") {
    if (!active.includes(a.playerId)) return { ok: false, error: "That player isn't in your team" };
    if (format.ir <= 0) return { ok: false, error: "This league has no IR spots" };
    if (ir.length >= format.ir) return { ok: false, error: format.ir === 1 ? "Your IR spot is already taken" : "Your IR spots are all taken" };
    if (!irEligible(statusOf(a.playerId))) return { ok: false, error: notEligible(a.playerId) };
    return {
      ok: true,
      active: active.filter((id) => id !== a.playerId),
      ir: [...ir, a.playerId],
      dropped: null,
      toIr: a.playerId,
      fromIr: null,
    };
  }

  if (!ir.includes(a.playerId)) return { ok: false, error: "That player isn't in your IR spot" };
  const restIr = ir.filter((id) => id !== a.playerId);

  if (a.action === "activate") {
    const drop = a.dropPlayerId ? String(a.dropPlayerId) : null;
    if (drop && !active.includes(drop)) return { ok: false, error: "The player to drop isn't in your team" };
    const next = [...active.filter((id) => id !== drop), a.playerId];
    if (next.length > rosterSize(format)) {
      return { ok: false, error: `Your team is full - choose a player to drop to make room for ${nameOf(players, a.playerId)}` };
    }
    const problem = rosterProblem(next, players, active, format);
    if (problem) return { ok: false, error: problem };
    return { ok: true, active: next, ir: restIr, dropped: drop, toIr: null, fromIr: a.playerId };
  }

  // swap
  if (!active.includes(a.swapPlayerId)) return { ok: false, error: "That player isn't in your team" };
  if (!irEligible(statusOf(a.swapPlayerId))) return { ok: false, error: notEligible(a.swapPlayerId) };
  const next = [...active.filter((id) => id !== a.swapPlayerId), a.playerId];
  const problem = rosterProblem(next, players, active, format);
  if (problem) return { ok: false, error: problem };
  return { ok: true, active: next, ir: [...restIr, a.swapPlayerId], dropped: null, toIr: a.swapPlayerId, fromIr: a.playerId };
}

/** The IR player who is healthy again (so must be activated before free-agent adds / trades), if any. */
export function healthyIrPlayerId(ir: string[], statusOf: (id: string) => string | null): string | null {
  return ir.find((id) => !irEligible(statusOf(id))) ?? null;
}

/**
 * The IR player who stops this week's waiver claims, if any: fit again since an earlier waiver
 * week. One with no week noted yet counts as turning fit this week (claims go ahead).
 */
export function irClaimsBlockedBy(
  ir: string[],
  statusOf: (id: string) => string | null,
  fitWeeks: Record<string, number>,
  claimsWeek: number
): string | null {
  return ir.find((id) => !irEligible(statusOf(id)) && (fitWeeks[id] ?? claimsWeek) < claimsWeek) ?? null;
}

export type IrBlockWhat = "adds" | "claims" | "trades";

export function healthyIrMessage(name: string, mine = true, what: IrBlockWhat = "trades"): string {
  if (!mine) return `The other team has to activate ${name} from their IR spot before they can trade`;
  const doing = what === "adds" ? "adding free agents" : what === "claims" ? "making waiver claims" : "trading";
  return `${name} is fit again - bring him back from your IR spot (Team Selection) before ${doing}`;
}

// ---------------------------------------------------------------------------
// Database helpers (server only)

/** Players' statuses right now: this week's (team list / injury list), else their card status. */
export async function loadCurrentStatuses(
  db: SupabaseClient,
  season: number,
  playerIds: string[],
  nowMs: number = Date.now()
): Promise<Map<string, string | null>> {
  const out = new Map<string, string | null>();
  const unique = [...new Set(playerIds.filter(Boolean))];
  if (!unique.length) return out;
  const week = currentStatusWeek(season, nowMs);
  for (let i = 0; i < unique.length; i += 200) {
    const chunk = unique.slice(i, i + 200);
    const [cards, weekly] = await Promise.all([
      db.from("players").select("id, status").eq("season", season).in("id", chunk),
      db.from("player_week_status").select("player_id, status").eq("season", season).eq("week", week).in("player_id", chunk),
    ]);
    if (cards.error) throw cards.error;
    if (weekly.error) throw weekly.error;
    for (const p of cards.data ?? []) {
      const s = String(p.status ?? "").trim();
      out.set(p.id, s && s !== "-" ? s : null);
    }
    for (const w of weekly.data ?? []) {
      const s = String(w.status ?? "").trim();
      if (s) out.set(w.player_id, s);
    }
  }
  return out;
}

/**
 * If this team's IR player is fit again, the message explaining why it can't add / claim /
 * trade; otherwise null.
 */
export async function healthyIrBlock(
  db: SupabaseClient,
  season: number,
  rosterData: RosterData,
  /** what's being blocked; for "claims", `claimsWeek` is the waiver week of the claims */
  opts: { mine?: boolean; nowMs?: number; what: IrBlockWhat; claimsWeek?: number }
): Promise<string | null> {
  const ir = irIdsOf(rosterData);
  if (!ir.length) return null;
  const statuses = await loadCurrentStatuses(db, season, ir, opts.nowMs);
  const statusOf = (x: string) => statuses.get(x) ?? null;
  const id =
    opts.what === "claims" && opts.claimsWeek != null
      ? irClaimsBlockedBy(ir, statusOf, irFitWeeksOf(rosterData), opts.claimsWeek)
      : healthyIrPlayerId(ir, statusOf);
  if (!id) return null;
  const { data } = await db.from("players").select("first_name, last_name").eq("season", season).eq("id", id).maybeSingle();
  const name = data ? `${data.first_name} ${data.last_name}` : id;
  return healthyIrMessage(name, opts.mine ?? true, opts.what);
}

/**
 * Notes the waiver week each IR player is first seen fit again (and clears it once he's injured
 * again or out of IR), for the waiver-claims rule above. Run by the 5-minute job, so the week is
 * right even when nobody opens the site. Only writes a roster that hasn't changed since it was read.
 */
export async function recordIrFitWeeks(db: SupabaseClient, season: number, nowMs: number = Date.now()): Promise<number> {
  const { data: leagues, error: lErr } = await db.from("leagues").select("id").eq("season", season).eq("draft_status", "complete");
  if (lErr) throw lErr;
  const leagueIds = (leagues ?? []).map((l) => l.id);
  if (!leagueIds.length) return 0;
  const { data: rows, error: rErr } = await db.from("rosters").select("league_id, team_id, data, updated_at").in("league_id", leagueIds);
  if (rErr) throw rErr;
  const withIr = (rows ?? []).filter((r) => irIdsOf(r.data).length || Object.keys(irFitWeeksOf(r.data)).length);
  if (!withIr.length) return 0;
  const statuses = await loadCurrentStatuses(db, season, withIr.flatMap((r) => irIdsOf(r.data)), nowMs);
  const week = waiverWeekAt(season, nowMs);
  let changed = 0;
  for (const r of withIr) {
    const ir = irIdsOf(r.data);
    const before = irFitWeeksOf(r.data);
    const next: Record<string, number> = {};
    for (const id of ir) if (!irEligible(statuses.get(id) ?? null)) next[id] = before[id] ?? week;
    if (JSON.stringify(next) === JSON.stringify(before)) continue;
    const data = { ...(r.data as Record<string, unknown>) };
    if (Object.keys(next).length) data.irFitSince = next;
    else delete data.irFitSince;
    const q = db.from("rosters").update({ data }).eq("league_id", r.league_id).eq("team_id", r.team_id);
    const { data: saved, error } = await (r.updated_at == null ? q.is("updated_at", null) : q.eq("updated_at", r.updated_at)).select("team_id");
    if (error) throw error;
    if (saved?.length) changed++;
  }
  return changed;
}
