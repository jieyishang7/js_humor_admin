"use client";

import { useEffect, useRef, useState } from "react";

/**
 * The sidebar list scrolls when it is taller than the window. This fades the
 * edge that has more items behind it and shows a "More below" button, so it's
 * clear there is more to see.
 */
export function SidebarNav({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  const [edges, setEdges] = useState({ above: false, below: false });

  useEffect(() => {
    const nav = ref.current;
    if (!nav) return;
    const update = () => {
      const above = nav.scrollTop > 4;
      const below = nav.scrollTop + nav.clientHeight < nav.scrollHeight - 4;
      setEdges((prev) => (prev.above === above && prev.below === below ? prev : { above, below }));
    };
    // Keep the current page's link in view.
    nav.querySelector<HTMLElement>('[data-active="true"]')?.scrollIntoView({ block: "nearest" });
    update();
    nav.addEventListener("scroll", update, { passive: true });
    const observer = new ResizeObserver(update);
    observer.observe(nav);
    return () => {
      nav.removeEventListener("scroll", update);
      observer.disconnect();
    };
  }, []);

  return (
    <div className="nav-scroll" data-above={edges.above} data-below={edges.below}>
      <nav ref={ref} aria-label="Admin">
        {children}
      </nav>
      {edges.below && (
        <button
          type="button"
          className="nav-more"
          onClick={() => ref.current?.scrollBy({ top: ref.current.clientHeight * 0.7, behavior: "smooth" })}
        >
          More below ↓
        </button>
      )}
    </div>
  );
}
