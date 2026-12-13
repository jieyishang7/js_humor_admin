"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/admin";

function text(form: FormData, key: string, max: number) {
  return String(form.get(key) ?? "").trim().slice(0, max);
}

/**
 * Builds the stored content: place picks are JSON, anything else stays plain text.
 * When editing, extra fields the app stored (travel, best time, kind...) are kept.
 */
function buildContent(form: FormData, previous?: string | null): string | null {
  const name = text(form, "name", 80);
  const why = text(form, "why", 220);
  const plain = text(form, "plain", 300);
  if (name && why) {
    let base: Record<string, unknown> = {};
    try {
      const old = previous ? JSON.parse(previous) : null;
      if (old && typeof old === "object" && !Array.isArray(old)) base = old;
    } catch {
      // previous was plain text
    }
    return JSON.stringify({
      ...base,
      name,
      area: text(form, "area", 60),
      why,
      price: text(form, "price", 6) || undefined,
      type: text(form, "type", 40) || undefined,
      cross: text(form, "cross", 80) || undefined,
    });
  }
  return plain || null;
}

/** Back to /media with a message, keeping the search and filter the admin was using. */
function done(message: string, kind: "ok" | "error" = "ok", form?: FormData) {
  revalidatePath("/media");
  revalidatePath("/");
  const params = new URLSearchParams(String(form?.get("keep") ?? ""));
  for (const key of [...params.keys()]) if (key !== "q" && key !== "show") params.delete(key);
  params.set(kind, message);
  redirect(`/media?${params.toString()}`);
}

/** CREATE an AI media item attached to an existing mood request. */
export async function createMedia(form: FormData) {
  const { supabase, user } = await requireAdmin();
  const requestId = Number(form.get("request_id"));
  const content = buildContent(form);
  if (!Number.isInteger(requestId) || requestId <= 0) done("Pick which mood this belongs to.", "error");
  if (!content) done("Add a place name and reason.", "error");

  const { error } = await supabase.from("captions").insert({
    request_id: requestId,
    author_id: user.id,
    content,
    model: "admin",
    prompt: "Added manually in the admin area",
  });
  if (error) done(`Couldn't create: ${error.message}`, "error");
  done("Created.");
}

/** UPDATE an AI media item's content. */
export async function updateMedia(form: FormData) {
  const { supabase } = await requireAdmin();
  const id = Number(form.get("id"));
  const { data: current } = await supabase.from("captions").select("content").eq("id", id).maybeSingle();
  const content = buildContent(form, current?.content ?? null);
  if (!content) done("Content can't be empty.", "error", form);

  const { error } = await supabase.from("captions").update({ content }).eq("id", id);
  if (error) done(`Couldn't save: ${error.message}`, "error", form);
  done("Saved.", "ok", form);
}

/** DELETE an AI media item (its votes and plan saves go with it). */
export async function deleteMedia(form: FormData) {
  const { supabase } = await requireAdmin();
  const id = Number(form.get("id"));
  const { error } = await supabase.from("captions").delete().eq("id", id);
  if (error) done(`Couldn't delete: ${error.message}`, "error", form);
  done("Deleted.", "ok", form);
}

/** Hide or show a pick. Members hide picks with ✕ Swap in Spot Finder; votes and photos stay. */
export async function setHidden(form: FormData) {
  const { supabase } = await requireAdmin();
  const id = Number(form.get("id"));
  const hidden = form.get("hidden") === "true";
  const { error } = await supabase.from("captions").update({ hidden }).eq("id", id);
  if (error) done(`Couldn't update: ${error.message}`, "error", form);
  done(hidden ? "Hidden from the member's results." : "Shown again in the member's results.", "ok", form);
}
