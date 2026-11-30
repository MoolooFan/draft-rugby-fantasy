"use client";
// components/chat/ChatButton.tsx
// Messages on a computer (Ethan, 30 Nov 2026): a round button at the top right of every page,
// on the side its panel slides in from (components/chat/ChatDrawer.tsx), mirroring the ☰ menu
// button on the left. Phones keep the button in the menu, which opens the Messages page.
import React, { useEffect } from "react";
import { usePathname } from "next/navigation";
import { ChatIcon } from "@/components/ChatIcon";
import { useChatDrawer, useChatUnread } from "@/lib/chat/store";
import { useLeagueStore } from "@/lib/league/store";
import { useIsDesktop } from "@/lib/ui/useIsDesktop";

/** Pages without the button: Messages itself, sign-in and the admin page. */
const HIDDEN_ON = ["/chat", "/admin"];

export default function ChatButton() {
  const isDesktop = useIsDesktop();
  const pathname = usePathname() ?? "";
  const unread = useChatUnread((s) => s.unread);
  const openChat = useChatDrawer((s) => s.openChat);
  const hasLeague = useLeagueStore((s) => s.leagues.length > 0);
  const shown = isDesktop && hasLeague && pathname !== "/" && !HIDDEN_ON.some((p) => pathname.startsWith(p));
  // while it shows, the page keeps clear of it (app/globals.css .has-chat-button): otherwise it sat
  // over the corner of the header cards on screens narrower than about 1350px
  useEffect(() => {
    if (!shown) return;
    document.documentElement.classList.add("has-chat-button");
    return () => document.documentElement.classList.remove("has-chat-button");
  }, [shown]);
  if (!shown) return null;
  return (
    <button
      onClick={() => openChat()}
      aria-label={unread ? `Messages, ${unread} unread` : "Messages"}
      title="Messages"
      style={{
        position: "fixed",
        top: 14,
        right: 20,
        zIndex: 60,
        width: 40,
        height: 40,
        borderRadius: 999,
        border: "1px solid rgba(255,255,255,0.45)",
        background: "rgba(15,23,42,0.55)",
        backdropFilter: "blur(6px)",
        color: "white",
        display: "grid",
        placeItems: "center",
        cursor: "pointer",
        boxShadow: "0 6px 18px rgba(15,23,42,0.25)",
      }}
    >
      <ChatIcon size={20} color="white" />
      {unread ? (
        <span
          style={{
            position: "absolute",
            top: -5,
            right: -5,
            minWidth: 18,
            height: 18,
            padding: "0 4px",
            borderRadius: 999,
            background: "#EF4444",
            color: "white",
            fontSize: 10,
            fontWeight: 700,
            display: "grid",
            placeItems: "center",
            border: "2px solid rgba(255,255,255,0.9)",
          }}
        >
          {unread > 99 ? "99+" : unread}
        </span>
      ) : null}
    </button>
  );
}
