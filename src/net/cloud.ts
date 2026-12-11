import type { PlayerProgress, WorldCrime } from '../game/types';

/** Supabase project shared with the Economy game. Only the publishable key lives here. */
export const SUPABASE_URL = 'https://pjlfvkouunnerwhgnyes.supabase.co';
export const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_3HqxB3BAvObV-T_ph4xFfA_0qPtIdAa';

const EMAIL_DOMAIN = 'gtcard.players.app';
const SESSION_KEY = 'gt_crimefighting_session_v1';

export interface Snapshot {
  v: 1;
  savedAt: number;
  progress: PlayerProgress;
  deck: string[];
  worldCrimes: WorldCrime[];
}

export type Result = { ok: true } | { ok: false; error: string };
export type PullResult = { ok: true; snapshot: Snapshot | null } | { ok: false; error: string };

interface Session {
  access_token: string;
  refresh_token: string;
  expires_at: number; // ms
  user_id: string;
  username: string;
}

interface Storage {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
  removeItem(k: string): void;
}

export interface CloudOptions {
  url?: string;
  key?: string;
  fetch?: typeof fetch;
  storage?: Storage;
  now?: () => number;
}

export function usernameToEmail(username: string): string {
  return `${username.trim().toLowerCase()}@${EMAIL_DOMAIN}`;
}

export function validateUsername(name: string): string | null {
  return /^[A-Za-z0-9_]{3,20}$/.test(name.trim()) ? null : 'Username: 3-20 letters, numbers or _.';
}

export function validatePassword(pw: string): string | null {
  return pw.length >= 6 ? null : 'Password needs at least 6 characters.';
}

export function encodeSaveCode(s: Snapshot): string {
  const bytes = new TextEncoder().encode(JSON.stringify(s));
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}

export function decodeSaveCode(code: string): Snapshot | null {
  try {
    const bin = atob(code.trim());
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    const parsed = JSON.parse(new TextDecoder().decode(bytes)) as Snapshot;
    if (parsed?.v !== 1 || !parsed.progress || typeof parsed.progress !== 'object') return null;
    return parsed;
  } catch {
    return null;
  }
}

function friendly(status: number, body: Record<string, unknown>): string {
  const msg = String(body.error_description ?? body.msg ?? body.message ?? body.error ?? '');
  if (/already registered|already exists/i.test(msg)) return 'That username is taken.';
  if (/invalid login|invalid credentials/i.test(msg)) return 'Wrong username or password.';
  if (status === 429) return 'Too many tries. Wait a minute.';
  return msg || `Server error (${status}).`;
}

export class CloudClient {
  private url: string;
  private key: string;
  private doFetch: typeof fetch;
  private storage: Storage | null;
  private now: () => number;
  private session: Session | null = null;

  constructor(opts: CloudOptions = {}) {
    this.url = opts.url ?? SUPABASE_URL;
    this.key = opts.key ?? SUPABASE_PUBLISHABLE_KEY;
    this.doFetch = opts.fetch ?? ((...a) => fetch(...a));
    this.storage = opts.storage ?? (typeof localStorage !== 'undefined' ? localStorage : null);
    this.now = opts.now ?? Date.now;
    try {
      const raw = this.storage?.getItem(SESSION_KEY);
      if (raw) this.session = JSON.parse(raw) as Session;
    } catch {
      this.session = null;
    }
  }

  isSignedIn(): boolean {
    return this.session !== null;
  }
  username(): string | null {
    return this.session?.username ?? null;
  }

  signOut(): void {
    this.session = null;
    try {
      this.storage?.removeItem(SESSION_KEY);
    } catch {
      /* ignore */
    }
  }

  async signUp(username: string, password: string): Promise<Result> {
    const bad = validateUsername(username) ?? validatePassword(password);
    if (bad) return { ok: false, error: bad };
    const r = await this.req('/auth/v1/signup', { email: usernameToEmail(username), password });
    if (!r.ok) return { ok: false, error: friendly(r.status, r.body) };
    return this.signIn(username, password);
  }

  async signIn(username: string, password: string): Promise<Result> {
    const bad = validateUsername(username) ?? validatePassword(password);
    if (bad) return { ok: false, error: bad };
    const r = await this.req('/auth/v1/token?grant_type=password', { email: usernameToEmail(username), password });
    if (!r.ok) return { ok: false, error: friendly(r.status, r.body) };
    this.store(r.body, username.trim().toLowerCase());
    return { ok: true };
  }

  async push(snapshot: Snapshot): Promise<Result> {
    const token = await this.token();
    if (!token || !this.session) return { ok: false, error: 'Not signed in.' };
    const r = await this.req(
      '/rest/v1/gtcard_saves?on_conflict=user_id',
      { user_id: this.session.user_id, data: snapshot, updated_at: new Date(this.now()).toISOString() },
      token,
      { Prefer: 'resolution=merge-duplicates,return=minimal' },
    );
    return r.ok ? { ok: true } : { ok: false, error: friendly(r.status, r.body) };
  }

  async pull(): Promise<PullResult> {
    const token = await this.token();
    if (!token || !this.session) return { ok: false, error: 'Not signed in.' };
    const r = await this.req(`/rest/v1/gtcard_saves?select=data,updated_at&user_id=eq.${this.session.user_id}`, undefined, token);
    if (!r.ok) return { ok: false, error: friendly(r.status, r.body) };
    const rows = r.body as unknown as { data: Snapshot }[];
    const row = Array.isArray(rows) ? rows[0] : undefined;
    return { ok: true, snapshot: row?.data?.v === 1 ? row.data : null };
  }

  private store(body: Record<string, unknown>, username: string): void {
    const user = body.user as { id: string } | undefined;
    this.session = {
      access_token: String(body.access_token),
      refresh_token: String(body.refresh_token),
      expires_at: this.now() + Number(body.expires_in ?? 3600) * 1000,
      user_id: user?.id ?? this.session?.user_id ?? '',
      username: this.session?.username ?? username,
    };
    try {
      this.storage?.setItem(SESSION_KEY, JSON.stringify(this.session));
    } catch {
      /* ignore */
    }
  }

  private async token(): Promise<string | null> {
    const s = this.session;
    if (!s) return null;
    if (this.now() < s.expires_at - 30_000) return s.access_token;
    const r = await this.req('/auth/v1/token?grant_type=refresh_token', { refresh_token: s.refresh_token });
    if (!r.ok) {
      if (r.status >= 400 && r.status < 500) this.signOut();
      return null;
    }
    this.store(r.body, s.username);
    return this.session?.access_token ?? null;
  }

  private async req(
    path: string,
    body?: unknown,
    token?: string,
    extra: Record<string, string> = {},
  ): Promise<{ ok: boolean; status: number; body: Record<string, unknown> }> {
    try {
      const res = await this.doFetch(this.url + path, {
        method: body === undefined ? 'GET' : 'POST',
        headers: {
          apikey: this.key,
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          'Content-Type': 'application/json',
          ...extra,
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      const text = await res.text();
      let parsed: Record<string, unknown> = {};
      try {
        parsed = text ? JSON.parse(text) : {};
      } catch {
        /* non-json */
      }
      return { ok: res.ok, status: res.status, body: parsed };
    } catch {
      return { ok: false, status: 0, body: { message: 'Cannot reach the server. Check your connection.' } };
    }
  }
}
