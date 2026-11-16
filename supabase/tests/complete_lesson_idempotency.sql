-- CodeBro · M3 verification: lesson completion must be idempotent.
-- Run against a throwaway database after applying supabase/schema.sql and supabase/seed.sql,
-- with the auth stub from supabase/tests/stubs.sql (or the local validation stub).

\set ON_ERROR_STOP on

delete from public.user_badges where user_id = '44444444-4444-4444-8444-444444444444';
delete from public.lesson_completions where user_id = '44444444-4444-4444-8444-444444444444';
delete from public.xp_events where user_id = '44444444-4444-4444-8444-444444444444';
delete from auth.users where id = '44444444-4444-4444-8444-444444444444';

insert into auth.users (id, email, raw_user_meta_data)
values (
  '44444444-4444-4444-8444-444444444444',
  'idem2@example.com',
  '{"display_name": "Idem Tester", "skill_level": "beginner", "interests": ["Phishing"]}'::jsonb
);

set request.jwt.claim.sub = '44444444-4444-4444-8444-444444444444';
set local role authenticated;

select public.complete_lesson('les-phish-1');
select public.complete_lesson('les-phish-1');
select public.complete_lesson('les-phish-1');

do $$
declare
  v_xp integer;
  v_completions integer;
begin
  select xp into v_xp from public.profiles where id = auth.uid();
  if v_xp <> 40 then
    raise exception 'Idempotency broken: XP after three completions is %, expected 40.', v_xp;
  end if;

  select count(*) into v_completions
    from public.lesson_completions
   where user_id = auth.uid() and lesson_id = 'les-phish-1';
  if v_completions <> 1 then
    raise exception 'Idempotency broken: % completion rows for les-phish-1.', v_completions;
  end if;
end
$$;
