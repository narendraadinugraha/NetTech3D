// auth.js — Supabase Auth (Email/Password + Google OAuth) without build step
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './supabase-sync.js';

export const AUTH_SESSION_KEY = 'nettech_auth_session_v1';
const LMS_KEY = 'nettech_lms_state_v1';

// Daftar akun Guru (bisa ditambah email guru lain di sini, atau set user_metadata.role = 'guru' di Supabase)
export const TEACHER_EMAILS = ['guru@nettracehero.id', 'narendraadicr7@gmail.com'];

export function isTeacherSession(session) {
  if (!session || !session.user) return false;
  const email = String(session.user.email || '').toLowerCase();
  const role = String(session.user.user_metadata?.role || '').toLowerCase();
  return role === 'guru' || role === 'teacher' || TEACHER_EMAILS.includes(email);
}

export function getAuthSession() {
  try {
    const raw = localStorage.getItem(AUTH_SESSION_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw);
    if (!s || !s.access_token || !s.user) return null;
    return s;
  } catch { return null; }
}

export function saveAuthSession(session) {
  try {
    localStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(session));
    const newEmail = String(session.user?.email || '').toLowerCase();
    const rawLms = localStorage.getItem(LMS_KEY);
    const prevLms = rawLms ? JSON.parse(rawLms) : null;
    const prevEmail = String(prevLms?.profile?.email || '').toLowerCase();
    // If switching to a DIFFERENT account, wipe previous account's local LMS state cleanly!
    const isSameUser = prevLms && prevEmail && prevEmail === newEmail;
    const lms = isSameUser ? prevLms : { profile: {}, completedModules: [] };
    if (!isSameUser) {
      localStorage.removeItem('nettech_nyc_save_v1');
    }
    const meta = session.user?.user_metadata || {};
    const displayName = meta.full_name || meta.name || session.user?.email?.split('@')[0] || 'Teknisi TKJ';
    lms.profile = {
      name: isSameUser && lms.profile?.name ? lms.profile.name : displayName,
      className: meta.kelas || (isSameUser ? lms.profile?.className : '') || 'XII TKJ 1',
      nis: meta.nis || (isSameUser ? lms.profile?.nis : '') || (session.user?.id || '').slice(0, 8),
      school: meta.sekolah || (isSameUser ? lms.profile?.school : '') || 'SMK Teknologi Jaringan',
      email: session.user?.email || '',
    };
    localStorage.setItem(LMS_KEY, JSON.stringify(lms));
  } catch {}
}

export function clearAuthSession() {
  try {
    localStorage.removeItem(AUTH_SESSION_KEY);
    localStorage.removeItem(LMS_KEY);
    localStorage.removeItem('nettech_nyc_save_v1');
  } catch {}
}

/**
 * Parse OAuth callback returned by Supabase after Google Sign-In redirect.
 * Supports Implicit (#access_token=...) and surfaces any OAuth error clearly.
 */
export async function consumeOAuthCallback() {
  const hashStr = window.location.hash ? window.location.hash.slice(1) : '';
  const searchStr = window.location.search ? window.location.search.slice(1) : '';
  const hashParams = new URLSearchParams(hashStr);
  const queryParams = new URLSearchParams(searchStr);

  const errDesc = hashParams.get('error_description') || queryParams.get('error_description') || hashParams.get('error') || queryParams.get('error');
  if (errDesc) {
    history.replaceState(null, '', window.location.pathname);
    return { error: decodeURIComponent(errDesc.replace(/\+/g, ' ')) };
  }

  const access_token = hashParams.get('access_token');
  const refresh_token = hashParams.get('refresh_token') || '';
  if (!access_token) return null;

  try {
    const res = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${access_token}`,
      },
    });
    if (!res.ok) return { error: 'Gagal memverifikasi sesi Google dari Supabase.' };
    const user = await res.json();
    const session = { access_token, refresh_token, user, provider: 'google' };
    saveAuthSession(session);
    history.replaceState(null, '', window.location.pathname);
    return session;
  } catch {
    return { error: 'Koneksi ke Supabase terputus saat verifikasi Google.' };
  }
}

/**
 * Start Google OAuth login/verification flow via Supabase Auth (Implicit flow).
 */
export function signInWithGoogle() {
  const redirectTo = encodeURIComponent(window.location.origin + '/auth.html');
  window.location.href = `${SUPABASE_URL}/auth/v1/authorize?provider=google&prompt=select_account&redirect_to=${redirectTo}`;
}

export async function signInWithEmail(email, password) {
  const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: SUPABASE_ANON_KEY,
    },
    body: JSON.stringify({ email, password }),
  });
  const data = await res.json();
  if (!res.ok) {
    return { ok: false, error: data.error_description || data.msg || data.message || 'Email atau password salah.' };
  }
  saveAuthSession({ access_token: data.access_token, refresh_token: data.refresh_token || '', user: data.user, provider: 'email' });
  const isTeacher = isTeacherSession({ user: data.user });
  return { ok: true, user: data.user, isTeacher };
}

export async function signUpWithEmail({ email, password, fullName, kelas, nis }) {
  const res = await fetch(`${SUPABASE_URL}/auth/v1/signup`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: SUPABASE_ANON_KEY,
    },
    body: JSON.stringify({
      email,
      password,
      data: { full_name: fullName, kelas, nis },
    }),
  });
  const data = await res.json();
  if (!res.ok) {
    return { ok: false, error: data.error_description || data.msg || data.message || 'Gagal mendaftarkan akun.' };
  }
  if (data.access_token && data.user) {
    saveAuthSession({ access_token: data.access_token, refresh_token: data.refresh_token || '', user: data.user, provider: 'email' });
    return { ok: true, needsVerify: false, user: data.user };
  }
  return { ok: true, needsVerify: true, user: data.user || data };
}
