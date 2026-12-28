import { t } from './i18n.svelte';

// Keep help in the top layer so it can escape the board, scroll panes and dialogs.
type Tip = [heading: string, detail?: string, shortcut?: string];
let current: (() => void) | undefined;
let serial = 0;

export function tip(content: Tip) {
  return (node: HTMLElement) => {
    let wait: ReturnType<typeof setTimeout>;
    let autoHide: ReturnType<typeof setTimeout>;
    let box: HTMLDivElement | undefined;
    let touch: PointerEvent | undefined;
    let suppressClick = false;
    const id = 'knightly-tip-' + ++serial;
    const events = new AbortController();
    const { signal } = events;
    let openEvents: AbortController | undefined;

    function close() {
      clearTimeout(wait);
      clearTimeout(autoHide);
      openEvents?.abort();
      box?.remove();
      box = undefined;
      node.removeAttribute('aria-describedby');
      if (current === close) current = undefined;
    }
    function draw() {
      if (!box) return;
      const [heading, detail, shortcut] = content;
      const label = document.createElement('strong');
      label.textContent = t(heading);
      box.replaceChildren(label);
      if (shortcut) {
        const key = document.createElement('kbd');
        key.textContent = shortcut;
        label.append(key);
      }
      if (detail) {
        const body = document.createElement('span');
        body.textContent = t(detail);
        box.append(body);
      }
      const rect = node.getBoundingClientRect();
      const { width, height } = box.getBoundingClientRect();
      const center = (rect.left + rect.right) / 2;
      const left = Math.max(10, Math.min(center - width / 2, innerWidth - width - 10));
      const below = rect.top < height + 20;
      const top = below ? rect.bottom + 10 : rect.top - height - 10;
      box.style.left = left + 'px';
      box.style.top = Math.min(innerHeight - height - 10, Math.max(10, top)) + 'px';
      box.style.setProperty('--tip-anchor', Math.max(16, Math.min(center - left, width - 16)) + 'px');
      box.classList.toggle('below', below);
    }
    function schedule(delay: number, held = false) {
      current?.();
      current = close;
      wait = setTimeout(() => {
        if (!node.isConnected || !node.getClientRects().length) return close();
        if (held) suppressClick = true;
        box = document.createElement('div');
        box.id = id;
        box.className = 'control-tip';
        box.setAttribute('role', 'tooltip');
        const popover = typeof box.showPopover === 'function';
        if (popover) box.popover = 'manual';
        (node.closest('dialog') ?? document.body).append(box);
        if (popover) box.showPopover();
        draw();
        node.setAttribute('aria-describedby', id);
        openEvents = new AbortController();
        const options = { capture: true, signal: openEvents.signal };
        window.addEventListener('resize', close, options);
        window.addEventListener('scroll', close, options);
        window.addEventListener('blur', close, options);
        document.addEventListener('pointerdown', close, options);
        document.addEventListener(
          'keydown',
          (e) => {
            if (e.key === 'Escape') {
              e.preventDefault();
              e.stopPropagation();
              close();
            }
          },
          options
        );
        if (held) autoHide = setTimeout(close, 4200);
      }, delay);
    }
    node.addEventListener(
      'pointerenter',
      (e) => {
        if (e.pointerType === 'mouse' && !e.buttons) schedule(300);
      },
      { signal }
    );
    node.addEventListener(
      'pointerleave',
      (e) => {
        if (e.pointerType === 'mouse') close();
      },
      { signal }
    );
    node.addEventListener(
      'focus',
      () => {
        if (node.matches(':focus-visible') && !touch) schedule(80);
      },
      { signal }
    );
    node.addEventListener('blur', close, { signal });
    node.addEventListener(
      'pointerdown',
      (e) => {
        close();
        suppressClick = false;
        if (e.pointerType === 'touch' && e.isPrimary) {
          touch = e;
          schedule(475, true);
        }
      },
      { signal }
    );
    node.addEventListener(
      'pointermove',
      (e) => {
        if (touch && Math.hypot(touch.clientX - e.clientX, touch.clientY - e.clientY) > 10) {
          touch = undefined;
          close();
        }
      },
      { signal }
    );
    node.addEventListener(
      'pointercancel',
      () => {
        touch = undefined;
        close();
      },
      { signal }
    );
    node.addEventListener(
      'pointerup',
      () => {
        touch = undefined;
        clearTimeout(wait);
      },
      { signal }
    );
    node.addEventListener(
      'contextmenu',
      (e) => {
        if (touch) e.preventDefault();
      },
      { signal }
    );
    node.addEventListener(
      'click',
      (e) => {
        if (suppressClick && e.detail) {
          e.preventDefault();
          e.stopImmediatePropagation();
          suppressClick = false;
        } else close();
      },
      { signal, capture: true }
    );
    return () => {
      close();
      events.abort();
    };
  };
}
