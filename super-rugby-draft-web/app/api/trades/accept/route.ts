import { NextResponse } from "next/server";
import { loadSquadFormat } from "@/lib/league/squadServer";
import { postTradeResult } from "@/lib/chat/server";
import { supabaseAdmin } from "@/lib/supabase/server";
import { getServerUsername } from "@/lib/serverSession";
import { cancelPendingTradesTouchingPlayers, cancelInvalidPendingTradesForTeams } from "@/lib/trades/cancelPendingTrades";
import { isPastWeekDeadline } from "@/lib/trades/deadlines";
import { loadRosterPlayers, rosterProblem, updateLineupsAfterRosterChange } from "@/lib/league/rosterChange";
import { irIdsOf, keepIrFitSince } from "@/lib/league/ir";
import { tradeDropNeed, tradeSizeProblem, tradeSwap } from "@/lib/trades/swap";
import { rosterSize } from "@/lib/league/squad";
import { recordDrop } from "@/lib/league/drops";
import { loadTradeBlock, tradeBlockedMessage } from "@/lib/league/eliminated";

type TradeOfferRow = {
  id: string;
  league_id: string;
  week: number;
  from_team_id: string;
  to_team_id: string;
    offer_player_ids: string[];
  request_player_ids: string[];
  status: string;
};

/**
 * Accepting would put your team over the limit: the reply asks you to pick who to drop
 * (code NEEDS_DROP, with how many and who from; components/trades/useTradeAccept.tsx).
 */
class NeedsDrop extends Error {
  constructor(public count: number, public candidates: string[], message: string) {
    super(message);
  }
}

function normId(x: any) {
  return String(x ?? "").trim();
}

function uniq(arr: string[]) {
  return Array.from(new Set(arr.map(normId).filter(Boolean)));
}

/**
 * Roster data is stored as JSON in rosters.data.
 * This tries to locate the array of player IDs in common shapes:
 * - { playerIds: [...] }
 * - { players: [...] }
 * - { squad: [...] }
 * - { roster: [...] }
 * - [ ... ]  (data itself is an array)
 */
function extractPlayerIds(rosterData: any): { key: string | null; ids: string[] } {
  if (!rosterData) return { key: null, ids: [] };

  // If rosterData itself is an array of ids
  if (Array.isArray(rosterData)) {
    return { key: "__root_array__", ids: rosterData.map(normId).filter(Boolean) };
  }

  if (typeof rosterData === "object") {
    // 1) direct id arrays
    const candidates = ["playerIds", "players", "squad", "roster", "ids"];
    for (const k of candidates) {
      const v = (rosterData as any)[k];
      if (Array.isArray(v)) return { key: k, ids: v.map(normId).filter(Boolean) };
    }

    // 2) slots + wildcards (your app shape)
    const ids: string[] = [];
    const slots = (rosterData as any).slots ?? {};
    if (slots && typeof slots === "object") {
      for (const arr of Object.values(slots)) {
        for (const p of (arr as any[]) ?? []) {
          if (p?.id) ids.push(normId(p.id));
        }
      }
    }
    for (const p of ((rosterData as any).wildcards ?? []) as any[]) {
      if (p?.id) ids.push(normId(p.id));
    }
    const clean = ids.filter(Boolean);
    if (clean.length) return { key: "__derived_from_slots__", ids: clean };
  }

  return { key: null, ids: [] };
}

function writePlayerIds(rosterData: any, key: string | null, ids: string[]) {
  if (key === "__root_array__") return ids;

  // If the roster was derived from slots/wildcards, DON'T try to rewrite slots (server doesn't have player objects).
  // Instead, store/overwrite a canonical playerIds array alongside whatever else is there.
  if (key === "__derived_from_slots__") {
    return { ...(rosterData ?? {}), playerIds: ids };
  }

  if (!rosterData || typeof rosterData !== "object" || Array.isArray(rosterData)) {
    return { playerIds: ids };
  }
  if (!key) return { ...(rosterData as any), playerIds: ids };
  return { ...(rosterData as any), [key]: ids };
}

export async function POST(req: Request) {
  // 1) Must be logged in
  const username = await getServerUsername();
  if (!username) {
    return NextResponse.json({ ok: false, error: "Not signed in" }, { status: 401 });
  }

  // 2) Read payload
  const body = await req.json().catch(() => null);
  const tradeOfferId = String(body?.tradeOfferId ?? "").trim();
  // players the accepting team drops to make room (when the trade would put it over the limit)
  const dropPlayerIds: string[] = Array.isArray(body?.dropPlayerIds) ? uniq(body.dropPlayerIds) : [];

  if (!tradeOfferId) {
    return NextResponse.json({ ok: false, error: "Missing tradeOfferId" }, { status: 400 });
  }

  // 3) Load offer
  const { data: offer, error: offerErr } = await supabaseAdmin
    .from("trade_offers")
    .select("id, league_id, week, from_team_id, to_team_id, offer_player_ids, request_player_ids, status")
    .eq("id", tradeOfferId)
    .single<TradeOfferRow>();

  if (offerErr || !offer) {
    return NextResponse.json({ ok: false, error: "Trade offer not found" }, { status: 404 });
  }

  // 4) Only pending offers can be accepted
  const status = String(offer.status ?? "").toLowerCase();
  if (status !== "pending") {
    return NextResponse.json({ ok: false, error: `Trade is not pending (status=${offer.status})` }, { status: 400 });
  }

  // 4b) Block if selection deadline passed for this trade week
const now = Date.now();
if (isPastWeekDeadline(offer.week, now)) {
  // Auto-cancel it
  await supabaseAdmin
    .from("trade_offers")
    .update({ status: "cancelled", updated_at: new Date().toISOString() })
    .eq("id", offer.id)
    .eq("status", "pending");

  return NextResponse.json(
    { ok: false, error: "Trade expired (selection deadline passed)" },
    { status: 400 }
  );
}

  // 5) Verify current user owns the *to_team*
  const { data: toTeam, error: toTeamErr } = await supabaseAdmin
    .from("teams")
    .select("id, owner_username")
    .eq("id", offer.to_team_id)
    .single<any>();

  if (toTeamErr || !toTeam) {
    return NextResponse.json({ ok: false, error: "to_team not found" }, { status: 400 });
  }

  const owner = String(toTeam.owner_username ?? "").toLowerCase();
  if (owner !== String(username).toLowerCase()) {
    return NextResponse.json({ ok: false, error: "Only the receiving team owner can accept this trade" }, { status: 403 });
  }

  // 6) Lock offer by moving it to "processing" (prevents double-accept)
  const { data: processingOffer, error: lockErr } = await supabaseAdmin
    .from("trade_offers")
    .update({ status: "processing", updated_at: new Date().toISOString() })
    .eq("id", offer.id)
    .eq("status", "pending")
    .select("id")
    .maybeSingle();

  if (lockErr) {
    return NextResponse.json({ ok: false, error: "Failed to lock trade offer" }, { status: 500 });
  }
  if (!processingOffer) {
    return NextResponse.json({ ok: false, error: "Trade was already processed by someone else" }, { status: 409 });
  }

  try {
    const offered = uniq((offer.offer_player_ids ?? []) as any);
const requested = uniq((offer.request_player_ids ?? []) as any);

    if (offered.length === 0 || requested.length === 0) {
      throw new Error("Trade offer missing offered/requested players");
    }

    // 7) Load both rosters
    const { data: fromRoster, error: fromErr } = await supabaseAdmin
      .from("rosters")
      .select("league_id, team_id, data")
      .eq("league_id", offer.league_id)
      .eq("team_id", offer.from_team_id)
      .maybeSingle<any>();

    const { data: toRoster, error: toErr } = await supabaseAdmin
      .from("rosters")
      .select("league_id, team_id, data")
      .eq("league_id", offer.league_id)
      .eq("team_id", offer.to_team_id)
      .maybeSingle<any>();

    if (fromErr || !fromRoster) throw new Error("from_team roster not found");
    if (toErr || !toRoster) throw new Error("to_team roster not found");

    const fromExtract = extractPlayerIds(fromRoster.data);
    const toExtract = extractPlayerIds(toRoster.data);

    // 8) Each player must be on the right team: in its squad or its IR (an IR player can be
    //    traded, fit or not, and a fit IR player doesn't stop a team trading; lib/trades/swap.ts;
    //    Ethan, 30 Nov 2026)
    const { data: lg, error: lgErr } = await supabaseAdmin.from("leagues").select("season, first_week").eq("id", offer.league_id).maybeSingle();
    if (lgErr) throw new Error("League not found");
    const season = Number(lg?.season);
    const fromIr = irIdsOf(fromRoster.data);
    const toIr = irIdsOf(toRoster.data);
    const fromActive = fromExtract.ids.filter((id) => !fromIr.includes(id));
    const toActive = toExtract.ids.filter((id) => !toIr.includes(id));
    const swap = tradeSwap({ active: fromActive, ir: fromIr }, { active: toActive, ir: toIr }, offered, requested);
    if (!swap.ok) throw new Error(swap.error);

    // 8c) League rule: eliminated teams can't trade (a team knocked out since the offer was made)
    const blocked = tradeBlockedMessage(await loadTradeBlock(supabaseAdmin, offer.league_id), offer.to_team_id, offer.from_team_id);
    if (blocked) throw new Error(blocked);

    // 9) Swap (the numbers each side can differ)
    const format = await loadSquadFormat(supabaseAdmin, offer.league_id);
    const max = rosterSize(format);
    const nextFrom = swap.from.active;
    const fromOver = tradeSizeProblem(swap.from, max, false);
    if (fromOver) throw new Error(`${fromOver}, so this trade can't go ahead`);

    // 9a) Over the limit: the accepting team drops players of its own to make room
    const need = tradeDropNeed(swap.to, offered, max);
    const drops = need.count ? dropPlayerIds : [];
    if (need.count) {
      const pickMsg = `You'd have ${swap.to.active.length} players - drop ${need.count} to make room (the most is ${max}, not counting IR)`;
      if (drops.length !== need.count) throw new NeedsDrop(need.count, need.candidates, dropPlayerIds.length ? `Pick ${need.count} player${need.count > 1 ? "s" : ""} to drop` : pickMsg);
      if (!drops.every((id) => need.candidates.includes(id))) throw new NeedsDrop(need.count, need.candidates, "You can only drop your own players (not the ones coming in)");
    }
    const nextTo = swap.to.active.filter((id) => !drops.includes(id));

    // 9b) Both teams must keep the position rules (so each can always field a full XV; a team
    //     already short because of IR mustn't get shorter)
    const rosterPlayers = await loadRosterPlayers(supabaseAdmin, season, [...nextFrom, ...nextTo, ...fromActive, ...toActive]);
    const toProblem = rosterProblem(uniq(nextTo), rosterPlayers, toActive, format);
    if (toProblem) {
      if (drops.length) throw new NeedsDrop(need.count, need.candidates, `Dropping them breaks a rule: ${toProblem}`);
      throw new Error(`Your team: ${toProblem}`);
    }
    const fromProblem = rosterProblem(uniq(nextFrom), rosterPlayers, fromActive, format);
    if (fromProblem) throw new Error(`The other team: ${fromProblem}`);

    // IR: a traded IR player leaves his old team's IR spot (its fit-again note goes with it)
    const withIr = (data: any, ir: string[]) =>
      data && typeof data === "object" && !Array.isArray(data) ? { ...data, irIds: ir, irFitSince: undefined, ...keepIrFitSince(data, ir) } : data;
    const nextFromData = withIr(writePlayerIds(fromRoster.data, fromExtract.key, uniq(nextFrom)), swap.from.ir);
    const nextToData = withIr(writePlayerIds(toRoster.data, toExtract.key, uniq(nextTo)), swap.to.ir);

    // 10) Save both rosters
    const { error: upFromErr } = await supabaseAdmin
      .from("rosters")
      .update({ data: nextFromData, updated_at: new Date().toISOString() })
      .eq("league_id", offer.league_id)
      .eq("team_id", offer.from_team_id);

    if (upFromErr) throw new Error("Failed to update from_team roster");

    const { error: upToErr } = await supabaseAdmin
      .from("rosters")
      .update({ data: nextToData, updated_at: new Date().toISOString() })
      .eq("league_id", offer.league_id)
      .eq("team_id", offer.to_team_id);

    if (upToErr) throw new Error("Failed to update to_team roster");

    // 10b) The players dropped to make room: free agents, locked until the next deadline, listed
    //      in Transactions ("dropped by")
    for (const id of drops) {
      await recordDrop(supabaseAdmin, { leagueId: offer.league_id, teamId: offer.to_team_id, playerId: id, season, firstWeek: lg?.first_week, nowMs: now, reason: "TRADE_DROP" });
    }

    // 11) Mark accepted
    const { error: acceptErr } = await supabaseAdmin
  .from("trade_offers")
  .update({ status: "accepted", accepted_at: new Date().toISOString(), updated_at: new Date().toISOString() })
  .eq("id", offer.id);

if (acceptErr) throw new Error("Failed to finalize trade status");

// New players take the spots of the players traded away (or the lineups are fixed up); captains too.
// (After the trade is final: a problem here mustn't put the trade back to pending.)
try {
  await updateLineupsAfterRosterChange(
    supabaseAdmin,
    offer.league_id,
    new Map([
      [offer.from_team_id, uniq(nextFrom)],
      [offer.to_team_id, uniq(nextTo)],
    ]),
    now
  );
} catch (e) {
  console.error("[trades/accept] lineup update failed:", e);
}

// Cancel other pending trades that mention any moved player
const movedPlayerIds = uniq([...offered, ...requested, ...drops]);
await cancelPendingTradesTouchingPlayers({
  leagueId: offer.league_id,
  playerIds: movedPlayerIds,
  reason: "PLAYER_MOVED_BY_ACCEPTED_TRADE",
});

// Also cancel any pending trades for these teams that are now invalid
await cancelInvalidPendingTradesForTeams({
  leagueId: offer.league_id,
  teamIds: [offer.from_team_id, offer.to_team_id],
  reason: "ROSTER_CHANGED_BY_ACCEPTED_TRADE",
});

// chat: a note in the two teams' DM, and the trade in the league chat
await postTradeResult(supabaseAdmin, tradeOfferId, "accepted");

return NextResponse.json({ ok: true });

  } catch (e: any) {
    // Best-effort: revert status back to pending if something failed
    await supabaseAdmin
      .from("trade_offers")
      .update({ status: "pending", updated_at: new Date().toISOString() })
      .eq("id", offer.id)
      .eq("status", "processing");

    if (e instanceof NeedsDrop) {
      return NextResponse.json({ ok: false, code: "NEEDS_DROP", count: e.count, candidates: e.candidates, error: e.message }, { status: 400 });
    }
    return NextResponse.json(
      { ok: false, error: e?.message ?? "Trade accept failed" },
      { status: 400 }
    );
  }
}