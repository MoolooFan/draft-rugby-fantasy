// lib/league/afterDraft.ts
// Team Selection, Matchup and Transactions are hidden until the league's draft is done (Ethan,
// 30 Nov 2026): the menu leaves them out and components/AfterDraftOnly.tsx stands in for them.
import type { League } from "@/lib/league/types";

/** The pages that only open once the draft is over. */
export const AFTER_DRAFT_PAGES = ["Matchup", "Team Selection", "Transactions"] as const;
export type AfterDraftPage = (typeof AFTER_DRAFT_PAGES)[number];

/** True while the league's draft hasn't finished (scheduled, or going on now). */
export function beforeDraftDone(league: Pick<League, "draftStatus"> | null | undefined): boolean {
  return !!league && league.draftStatus !== "complete";
}
