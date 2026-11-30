// app/api/trades/propose/route.ts
import { NextResponse } from "next/server";
import { postTradeOffer } from "@/lib/chat/server";
import { supabaseAdmin } from "@/lib/supabase/server";
import { requireLeagueTeam, toHttpError } from "@/lib/league/serverAuth";
import { isPastWeekDeadline, cancelExpiredPendingTrades } from "@/lib/trades/deadlines";
import { irEligible, irIdsOf, loadCurrentStatuses } from "@/lib/league/ir";
import { loadSquadFormat } from "@/lib/league/squadServer";
import { rosterSize } from "@/lib/league/squad";
import { tradeSizeProblem, tradeSwap } from "@/lib/trades/swap";
import { loadTradeBlock, tradeBlockedMessage } from "@/lib/league/eliminated";

// Team selection deadline = 1 hour before first kickoff

/**
 * Cancels any pending trade_offers for weeks where deadline has passed.
 * This is "lazy cleanup": it runs whenever someone proposes a trade.
 */

/**
 * Returns true if the week’s selection deadline is already passed.
 */

const uniq = (arr: any[]) =>
  Array.from(new Set(arr.map((x) => String(x).trim()).filter(Boolean)));

export async function POST(req: Request) {
  try {
    const body = await req.json();

    const leagueId = String(body.leagueId ?? "").trim();
    const week = Number(body.week);
    const toTeamId = String(body.toTeamId ?? body.to_team_id ?? "").trim();

    const offerPlayerIdsRaw = body.offerPlayerIds ?? body.offer_player_ids ?? [];
    const requestPlayerIdsRaw = body.requestPlayerIds ?? body.request_player_ids ?? [];

    const offerIds = Array.isArray(offerPlayerIdsRaw) ? uniq(offerPlayerIdsRaw) : [];
    const requestIds = Array.isArray(requestPlayerIdsRaw) ? uniq(requestPlayerIdsRaw) : [];

    const note = String(body.note ?? "");

    // Basic validation
    if (
      !leagueId ||
      !Number.isFinite(week) ||
      !Number.isInteger(week) ||
      week <= 0 ||
      !toTeamId ||
      offerIds.length === 0 ||
      requestIds.length === 0
    ) {
      return NextResponse.json({ ok: false, error: "Missing/invalid fields" }, { status: 400 });
    }

    // ✅ THIS was missing: define fromTeamId before you use it
    const { teamId: fromTeamId } = await requireLeagueTeam(leagueId);

    if (fromTeamId === toTeamId) {
      return NextResponse.json(
        { ok: false, error: "Cannot propose a trade to your own team" },
        { status: 400 }
      );
    }

    // Ensure target team exists in same league
    const { data: toTeamRow, error: toTeamErr } = await supabaseAdmin
      .from("teams")
      .select("id")
      .eq("id", toTeamId)
      .eq("league_id", leagueId)
      .maybeSingle();

    if (toTeamErr) throw toTeamErr;
    if (!toTeamRow) {
      return NextResponse.json(
        { ok: false, error: "Target team not found in this league" },
        { status: 400 }
      );
    }

    // League rule: eliminated teams can't trade (lib/league/eliminated.ts)
    const blocked = tradeBlockedMessage(await loadTradeBlock(supabaseAdmin, leagueId), fromTeamId, toTeamId);
    if (blocked) return NextResponse.json({ ok: false, error: blocked }, { status: 400 });

    const now = Date.now();

    // 1) Lazy cleanup: auto-cancel expired pending trades
    await cancelExpiredPendingTrades(leagueId, now);

    // 2) Block proposing if deadline already passed
    if (isPastWeekDeadline(week, now)) {
      return NextResponse.json(
        { ok: false, error: "Team selection deadline has passed for this week" },
        { status: 400 }
      );
    }

    // lock check
    const { data: locks, error: lockErr } = await supabaseAdmin
      .from("drop_locks")
      .select("player_id")
      .eq("league_id", leagueId)
      .gt("locked_until_ms", now);

    if (lockErr) throw lockErr;

    const lockedSet = new Set((locks ?? []).map((l: any) => String(l.player_id)));
    for (const pid of [...offerIds, ...requestIds]) {
      if (lockedSet.has(pid)) {
        return NextResponse.json({ ok: false, error: "Player is locked" }, { status: 400 });
      }
    }

    // The players must be on the right teams (an IR player only if he's fit again), and neither
    // team may end up over the squad limit; the numbers each side can differ (lib/trades/swap.ts;
    // Ethan, 30 Nov 2026). The position rules are checked when the trade is accepted.
    const { data: rosterRows, error: rosterErr } = await supabaseAdmin
      .from("rosters")
      .select("team_id, data")
      .eq("league_id", leagueId)
      .in("team_id", [fromTeamId, toTeamId]);
    if (rosterErr) throw rosterErr;
    const { data: lg, error: lgErr } = await supabaseAdmin.from("leagues").select("season").eq("id", leagueId).maybeSingle();
    if (lgErr) throw lgErr;
    const sideOf = (teamId: string) => {
      const data = (rosterRows ?? []).find((r: any) => String(r.team_id) === teamId)?.data ?? {};
      const ir = irIdsOf(data);
      const all: string[] = Array.isArray(data?.playerIds) ? data.playerIds.map(String) : [];
      return { active: all.filter((id) => !ir.includes(id)), ir };
    };
    const fromSide = sideOf(fromTeamId);
    const toSide = sideOf(toTeamId);
    const irInTrade = [...offerIds, ...requestIds].filter((id) => fromSide.ir.includes(id) || toSide.ir.includes(id));
    const irStatuses = irInTrade.length ? await loadCurrentStatuses(supabaseAdmin, Number(lg?.season), irInTrade, now) : new Map<string, string | null>();
    const swap = tradeSwap(fromSide, toSide, offerIds, requestIds, (id) => !irEligible(irStatuses.get(id) ?? null));
    if (!swap.ok) return NextResponse.json({ ok: false, error: swap.error }, { status: 400 });
    const max = rosterSize(await loadSquadFormat(supabaseAdmin, leagueId));
    const sizeProblem = tradeSizeProblem(swap.from, max, true) ?? tradeSizeProblem(swap.to, max, false);
    if (sizeProblem) return NextResponse.json({ ok: false, error: sizeProblem }, { status: 400 });

    const { data, error } = await supabaseAdmin
      .from("trade_offers")
      .insert({
        league_id: leagueId,
        week,
        from_team_id: fromTeamId,
        to_team_id: toTeamId,
        offer_player_ids: offerIds,
        request_player_ids: requestIds,
        note,
        status: "pending",
      })
      .select("*")
      .single();

    if (error) throw error;

    // the offer appears in the two teams' direct messages (with a Review button)
    await postTradeOffer(supabaseAdmin, data);

    return NextResponse.json({ ok: true, trade: data });
  } catch (e: any) {
    const { msg, status } = toHttpError(e);
    return NextResponse.json({ ok: false, error: msg }, { status });
  }
}