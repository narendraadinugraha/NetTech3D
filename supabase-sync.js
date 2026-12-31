// supabase-sync.js — Cloud Sync to Supabase (Full Account Cloud Save + Dynamic Tower & Exam Question Bank)
export const SUPABASE_URL = 'https://xycyctbzrrrbjphasemo.supabase.co';
export const SUPABASE_ANON_KEY = 'sb_publishable_fQL9Fdye6ZRCgomIG0OdpA_wEA6znz7';

export function isSupabaseConfigured() {
  return Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
}

function getActiveStudentIdentity() {
  try {
    const lms = JSON.parse(localStorage.getItem('nettech_lms_state_v1') || '{}');
    const auth = JSON.parse(localStorage.getItem('nettech_auth_session_v1') || 'null');
    const p = lms.profile || {};
    const nis = String(p.nis || auth?.user?.email || '').trim();
    return {
      nis,
      nama: p.nama || auth?.user?.user_metadata?.full_name || auth?.user?.email?.split('@')[0] || 'Teknisi TKJ',
      kelas: p.kelas || 'XII TKJ',
      sekolah: 'SMK PGRI 6 Surabaya',
      pre_test_score: lms.preTestScore ?? null,
      post_test_score: lms.postTestScore ?? null,
      completed_modules: Array.isArray(lms.completedModules) ? lms.completedModules : [],
    };
  } catch {
    return { nis: '', nama: 'Teknisi TKJ', kelas: 'XII TKJ 1', sekolah: 'SMK PGRI 6 Surabaya', pre_test_score: null, post_test_score: null, completed_modules: [] };
  }
}

export function getActiveStudentNis() {
  return getActiveStudentIdentity().nis;
}

const ADMIN_EMAILS = ['guru@nettracehero.id', 'narendraadicr7@gmail.com'];

function isCurrentUserAdmin() {
  try {
    const auth = JSON.parse(localStorage.getItem('nettech_auth_session_v1') || 'null');
    const em = String(auth?.user?.email || '').toLowerCase();
    const role = String(auth?.user?.user_metadata?.role || '').toLowerCase();
    return role === 'guru' || role === 'teacher' || ADMIN_EMAILS.includes(em);
  } catch { return false; }
}

/**
 * Upsert student LMS + 3D Game progress (including full game_state JSON) to Supabase REST API.
 */
export async function syncStudentToCloud(payload) {
  if (!isSupabaseConfigured()) return { ok: false, reason: 'anon_key_missing' };
  if (isCurrentUserAdmin()) return { ok: true, skipped: 'admin_account' };
  const base = getActiveStudentIdentity();
  const nis = String(payload?.nis || base.nis || '').trim();
  if (!nis) return { ok: false, reason: 'nis_missing' };

  const bodyObj = {
    nis,
    nama: payload.nama || base.nama,
    kelas: payload.kelas || base.kelas,
    sekolah: payload.sekolah || base.sekolah,
    pre_test_score: payload.pre_test_score !== undefined ? payload.pre_test_score : base.pre_test_score,
    post_test_score: payload.post_test_score !== undefined ? payload.post_test_score : base.post_test_score,
    completed_modules: Array.isArray(payload.completed_modules) ? payload.completed_modules : base.completed_modules,
    game_score: Number(payload.game_score) || 0,
    repaired_count: Number(payload.repaired_count) || 0,
    rank: payload.rank || 'Intern Tech',
    upgrades: payload.upgrades || {},
  };
  if (payload.game_state && typeof payload.game_state === 'object') {
    bodyObj.game_state = payload.game_state;
  }

  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/students?on_conflict=nis`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: SUPABASE_ANON_KEY,
        Prefer: 'resolution=merge-duplicates,return=minimal',
      },
      body: JSON.stringify(bodyObj),
    });
    return { ok: res.ok, status: res.status };
  } catch (err) {
    return { ok: false, reason: String(err) };
  }
}

export async function fetchStudentByNis(nis) {
  if (!isSupabaseConfigured() || !nis) return null;
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/students?nis=eq.${encodeURIComponent(nis)}&select=*&limit=1`, {
      headers: { apikey: SUPABASE_ANON_KEY },
    });
    if (!res.ok) return null;
    const rows = await res.json();
    return Array.isArray(rows) && rows.length > 0 ? rows[0] : null;
  } catch {
    return null;
  }
}

export async function resetStudentProgressInCloud(nis) {
  if (!isSupabaseConfigured() || !nis) return { ok: false };
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/students?nis=eq.${encodeURIComponent(nis)}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        apikey: SUPABASE_ANON_KEY,
        Prefer: 'return=minimal',
      },
      body: JSON.stringify({
        pre_test_score: null,
        post_test_score: null,
        completed_modules: [],
        game_score: 0,
        repaired_count: 0,
        rank: 'Intern Tech',
        upgrades: {},
        game_state: {},
      }),
    });
    return { ok: res.ok, status: res.status };
  } catch (err) {
    return { ok: false, reason: String(err) };
  }
}

export async function deleteStudentInCloud(nis) {
  if (!isSupabaseConfigured() || !nis) return { ok: false };
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/students?nis=eq.${encodeURIComponent(nis)}`, {
      method: 'DELETE',
      headers: { apikey: SUPABASE_ANON_KEY },
    });
    return { ok: res.ok, status: res.status };
  } catch (err) {
    return { ok: false, reason: String(err) };
  }
}

export async function fetchAllStudents() {
  if (!isSupabaseConfigured()) return [];
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/students?select=*&order=game_score.desc`, {
      headers: { apikey: SUPABASE_ANON_KEY },
    });
    if (!res.ok) return [];
    return await res.json();
  } catch {
    return [];
  }
}

// --- Dynamic Tower & BTS Question Bank ---
export async function fetchTowerQuestions() {
  if (!isSupabaseConfigured()) return [];
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/tower_questions?select=*&order=node_id.asc`, {
      headers: { apikey: SUPABASE_ANON_KEY },
    });
    if (!res.ok) return [];
    return await res.json();
  } catch {
    return [];
  }
}

export async function upsertTowerQuestion(row) {
  if (!isSupabaseConfigured()) return { ok: false };
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/tower_questions?on_conflict=node_id`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: SUPABASE_ANON_KEY,
        Prefer: 'resolution=merge-duplicates,return=minimal',
      },
      body: JSON.stringify(row),
    });
    return { ok: res.ok, status: res.status };
  } catch (err) {
    return { ok: false, reason: String(err) };
  }
}

// --- Dynamic Pre-Test & Post-Test Question Bank ---
export async function fetchExamQuestions(mode = 'all') {
  if (!isSupabaseConfigured()) return [];
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/exam_questions?select=*&order=sort_order.asc,id.asc`, {
      headers: { apikey: SUPABASE_ANON_KEY },
    });
    if (!res.ok) return [];
    const rows = await res.json();
    if (!Array.isArray(rows)) return [];
    if (mode === 'all') return rows;
    return rows.filter((r) => r.exam_mode === 'both' || r.exam_mode === mode);
  } catch {
    return [];
  }
}

export async function upsertExamQuestion(row) {
  if (!isSupabaseConfigured()) return { ok: false };
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/exam_questions?on_conflict=id`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: SUPABASE_ANON_KEY,
        Prefer: 'resolution=merge-duplicates,return=minimal',
      },
      body: JSON.stringify(row),
    });
    return { ok: res.ok, status: res.status };
  } catch (err) {
    return { ok: false, reason: String(err) };
  }
}

export async function deleteExamQuestion(id) {
  if (!isSupabaseConfigured() || !id) return { ok: false };
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/exam_questions?id=eq.${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: { apikey: SUPABASE_ANON_KEY },
    });
    return { ok: res.ok, status: res.status };
  } catch (err) {
    return { ok: false, reason: String(err) };
  }
}

// --- Dynamic Course Materials (YouTube Videos, PDF Modules & Teacher Notes) ---
export async function fetchCourseMaterials() {
  if (!isSupabaseConfigured()) return [];
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/course_materials?select=*&order=module_id.asc`, {
      headers: { apikey: SUPABASE_ANON_KEY },
    });
    if (!res.ok) return [];
    return await res.json();
  } catch {
    return [];
  }
}

export async function upsertCourseMaterial(row) {
  if (!isSupabaseConfigured()) return { ok: false };
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/course_materials?on_conflict=module_id`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: SUPABASE_ANON_KEY,
        Prefer: 'resolution=merge-duplicates,return=minimal',
      },
      body: JSON.stringify(row),
    });
    return { ok: res.ok, status: res.status };
  } catch (err) {
    return { ok: false, reason: String(err) };
  }
}

export async function deleteCourseMaterial(moduleId) {
  if (!isSupabaseConfigured() || !moduleId) return { ok: false };
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/course_materials?module_id=eq.${encodeURIComponent(moduleId)}`, {
      method: 'DELETE',
      headers: { apikey: SUPABASE_ANON_KEY },
    });
    return { ok: res.ok, status: res.status };
  } catch (err) {
    return { ok: false, reason: String(err) };
  }
}
