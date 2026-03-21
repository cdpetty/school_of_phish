-- School of Phish: Initial Schema
-- 7 tables + RLS policies + auth trigger

-- ============================================================
-- TABLES
-- ============================================================

-- profiles (extends auth.users)
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  phone text,
  created_at timestamptz not null default now()
);

-- families (one per primary user)
create table public.families (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  name text not null default 'My Family',
  created_at timestamptz not null default now()
);

-- family_members
create type public.member_status as enum ('invited', 'active', 'inactive');

create table public.family_members (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  profile_id uuid references public.profiles(id),
  full_name text not null,
  phone text not null,
  relationship text,
  status public.member_status not null default 'invited',
  invite_token text unique,
  invite_count int not null default 0,
  consent_expires_at timestamptz,
  created_at timestamptz not null default now()
);

-- exposure_reports (cached Enformion data)
create table public.exposure_reports (
  id uuid primary key default gen_random_uuid(),
  family_member_id uuid not null references public.family_members(id) on delete cascade,
  raw_data jsonb not null,
  fetched_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '30 days')
);

-- calls
create type public.call_status as enum ('scheduled', 'in_progress', 'completed', 'no_answer', 'incomplete', 'failed');
create type public.call_outcome as enum ('resisted', 'phished', 'unknown');

create table public.calls (
  id uuid primary key default gen_random_uuid(),
  family_member_id uuid not null references public.family_members(id) on delete cascade,
  scenario_type text not null default 'bank_fraud_alert',
  status public.call_status not null default 'scheduled',
  outcome public.call_outcome not null default 'unknown',
  info_divulged jsonb not null default '[]'::jsonb,
  retell_call_id text,
  duration_seconds int,
  scheduled_at timestamptz,
  started_at timestamptz,
  ended_at timestamptz,
  created_at timestamptz not null default now()
);

-- transcript_messages (for Supabase Realtime streaming)
create table public.transcript_messages (
  id uuid primary key default gen_random_uuid(),
  call_id uuid not null references public.calls(id) on delete cascade,
  speaker text not null,
  content text not null,
  timestamp_ms int not null,
  created_at timestamptz not null default now()
);

-- call_schedules (recurring simulation frequency)
create table public.call_schedules (
  id uuid primary key default gen_random_uuid(),
  family_member_id uuid not null references public.family_members(id) on delete cascade,
  frequency text not null default 'weekly',
  enabled boolean not null default true,
  next_call_at timestamptz,
  created_at timestamptz not null default now(),
  unique(family_member_id)
);

-- ============================================================
-- INDEXES
-- ============================================================

create index idx_family_members_family_id on public.family_members(family_id);
create index idx_family_members_invite_token on public.family_members(invite_token);
create index idx_exposure_reports_member_id on public.exposure_reports(family_member_id);
create index idx_calls_member_id on public.calls(family_member_id);
create index idx_calls_status on public.calls(status);
create index idx_transcript_messages_call_id on public.transcript_messages(call_id);
create index idx_call_schedules_next_call on public.call_schedules(next_call_at) where enabled = true;

-- ============================================================
-- ENABLE REALTIME for transcript_messages
-- ============================================================

alter publication supabase_realtime add table public.transcript_messages;
alter publication supabase_realtime add table public.calls;

-- ============================================================
-- RLS POLICIES
-- ============================================================

alter table public.profiles enable row level security;
alter table public.families enable row level security;
alter table public.family_members enable row level security;
alter table public.exposure_reports enable row level security;
alter table public.calls enable row level security;
alter table public.transcript_messages enable row level security;
alter table public.call_schedules enable row level security;

-- Helper function: check if user owns the family
create or replace function public.user_owns_family(family_id uuid)
returns boolean as $$
  select exists (
    select 1 from public.families
    where id = family_id and owner_id = auth.uid()
  );
$$ language sql security definer stable;

-- Helper function: check if user is a member of the family
create or replace function public.user_in_family(p_family_id uuid)
returns boolean as $$
  select exists (
    select 1 from public.family_members
    where family_id = p_family_id and profile_id = auth.uid()
  )
  or exists (
    select 1 from public.families
    where id = p_family_id and owner_id = auth.uid()
  );
$$ language sql security definer stable;

-- profiles: users can read/update own profile
create policy "Users can read own profile"
  on public.profiles for select
  using (id = auth.uid());

create policy "Users can update own profile"
  on public.profiles for update
  using (id = auth.uid());

create policy "Users can insert own profile"
  on public.profiles for insert
  with check (id = auth.uid());

-- families: owner can CRUD
create policy "Owner can read own families"
  on public.families for select
  using (owner_id = auth.uid());

create policy "Owner can insert families"
  on public.families for insert
  with check (owner_id = auth.uid());

create policy "Owner can update own families"
  on public.families for update
  using (owner_id = auth.uid());

create policy "Owner can delete own families"
  on public.families for delete
  using (owner_id = auth.uid());

-- family_members: owner of family can CRUD, member can read own
create policy "Family owner can read members"
  on public.family_members for select
  using (public.user_owns_family(family_id));

create policy "Members can read own record"
  on public.family_members for select
  using (profile_id = auth.uid());

create policy "Family owner can insert members"
  on public.family_members for insert
  with check (public.user_owns_family(family_id));

create policy "Family owner can update members"
  on public.family_members for update
  using (public.user_owns_family(family_id));

create policy "Family owner can delete members"
  on public.family_members for delete
  using (public.user_owns_family(family_id));

-- exposure_reports: accessible via family membership
create policy "Family owner can read exposure reports"
  on public.exposure_reports for select
  using (
    exists (
      select 1 from public.family_members fm
      join public.families f on f.id = fm.family_id
      where fm.id = family_member_id and f.owner_id = auth.uid()
    )
  );

create policy "Members can read own exposure reports"
  on public.exposure_reports for select
  using (
    exists (
      select 1 from public.family_members
      where id = family_member_id and profile_id = auth.uid()
    )
  );

create policy "Service can insert exposure reports"
  on public.exposure_reports for insert
  with check (true);

-- calls: accessible via family membership
create policy "Family owner can read calls"
  on public.calls for select
  using (
    exists (
      select 1 from public.family_members fm
      join public.families f on f.id = fm.family_id
      where fm.id = family_member_id and f.owner_id = auth.uid()
    )
  );

create policy "Members can read own calls"
  on public.calls for select
  using (
    exists (
      select 1 from public.family_members
      where id = family_member_id and profile_id = auth.uid()
    )
  );

create policy "Service can manage calls"
  on public.calls for all
  using (true)
  with check (true);

-- transcript_messages: accessible via family membership (critical for Realtime)
create policy "Family owner can read transcripts"
  on public.transcript_messages for select
  using (
    exists (
      select 1 from public.calls c
      join public.family_members fm on fm.id = c.family_member_id
      join public.families f on f.id = fm.family_id
      where c.id = call_id and f.owner_id = auth.uid()
    )
  );

create policy "Members can read own transcripts"
  on public.transcript_messages for select
  using (
    exists (
      select 1 from public.calls c
      join public.family_members fm on fm.id = c.family_member_id
      where c.id = call_id and fm.profile_id = auth.uid()
    )
  );

create policy "Service can insert transcripts"
  on public.transcript_messages for insert
  with check (true);

-- call_schedules: family owner can CRUD
create policy "Family owner can manage schedules"
  on public.call_schedules for all
  using (
    exists (
      select 1 from public.family_members fm
      join public.families f on f.id = fm.family_id
      where fm.id = family_member_id and f.owner_id = auth.uid()
    )
  );

-- ============================================================
-- AUTH TRIGGER: auto-create profile on signup
-- ============================================================

create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, full_name)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', 'User')
  );
  return new;
end;
$$ language plpgsql security definer;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
