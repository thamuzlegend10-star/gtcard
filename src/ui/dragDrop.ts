export interface DragConfig<T> {
  element: HTMLElement;
  ghostTitle: string;
  ghostMeta: string;
  targets: HTMLElement[];
  onDrop: (target: HTMLElement, payload: T) => void;
  onDragEnd?: () => void;
  payload: T;
}

function getOrCreateDragGhost(): HTMLDivElement {
  let ghost = document.querySelector<HTMLDivElement>('#drag-ghost');
  if (!ghost) {
    ghost = document.createElement('div');
    ghost.id = 'drag-ghost';
    ghost.className = 'drag-ghost';
    document.body.appendChild(ghost);
  }
  return ghost;
}

function isPointInside(x: number, y: number, el: HTMLElement): boolean {
  const r = el.getBoundingClientRect();
  return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
}

/**
 * Attaches GPU-accelerated pointer drag-and-drop to an element.
 * Movements under 6px are treated as normal clicks.
 */
export function attachPointerDrag<T>(config: DragConfig<T>): void {
  const { element, ghostTitle, ghostMeta, targets, onDrop, onDragEnd, payload } = config;

  element.addEventListener('pointerdown', (ev: PointerEvent) => {
    if (ev.button !== 0 || element.hasAttribute('disabled')) return;
    // Touch scrolls and taps. Dragging from a touch start made the drop overlay and ghost pop up while scrolling.
    if (ev.pointerType === 'touch') return;

    const startX = ev.clientX;
    const startY = ev.clientY;
    let dragging = false;
    const ghost = getOrCreateDragGhost();

    const onMove = (moveEv: PointerEvent) => {
      const dx = moveEv.clientX - startX;
      const dy = moveEv.clientY - startY;
      if (!dragging && Math.hypot(dx, dy) > 6) {
        dragging = true;
        element.classList.add('is-dragging');
        ghost.textContent = '';
        const titleEl = document.createElement('div');
        titleEl.className = 'drag-ghost-title';
        titleEl.textContent = ghostTitle;
        const metaEl = document.createElement('div');
        metaEl.className = 'drag-ghost-meta';
        metaEl.textContent = ghostMeta;
        ghost.append(titleEl, metaEl);
        targets.forEach((t) => t.classList.add('drop-ready'));
      }
      if (!dragging) return;

      ghost.style.transform = `translate3d(${moveEv.clientX - 95}px, ${moveEv.clientY - 26}px, 0)`;
      targets.forEach((t) => {
        t.classList.toggle('drop-hover', isPointInside(moveEv.clientX, moveEv.clientY, t));
      });
    };

    const cleanup = (): void => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
      element.classList.remove('is-dragging');
      ghost.style.transform = 'translate3d(-9999px, -9999px, 0)';
      targets.forEach((t) => t.classList.remove('drop-ready', 'drop-hover'));
    };

    const onCancel = (): void => {
      cleanup();
    };

    const onUp = (upEv: PointerEvent) => {
      cleanup();

      if (!dragging) return;
      onDragEnd?.();

      const matched = targets.find((t) => isPointInside(upEv.clientX, upEv.clientY, t));
      if (matched) {
        onDrop(matched, payload);
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
  });
}
