"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/admin";

/** DELETE one outing plan (needs the "Admins delete evening plans" policy). */
export async function deletePlan(form: FormData) {
  const { supabase } = await requireAdmin();
  const id = Number(form.get("id"));
  const q = String(form.get("q") ?? "").trim();
  const back = (kind: "ok" | "error", message: string) => {
    const params = new URLSearchParams(q ? { q } : {});
    params.set(kind, message);
    redirect(`/plans?${params.toString()}`);
  };

  // .select() returns the deleted rows, so a delete blocked by RLS (0 rows) isn't reported as done.
  const { data, error } = await supabase.from("evening_plans").delete().eq("id", id).select("id");
  if (error) back("error", `Couldn't delete: ${error.message}`);
  if (!data?.length) back("error", "Nothing was deleted. Run supabase/dec2026_redesign_admin.sql to allow admin deletes.");
  revalidatePath("/plans");
  revalidatePath("/");
  back("ok", "Plan deleted.");
}
