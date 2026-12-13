import { requireAdmin } from "@/lib/admin";
import { SidebarNav, type NavEntry } from "./SidebarNav";

const NAV: NavEntry[] = [
  { type: "link", item: { href: "/", label: "Overview", icon: "◧" } },
  { type: "link", item: { href: "/users", label: "Users", icon: "◉", tone: "sky" } },
  { type: "link", item: { href: "/plans", label: "Outing plans", icon: "⌁", tone: "butter" } },
  {
    type: "group",
    label: "AI Media",
    icon: "✦",
    tone: "lilac",
    items: [
      { href: "/media", label: "AI media", icon: "✦", tone: "lilac" },
      { href: "/requests", label: "Generation requests", icon: "↳" },
      { href: "/r/generation-examples", label: "Generation examples", icon: "❝" },
      { href: "/images", label: "Images", icon: "▣" },
      { href: "/votes", label: "Votes", icon: "♥", tone: "pink" },
    ],
  },
  {
    type: "group",
    label: "Prompt Pipeline",
    icon: "⛓",
    items: [
      { href: "/prompt-chains", label: "Prompt chains & mix", icon: "⛓" },
      { href: "/r/prompt-chain-steps", label: "Prompt chain steps", icon: "≡" },
    ],
  },
  {
    type: "group",
    label: "LLM",
    icon: "◆",
    items: [
      { href: "/r/llm-models", label: "LLM models", icon: "◆" },
      { href: "/r/llm-providers", label: "LLM providers", icon: "◇" },
      { href: "/r/prompt-chain-runs", label: "LLM prompt chains", icon: "⟳" },
      { href: "/r/llm-responses", label: "LLM responses", icon: "✎" },
    ],
  },
  { type: "link", item: { href: "/r/terms", label: "Terms", icon: "Aa" } },
  {
    type: "group",
    label: "Whitelist",
    icon: "@",
    items: [
      { href: "/r/domains", label: "Domains", icon: "@" },
      { href: "/r/emails", label: "E-mail addresses", icon: "✉" },
    ],
  },
];

/** Sidebar layout for every admin page. Calls requireAdmin(), so nothing renders for non-admins. */
export async function AdminShell({ active, title, subtitle, children }: {
  active: string;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  const { profile, user } = await requireAdmin();

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">◆</span>
          <div>
            <strong>Spot Finder</strong>
            <span>Admin</span>
          </div>
        </div>
        <SidebarNav entries={NAV} active={active} />
      </aside>
      <main className="content">
        <header className="topbar">
          <span className="topbar-crumb">{title}</span>
          <details className="account">
            <summary className="account-button" aria-label="Account">
              <span className="user-avatar" aria-hidden="true">{(profile.first_name ?? user.email ?? "A").charAt(0).toUpperCase()}</span>
              <span className="account-name">{profile.first_name ?? "Admin"}</span>
              <span className="account-chevron" aria-hidden="true">⌄</span>
            </summary>
            <div className="account-menu">
              <p className="who">
                <strong>{profile.first_name ?? "Admin"}</strong>
                <span>{user.email}</span>
                <em>Superadmin</em>
              </p>
              <form action="/auth/signout" method="post">
                <button type="submit" className="btn btn-signout">Sign out</button>
              </form>
            </div>
          </details>
        </header>
        <header className="page-head">
          <h1>{title}</h1>
          {subtitle && <p>{subtitle}</p>}
        </header>
        {children}
      </main>
    </div>
  );
}
