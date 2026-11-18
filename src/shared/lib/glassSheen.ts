import { useEffect } from 'react';

// Idea 3 of 18.11 (Odelya): the glass responds. A soft light follows the pointer across whichever
// glass surface it is over (a card, a bar, a tile); a glass link or button also lifts a little.
// On a phone the light shows where the finger touches, and goes on release. Tilting with the phone's
// movement was left out: iPhones ask the user for permission to read it.
//
// Glass is found by its blur or its see-through fill, so every glass surface, now and later,
// responds with nothing to add. With reduced transparency the glass is solid, and nothing gleams.

const glassCache = new WeakMap<Element, boolean>();

// The alpha of a computed color: rgba(r, g, b, a), rgb(r g b / a), color(srgb r g b / a)...
export function alphaOf(color: string) {
  const slash = /\/\s*([\d.]+)(%?)\s*\)$/.exec(color);
  if (slash) return Number(slash[1]) / (slash[2] ? 100 : 1);
  const comma = /^rgba\([^,]+,[^,]+,[^,]+,\s*([\d.]+)\)$/.exec(color);
  if (comma) return Number(comma[1]);
  return color === 'transparent' ? 0 : 1;
}

// Glass: a surface with a blur, or with a see-through fill (glass inside glass does not blur again).
function isGlass(element: Element) {
  let glass = glassCache.get(element);
  if (glass === undefined) {
    const style = getComputedStyle(element);
    const filter = style.backdropFilter || style.getPropertyValue('-webkit-backdrop-filter');
    const alpha = alphaOf(style.backgroundColor);
    glass =
      // Fields cannot carry the light (no pseudo-elements on inputs).
      !/^(INPUT|TEXTAREA|SELECT)$/.test(element.tagName) &&
      ((Boolean(filter) && filter !== 'none') || (alpha > 0.03 && alpha < 0.95));
    glassCache.set(element, glass);
  }
  return glass;
}

function glassUnder(target: EventTarget | null) {
  for (
    let el = target instanceof Element ? target : null;
    el && el !== document.body;
    el = el.parentElement
  )
    if (isGlass(el)) return el as HTMLElement;
  return null;
}

const pressable = (el: HTMLElement) => el.matches('a[href], button, [role="button"]');

export function useGlassSheen() {
  useEffect(() => {
    let current: HTMLElement | null = null;
    let last: PointerEvent | null = null;
    let frame = 0;

    const clear = () => {
      current?.removeAttribute('data-sheen');
      current?.removeAttribute('data-lift');
      current = null;
    };

    const update = () => {
      frame = 0;
      if (!last) return;
      const host = glassUnder(last.target);
      if (host !== current) {
        clear();
        if (host) {
          current = host;
          // The light is drawn in the surface's own box.
          if (getComputedStyle(host).position === 'static') host.setAttribute('data-sheen-box', '');
          host.setAttribute('data-sheen', '');
          if (last.pointerType === 'mouse' && pressable(host)) host.setAttribute('data-lift', '');
        }
      }
      if (current) {
        const box = current.getBoundingClientRect();
        current.style.setProperty('--sheen-x', `${last.clientX - box.left}px`);
        current.style.setProperty('--sheen-y', `${last.clientY - box.top}px`);
      }
    };

    const move = (event: PointerEvent) => {
      // A finger lights the glass only while it touches.
      if (event.pointerType !== 'mouse' && event.buttons === 0) return;
      last = event;
      if (!frame) frame = requestAnimationFrame(update);
    };
    const release = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') clear();
    };
    const leave = (event: MouseEvent) => {
      if (!event.relatedTarget) clear();
    };

    document.addEventListener('pointermove', move, { passive: true });
    document.addEventListener('pointerdown', move, { passive: true });
    document.addEventListener('pointerup', release, { passive: true });
    document.addEventListener('pointercancel', release, { passive: true });
    document.addEventListener('mouseout', leave, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      clear();
      document.removeEventListener('pointermove', move);
      document.removeEventListener('pointerdown', move);
      document.removeEventListener('pointerup', release);
      document.removeEventListener('pointercancel', release);
      document.removeEventListener('mouseout', leave);
    };
  }, []);
}
