-- Esperanza Club — Visual Design Review Studio (Supabase Schema & Storage)
-- Safe to run multiple times (idempotent)

create table if not exists public.design_suggestions (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  section text not null default 'Hero',
  jump_id text not null default 'hero',
  area text not null default 'Layout',
  vibe text not null default 'Needs tweak',
  recommendation text not null,
  author text not null default 'Anonymous',
  device text not null default 'desktop',
  marks jsonb not null default '[]'::jsonb,
  voice_url text,
  voice_duration integer not null default 0,
  status text not null default 'pending'
);

alter table public.design_suggestions
  add column if not exists status text not null default 'pending';

create index if not exists idx_design_suggestions_created_at
  on public.design_suggestions (created_at desc);

alter table public.design_suggestions enable row level security;

drop policy if exists "Public can read design suggestions" on public.design_suggestions;
create policy "Public can read design suggestions"
  on public.design_suggestions
  for select
  to anon, authenticated
  using (true);

drop policy if exists "Public can insert design suggestions" on public.design_suggestions;
create policy "Public can insert design suggestions"
  on public.design_suggestions
  for insert
  to anon, authenticated
  with check (char_length(trim(recommendation)) > 0);

drop policy if exists "Allow status updates on design suggestions" on public.design_suggestions;
create policy "Allow status updates on design suggestions"
  on public.design_suggestions
  for update
  to anon, authenticated
  using (true)
  with check (status in ('pending', 'approved', 'done', 'rejected'));

drop policy if exists "Allow deleting design suggestions" on public.design_suggestions;
create policy "Allow deleting design suggestions"
  on public.design_suggestions
  for delete
  to anon, authenticated
  using (true);

-- Public storage bucket for voice message audio clips
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'design-voice-notes',
  'design-voice-notes',
  true,
  5242880,
  array['audio/webm', 'audio/ogg', 'audio/mp4', 'audio/mpeg', 'audio/wav']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Public can listen to voice notes" on storage.objects;
create policy "Public can listen to voice notes"
  on storage.objects
  for select
  to anon, authenticated
  using (bucket_id = 'design-voice-notes');

drop policy if exists "Public can upload voice notes" on storage.objects;
create policy "Public can upload voice notes"
  on storage.objects
  for insert
  to anon, authenticated
  with check (bucket_id = 'design-voice-notes');

drop policy if exists "Allow deleting voice notes" on storage.objects;
create policy "Allow deleting voice notes"
  on storage.objects
  for delete
  to anon, authenticated
  using (bucket_id = 'design-voice-notes');
