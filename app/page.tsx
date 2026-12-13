import { AdminShell } from "@/components/AdminShell";
import { describeMedia, parseSpot, requireAdmin } from "@/lib/admin";

export const dynamic = "force-dynamic";

type Caption = { id: number; content: string; created_at: string; model: string | null; request_id: number | null; joke_id: number | null; upload_id: number | null; hidden?: boolean | null };
type Saved = { caption_id: number; visited_at?: string | null };
type PlanRow = { id: number; author_id: string; stops: unknown };
type Vote = { caption_id: number; value: number; user_id: string };

// Spot Finder pastels, a step deeper so slices and bars stand out on white.
const PALETTE = ["#c79be6", "#b9d95a", "#f0a3c3", "#f2cf5b", "#8fbfe8", "#8fd3aa", "#f5b98a"];

function Donut({ rows, center, caption, colors = PALETTE }: { rows: { label: string; value: number }[]; center: string; caption: string; colors?: string[] }) {
  const total = rows.reduce((sum, r) => sum + r.value, 0);
  if (total === 0) return <p className="muted">No data yet.</p>;
  const stops = rows
    .map((r, i) => {
      const before = rows.slice(0, i).reduce((sum, x) => sum + x.value, 0);
      const from = (before / total) * 360;
      const to = ((before + r.value) / total) * 360;
      return `${colors[i % colors.length]} ${from}deg ${to}deg`;
    })
    .join(", ");
  return (
    <div className="donut-wrap">
      <div className="donut" style={{ background: `conic-gradient(${stops})` }} role="img" aria-label={caption}>
        <div className="donut-hole">
          <strong>{center}</strong>
          <span>{caption}</span>
        </div>
      </div>
      <ul className="legend">
        {rows.map((r, i) => (
          <li key={r.label}>
            <span className="swatch" style={{ background: colors[i % colors.length] }} />
            <span className="legend-label">{r.label}</span>
            <strong>{Math.round((r.value / total) * 100)}%</strong>
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * One color = one kind of data, used the same way everywhere:
 * sky = members, lilac = AI picks, pink = votes, butter = plans & My list, mint = Been there, lime = the key number.
 */
type Tone = "sky" | "lilac" | "pink" | "butter" | "mint" | "lime";
const TONE_BAR: Record<Tone, string> = { sky: "#8fbfe8", lilac: "#c79be6", pink: "#f0a3c3", butter: "#f2cf5b", mint: "#8fd3aa", lime: "#b9d95a" };

/** Shades of one color for pie slices (biggest slice darkest); "Other" is gray. */
const SHADES = {
  sky: ["#5f9fd6", "#8fbfe8", "#b5d5f1", "#d3e6f6"],
  lilac: ["#a774cf", "#c79be6", "#dcbdf0", "#ecdcf7"],
};
const OTHER_GRAY = "#d6d6d1";

/** Keeps the top 4 slices and folds the rest into "Other", so a pie never needs more than 5 colors. */
function topSlices(rows: { label: string; value: number }[], tone: keyof typeof SHADES) {
  const sorted = [...rows].sort((a, b) => b.value - a.value);
  const top = sorted.slice(0, 4);
  const rest = sorted.slice(4).reduce((sum, r) => sum + r.value, 0);
  return {
    rows: rest > 0 ? [...top, { label: "Other", value: rest }] : top,
    colors: [...SHADES[tone].slice(0, top.length), OTHER_GRAY],
  };
}

function Kpi({ tone, icon, label, value, note, highlight }: { tone: Tone; icon: string; label: string; value: React.ReactNode; note: string; highlight?: boolean }) {
  return (
    <div className="kpi" data-tone={tone} data-highlight={highlight ? "true" : undefined}>
      <span className="kpi-icon" aria-hidden="true">{icon}</span>
      <span>{label}</span>
      <strong>{value}</strong>
      <small>{note}</small>
    </div>
  );
}

function Bars({ rows, unit, tone }: { rows: { label: string; value: number; hint?: string }[]; unit: string; tone: Tone }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  if (rows.length === 0) return <p className="muted">No data yet.</p>;
  return (
    <ul className="bars">
      {rows.map((row) => (
        <li key={row.label}>
          <div className="bar-label">
            <span title={row.label}>{row.label}</span>
            <strong>
              {row.value} <small>{unit}</small>
            </strong>
          </div>
          <div className="bar-track">
            <div className="bar-fill" style={{ width: `${(row.value / max) * 100}%`, background: TONE_BAR[tone] }} />
          </div>
          {row.hint && <p className="bar-hint">{row.hint}</p>}
        </li>
      ))}
    </ul>
  );
}

export default async function Overview() {
  const { supabase } = await requireAdmin();

  // Columns/tables from the Dec 2026 redesign (hidden, visited_at, evening_plans) may not exist yet: fall back quietly.
  const captionCols = "id, content, created_at, model, request_id, joke_id, upload_id";
  const [profiles, captionsNew, votes, requests, savedNew, outings] = await Promise.all([
    supabase.from("profiles").select("id, current_area, created_at, is_superadmin"),
    supabase.from("captions").select(`${captionCols}, hidden`),
    supabase.from("caption_votes").select("caption_id, value, user_id"),
    supabase.from("spot_requests").select("id, mood, created_at"),
    supabase.from("saved_spots").select("caption_id, visited_at"),
    supabase.from("evening_plans").select("id, author_id, stops"),
  ]);
  const captions = captionsNew.error ? await supabase.from("captions").select(captionCols) : captionsNew;
  const saved = savedNew.error ? await supabase.from("saved_spots").select("caption_id") : savedNew;

  const people = profiles.data ?? [];
  const media = (captions.data ?? []) as unknown as Caption[];
  const allVotes = (votes.data ?? []) as Vote[];
  const moods = requests.data ?? [];
  const plans = (saved.data ?? []) as unknown as Saved[];
  const outingPlans = outings.error ? null : ((outings.data ?? []) as unknown as PlanRow[]);

  const likes = allVotes.filter((v) => v.value > 0).length;
  const downs = allVotes.filter((v) => v.value < 0).length;
  const voters = new Set(allVotes.map((v) => v.user_id)).size;

  // Score per AI item
  const score = new Map<number, number>();
  allVotes.forEach((v) => score.set(v.caption_id, (score.get(v.caption_id) ?? 0) + v.value));
  const topLoved = [...media]
    .map((m) => ({ m, s: score.get(m.id) ?? 0 }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s)
    .slice(0, 5)
    .map(({ m, s }) => ({ label: describeMedia(m.content).title, value: s, hint: describeMedia(m.content).detail.slice(0, 90) }));

  // Most saved to plans
  const saves = new Map<number, number>();
  plans.forEach((p) => saves.set(p.caption_id, (saves.get(p.caption_id) ?? 0) + 1));
  const topSaved = [...saves.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([id, n]) => ({ label: describeMedia(media.find((m) => m.id === id)?.content ?? `#${id}`).title, value: n }));

  // Redesign: ✕ Swap, "Been there", outing plans
  const picks = media.filter((m) => m.request_id);
  const swapped = picks.filter((m) => m.hidden).length;
  const swapRate = picks.length ? Math.round((swapped / picks.length) * 100) : 0;
  const beenThere = plans.filter((p) => p.visited_at).length;
  const outingStops = (outingPlans ?? []).reduce((sum, p) => sum + (Array.isArray(p.stops) ? p.stops.length : 0), 0);
  const outingMakers = new Set((outingPlans ?? []).map((p) => p.author_id)).size;

  const visits = new Map<number, number>();
  plans.filter((p) => p.visited_at).forEach((p) => visits.set(p.caption_id, (visits.get(p.caption_id) ?? 0) + 1));
  const topVisited = [...visits.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([id, n]) => ({ label: describeMedia(media.find((m) => m.id === id)?.content ?? `#${id}`).title, value: n }));

  // What kinds of places the AI picks (newer picks carry a "type")
  const placeKinds = new Map<string, number>();
  picks.forEach((m) => {
    const type = parseSpot(m.content)?.type?.trim();
    if (type) placeKinds.set(type, (placeKinds.get(type) ?? 0) + 1);
  });
  const sortedKinds = [...placeKinds.entries()].sort((a, b) => b[1] - a[1]);
  const kindSlices = topSlices(sortedKinds.map(([label, value]) => ({ label, value })), "lilac");
  const typedPicks = kindSlices.rows.reduce((sum, r) => sum + r.value, 0);

  // Where members are
  const areas = new Map<string, number>();
  people.forEach((p) => {
    const a = p.current_area || "Not set";
    areas.set(a, (areas.get(a) ?? 0) + 1);
  });
  const areaRows = [...areas.entries()].sort((a, b) => b[1] - a[1]).map(([label, value]) => ({ label, value }));

  // AI output, last 14 days
  const days = [...Array(14)].map((_, i) => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - (13 - i));
    return d;
  });
  const perDay = days.map((d) => {
    const next = new Date(d);
    next.setDate(d.getDate() + 1);
    const n = media.filter((m) => {
      const t = new Date(m.created_at);
      return t >= d && t < next;
    }).length;
    return { d, n };
  });
  const dayMax = Math.max(1, ...perDay.map((x) => x.n));

  // Kind of media + engagement rate
  const kinds = [
    { label: "Place picks", value: media.filter((m) => m.request_id).length },
    { label: "Meme captions", value: media.filter((m) => m.joke_id).length },
    { label: "Photo captions", value: media.filter((m) => m.upload_id).length },
  ].filter((k) => k.value > 0);
  const engaged = media.filter((m) => score.has(m.id)).length;
  const engagement = media.length ? Math.round((engaged / media.length) * 100) : 0;

  const latestMood = [...moods].sort((a, b) => b.created_at.localeCompare(a.created_at))[0];

  return (
    <AdminShell active="/" title="Overview" subtitle="How people are using Spot Finder, live from Supabase.">
      <section className="kpis">
        <Kpi tone="sky" icon="◉" label="Members" value={people.length} note={`${people.filter((p) => p.is_superadmin).length} admin`} />
        <Kpi tone="lilac" icon="✦" label="AI media items" value={media.length} note={`${moods.length} moods asked`} />
        <Kpi tone="pink" icon="♥" label="Votes" value={allVotes.length} note={`♥ ${likes} · ▼ ${downs} · ${voters} voters`} />
        <Kpi tone="lime" icon="↗" label="Engagement" value={`${engagement}%`} note="of AI items got at least one vote" highlight />
      </section>

      <section className="kpis">
        <Kpi
          tone="butter"
          icon="⌁"
          label="Outing plans"
          value={outingPlans ? outingPlans.length : "—"}
          note={outingPlans ? `${outingStops} stops · ${outingMakers} planner${outingMakers === 1 ? "" : "s"}` : "run dec2026_redesign_admin.sql"}
        />
        <Kpi tone="butter" icon="☰" label="Saved to My list" value={plans.length} note={`${plans.length - beenThere} want to go`} />
        <Kpi tone="mint" icon="✓" label="Been there" value={beenThere} note={`${plans.length ? Math.round((beenThere / plans.length) * 100) : 0}% of saved spots visited`} />
        <Kpi tone="lilac" icon="✕" label="Swapped out" value={`${swapRate}%`} note={`${swapped} of ${picks.length} picks hidden with ✕`} />
      </section>

      <section className="grid-2">
        <article className="card">
          <h2>AI output · last 14 days</h2>
          <div className="spark" role="img" aria-label="AI items generated per day over the last 14 days">
            {perDay.map(({ d, n }) => (
              <div key={d.toISOString()} className="spark-col" title={`${d.toLocaleDateString("en-US", { month: "short", day: "numeric" })}: ${n}`}>
                <span className="spark-n">{n || ""}</span>
                <div className="spark-bar" style={{ height: `${(n / dayMax) * 100}%` }} />
                <span className="spark-d">{d.getDate()}</span>
              </div>
            ))}
          </div>
        </article>
        <article className="card">
          <h2>Most-loved AI picks</h2>
          <Bars rows={topLoved} unit="score" tone="pink" />
        </article>
        <article className="card">
          <h2>Where members are based</h2>
          <Donut {...topSlices(areaRows, "sky")} center={String(people.length)} caption="members" />
        </article>
        <article className="card">
          <h2>Most saved to My list</h2>
          <Bars rows={topSaved} unit="saves" tone="butter" />
        </article>
        <article className="card">
          <h2>Most visited (&ldquo;Been there&rdquo;)</h2>
          <Bars rows={topVisited} unit="visits" tone="mint" />
        </article>
        <article className="card">
          <h2>Kinds of places the AI picks</h2>
          <Donut {...kindSlices} center={String(typedPicks)} caption="typed picks" />
        </article>
        <article className="card">
          <h2>What the AI has made</h2>
          <Donut {...topSlices(kinds, "lilac")} center={String(media.length)} caption="AI items" />
        </article>
        <article className="card">
          <h2>How people vote</h2>
          <Donut
            rows={[
              { label: "♥ Upvotes", value: likes },
              { label: "▼ Downvotes", value: downs },
            ]}
            colors={["#f0a3c3", "#d6d6d1"]}
            center={String(allVotes.length)}
            caption="votes"
          />
        </article>
        <article className="card card-quote">
          <h2>Latest mood</h2>
          {latestMood ? (
            <>
              <blockquote>“{latestMood.mood}”</blockquote>
              <p className="muted">{new Date(latestMood.created_at).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })}</p>
            </>
          ) : (
            <p className="muted">No moods yet.</p>
          )}
        </article>
      </section>
    </AdminShell>
  );
}
