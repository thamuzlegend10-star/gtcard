import { escapeHtml } from './html';
import { cloud, applySnapshot, buildSnapshot, describeSnapshot, getSyncStatus, onSyncStatus, pushNow } from '../net/sync';
import { decodeSaveCode, encodeSaveCode, type Snapshot } from '../net/cloud';

let root: HTMLElement | null = null;
let notice = '';
let busy = false;
let conflict: Snapshot | null = null;
let mode: 'in' | 'up' = 'in';

export function accountLabel(): string {
  const name = cloud.username();
  return name ? escapeHtml(name) : 'LOGIN';
}

function close(): void {
  root?.remove();
  root = null;
  notice = '';
  conflict = null;
}

export function openAccount(): void {
  if (root) return;
  root = document.createElement('div');
  root.className = 'modal-backdrop';
  document.body.appendChild(root);
  paint();
  onSyncStatus(() => root && paint());
}

const STATUS_TEXT = { off: '', saved: 'Cloud saved', saving: 'Saving…', error: 'Could not save. Will retry.' } as const;

function paint(): void {
  if (!root) return;
  const body = conflict ? conflictHtml(conflict) : cloud.isSignedIn() ? signedInHtml() : formHtml();
  root.innerHTML = `
    <div class="gt-dialog modal-card account-card" role="dialog" aria-modal="true" aria-labelledby="acct-title">
      <h2 id="acct-title">${cloud.isSignedIn() ? 'YOUR ACCOUNT' : 'SAVE YOUR PROGRESS'}</h2>
      ${body}
      <p class="account-notice" role="status">${escapeHtml(notice)}</p>
      <details class="account-backup">
        <summary>Backup code</summary>
        <p class="account-hint">Copy this code somewhere safe. Paste it later to restore, even without an account.</p>
        <textarea id="acct-code" rows="3" spellcheck="false" aria-label="Save code"></textarea>
        <div class="account-row">
          <button class="btn btn-sm" id="acct-export">MAKE CODE</button>
          <button class="btn btn-sm" id="acct-import">RESTORE FROM CODE</button>
        </div>
      </details>
      <div class="account-row"><button class="btn btn-sm" id="acct-close">CLOSE</button></div>
    </div>`;
  wire();
}

function formHtml(): string {
  return `
    <p class="account-hint">Make a username and password. Your progress then follows you to any device. No email needed.</p>
    <div class="account-tabs" role="tablist">
      <button class="btn btn-sm ${mode === 'in' ? 'btn-primary' : ''}" data-mode="in" role="tab" aria-selected="${mode === 'in'}">LOG IN</button>
      <button class="btn btn-sm ${mode === 'up' ? 'btn-primary' : ''}" data-mode="up" role="tab" aria-selected="${mode === 'up'}">NEW ACCOUNT</button>
    </div>
    <form id="acct-form" class="account-form">
      <label>Username<input id="acct-user" autocomplete="username" autocapitalize="none" maxlength="20" required></label>
      <label>Password<input id="acct-pass" type="password" autocomplete="${mode === 'up' ? 'new-password' : 'current-password'}" required></label>
      ${mode === 'up' ? '<p class="account-hint">There is no password reset. Keep your password safe.</p>' : ''}
      <button class="btn btn-primary" type="submit" ${busy ? 'disabled' : ''}>${mode === 'up' ? 'CREATE ACCOUNT' : 'LOG IN'}</button>
    </form>`;
}

function signedInHtml(): string {
  const s = getSyncStatus();
  return `
    <p>Logged in as <strong>${escapeHtml(cloud.username() ?? '')}</strong></p>
    <p class="account-status" data-state="${s}">${STATUS_TEXT[s]}</p>
    <div class="account-row">
      <button class="btn btn-sm btn-primary" id="acct-sync">SAVE NOW</button>
      <button class="btn btn-sm" id="acct-logout">LOG OUT</button>
    </div>`;
}

function conflictHtml(cloudSnap: Snapshot): string {
  return `
    <p>Progress found in two places. Pick one to keep.</p>
    <div class="account-row">
      <button class="btn btn-sm" id="acct-keep-local">THIS DEVICE<br><small>${escapeHtml(describeSnapshot(buildSnapshot()))}</small></button>
      <button class="btn btn-sm btn-primary" id="acct-keep-cloud">CLOUD<br><small>${escapeHtml(describeSnapshot(cloudSnap))}</small></button>
    </div>`;
}

function wire(): void {
  const q = <T extends HTMLElement>(s: string) => root?.querySelector<T>(s) ?? null;
  q('#acct-close')?.addEventListener('click', close);
  root?.addEventListener('click', (e) => {
    if (e.target === root) close();
  });
  root?.querySelectorAll<HTMLElement>('[data-mode]').forEach((b) =>
    b.addEventListener('click', () => {
      mode = b.dataset.mode as 'in' | 'up';
      notice = '';
      paint();
    }),
  );
  q<HTMLFormElement>('#acct-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    void submit(q<HTMLInputElement>('#acct-user')!.value, q<HTMLInputElement>('#acct-pass')!.value);
  });
  q('#acct-logout')?.addEventListener('click', () => {
    cloud.signOut();
    notice = 'Logged out. Progress stays on this device.';
    paint();
    refreshHeader();
  });
  q('#acct-sync')?.addEventListener('click', () => void pushNow().then(() => paint()));
  q('#acct-keep-local')?.addEventListener('click', async () => {
    notice = 'Saving…';
    paint();
    const ok = await pushNow();
    conflict = null;
    notice = ok ? 'This device is now saved to the cloud.' : 'Could not save to the cloud.';
    paint();
  });
  q('#acct-keep-cloud')?.addEventListener('click', () => {
    if (conflict) {
      applySnapshot(conflict);
      location.reload();
    }
  });
  q('#acct-export')?.addEventListener('click', () => {
    const ta = q<HTMLTextAreaElement>('#acct-code')!;
    ta.value = encodeSaveCode(buildSnapshot());
    ta.select();
    notice = 'Code ready. Copy it.';
    root?.querySelector('.account-notice')!.replaceChildren(notice);
  });
  q('#acct-import')?.addEventListener('click', () => {
    const snap = decodeSaveCode(q<HTMLTextAreaElement>('#acct-code')!.value);
    if (!snap) {
      notice = 'That code does not look right.';
      root?.querySelector('.account-notice')!.replaceChildren(notice);
      return;
    }
    if (!window.confirm(`Replace this device's progress with ${describeSnapshot(snap)}?`)) return;
    applySnapshot(snap);
    location.reload();
  });
}

function refreshHeader(): void {
  const b = document.querySelector<HTMLElement>('#btn-account');
  if (b) b.innerHTML = accountLabel();
}

async function submit(user: string, pass: string): Promise<void> {
  if (busy) return;
  busy = true;
  notice = 'Working…';
  paint();
  const r = mode === 'up' ? await cloud.signUp(user, pass) : await cloud.signIn(user, pass);
  busy = false;
  if (!r.ok) {
    notice = r.error;
    paint();
    return;
  }
  refreshHeader();
  const pulled = await cloud.pull();
  if (!pulled.ok) {
    notice = pulled.error;
    paint();
    return;
  }
  const local = buildSnapshot();
  const cloudSnap = pulled.snapshot;
  if (!cloudSnap) {
    await pushNow();
    notice = 'Account ready. Progress saved to the cloud.';
  } else if (JSON.stringify(cloudSnap.progress) === JSON.stringify(local.progress)) {
    notice = 'Logged in. Already in sync.';
  } else if ((local.progress.xp ?? 0) === 0 && (local.progress.wins ?? 0) === 0) {
    applySnapshot(cloudSnap);
    location.reload();
    return;
  } else {
    conflict = cloudSnap;
    notice = '';
  }
  paint();
}
