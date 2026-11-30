"use client";
// components/trades/useTradeAccept.tsx
// Accepting a trade, from the Transactions page or a trade message in chat. If the trade would
// put your team over the squad limit, the server says how many to drop and who from (code
// NEEDS_DROP; app/api/trades/accept); this pop-up lets you pick them, then accepts again with
// them (Ethan, 30 Nov 2026). Dropped players become free agents, locked until the next deadline.
import React, { useState } from "react";
import { usePlayersStore } from "@/lib/players/store";
import { JerseyTile } from "@/components/transactions/helpers";
import { ink, muted } from "@/lib/ui/theme";

/** The drop list in position order (props first, outside backs last). */
const POS_ORDER = ["PR", "HO", "LK", "LF", "HB", "FH", "CE", "OB"];

type Reply = { ok?: boolean; error?: string; code?: string; count?: number; candidates?: string[] } | null;
type Ask = { tradeId: string; count: number; candidates: string[]; error: string | null };

/**
 * `accept(tradeId)` accepts (asking for drops first if needed) and resolves when it's done or
 * dropped: `{ ok, error }`, or null if the pop-up was closed without accepting.
 * Render `dropModal` somewhere on the page.
 */
export function useTradeAccept() {
  const [ask, setAsk] = useState<Ask | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [resolver, setResolver] = useState<((r: { ok: boolean; error?: string } | null) => void) | null>(null);
  const getById = usePlayersStore((s) => s.getById);

  async function send(tradeId: string, drops?: string[]): Promise<Reply> {
    const r = await fetch("/api/trades/accept", {
      method: "POST",
      headers: { "content-type": "application/json" },
      credentials: "include",
      body: JSON.stringify(drops ? { tradeOfferId: tradeId, dropPlayerIds: drops } : { tradeOfferId: tradeId }),
    });
    return (await r.json().catch(() => null)) as Reply;
  }

  async function accept(tradeId: string): Promise<{ ok: boolean; error?: string } | null> {
    const j = await send(tradeId);
    if (j?.code === "NEEDS_DROP") {
      setPicked([]);
      setAsk({ tradeId, count: Number(j.count) || 1, candidates: j.candidates ?? [], error: null });
      return new Promise((resolve) => setResolver(() => resolve));
    }
    return { ok: !!j?.ok, error: j?.error };
  }

  const finish = (r: { ok: boolean; error?: string } | null) => {
    resolver?.(r);
    setResolver(null);
    setAsk(null);
    setPicked([]);
  };

  async function confirm() {
    if (!ask || picked.length !== ask.count || busy) return;
    setBusy(true);
    try {
      const j = await send(ask.tradeId, picked);
      if (j?.code === "NEEDS_DROP") setAsk({ ...ask, count: Number(j.count) || ask.count, candidates: j.candidates ?? ask.candidates, error: j.error ?? null });
      else if (!j?.ok) setAsk({ ...ask, error: j?.error ?? "That trade couldn't be accepted" });
      else finish({ ok: true });
    } finally {
      setBusy(false);
    }
  }

  const nameOf = (id: string) => {
    const p = getById(id);
    return p ? `${p.firstName ?? ""} ${p.lastName ?? ""}`.trim() || id : id;
  };

  const dropModal = ask ? (
    <div onClick={() => finish(null)} style={{ position: "fixed", inset: 0, zIndex: 10050, background: "rgba(15,23,42,0.6)", display: "grid", placeItems: "center", padding: 16 }}>
      <div
        role="dialog"
        aria-label="Drop to make room"
        onClick={(e) => e.stopPropagation()}
        style={{ width: "100%", maxWidth: 400, maxHeight: "86svh", display: "flex", flexDirection: "column", background: "#ffffff", color: ink, borderRadius: 18, padding: 14, gap: 8, boxShadow: "0 20px 50px rgba(15,23,42,0.35)" }}
      >
        <div style={{ fontSize: 18, fontWeight: 700 }}>Make room for the trade</div>
        <div style={{ fontSize: 13, color: muted }}>
          This trade would put your team over the limit. Pick {ask.count} player{ask.count > 1 ? "s" : ""} to drop - they become free agents.
        </div>
        <div style={{ overflowY: "auto", display: "grid", gap: 6, minHeight: 0 }}>
          {[...ask.candidates]
            .sort((a, b) => POS_ORDER.indexOf(getById(a)?.posAbbrev ?? "") - POS_ORDER.indexOf(getById(b)?.posAbbrev ?? "") || nameOf(a).localeCompare(nameOf(b)))
            .map((id) => {
            const on = picked.includes(id);
            const p = getById(id);
            return (
              <button
                key={id}
                onClick={() => setPicked((cur) => (on ? cur.filter((x) => x !== id) : cur.length < ask.count ? [...cur, id] : [...cur.slice(1), id]))}
                aria-pressed={on}
                style={{
                  display: "grid",
                  gridTemplateColumns: "30px 1fr auto",
                  alignItems: "center",
                  gap: 10,
                  padding: "8px 10px",
                  borderRadius: 10,
                  border: `1px solid ${on ? "#fca5a5" : "#e5e9ef"}`,
                  background: on ? "#fef2f2" : "#f6f8fa",
                  textAlign: "left",
                  cursor: "pointer",
                  color: ink,
                }}
              >
                <JerseyTile teamCode={p?.teamCode ?? ""} size={26} />
                <span style={{ minWidth: 0 }}>
                  <span style={{ display: "block", fontSize: 13, fontWeight: 700 }}>{nameOf(id)}</span>
                  <span style={{ display: "block", fontSize: 11, color: muted }}>{p?.posAbbrev ?? ""}</span>
                </span>
                <span style={{ fontSize: 12, fontWeight: 700, color: on ? "#dc2626" : muted }}>{on ? "Drop" : ""}</span>
              </button>
            );
          })}
        </div>
        {ask.error ? <div style={{ fontSize: 12, fontWeight: 600, color: "#b91c1c" }}>{ask.error}</div> : null}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginTop: 4 }}>
          <button onClick={() => finish(null)} style={{ height: 40, borderRadius: 12, border: "2px solid #ef4444", background: "#ffffff", color: "#ef4444", fontWeight: 700, cursor: "pointer" }}>
            Cancel
          </button>
          <button
            onClick={() => void confirm()}
            disabled={picked.length !== ask.count || busy}
            style={{
              height: 40,
              borderRadius: 12,
              border: "none",
              background: picked.length === ask.count && !busy ? "#22c55e" : "rgba(0,0,0,0.15)",
              color: "#ffffff",
              fontWeight: 700,
              cursor: picked.length === ask.count && !busy ? "pointer" : "not-allowed",
            }}
          >
            {busy ? "Accepting…" : `Drop and accept`}
          </button>
        </div>
      </div>
    </div>
  ) : null;

  return { accept, dropModal };
}
