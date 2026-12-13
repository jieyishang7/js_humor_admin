"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect } from "react";

const KEY = "keep-scroll";

/**
 * Forms here post to server actions that redirect back to the same page
 * (with ?ok= or ?error=). A redirect normally scrolls to the top, so this
 * remembers where you were when you pressed a button and goes back there.
 */
export function KeepScroll() {
  const pathname = usePathname();
  const search = useSearchParams().toString();

  useEffect(() => {
    const remember = () => {
      try {
        sessionStorage.setItem(KEY, JSON.stringify({ path: location.pathname, y: window.scrollY, at: Date.now() }));
      } catch {
        // storage blocked: nothing to remember
      }
    };
    document.addEventListener("submit", remember, true);
    return () => document.removeEventListener("submit", remember, true);
  }, []);

  useEffect(() => {
    let saved: { path: string; y: number; at: number } | null = null;
    try {
      saved = JSON.parse(sessionStorage.getItem(KEY) ?? "null");
    } catch {
      saved = null;
    }
    if (!saved || saved.path !== pathname || Date.now() - saved.at > 30_000) return;
    const y = saved.y;
    // After Next.js has done its own scroll-to-top.
    const frame = requestAnimationFrame(() => {
      window.scrollTo(0, y);
      try {
        sessionStorage.removeItem(KEY);
      } catch {
        // ignore
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [pathname, search]);

  return null;
}
