"use client";
// components/draftRoom/hooks.ts
// The Draft Room's list logic and the Draft Strategy panel's open / close, kept out of the page.
import { useEffect, useMemo, useRef, useState } from "react";
import type { Player } from "@/lib/draft/types";
import type { StatKey } from "@/lib/scoring";
import { EMPTY_FILTERS, matchesPoolFilters, type PoolFilters } from "@/components/PoolFilters";
import { applyStatView, formatStatView, STAT_VIEW_LABEL, useStatView } from "@/lib/players/statView";
import { useStatSeasonRows } from "@/lib/players/useStatSeason";
import { COMPARE_STATS, seasonTotals, type SeasonTotals } from "@/lib/players/seasonTotals";
import { canPlayPosition } from "@/lib/players/positions";
import { myRanks, positionRanks, STRATEGY_POSITIONS, type DraftStrategy, type StrategyPos } from "@/lib/draft/strategy";
import { DEFAULT_POOL_COLUMNS, pointsRanks, poolColumnOptions, poolColumnText, sortKeyForColumn, toggleColumn, usePoolColumnsStore } from "@/lib/players/poolColumns";

/** Draft room pool: what the number column shows (draft rank, or the season's points / a stat). */
const DRAFT_SORT_OPTIONS: Array<{ value: string; label: string }> = [
  { value: "DRAFT_RANK", label: "Draft Rank" },
  ...COMPARE_STATS.map((c) => ({ value: c.key, label: c.label })),
];

/**
 * Search, Filters and the number column for the Player Pool and Watchlist. The number is the
 * draft rank, "My Rank" (your strategy's Overall Rankings, or with one position picked in
 * Filters your Positional Rankings for it) or the chosen season's points / a stat, per game /
 * total / per 80 (lib/players/statView).
 */
export function usePoolView({
  players,
  draftedIds,
  strategy,
  liveById,
  withExtras = false,
}: {
  players: Player[];
  draftedIds: Set<string>;
  /** your draft strategy (null when you haven't set one up) */
  strategy: DraftStrategy | null;
  /** the player's latest status (injured, ...) for the Status filter */
  liveById: (id: string) => unknown;
  /** computers: the stat columns you pick in Filters, up to 5 (lib/players/poolColumns.ts; Ethan, 27 Nov 2026) */
  withExtras?: boolean;
}) {
  const [search, setSearch] = useState("");
  // C2: the same Filters pop-up as the Transactions page (Team / Position / Status, several of each)
  const [filters, setFilters] = useState<PoolFilters>(EMPTY_FILTERS);
  const [sortMode, setSortMode] = useState<string>("DRAFT_RANK");
  const [statView] = useStatView();
  const columnKeys = usePoolColumnsStore((s) => s.columns);
  const setColumnKeys = usePoolColumnsStore((s) => s.setColumns);
  const { rows: statRows, season: statSeason } = useStatSeasonRows();

  const hasMyRanks = !!strategy && (strategy.ranking.length > 0 || Object.values(strategy.positions).some((l) => l?.length));
  const rankPos = filters.positions.length === 1 && (STRATEGY_POSITIONS as readonly string[]).includes(filters.positions[0]) ? (filters.positions[0] as StrategyPos) : null;
  const myRankById = useMemo(() => {
    const overall = myRanks(players, strategy);
    if (!rankPos || !strategy?.positions[rankPos]?.length) return overall;
    return positionRanks(players.filter((p) => canPlayPosition(p, rankPos)), strategy, rankPos, overall);
  }, [players, strategy, rankPos]);
  // ranks first (Draft Rank, My Rank, the season's rank by total points), then the stats
  const sortOptions = useMemo(
    () => [
      DRAFT_SORT_OPTIONS[0],
      ...(hasMyRanks ? [{ value: "MY_RANK", label: "My Rank" }] : []),
      { value: "PTS_RANK", label: `${statSeason} Rank` },
      ...DRAFT_SORT_OPTIONS.slice(1),
    ],
    [hasMyRanks, statSeason]
  );
  const rankMode = sortMode === "DRAFT_RANK" || sortMode === "MY_RANK" || sortMode === "PTS_RANK";

  const totalsById = useMemo(() => {
    const m = new Map<string, SeasonTotals>();
    if (!withExtras && (sortMode === "DRAFT_RANK" || sortMode === "MY_RANK")) return m;
    for (const p of players) m.set(p.id, seasonTotals(statRows, p));
    return m;
  }, [players, statRows, sortMode, withExtras]);
  // the season's rank by total points, among every player (drafted or not), for the column
  const pointsRankById = useMemo(
    () => (withExtras || sortMode === "PTS_RANK" ? pointsRanks(totalsById) : new Map<string, number>()),
    [withExtras, sortMode, totalsById]
  );

  const metricOf = useMemo(
    () =>
      (p: Player): number | null => {
        if (sortMode === "DRAFT_RANK") return p.draftRank;
        if (sortMode === "MY_RANK") return myRankById.get(p.id) ?? null;
        if (sortMode === "PTS_RANK") return pointsRankById.get(p.id) ?? null;
        const t = totalsById.get(p.id);
        if (!t) return null;
        const total = sortMode === "points" ? t.points : t.counts[sortMode as StatKey];
        return applyStatView(total, t.games, t.minutes, statView);
      },
    [sortMode, myRankById, pointsRankById, totalsById, statView]
  );

  // the players still available, searched, filtered and sorted
  const available = useMemo(() => {
    const q = search.trim().toLowerCase();
    // no number: last either way (no rank, or no stats)
    const val = (p: Player) => metricOf(p) ?? (rankMode ? Infinity : -Infinity);
    return players
      .filter((p) => !draftedIds.has(p.id))
      .filter((p) => (q ? `${p.firstName} ${p.lastName}`.toLowerCase().includes(q) : true))
      .filter((p) => matchesPoolFilters(p as never, filters, liveById(p.id) as never))
      .sort((a, b) =>
        sortMode === "DRAFT_RANK" ? a.draftRank - b.draftRank : rankMode ? val(a) - val(b) || a.draftRank - b.draftRank : val(b) - val(a) || a.draftRank - b.draftRank
      );
  }, [players, draftedIds, search, filters, liveById, sortMode, rankMode, metricOf]);

  return {
    search,
    setSearch,
    filters,
    setFilters,
    sortMode,
    setSortMode,
    sortOptions,
    available,
    numberText: (p: Player) => (rankMode ? String(metricOf(p) ?? "") : formatStatView(metricOf(p), statView)),
    columnLabel: sortOptions.find((o) => o.value === sortMode)?.label ?? "Draft Rank",
    columnNote: rankMode ? "" : `${STAT_VIEW_LABEL[statView]} · ${statSeason}`,
    extras: withExtras
      ? (() => {
          const options = poolColumnOptions(hasMyRanks, statSeason);
          const cols = columnKeys.map((k) => options.find((o) => o.key === k)).filter((c): c is NonNullable<typeof c> => !!c);
          return {
            note: `${STAT_VIEW_LABEL[statView]} · ${statSeason}`,
            labels: cols.map((c) => c.short),
            titles: cols.map((c) => c.label),
            // which column the list is sorted by, and sorting by a column's heading
            sorted: cols.map((c) => sortKeyForColumn(c.key) === sortMode),
            onSort: (i: number) => {
              const k = sortKeyForColumn(cols[i]?.key ?? "");
              if (k && sortOptions.some((o) => o.value === k)) setSortMode(k);
            },
            values: (p: Player): string[] =>
              cols.map((c) => poolColumnText(c.key, totalsById.get(p.id), statView, { draftRank: p.draftRank, myRank: myRankById.get(p.id) ?? null, pointsRank: pointsRankById.get(p.id) ?? null })),
          };
        })()
      : undefined,
    // the Columns section in Filters (computers)
    columns: withExtras
      ? {
          selected: columnKeys,
          options: poolColumnOptions(hasMyRanks, statSeason).map((o) => ({ value: o.key, label: o.label })),
          toggle: (k: string) => setColumnKeys(toggleColumn(columnKeys, k)),
          reset: () => setColumnKeys(DEFAULT_POOL_COLUMNS),
        }
      : undefined,
  };
}

/**
 * The Draft Strategy panel opens over the Draft Room and adds "#strategy" to the address, so the
 * phone's back button / swipe closes it. Coming from the Mock Draft page or the Dashboard it
 * opens straight away (/draft-room#strategy).
 */
export function useStrategyPanel() {
  const [open, setOpen] = useState(false);
  const pushed = useRef(false);
  useEffect(() => {
    // the address only exists in the browser, so it's read once the page is showing
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (window.location.hash === "#strategy") setOpen(true);
    const onPop = () => {
      const isOpen = window.location.hash === "#strategy";
      if (!isOpen) pushed.current = false;
      setOpen(isOpen);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  const address = () => `${window.location.pathname}${window.location.search}`;
  return {
    open,
    show: () => {
      window.history.pushState(null, "", `${address()}#strategy`);
      pushed.current = true;
      setOpen(true);
    },
    close: () => {
      if (pushed.current) {
        window.history.back(); // closes it (popstate above)
        return;
      }
      window.history.replaceState(null, "", address());
      setOpen(false);
    },
  };
}
