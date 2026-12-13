"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

export type NavItem = { href: string; label: string; icon: string; tone?: string };
/** A single link, or a group shown as a sublist that opens and closes. */
export type NavEntry = { type: "link"; item: NavItem } | { type: "group"; label: string; icon: string; tone?: string; items: NavItem[] };

const KEY = "admin-nav-open";

/**
 * Sidebar with sublists. The group holding the current page starts open;
 * other groups remember whether you left them open (per browser).
 * When the list is taller than the window, a thin line on the right shows
 * there is more to scroll.
 */
export function SidebarNav({ entries, active }: { entries: NavEntry[]; active: string }) {
  const ref = useRef<HTMLElement>(null);
  const activeGroup = entries.find((e) => e.type === "group" && e.items.some((i) => i.href === active));
  const activeLabel = activeGroup?.type === "group" ? activeGroup.label : null;
  const [open, setOpen] = useState<Set<string>>(() => new Set(activeLabel ? [activeLabel] : []));
  // Thin scroll line on the right: where the visible part sits (as % of the whole list).
  const [bar, setBar] = useState<{ top: number; height: number } | null>(null);

  // Bring back the groups left open last time.
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) ?? "[]") as string[];
      if (saved.length) setOpen((prev) => new Set([...prev, ...saved]));
    } catch {
      // storage blocked: start with only the current group open
    }
  }, []);

  const toggle = (label: string) => {
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(label)) next.delete(label);
      else next.add(label);
      try {
        localStorage.setItem(KEY, JSON.stringify([...next]));
      } catch {
        // ignore
      }
      return next;
    });
  };

  useEffect(() => {
    const nav = ref.current;
    if (!nav) return;
    const update = () => {
      const { scrollTop, clientHeight, scrollHeight } = nav;
      if (scrollHeight <= clientHeight + 2) {
        setBar(null);
        return;
      }
      setBar({ top: (scrollTop / scrollHeight) * 100, height: (clientHeight / scrollHeight) * 100 });
    };
    nav.querySelector<HTMLElement>('[data-active="true"]')?.scrollIntoView({ block: "nearest" });
    update();
    nav.addEventListener("scroll", update, { passive: true });
    const observer = new ResizeObserver(update);
    observer.observe(nav);
    // Opening or closing a group changes the height too.
    const mutations = new MutationObserver(update);
    mutations.observe(nav, { childList: true, subtree: true });
    return () => {
      nav.removeEventListener("scroll", update);
      observer.disconnect();
      mutations.disconnect();
    };
  }, []);

  const link = (item: NavItem, sub = false) => (
    <Link key={item.href} href={item.href} className={`nav-link${sub ? " nav-sublink" : ""}`} data-active={active === item.href}>
      <span aria-hidden="true" className="nav-icon" data-tone={item.tone}>{item.icon}</span>
      {item.label}
    </Link>
  );

  return (
    <div className="nav-scroll">
      <nav ref={ref} aria-label="Admin">
        {entries.map((entry) => {
          if (entry.type === "link") return link(entry.item);
          const isOpen = open.has(entry.label);
          const id = `nav-${entry.label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
          return (
            <div key={entry.label} className="nav-group" data-open={isOpen}>
              <button
                type="button"
                className="nav-link nav-parent"
                aria-expanded={isOpen}
                aria-controls={id}
                data-has-active={entry.label === activeLabel}
                onClick={() => toggle(entry.label)}
              >
                <span aria-hidden="true" className="nav-icon" data-tone={entry.tone}>{entry.icon}</span>
                <span className="nav-parent-label">{entry.label}</span>
                {!isOpen && <span className="nav-count">{entry.items.length}</span>}
                <span aria-hidden="true" className="nav-chevron">›</span>
              </button>
              {isOpen && (
                <div id={id} className="nav-sublist">
                  {entry.items.map((item) => link(item, true))}
                </div>
              )}
            </div>
          );
        })}
      </nav>
      {bar && (
        <div className="nav-track" aria-hidden="true">
          <div className="nav-thumb" style={{ top: `${bar.top}%`, height: `${bar.height}%` }} />
        </div>
      )}
    </div>
  );
}
