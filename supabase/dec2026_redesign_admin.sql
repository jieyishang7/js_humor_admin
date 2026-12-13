-- Dec 2026: admin access to the Spot Finder redesign data.
-- Run once in Supabase Dashboard -> SQL Editor, AFTER the app's 20261206_redesign.sql.
-- Safe to run again.

-- Evening plans ("Plan my outing"): admins can read and delete everyone's plans.
-- Members keep their own "manage your own plans" policy.
drop policy if exists "Admins read all evening plans" on public.evening_plans;
create policy "Admins read all evening plans" on public.evening_plans
  for select to authenticated using (public.is_superadmin());

drop policy if exists "Admins delete evening plans" on public.evening_plans;
create policy "Admins delete evening plans" on public.evening_plans
  for delete to authenticated using (public.is_superadmin());

-- captions.hidden (✕ Swap) is already covered by "Admins manage AI media" (for all),
-- and saved_spots.visited_at by "Admins read all plans". Nothing else to add.
