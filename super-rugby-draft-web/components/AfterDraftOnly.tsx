"use client";
// components/AfterDraftOnly.tsx
// Team Selection, Matchup and Transactions are hidden until the league's draft is done (Ethan,
// 30 Nov 2026): they're not in the menu before then, and opening one from an old link shows this
// note instead, with the way to the Dashboard and the Draft Room.
import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { AppMenu } from "@/components/AppMenu";
import { useLeagueStore } from "@/lib/league/store";
import { useStoreHydrated } from "@/lib/hooks/useStoreHydrated";
import { useRequireSession } from "@/lib/session/useRequireSession";
import { beforeDraftDone, type AfterDraftPage } from "@/lib/league/afterDraft";

export function AfterDraftOnly({ page, children }: { page: AfterDraftPage; children: React.ReactNode }) {
  useRequireSession(); // the note needs a signed-in user too
  const hydrated = useStoreHydrated(useLeagueStore);
  const leagues = useLeagueStore((s) => s.leagues);
  const activeLeagueId = useLeagueStore((s) => s.activeLeagueId);
  const setActiveLeague = useLeagueStore((s) => s.setActiveLeague);
  const league = leagues.find((l) => l.id === activeLeagueId) ?? null;
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);

  // wait for this device's saved leagues before choosing, so the page doesn't start and then vanish
  if (!hydrated) return <main style={{ minHeight: "100svh", width: "100%" }} />;
  if (!beforeDraftDone(league)) return <>{children}</>;

  const live = league?.draftStatus === "live";
  const button: React.CSSProperties = { height: 40, padding: "0 18px", borderRadius: 999, border: "none", fontSize: 14, fontWeight: 700, cursor: "pointer" };
  return (
    <main style={{ minHeight: "100svh", width: "100%", position: "relative", color: "white" }}>
      <div aria-hidden="true" style={{ position: "fixed", inset: 0, zIndex: -1, background: "linear-gradient(to bottom, rgb(15, 23, 42), rgb(13, 148, 136), rgb(16, 185, 129))" }} />
      <div style={{ maxWidth: 420, margin: "0 auto", padding: "16px 18px" }}>
        <button
          onClick={() => setMenuOpen(true)}
          aria-label="Open menu"
          style={{ background: "transparent", border: "none", padding: 0, margin: 0, color: "inherit", fontSize: 36, fontWeight: 700, lineHeight: "36px", cursor: "pointer" }}
        >
          ☰
        </button>
        <div style={{ marginTop: 40, background: "white", color: "#0f172a", borderRadius: 18, padding: 20, display: "grid", gap: 10, textAlign: "center" }}>
          <div style={{ fontSize: 20, fontWeight: 700 }}>{page} opens after the draft</div>
          <div style={{ fontSize: 14, color: "#475569" }}>
            {live ? "Your league's draft is on now." : "Once your league's draft is done, you'll pick your team, see your matchups and make transactions here."}
          </div>
          <div style={{ display: "flex", gap: 8, justifyContent: "center", flexWrap: "wrap", marginTop: 6 }}>
            <button onClick={() => router.push("/draft-room")} style={{ ...button, background: "#0d9488", color: "white" }}>
              Draft Room
            </button>
            <button onClick={() => router.replace("/dashboard")} style={{ ...button, background: "#eef2f6", color: "#0f172a" }}>
              Dashboard
            </button>
          </div>
        </div>
      </div>
      <AppMenu
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        leagues={leagues}
        activeLeagueId={activeLeagueId}
        setActiveLeague={setActiveLeague}
        activeItem={page}
      />
    </main>
  );
}
