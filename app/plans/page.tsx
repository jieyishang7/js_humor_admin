import Link from "next/link";
import { AdminShell } from "@/components/AdminShell";
import { requireAdmin } from "@/lib/admin";
import { deletePlan } from "./actions";

export const dynamic = "force-dynamic";

type Alternate = { name: string; area: string; type: string; what: string; price?: string; cross?: string };
type Stop = {
  time: string;
  name: string;
  area: string;
  type: string;
  what: string;
  price?: string;
  cross?: string;
  travel_next?: string;
  alternates?: Alternate[];
};
type Plan = {
  id: number;
  author_id: string;
  request_id: number | null;
  title: string;
  when_label: string | null;
  stops: Stop[] | null;
  summary: { time?: string; spend?: string; travel?: string } | null;
  created_at: string;
};

function when(value: string) {
  return new Date(value).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/New_York" });
}

/** READ / DELETE the outings members made with "Plan my outing" (2–3 stops in order, made by the AI). */
export default async function PlansPage({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string; q?: string }> }) {
  const { ok, error, q = "" } = await searchParams;
  const { supabase } = await requireAdmin();

  const [plansRes, { data: requests }, { data: people }] = await Promise.all([
    supabase
      .from("evening_plans")
      .select("id, author_id, request_id, title, when_label, stops, summary, created_at")
      .order("created_at", { ascending: false }),
    supabase.from("spot_requests").select("id, mood"),
    supabase.from("profiles").select("id, email, first_name"),
  ]);

  const missingTable = plansRes.error?.code === "42P01";
  const plans = (plansRes.data ?? []) as unknown as Plan[];
  const moodById = new Map((requests ?? []).map((r) => [r.id as number, r.mood as string]));
  const personById = new Map((people ?? []).map((p) => [p.id as string, p as { email: string | null; first_name: string | null }]));

  const term = q.trim().toLowerCase();
  const rows = plans.filter((p) => {
    if (!term) return true;
    const haystack = [p.title, p.when_label, moodById.get(p.request_id ?? -1), ...(p.stops ?? []).map((s) => `${s.name} ${s.area} ${s.type}`)]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    return haystack.includes(term);
  });
  const stopCount = plans.reduce((sum, p) => sum + (p.stops?.length ?? 0), 0);
  const planners = new Set(plans.map((p) => p.author_id)).size;

  return (
    <AdminShell
      active="/plans"
      title="Outing plans"
      subtitle={`${plans.length} plan${plans.length === 1 ? "" : "s"} · ${stopCount} stops · made by ${planners} member${planners === 1 ? "" : "s"} · read and delete`}
    >
      {ok && <p className="flash flash-ok">{ok}</p>}
      {error && <p className="flash flash-error">{error}</p>}

      {plansRes.error && (
        <div className="card">
          <h2>Can&rsquo;t load plans yet</h2>
          <p className="muted">
            {missingTable
              ? "The evening_plans table doesn't exist. Run the app's 20261206_redesign.sql first."
              : `Supabase said: ${plansRes.error.message}`}{" "}
            Then run <code>supabase/dec2026_redesign_admin.sql</code> so admins can read everyone&rsquo;s plans.
          </p>
        </div>
      )}

      <form className="toolbar" role="search">
        <input name="q" defaultValue={q} placeholder="Search by title, mood or place…" aria-label="Search plans" />
        <button className="btn btn-dark" type="submit">Search</button>
      </form>

      <ul className="plan-list">
        {rows.map((plan) => {
          const who = personById.get(plan.author_id);
          const mood = plan.request_id ? moodById.get(plan.request_id) : null;
          const stops = plan.stops ?? [];
          return (
            <li key={plan.id} className="card plan">
              <div className="media-top">
                <div>
                  <p className="eyebrow">
                    Plan #{plan.id} · {when(plan.created_at)} · {who?.first_name ? `${who.first_name} · ${who.email}` : who?.email ?? plan.author_id.slice(0, 8)}
                  </p>
                  <h3>{plan.title}</h3>
                  <p className="sub">
                    {plan.when_label && <>When: {plan.when_label}</>}
                    {plan.when_label && mood && " · "}
                    {mood && plan.request_id && (
                      <>
                        Mood: <Link href={`/requests/${plan.request_id}`}>“{mood}”</Link>
                      </>
                    )}
                  </p>
                </div>
                {plan.summary && (
                  <p className="plan-summary">
                    {[plan.summary.time, plan.summary.spend, plan.summary.travel].filter(Boolean).join(" · ")}
                  </p>
                )}
              </div>

              <ol className="plan-stops">
                {stops.map((stop, i) => (
                  <li key={`${plan.id}-${i}`}>
                    <span className="plan-time">{stop.time}</span>
                    <div>
                      <strong>{stop.name}</strong>
                      <span className="sub">
                        {[stop.type, stop.area, stop.cross ? `near ${stop.cross}` : null, stop.price].filter(Boolean).join(" · ")}
                      </span>
                      {stop.what && <p className="plan-what">{stop.what}</p>}
                      {stop.travel_next && i < stops.length - 1 && <p className="plan-travel">↓ {stop.travel_next}</p>}
                      {stop.alternates && stop.alternates.length > 0 && (
                        <details className="plan-alts">
                          <summary>{stop.alternates.length} backup{stop.alternates.length === 1 ? "" : "s"} for Swap stop</summary>
                          <ul>
                            {stop.alternates.map((alt, j) => (
                              <li key={j}>
                                <strong>{alt.name}</strong> <span className="muted">· {[alt.type, alt.area, alt.price].filter(Boolean).join(" · ")}</span>
                              </li>
                            ))}
                          </ul>
                        </details>
                      )}
                    </div>
                  </li>
                ))}
                {stops.length === 0 && <li className="muted">No stops saved.</li>}
              </ol>

              <div className="media-actions">
                <details>
                  <summary className="btn btn-ghost btn-danger-text">Delete</summary>
                  <form action={deletePlan} className="confirm">
                    <input type="hidden" name="id" value={plan.id} />
                    <input type="hidden" name="q" value={q} />
                    <span>Delete this plan? The member will no longer see it.</span>
                    <button className="btn btn-danger" type="submit">Yes, delete</button>
                  </form>
                </details>
              </div>
            </li>
          );
        })}
      </ul>
      {!plansRes.error && rows.length === 0 && <p className="muted">{term ? "No plans match." : "No plans yet."}</p>}
    </AdminShell>
  );
}
