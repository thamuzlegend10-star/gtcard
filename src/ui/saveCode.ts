import { applySnapshot, buildSnapshot, decodeSaveCode, describeSnapshot, encodeSaveCode } from '../game/saveCode';

let root: HTMLElement | null = null;

function close(): void {
  root?.remove();
  root = null;
}

/** A dialog to copy a save code, or paste one to restore progress on another device. */
export function openSaveCode(): void {
  if (root) return;
  const mine = describeSnapshot(buildSnapshot());
  root = document.createElement('div');
  root.className = 'modal-backdrop';
  root.innerHTML = `
    <div class="gt-dialog modal-card account-card" role="dialog" aria-modal="true" aria-labelledby="code-title">
      <h2 id="code-title">SAVE CODE</h2>
      <p class="account-hint">Your progress lives in this browser. To move it, or to keep a backup, copy your code and paste it on the other device.</p>
      <p><strong>This device:</strong> ${mine}</p>
      <label class="account-label">Code
        <textarea id="code-box" rows="4" spellcheck="false" autocomplete="off" placeholder="Press MAKE CODE, or paste a code here"></textarea>
      </label>
      <div class="account-row">
        <button class="btn btn-sm btn-primary" id="code-make">MAKE CODE</button>
        <button class="btn btn-sm" id="code-copy">COPY</button>
        <button class="btn btn-sm" id="code-restore">RESTORE</button>
      </div>
      <p class="account-notice" id="code-note" role="status"></p>
      <div class="account-row"><button class="btn btn-sm" id="code-close">CLOSE</button></div>
    </div>`;
  document.body.appendChild(root);

  const box = root.querySelector<HTMLTextAreaElement>('#code-box')!;
  const note = (t: string) => {
    root!.querySelector('#code-note')!.textContent = t;
  };
  const make = () => {
    box.value = encodeSaveCode(buildSnapshot());
    box.select();
    note('Code ready. Copy it somewhere safe.');
  };

  root.querySelector('#code-close')!.addEventListener('click', close);
  root.addEventListener('click', (e) => {
    if (e.target === root) close();
  });
  root.querySelector('#code-make')!.addEventListener('click', make);
  root.querySelector('#code-copy')!.addEventListener('click', async () => {
    if (!box.value.trim()) make();
    try {
      await navigator.clipboard.writeText(box.value);
      note('Copied.');
    } catch {
      box.select();
      note('Could not copy by itself. The code is selected: copy it by hand.');
    }
  });
  root.querySelector('#code-restore')!.addEventListener('click', () => {
    const snap = decodeSaveCode(box.value);
    if (!snap) {
      note('That code does not look right. Paste the whole code.');
      return;
    }
    if (!window.confirm(`Replace this device's progress (${mine}) with ${describeSnapshot(snap)}?`)) return;
    applySnapshot(snap);
    location.reload();
  });
}
