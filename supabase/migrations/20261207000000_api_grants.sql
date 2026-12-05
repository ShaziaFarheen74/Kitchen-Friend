-- Explicit permissions for the three API roles.
--
-- Newer Supabase projects do not give anon / authenticated / service_role any access to
-- tables or functions in "public" automatically. Without this file every request from the app
-- is refused with "permission denied". Each role gets only what the app uses; row-level
-- security (set up in the earlier migrations) still decides which rows a person may touch.
--
-- Safe to run again. It only grants; it removes nothing and changes no data.

grant usage on schema public to anon, authenticated, service_role;

-- ---------------------------------------------------------------- the server (secret key)
-- Used only by the app's own server code: sign-up, PIN attempts, AI usage, the recipe library.
grant select, insert, update, delete on
  public.profiles,
  public.pantry_items,
  public.recipes,
  public.saved_recipes,
  public.cook_history,
  public.cook_sessions,
  public.shopping_items,
  public.pin_attempts,
  public.ai_usage,
  public.library_recipes,
  public.ai_generations
to service_role;
grant usage, select on all sequences in schema public to service_role;

grant execute on function public.library_candidates(text, text[], integer) to service_role;
grant execute on function public.claim_generation(text, text, integer) to service_role;
grant execute on function public.ai_neurons_today() to service_role;

-- ---------------------------------------------------------------- signed-in people
-- Their own kitchen data. The "own ..." policies limit every statement to their own rows.
grant select, insert, update, delete on
  public.pantry_items,
  public.recipes,
  public.saved_recipes,
  public.cook_history,
  public.cook_sessions,
  public.shopping_items
to authenticated;
grant usage, select on all sequences in schema public to authenticated;

-- Their own profile: read it, and change only these four fields (never is_admin or phone).
grant select on public.profiles to authenticated;
grant update (name, prefs, theme, onboarded) on public.profiles to authenticated;

-- ---------------------------------------------------------------- everyone, signed in or not
-- The recipe library is public to read. The "library: read published" policy hides drafts,
-- unpublished recipes and recipes still awaiting review. Nobody but the server can write.
grant select on public.library_recipes to anon, authenticated;
grant execute on function public.library_candidates(text, text[], integer) to anon, authenticated;
