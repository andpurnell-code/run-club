-- Good Few: core schema (profiles, groups, runs, sharing, kudos) with row-level security.
-- Principle: a run belongs to its owner. Other people see it only if it is shared with a group
-- they belong to. Run rows are never duplicated per group; run_groups is the sharing link.


-- ───────────────────────── tables ─────────────────────────
create table public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  name        text not null default 'Runner',
  photo_url   text,
  onboarded   boolean not null default false,
  created_at  timestamptz not null default now()
);

create table public.groups (
  id           uuid primary key default gen_random_uuid(),
  name         text not null check (char_length(name) between 1 and 60),
  description  text,
  code         text not null unique,
  created_by   uuid not null references public.profiles(id),
  created_at   timestamptz not null default now()
);

create table public.group_members (
  group_id   uuid not null references public.groups(id) on delete cascade,
  user_id    uuid not null references public.profiles(id) on delete cascade,
  role       text not null default 'member' check (role in ('owner','member')),
  joined_at  timestamptz not null default now(),
  primary key (group_id, user_id)
);
create index on public.group_members (user_id);

create table public.runs (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references public.profiles(id) on delete cascade default auth.uid(),
  run_date      date not null,
  started_at    timestamptz,
  distance_km   numeric(6,2) not null check (distance_km > 0 and distance_km < 500),
  duration_sec  integer check (duration_sec > 0),
  note          text check (char_length(note) <= 500),
  created_at    timestamptz not null default now()
);
create index on public.runs (user_id, run_date desc);

create table public.run_groups (
  run_id    uuid not null references public.runs(id) on delete cascade,
  group_id  uuid not null references public.groups(id) on delete cascade,
  primary key (run_id, group_id)
);
create index on public.run_groups (group_id);

create table public.kudos (
  run_id     uuid not null references public.runs(id) on delete cascade,
  user_id    uuid not null references public.profiles(id) on delete cascade default auth.uid(),
  created_at timestamptz not null default now(),
  primary key (run_id, user_id)
);

-- ───────────────────── helper functions ─────────────────────
-- SECURITY DEFINER so policies can look at group_members without recursing into its own policy.
create or replace function public.is_group_member(gid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from group_members where group_id = gid and user_id = auth.uid());
$$;

create or replace function public.shares_group_with(other uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from group_members a join group_members b on a.group_id = b.group_id
    where a.user_id = auth.uid() and b.user_id = other
  );
$$;

-- A run is visible to its owner, or to members of any group it is shared with.
create or replace function public.can_see_run(rid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from runs where id = rid and user_id = auth.uid())
      or exists (select 1 from run_groups rg join group_members gm on gm.group_id = rg.group_id
                 where rg.run_id = rid and gm.user_id = auth.uid());
$$;

-- ───────────────────────── RLS ─────────────────────────
alter table public.profiles      enable row level security;
alter table public.groups        enable row level security;
alter table public.group_members enable row level security;
alter table public.runs          enable row level security;
alter table public.run_groups    enable row level security;
alter table public.kudos         enable row level security;

create policy profiles_read   on public.profiles for select to authenticated
  using (id = auth.uid() or public.shares_group_with(id));
create policy profiles_update on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- Groups are readable by members only. Joining by code goes through join_group() below,
-- so codes cannot be enumerated.
create policy groups_read on public.groups for select to authenticated
  using (public.is_group_member(id));
create policy groups_update on public.groups for update to authenticated
  using (created_by = auth.uid()) with check (created_by = auth.uid());

create policy members_read on public.group_members for select to authenticated
  using (public.is_group_member(group_id));
create policy members_leave on public.group_members for delete to authenticated
  using (user_id = auth.uid());

create policy runs_read   on public.runs for select to authenticated
  using (user_id = auth.uid() or public.can_see_run(id));
create policy runs_insert on public.runs for insert to authenticated
  with check (user_id = auth.uid());
create policy runs_update on public.runs for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy runs_delete on public.runs for delete to authenticated
  using (user_id = auth.uid());

create policy run_groups_read on public.run_groups for select to authenticated
  using (public.can_see_run(run_id));
create policy run_groups_insert on public.run_groups for insert to authenticated
  with check (
    exists (select 1 from runs where id = run_id and user_id = auth.uid())
    and public.is_group_member(group_id)
  );
create policy run_groups_delete on public.run_groups for delete to authenticated
  using (exists (select 1 from runs where id = run_id and user_id = auth.uid()));

create policy kudos_read on public.kudos for select to authenticated
  using (public.can_see_run(run_id));
create policy kudos_insert on public.kudos for insert to authenticated
  with check (
    user_id = auth.uid()
    and public.can_see_run(run_id)
    and not exists (select 1 from runs where id = run_id and user_id = auth.uid())
  );
create policy kudos_delete on public.kudos for delete to authenticated
  using (user_id = auth.uid());

-- ───────────────────────── RPCs ─────────────────────────
create or replace function public.create_group(p_name text, p_description text default null)
returns public.groups language plpgsql security definer set search_path = public as $$
declare g public.groups; c text;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  loop
    c := upper(substr(regexp_replace(p_name, '[^A-Za-z0-9]', '', 'g'), 1, 6)) || floor(10 + random() * 89)::int;
    exit when not exists (select 1 from groups where code = c);
  end loop;
  insert into groups (name, description, code, created_by) values (trim(p_name), p_description, c, auth.uid())
    returning * into g;
  insert into group_members (group_id, user_id, role) values (g.id, auth.uid(), 'owner');
  return g;
end $$;

create or replace function public.join_group(p_code text)
returns public.groups language plpgsql security definer set search_path = public as $$
declare g public.groups;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select * into g from groups where lower(code) = lower(trim(p_code));
  if not found then raise exception 'unknown code' using errcode = 'P0002'; end if;
  insert into group_members (group_id, user_id) values (g.id, auth.uid()) on conflict do nothing;
  return g;
end $$;

-- Replace the groups a run is shared with in one call (owner only, member groups only).
create or replace function public.set_run_sharing(p_run uuid, p_groups uuid[])
returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from runs where id = p_run and user_id = auth.uid()) then
    raise exception 'not your run';
  end if;
  delete from run_groups where run_id = p_run;
  insert into run_groups (run_id, group_id)
    select p_run, g from unnest(p_groups) g where public.is_group_member(g);
end $$;

revoke all on function public.create_group(text, text), public.join_group(text), public.set_run_sharing(uuid, uuid[]) from public, anon;
grant execute on function public.create_group(text, text), public.join_group(text), public.set_run_sharing(uuid, uuid[]) to authenticated;

-- Create a profile row when someone signs up.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, name) values (new.id, coalesce(split_part(new.email, '@', 1), 'Runner'));
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Table privileges for the signed-in role. Newer Supabase projects do not grant these by default;
-- row-level security above still decides which rows each person can touch.
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.profiles, public.groups, public.group_members, public.runs, public.run_groups, public.kudos to authenticated;
