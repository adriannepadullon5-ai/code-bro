-- CodeBro · M14 — real admin user deletion
--
-- Adds `public.admin_delete_user(uuid)`: a hard delete of a non-admin account.
-- The RPC re-checks admin rights server-side, refuses self/admin targets, writes
-- an audit row, then deletes auth.users; every progress table cascades from
-- public.profiles. No service_role key is used by the app.
--
-- Apply after M13 (anon lockdown). M13 revoked EXECUTE from anon and PUBLIC on
-- all existing functions, but PostgreSQL grants EXECUTE to PUBLIC on new
-- functions, so this script revokes it again before granting authenticated.
--
-- This file is one self-contained script: paste it into the SQL Editor as-is.
-- Single transaction, no psql meta-commands, no temp tables, no session state,
-- idempotent. A failure rolls back every change.
--
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/migrations/m14_user_deletion.sql

begin;

create or replace function public.admin_delete_user(p_user uuid)
returns void
language plpgsql security definer set search_path = public
as $$
declare
  v_before jsonb;
  v_is_admin boolean;
begin
  if not public.is_admin() then
    raise exception 'Admin access required.' using errcode = 'insufficient_privilege';
  end if;

  if p_user = auth.uid() then
    raise exception 'You cannot delete your own account.';
  end if;

  select to_jsonb(p), p.is_admin
    into v_before, v_is_admin
    from public.profiles p
   where p.id = p_user;

  if not found then
    raise exception 'User not found.';
  end if;

  if v_is_admin then
    raise exception 'Admin accounts cannot be deleted here.';
  end if;

  perform public.admin_audit(
    auth.uid(),
    'user_deleted',
    'profile',
    p_user::text,
    v_before,
    null
  );

  delete from auth.users where id = p_user;
end;
$$;

revoke all on function public.admin_delete_user(uuid) from public, anon;
grant execute on function public.admin_delete_user(uuid) to authenticated;

commit;
