-- NetTraceHero TKJ LMS — Supabase PostgreSQL Schema
-- Jalankan SQL ini di: Supabase Dashboard -> SQL Editor -> New Query -> Run

create table if not exists public.students (
  id uuid primary key default gen_random_uuid(),
  nis text unique not null,
  nama text not null,
  kelas text not null,
  sekolah text default 'SMK Teknologi Jaringan',
  pre_test_score integer,
  post_test_score integer,
  completed_modules text[] default '{}',
  game_score integer default 0,
  repaired_count integer default 0,
  rank text default 'Intern Tech',
  upgrades jsonb default '{}'::jsonb,
  updated_at timestamptz default now()
);

-- Enable Row Level Security (RLS) & Grant access for publishable/anon key
alter table public.students enable row level security;
grant select, insert, update on public.students to anon;

-- Policy untuk praktikum kelas (siswa bisa simpan/update progres sendiri via NIS & guru bisa rekap semua)
drop policy if exists "Allow public read students" on public.students;
create policy "Allow public read students"
  on public.students for select
  using (true);

drop policy if exists "Allow public insert students" on public.students;
create policy "Allow public insert students"
  on public.students for insert
  with check (true);

drop policy if exists "Allow public update students" on public.students;
create policy "Allow public update students"
  on public.students for update
  using (true);

-- Auto-update timestamp updated_at
create or replace function public.handle_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists set_students_updated_at on public.students;
create trigger set_students_updated_at
  before update on public.students
  for each row execute function public.handle_updated_at();
