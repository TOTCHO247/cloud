-- Team Cloud Workspace — Full Database Initialization
-- Run this in Supabase → SQL Editor → New query → Run

create extension if not exists "uuid-ossp";

-- ============================================================
-- 1. PROFILES
-- ============================================================
create table public.profiles (
    id uuid references auth.users on delete cascade primary key,
    updated_at timestamp with time zone default timezone('utc'::text, now()) not null,
    username text unique,
    full_name text,
    avatar_url text,
    email text unique
);

alter table public.profiles enable row level security;

create policy "Public read profiles"
    on public.profiles for select using (true);

create policy "Users update own profile"
    on public.profiles for update using (auth.uid() = id);

-- ============================================================
-- 2. WORKSPACES
-- ============================================================
create table public.workspaces (
    id uuid default gen_random_uuid() primary key,
    name text not null,
    slug text not null,
    owner_id uuid references public.profiles(id) on delete set null,
    logo_url text,
    created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.workspaces enable row level security;

-- ============================================================
-- 3. WORKSPACE MEMBERS
-- ============================================================
create table public.workspace_members (
    id uuid default gen_random_uuid() primary key,
    workspace_id uuid references public.workspaces(id) on delete cascade not null,
    user_id uuid references public.profiles(id) on delete cascade not null,
    role text default 'member'::text not null check (role in ('owner', 'admin', 'member', 'guest')),
    joined_at timestamp with time zone default timezone('utc'::text, now()) not null,
    unique (workspace_id, user_id)
);

alter table public.workspace_members enable row level security;

-- Helper functions for RLS
create or replace function public.is_workspace_member(workspace_id uuid, user_id uuid)
returns boolean security definer as $$
begin
  return exists (
    select 1 from public.workspace_members
    where workspace_members.workspace_id = $1 and workspace_members.user_id = $2
  );
end;
$$ language plpgsql;

create or replace function public.workspace_user_role(workspace_id uuid, user_id uuid)
returns text security definer as $$
declare
  member_role text;
begin
  select role into member_role from public.workspace_members
  where workspace_members.workspace_id = $1 and workspace_members.user_id = $2;
  return member_role;
end;
$$ language plpgsql;

-- Workspace policies
create policy "Members view workspace"
    on public.workspaces for select
    using (public.is_workspace_member(id, auth.uid()));

create policy "Authenticated create workspace"
    on public.workspaces for insert
    with check (auth.uid() is not null);

create policy "Owners update workspace"
    on public.workspaces for update
    using (owner_id = auth.uid() or public.workspace_user_role(id, auth.uid()) = 'owner');

create policy "Owners delete workspace"
    on public.workspaces for delete
    using (owner_id = auth.uid() or public.workspace_user_role(id, auth.uid()) = 'owner');

-- Workspace member policies
create policy "Members view members"
    on public.workspace_members for select
    using (public.is_workspace_member(workspace_id, auth.uid()));

create policy "Admins insert members"
    on public.workspace_members for insert
    with check (
        public.workspace_user_role(workspace_id, auth.uid()) in ('owner', 'admin')
        or not exists (select 1 from public.workspace_members where workspace_id = workspace_members.workspace_id)
    );

create policy "Admins update members"
    on public.workspace_members for update
    using (public.workspace_user_role(workspace_id, auth.uid()) in ('owner', 'admin'));

create policy "Members leave workspace"
    on public.workspace_members for delete
    using (user_id = auth.uid());

-- ============================================================
-- 4. FOLDERS
-- ============================================================
create table public.folders (
    id uuid default gen_random_uuid() primary key,
    name text not null,
    workspace_id uuid references public.workspaces(id) on delete cascade not null,
    parent_id uuid references public.folders(id) on delete cascade,
    created_by uuid references public.profiles(id) on delete set null,
    is_pinned boolean default false not null,
    created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.folders enable row level security;

create policy "Members view folders" on public.folders for select
    using (public.is_workspace_member(workspace_id, auth.uid()));
create policy "Members insert folders" on public.folders for insert
    with check (public.is_workspace_member(workspace_id, auth.uid()));
create policy "Members update folders" on public.folders for update
    using (public.is_workspace_member(workspace_id, auth.uid()));
create policy "Members delete folders" on public.folders for delete
    using (public.is_workspace_member(workspace_id, auth.uid()));

-- ============================================================
-- 5. FILES
-- ============================================================
create table public.files (
    id uuid default gen_random_uuid() primary key,
    name text not null,
    workspace_id uuid references public.workspaces(id) on delete cascade not null,
    folder_id uuid references public.folders(id) on delete cascade,
    size bigint not null,
    mime_type text not null,
    storage_path text not null,
    is_public boolean default false not null,
    is_favorite boolean default false not null,
    is_deleted boolean default false not null,
    created_by uuid references public.profiles(id) on delete set null,
    created_at timestamp with time zone default timezone('utc'::text, now()) not null,
    updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.files enable row level security;

create policy "Members view files" on public.files for select
    using (public.is_workspace_member(workspace_id, auth.uid()) or is_public = true);
create policy "Members insert files" on public.files for insert
    with check (public.is_workspace_member(workspace_id, auth.uid()));
create policy "Members update files" on public.files for update
    using (public.is_workspace_member(workspace_id, auth.uid()));
create policy "Members delete files" on public.files for delete
    using (public.is_workspace_member(workspace_id, auth.uid()));

-- ============================================================
-- 6. FILE VERSIONS
-- ============================================================
create table public.file_versions (
    id uuid default gen_random_uuid() primary key,
    file_id uuid references public.files(id) on delete cascade not null,
    version int not null,
    storage_path text not null,
    size bigint not null,
    created_by uuid references public.profiles(id) on delete set null,
    created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.file_versions enable row level security;

create policy "Members view versions" on public.file_versions for select
    using (exists (select 1 from public.files where files.id = file_id
        and (public.is_workspace_member(files.workspace_id, auth.uid()) or files.is_public = true)));
create policy "Members insert versions" on public.file_versions for insert
    with check (exists (select 1 from public.files where files.id = file_id
        and public.is_workspace_member(files.workspace_id, auth.uid())));

-- ============================================================
-- 7. DOCUMENTS
-- ============================================================
create table public.documents (
    id uuid default gen_random_uuid() primary key,
    title text default 'Untitled Document'::text not null,
    content text default ''::text not null,
    workspace_id uuid references public.workspaces(id) on delete cascade not null,
    folder_id uuid references public.folders(id) on delete cascade,
    created_by uuid references public.profiles(id) on delete set null,
    is_favorite boolean default false not null,
    is_deleted boolean default false not null,
    created_at timestamp with time zone default timezone('utc'::text, now()) not null,
    updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.documents enable row level security;

create policy "Members view documents" on public.documents for select
    using (public.is_workspace_member(workspace_id, auth.uid()));
create policy "Members insert documents" on public.documents for insert
    with check (public.is_workspace_member(workspace_id, auth.uid()));
create policy "Members update documents" on public.documents for update
    using (public.is_workspace_member(workspace_id, auth.uid()));
create policy "Members delete documents" on public.documents for delete
    using (public.is_workspace_member(workspace_id, auth.uid()));

-- ============================================================
-- 8. COMMENTS
-- ============================================================
create table public.comments (
    id uuid default gen_random_uuid() primary key,
    file_id uuid references public.files(id) on delete cascade,
    document_id uuid references public.documents(id) on delete cascade,
    user_id uuid references public.profiles(id) on delete cascade not null,
    content text not null,
    x_position float,
    y_position float,
    created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.comments enable row level security;

create policy "Members view comments" on public.comments for select
    using (
        (file_id is not null and exists (select 1 from public.files
            where files.id = file_id and public.is_workspace_member(files.workspace_id, auth.uid())))
        or (document_id is not null and exists (select 1 from public.documents
            where documents.id = document_id and public.is_workspace_member(documents.workspace_id, auth.uid())))
    );
create policy "Members insert comments" on public.comments for insert
    with check (
        (file_id is not null and exists (select 1 from public.files
            where files.id = file_id and public.is_workspace_member(files.workspace_id, auth.uid())))
        or (document_id is not null and exists (select 1 from public.documents
            where documents.id = document_id and public.is_workspace_member(documents.workspace_id, auth.uid())))
    );

-- ============================================================
-- 9. NOTIFICATIONS
-- ============================================================
create table public.notifications (
    id uuid default gen_random_uuid() primary key,
    user_id uuid references public.profiles(id) on delete cascade not null,
    workspace_id uuid references public.workspaces(id) on delete cascade not null,
    type text not null check (type in ('invite', 'mention', 'comment', 'file_upload')),
    title text not null,
    message text not null,
    is_read boolean default false not null,
    created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.notifications enable row level security;

create policy "Users view own notifications" on public.notifications for select
    using (auth.uid() = user_id);
create policy "Users update own notifications" on public.notifications for update
    using (auth.uid() = user_id);
create policy "Members insert notifications" on public.notifications for insert
    with check (auth.uid() is not null);

-- ============================================================
-- 10. ACTIVITY LOGS
-- ============================================================
create table public.activity_logs (
    id uuid default gen_random_uuid() primary key,
    workspace_id uuid references public.workspaces(id) on delete cascade not null,
    user_id uuid references public.profiles(id) on delete cascade not null,
    action text not null,
    entity_type text not null,
    entity_id uuid not null,
    entity_name text not null,
    created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.activity_logs enable row level security;

create policy "Members view activity" on public.activity_logs for select
    using (public.is_workspace_member(workspace_id, auth.uid()));
create policy "Members insert activity" on public.activity_logs for insert
    with check (public.is_workspace_member(workspace_id, auth.uid()));

-- ============================================================
-- 11. MESSAGES (Chat)
-- ============================================================
create table public.messages (
    id uuid default gen_random_uuid() primary key,
    workspace_id uuid references public.workspaces(id) on delete cascade not null,
    sender_id uuid references public.profiles(id) on delete cascade not null,
    channel text default 'general'::text not null,
    content text not null,
    created_at timestamp with time zone default timezone('utc'::text, now()) not null,
    updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.messages enable row level security;

create policy "Members view messages" on public.messages for select
    using (public.is_workspace_member(workspace_id, auth.uid()));
create policy "Members insert messages" on public.messages for insert
    with check (public.is_workspace_member(workspace_id, auth.uid()) and auth.uid() = sender_id);
create policy "Sender update message" on public.messages for update
    using (auth.uid() = sender_id);
create policy "Sender delete message" on public.messages for delete
    using (auth.uid() = sender_id);

-- ============================================================
-- 12. KANBAN COLUMNS
-- ============================================================
create table public.kanban_columns (
    id uuid default gen_random_uuid() primary key,
    workspace_id uuid references public.workspaces(id) on delete cascade not null,
    name text not null,
    color text default '#6b7280'::text,
    position int default 0 not null,
    created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.kanban_columns enable row level security;

create policy "Members view kanban columns" on public.kanban_columns for select
    using (public.is_workspace_member(workspace_id, auth.uid()));
create policy "Members insert kanban columns" on public.kanban_columns for insert
    with check (public.is_workspace_member(workspace_id, auth.uid()));
create policy "Members update kanban columns" on public.kanban_columns for update
    using (public.is_workspace_member(workspace_id, auth.uid()));
create policy "Members delete kanban columns" on public.kanban_columns for delete
    using (public.is_workspace_member(workspace_id, auth.uid()));

-- ============================================================
-- 13. KANBAN CARDS
-- ============================================================
create table public.kanban_cards (
    id uuid default gen_random_uuid() primary key,
    column_id uuid references public.kanban_columns(id) on delete cascade not null,
    workspace_id uuid references public.workspaces(id) on delete cascade not null,
    title text not null,
    description text default ''::text,
    assignee_id uuid references public.profiles(id) on delete set null,
    priority text default 'medium'::text check (priority in ('low', 'medium', 'high', 'urgent')),
    due_date timestamp with time zone,
    tags text[] default '{}'::text[],
    position int default 0 not null,
    created_by uuid references public.profiles(id) on delete set null,
    created_at timestamp with time zone default timezone('utc'::text, now()) not null,
    updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.kanban_cards enable row level security;

create policy "Members view kanban cards" on public.kanban_cards for select
    using (public.is_workspace_member(workspace_id, auth.uid()));
create policy "Members insert kanban cards" on public.kanban_cards for insert
    with check (public.is_workspace_member(workspace_id, auth.uid()));
create policy "Members update kanban cards" on public.kanban_cards for update
    using (public.is_workspace_member(workspace_id, auth.uid()));
create policy "Members delete kanban cards" on public.kanban_cards for delete
    using (public.is_workspace_member(workspace_id, auth.uid()));

-- ============================================================
-- 14. CRM CLIENTS
-- ============================================================
create table public.clients (
    id uuid default gen_random_uuid() primary key,
    workspace_id uuid references public.workspaces(id) on delete cascade not null,
    name text not null,
    email text,
    phone text,
    company text,
    status text default 'lead'::text check (status in ('lead', 'prospect', 'active', 'inactive', 'lost')),
    tags text[] default '{}'::text[],
    notes text default ''::text,
    created_by uuid references public.profiles(id) on delete set null,
    created_at timestamp with time zone default timezone('utc'::text, now()) not null,
    updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.clients enable row level security;

create policy "Members view clients" on public.clients for select
    using (public.is_workspace_member(workspace_id, auth.uid()));
create policy "Members insert clients" on public.clients for insert
    with check (public.is_workspace_member(workspace_id, auth.uid()));
create policy "Members update clients" on public.clients for update
    using (public.is_workspace_member(workspace_id, auth.uid()));
create policy "Members delete clients" on public.clients for delete
    using (public.is_workspace_member(workspace_id, auth.uid()));

-- ============================================================
-- TRIGGERS: Auto profile + workspace on user signup
-- ============================================================
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, username, full_name, avatar_url, email)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'username', split_part(new.email, '@', 1)),
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    coalesce(new.raw_user_meta_data->>'avatar_url', null),
    new.email
  );
  return new;
end;
$$ language plpgsql security definer;

create or replace trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

create or replace function public.handle_new_workspace()
returns trigger as $$
begin
  insert into public.workspace_members (workspace_id, user_id, role)
  values (new.id, new.owner_id, 'owner')
  on conflict (workspace_id, user_id) do nothing;
  return new;
end;
$$ language plpgsql security definer;

create or replace trigger on_workspace_created
  after insert on public.workspaces
  for each row execute procedure public.handle_new_workspace();

-- ============================================================
-- STORAGE: workspace-files bucket
-- ============================================================
insert into storage.buckets (id, name, public)
values ('workspace-files', 'workspace-files', true)
on conflict (id) do nothing;

create policy "Authenticated upload" on storage.objects for insert
    with check (bucket_id = 'workspace-files' and auth.role() = 'authenticated');

create policy "Public read files" on storage.objects for select
    using (bucket_id = 'workspace-files');

create policy "Owner delete files" on storage.objects for delete
    using (bucket_id = 'workspace-files' and auth.uid()::text = (storage.foldername(name))[1]);
