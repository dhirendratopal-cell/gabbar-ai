create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  role text not null default 'client' check (role in ('client','founder')),
  created_at timestamptz not null default now()
);

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  objective text not null,
  scope text default '',
  audience text default '',
  deadline date,
  budget text default '₹0',
  format text default '',
  constraints text default '',
  success_criteria text default '',
  brief jsonb not null default '{}'::jsonb,
  status text not null default 'planned',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  department text not null,
  status text not null default 'planned',
  priority text not null default 'medium',
  depends_on text,
  qa_status text not null default 'pending',
  evidence text default '',
  created_at timestamptz not null default now()
);

create table if not exists public.approvals (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  action text not null,
  status text not null default 'pending_founder_approval',
  decided_by uuid references auth.users(id),
  decided_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.ai_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  usage_date date not null,
  count integer not null default 0,
  primary key (user_id, usage_date)
);

create table if not exists public.audit_events (
  id uuid primary key default gen_random_uuid(),
  project_id uuid references public.projects(id) on delete cascade,
  actor_id uuid references auth.users(id),
  event text not null,
  detail jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create or replace function public.is_founder()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'founder');
$$;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email) values (new.id, new.email)
  on conflict (id) do update set email = excluded.email;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();

alter table public.profiles enable row level security;
alter table public.projects enable row level security;
alter table public.tasks enable row level security;
alter table public.approvals enable row level security;
alter table public.ai_usage enable row level security;
alter table public.audit_events enable row level security;

create policy "own profile or founder" on public.profiles for select using (id = auth.uid() or public.is_founder());
create policy "own projects or founder" on public.projects for all using (owner_id = auth.uid() or public.is_founder()) with check (owner_id = auth.uid() or public.is_founder());
create policy "own tasks or founder" on public.tasks for all using (owner_id = auth.uid() or public.is_founder()) with check (owner_id = auth.uid() or public.is_founder());
create policy "own approvals read" on public.approvals for select using (owner_id = auth.uid() or public.is_founder());
create policy "founder decides approvals" on public.approvals for update using (public.is_founder()) with check (public.is_founder());
create policy "own usage read" on public.ai_usage for select using (user_id = auth.uid() or public.is_founder());
create policy "own audit read" on public.audit_events for select using (actor_id = auth.uid() or public.is_founder());

-- After the founder signs up once, run this with the founder email:
-- update public.profiles set role = 'founder' where email = 'FOUNDER_EMAIL_HERE';
