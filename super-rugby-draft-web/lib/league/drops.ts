// lib/league/drops.ts (server only)
// A player a team lets go outside a free-agent move (to activate an IR player, or to make room
// when accepting a trade; Ethan, 30 Nov 2026): he's locked until the next lineup deadline, the
// same as a free-agent drop, and listed in the Transactions tab ("<player> dropped by <team>").
import type { SupabaseClient } from "@supabase/supabase-js";
import { firstOpenWeek } from "@/lib/league/rosterChange";
import { selectionDeadlineMs } from "@/lib/league/deadlines";

export async function recordDrop(
  db: SupabaseClient,
  args: { leagueId: string; teamId: string; playerId: string; season: number; firstWeek: number | null | undefined; nowMs: number; reason: string }
): Promise<void> {
  const { leagueId, teamId, playerId, nowMs, reason } = args;
  const week = firstOpenWeek(args.season, args.firstWeek, nowMs);
  const deadline = week != null ? selectionDeadlineMs(args.season, week) : null;
  const { error: delErr } = await db.from("drop_locks").delete().eq("league_id", leagueId).eq("player_id", playerId);
  if (delErr) throw delErr;
  const { error: insErr } = await db.from("drop_locks").insert({
    league_id: leagueId,
    week: week ?? 0,
    player_id: playerId,
    locked_until_ms: deadline ?? nowMs + 24 * 60 * 60 * 1000,
    dropped_by_team_id: teamId,
    dropped_at_ms: nowMs,
    reason,
  });
  if (insErr) throw insErr;
  const { error: txErr } = await db.from("free_agent_transfers").insert({
    league_id: leagueId,
    week: week ?? 0,
    team_id: teamId,
    add_player_id: null,
    drop_player_id: playerId,
    status: "PROCESSED",
    reason,
    created_at_ms: nowMs,
    updated_at_ms: nowMs,
  });
  if (txErr) throw txErr;
}
