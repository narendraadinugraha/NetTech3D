// supabase-sync.js — Optional Cloud Sync to Supabase (gracefully falls back to localStorage)
// Paste your Supabase "anon public" key below (Project Settings -> API -> anon / publishable key).
export const SUPABASE_URL = 'https://xycyctbzrrrbjphasemo.supabase.co';
export const SUPABASE_ANON_KEY = 'sb_publishable_fQL9Fdye6ZRCgomIG0OdpA_wEA6znz7';

export function isSupabaseConfigured() {
  return Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
}

/**
 * Upsert student LMS + 3D Game progress to Supabase REST API (zero external build step).
 */
export async function syncStudentToCloud(payload) {
  if (!isSupabaseConfigured()) return { ok: false, reason: 'anon_key_missing' };
  const nis = String(payload?.nis || '').trim();
  if (!nis) return { ok: false, reason: 'nis_missing' };

  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/students?on_conflict=nis`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        Prefer: 'resolution=merge-duplicates,return=minimal',
      },
      body: JSON.stringify({
        nis,
        nama: payload.nama || 'Teknisi TKJ',
        kelas: payload.kelas || 'XII TKJ',
        sekolah: payload.sekolah || 'SMK Teknologi Jaringan',
        pre_test_score: payload.pre_test_score ?? null,
        post_test_score: payload.post_test_score ?? null,
        completed_modules: Array.isArray(payload.completed_modules) ? payload.completed_modules : [],
        game_score: Number(payload.game_score) || 0,
        repaired_count: Number(payload.repaired_count) || 0,
        rank: payload.rank || 'Intern Tech',
        upgrades: payload.upgrades || {},
      }),
    });
    return { ok: res.ok, status: res.status };
  } catch (err) {
    return { ok: false, reason: String(err) };
  }
}

/**
 * Fetch all students for Teacher Recap / Leaderboard.
 */
export async function fetchAllStudents() {
  if (!isSupabaseConfigured()) return [];
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/students?select=*&order=game_score.desc`, {
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
      },
    });
    if (!res.ok) return [];
    return await res.json();
  } catch {
    return [];
  }
}
