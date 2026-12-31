-- NetTraceHero TKJ LMS — Supabase PostgreSQL Schema (Full Cloud Save + Bank Soal Tower & Ujian)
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
  game_state jsonb default '{}'::jsonb,
  updated_at timestamptz default now()
);

-- Pastikan kolom game_state tersedia jika tabel students sudah ada sebelumnya
alter table public.students add column if not exists game_state jsonb default '{}'::jsonb;

-- Bank Soal Tower & BTS (dapat diedit guru di guru.html)
create table if not exists public.tower_questions (
  node_id text primary key,
  tower_name text not null,
  question text not null,
  options jsonb not null,
  correct_index integer not null default 0,
  explanation text default '',
  updated_at timestamptz default now()
);

-- Bank Soal Pre-Test & Post-Test (dapat ditambah/edit/hapus guru di guru.html)
create table if not exists public.exam_questions (
  id text primary key,
  exam_mode text not null default 'both', -- 'pre' | 'post' | 'both'
  sort_order integer not null default 1,
  question text not null,
  options jsonb not null,
  correct_index integer not null default 0,
  explanation text default '',
  updated_at timestamptz default now()
);

-- Bank Materi, Video YouTube & Modul PDF (dikelola guru di guru.html)
create table if not exists public.course_materials (
  module_id text primary key,
  title text not null,
  summary text default '',
  youtube_url text default '',
  pdf_url text default '',
  extra_notes text default '',
  updated_at timestamptz default now()
);

-- Enable Row Level Security (RLS) & Grant access for publishable/anon key
alter table public.students enable row level security;
alter table public.tower_questions enable row level security;
alter table public.exam_questions enable row level security;
alter table public.course_materials enable row level security;

grant select, insert, update, delete on public.students to anon;
grant select, insert, update, delete on public.tower_questions to anon;
grant select, insert, update, delete on public.exam_questions to anon;
grant select, insert, update, delete on public.course_materials to anon;

-- Policies: students
drop policy if exists "Allow public read students" on public.students;
create policy "Allow public read students" on public.students for select using (true);
drop policy if exists "Allow public insert students" on public.students;
create policy "Allow public insert students" on public.students for insert with check (true);
drop policy if exists "Allow public update students" on public.students;
create policy "Allow public update students" on public.students for update using (true);
drop policy if exists "Allow public delete students" on public.students;
create policy "Allow public delete students" on public.students for delete using (true);

-- Policies: tower_questions
drop policy if exists "Allow public all tower_questions" on public.tower_questions;
create policy "Allow public all tower_questions" on public.tower_questions for all using (true) with check (true);

-- Policies: exam_questions
drop policy if exists "Allow public all exam_questions" on public.exam_questions;
create policy "Allow public all exam_questions" on public.exam_questions for all using (true) with check (true);

-- Policies: course_materials
drop policy if exists "Allow public all course_materials" on public.course_materials;
create policy "Allow public all course_materials" on public.course_materials for all using (true) with check (true);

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

drop trigger if exists set_tower_q_updated_at on public.tower_questions;
create trigger set_tower_q_updated_at
  before update on public.tower_questions
  for each row execute function public.handle_updated_at();

drop trigger if exists set_exam_q_updated_at on public.exam_questions;
create trigger set_exam_q_updated_at
  before update on public.exam_questions
  for each row execute function public.handle_updated_at();
