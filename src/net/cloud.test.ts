import { describe, expect, test } from 'bun:test';
import {
  CloudClient,
  usernameToEmail,
  validateUsername,
  validatePassword,
  encodeSaveCode,
  decodeSaveCode,
  type Snapshot,
} from './cloud';

const snap = (xp: number): Snapshot => ({ v: 1, savedAt: 1, progress: { xp } as never, deck: ['a', 'b', 'c', 'd', 'e'], worldCrimes: [] });

function memStore() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
}
type Call = { url: string; init: RequestInit };
function fakeFetch(handler: (c: Call) => { status?: number; body?: unknown }) {
  const calls: Call[] = [];
  const f = (async (url: string, init: RequestInit) => {
    const c = { url, init };
    calls.push(c);
    const r = handler(c);
    return new Response(JSON.stringify(r.body ?? {}), { status: r.status ?? 200 });
  }) as unknown as typeof fetch;
  return { f, calls };
}
const session = { access_token: 'AT', refresh_token: 'RT', expires_in: 3600, user: { id: 'u1' } };

describe('username rules', () => {
  test('maps to hidden email, lowercase', () => {
    expect(usernameToEmail('Mr_Bob')).toBe('mr_bob@gtcard.players.app');
  });
  test('rejects bad names and short passwords', () => {
    expect(validateUsername('ab')).not.toBeNull();
    expect(validateUsername('has space')).not.toBeNull();
    expect(validateUsername('good_name1')).toBeNull();
    expect(validatePassword('12345')).not.toBeNull();
    expect(validatePassword('123456')).toBeNull();
  });
});

describe('CloudClient', () => {
  test('signIn stores session and sends publishable key', async () => {
    const { f, calls } = fakeFetch(() => ({ body: session }));
    const store = memStore();
    const c = new CloudClient({ url: 'https://x.supabase.co', key: 'PUB', fetch: f, storage: store, now: () => 1000 });
    const r = await c.signIn('Bob', 'secret1');
    expect(r.ok).toBe(true);
    expect(calls[0].url).toContain('/auth/v1/token?grant_type=password');
    expect((calls[0].init.headers as Record<string, string>).apikey).toBe('PUB');
    expect(JSON.parse(calls[0].init.body as string).email).toBe('bob@gtcard.players.app');
    expect(c.username()).toBe('bob');
    expect(new CloudClient({ url: 'https://x.supabase.co', key: 'PUB', fetch: f, storage: store }).isSignedIn()).toBe(true);
  });
  test('wrong password gives friendly error', async () => {
    const { f } = fakeFetch(() => ({ status: 400, body: { error_description: 'Invalid login credentials' } }));
    const c = new CloudClient({ url: 'u', key: 'k', fetch: f, storage: memStore() });
    const r = await c.signIn('bob', 'nope123');
    expect(r).toEqual({ ok: false, error: 'Wrong username or password.' });
  });
  test('signUp that returns no session falls back to signIn', async () => {
    let n = 0;
    const { f, calls } = fakeFetch(() => (n++ === 0 ? { body: { id: 'u1' } } : { body: session }));
    const c = new CloudClient({ url: 'u', key: 'k', fetch: f, storage: memStore() });
    const r = await c.signUp('bob', 'secret1');
    expect(r.ok).toBe(true);
    expect(calls).toHaveLength(2);
  });
  test('duplicate username is reported', async () => {
    const { f } = fakeFetch(() => ({ status: 422, body: { msg: 'User already registered' } }));
    const c = new CloudClient({ url: 'u', key: 'k', fetch: f, storage: memStore() });
    expect(await c.signUp('bob', 'secret1')).toEqual({ ok: false, error: 'That username is taken.' });
  });
  test('push upserts with bearer token', async () => {
    const { f, calls } = fakeFetch((c) => (c.url.includes('/auth/') ? { body: session } : { status: 201 }));
    const c = new CloudClient({ url: 'https://x', key: 'k', fetch: f, storage: memStore() });
    await c.signIn('bob', 'secret1');
    const r = await c.push(snap(5));
    expect(r.ok).toBe(true);
    const last = calls[calls.length - 1];
    expect(last.url).toContain('/rest/v1/gtcard_saves?on_conflict=user_id');
    const h = last.init.headers as Record<string, string>;
    expect(h.Authorization).toBe('Bearer AT');
    expect(h.Prefer).toContain('resolution=merge-duplicates');
    expect(JSON.parse(last.init.body as string).user_id).toBe('u1');
  });
  test('pull returns null when cloud empty, snapshot when present', async () => {
    let rows: unknown[] = [];
    const { f } = fakeFetch((c) => (c.url.includes('/auth/') ? { body: session } : { body: rows }));
    const c = new CloudClient({ url: 'https://x', key: 'k', fetch: f, storage: memStore() });
    await c.signIn('bob', 'secret1');
    expect(await c.pull()).toEqual({ ok: true, snapshot: null });
    rows = [{ data: snap(9), updated_at: '2026-01-01T00:00:00Z' }];
    const r = await c.pull();
    expect(r.ok && r.snapshot?.progress.xp).toBe(9);
  });
  test('expired token refreshes once then retries', async () => {
    let t = 0;
    const { f, calls } = fakeFetch((c) => {
      if (c.url.includes('grant_type=password')) return { body: { ...session, expires_in: 10 } };
      if (c.url.includes('grant_type=refresh_token')) return { body: { ...session, access_token: 'AT2' } };
      return { body: [] };
    });
    const c = new CloudClient({ url: 'https://x', key: 'k', fetch: f, storage: memStore(), now: () => t });
    await c.signIn('bob', 'secret1');
    t = 10_000_000;
    await c.pull();
    expect(calls.some((x) => x.url.includes('grant_type=refresh_token'))).toBe(true);
    expect((calls[calls.length - 1].init.headers as Record<string, string>).Authorization).toBe('Bearer AT2');
  });
  test('network failure returns error not throw', async () => {
    const f = (async () => { throw new Error('offline'); }) as unknown as typeof fetch;
    const c = new CloudClient({ url: 'u', key: 'k', fetch: f, storage: memStore() });
    expect((await c.signIn('bob', 'secret1')).ok).toBe(false);
  });
  test('signOut clears session', async () => {
    const { f } = fakeFetch(() => ({ body: session }));
    const c = new CloudClient({ url: 'u', key: 'k', fetch: f, storage: memStore() });
    await c.signIn('bob', 'secret1');
    c.signOut();
    expect(c.isSignedIn()).toBe(false);
  });
});

describe('save code', () => {
  test('round trips and rejects junk', () => {
    const s = snap(42);
    expect(decodeSaveCode(encodeSaveCode(s))?.progress.xp).toBe(42);
    expect(decodeSaveCode('garbage!!')).toBeNull();
    expect(decodeSaveCode(btoa('{"v":2}'))).toBeNull();
  });
});
