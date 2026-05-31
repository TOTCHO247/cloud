-- Agent memory table (persists AI chat history per user per workspace)
create table if not exists public.agent_memory (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  messages jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now(),
  unique (user_id, workspace_id)
);

alter table public.agent_memory enable row level security;

create policy "Users can manage their own agent memory"
  on public.agent_memory for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Cron jobs table
create table if not exists public.cron_jobs (
  id text primary key,
  name text not null,
  description text,
  prompt text not null,
  schedule text not null,
  workspace_id uuid references public.workspaces(id) on delete cascade,
  created_by uuid references public.profiles(id),
  enabled boolean not null default true,
  last_run timestamptz,
  last_result text,
  next_run timestamptz,
  run_count integer not null default 0,
  created_at timestamptz not null default now()
);

alter table public.cron_jobs enable row level security;

create policy "Workspace members can manage cron jobs"
  on public.cron_jobs for all
  using (
    exists (
      select 1 from public.workspace_members wm
      where wm.workspace_id = cron_jobs.workspace_id
        and wm.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.workspace_members wm
      where wm.workspace_id = cron_jobs.workspace_id
        and wm.user_id = auth.uid()
    )
  );

-- Agent task logs
create table if not exists public.agent_tasks (
  id text primary key,
  job_id text references public.cron_jobs(id) on delete cascade,
  job_name text,
  prompt text,
  result text,
  ran_at timestamptz not null default now(),
  workspace_id uuid references public.workspaces(id) on delete cascade
);

alter table public.agent_tasks enable row level security;

create policy "Workspace members can view agent tasks"
  on public.agent_tasks for all
  using (
    exists (
      select 1 from public.workspace_members wm
      where wm.workspace_id = agent_tasks.workspace_id
        and wm.user_id = auth.uid()
    )
  );
