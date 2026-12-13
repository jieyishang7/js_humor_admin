import { AdminShell } from "@/components/AdminShell";
import { describeMedia, parseSpot, requireAdmin, type Spot } from "@/lib/admin";
import { createMedia, deleteMedia, setHidden, updateMedia } from "./actions";

export const dynamic = "force-dynamic";

type Media = {
  id: number;
  content: string;
  model: string | null;
  created_at: string;
  request_id: number | null;
  joke_id: number | null;
  upload_id: number | null;
  hidden?: boolean | null;
};

type Show = "all" | "visible" | "hidden";

function PlaceFields({ spot }: { spot?: Spot | null }) {
  return (
    <div className="form-grid">
      <label>
        Place name
        <input name="name" defaultValue={spot?.name ?? ""} maxLength={80} placeholder="Hungarian Pastry Shop" />
      </label>
      <label>
        Neighborhood
        <input name="area" defaultValue={spot?.area ?? ""} maxLength={60} placeholder="Morningside Heights" />
      </label>
      <label>
        Price
        <select name="price" defaultValue={spot?.price ?? ""}>
          <option value="">—</option>
          <option>Free</option>
          <option>$</option>
          <option>$$</option>
          <option>$$$</option>
        </select>
      </label>
      <label>
        Kind of place
        <input name="type" defaultValue={spot?.type ?? ""} maxLength={40} placeholder="Cafe" />
      </label>
      <label>
        Cross streets
        <input name="cross" defaultValue={spot?.cross ?? ""} maxLength={80} placeholder="112th St & Amsterdam Ave" />
      </label>
      <label className="span-2">
        Why it fits
        <input name="why" defaultValue={spot?.why ?? ""} maxLength={220} placeholder="One sentence on why this matches the mood." />
      </label>
    </div>
  );
}

/** CREATE / READ / UPDATE / DELETE AI generated media. */
export default async function MediaPage({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string; q?: string; show?: string }> }) {
  const { ok, error, q = "", show: showParam } = await searchParams;
  const show: Show = showParam === "visible" || showParam === "hidden" ? showParam : "all";
  const { supabase } = await requireAdmin();

  // "hidden" comes from the Dec 2026 redesign; fall back if the column isn't there yet.
  const columns = "id, content, model, created_at, request_id, joke_id, upload_id";
  const loadMedia = (cols: string) => supabase.from("captions").select(cols).order("created_at", { ascending: false });
  let mediaRes = await loadMedia(`${columns}, hidden`);
  const hasHidden = !mediaRes.error;
  if (mediaRes.error) mediaRes = await loadMedia(columns);
  const media = mediaRes.data as unknown as Media[] | null;

  const [{ data: requests }, { data: votes }] = await Promise.all([
    supabase.from("spot_requests").select("id, mood").order("created_at", { ascending: false }),
    supabase.from("caption_votes").select("caption_id, value"),
  ]);

  const moodById = new Map((requests ?? []).map((r) => [r.id as number, r.mood as string]));
  const score = new Map<number, number>();
  (votes ?? []).forEach((v) => score.set(v.caption_id, (score.get(v.caption_id) ?? 0) + v.value));

  const term = q.trim().toLowerCase();
  const all = (media ?? []).filter((m) => !term || m.content.toLowerCase().includes(term));
  const hiddenCount = all.filter((m) => m.hidden).length;
  const items = all.filter((m) => show === "all" || (show === "hidden" ? m.hidden : !m.hidden));
  const keep = new URLSearchParams({ ...(q ? { q } : {}), ...(show !== "all" ? { show } : {}) }).toString();
  const filterHref = (value: Show) => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (value !== "all") params.set("show", value);
    const qs = params.toString();
    return qs ? `/media?${qs}` : "/media";
  };

  return (
    <AdminShell active="/media" title="AI media" subtitle={`${items.length} item${items.length === 1 ? "" : "s"} · create, edit and delete`}>
      {ok && <p className="flash flash-ok">{ok}</p>}
      {error && <p className="flash flash-error">{error}</p>}

      <details className="card create">
        <summary>＋ Create new AI media item</summary>
        <form action={createMedia} className="stack">
          <label>
            For which mood?
            <select name="request_id" required defaultValue="">
              <option value="" disabled>
                Choose a mood…
              </option>
              {(requests ?? []).map((r) => (
                <option key={r.id} value={r.id}>
                  “{r.mood}”
                </option>
              ))}
            </select>
          </label>
          <PlaceFields />
          <button className="btn btn-dark" type="submit">Create item</button>
        </form>
      </details>

      <form className="toolbar" role="search">
        <input name="q" defaultValue={q} placeholder="Search AI media…" aria-label="Search AI media" />
        {show !== "all" && <input type="hidden" name="show" value={show} />}
        <button className="btn btn-dark" type="submit">Search</button>
      </form>

      {hasHidden && (
        <nav className="tabs" aria-label="Filter by visibility">
          {(["all", "visible", "hidden"] as Show[]).map((value) => (
            <a key={value} href={filterHref(value)} className="tab" data-active={show === value} aria-current={show === value ? "page" : undefined}>
              {value === "all" ? `All (${all.length})` : value === "visible" ? `Shown (${all.length - hiddenCount})` : `Swapped out (${hiddenCount})`}
            </a>
          ))}
        </nav>
      )}

      <ul className="media-list">
        {items.map((m) => {
          const spot = parseSpot(m.content);
          const shown = describeMedia(m.content);
          const kind = m.request_id ? "Place pick" : m.joke_id ? "Meme caption" : "Photo caption";
          return (
            <li key={m.id} className="card media-item" data-hidden={m.hidden ? "true" : undefined}>
              <div className="media-top">
                <div>
                  <p className="eyebrow">
                    {kind} · #{m.id} · {m.model ?? "unknown model"} · {new Date(m.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                  </p>
                  <h3>
                    {shown.title}
                    {m.hidden && <span className="badge badge-muted" title="The member swapped this pick out with ✕">Swapped out</span>}
                  </h3>
                  {shown.detail && <p className="muted">{shown.detail}</p>}
                  {spot?.cross && <p className="sub">Near {spot.cross}</p>}
                  {m.request_id && <p className="sub">Mood: “{moodById.get(m.request_id) ?? "—"}”</p>}
                </div>
                <span className="score" title="Vote score">♥ {score.get(m.id) ?? 0}</span>
              </div>

              <div className="media-actions">
                {hasHidden && m.request_id && (
                  <form action={setHidden}>
                    <input type="hidden" name="id" value={m.id} />
                    <input type="hidden" name="keep" value={keep} />
                    <input type="hidden" name="hidden" value={m.hidden ? "false" : "true"} />
                    <button className="btn btn-ghost" type="submit">{m.hidden ? "Show again" : "Hide"}</button>
                  </form>
                )}
                <details>
                  <summary className="btn btn-ghost">Edit</summary>
                  <form action={updateMedia} className="stack">
                    <input type="hidden" name="id" value={m.id} />
                    <input type="hidden" name="keep" value={keep} />
                    {spot ? (
                      <PlaceFields spot={spot} />
                    ) : (
                      <label>
                        Caption text
                        <textarea name="plain" defaultValue={m.content} maxLength={300} rows={2} />
                      </label>
                    )}
                    <button className="btn btn-dark" type="submit">Save changes</button>
                  </form>
                </details>
                <details>
                  <summary className="btn btn-ghost btn-danger-text">Delete</summary>
                  <form action={deleteMedia} className="confirm">
                    <input type="hidden" name="id" value={m.id} />
                    <input type="hidden" name="keep" value={keep} />
                    <span>Delete this item and its votes?</span>
                    <button className="btn btn-danger" type="submit">Yes, delete</button>
                  </form>
                </details>
              </div>
            </li>
          );
        })}
      </ul>
      {items.length === 0 && <p className="muted">No AI media found.</p>}
    </AdminShell>
  );
}
