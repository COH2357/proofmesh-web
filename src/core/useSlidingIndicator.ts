import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';

interface IndicatorTarget {
  x: number;
  width: number;
}

const STIFFNESS = 240;
const DAMPING = 16;
const STOP_DISTANCE = 0.25;
const STOP_VELOCITY = 0.25;

/**
 * Spring-driven selection pill shared by nav and tab groups.
 *
 * Only x is sprung. Width is applied immediately: animating from the previous
 * tab's width to the next one leaves a visible white edge trailing beside the
 * active label while the old width shrinks.
 */
export function useSlidingIndicator<T extends HTMLElement = HTMLElement>(activeKey: unknown) {
  const containerRef = useRef<T>(null);
  const current = useRef<IndicatorTarget | null>(null);
  const target = useRef<IndicatorTarget>({ x: 0, width: 0 });
  const velocity = useRef(0);
  const frame = useRef<number | null>(null);
  const lastTime = useRef(0);

  const apply = useCallback((value: IndicatorTarget) => {
    const root = containerRef.current;
    if (!root) return;
    root.style.setProperty('--indicator-left', `${value.x}px`);
    root.style.setProperty('--indicator-width', `${Math.max(0, value.width)}px`);
    root.style.setProperty('--indicator-opacity', value.width > 0 ? '1' : '0');
  }, []);

  const settle = useCallback(() => {
    if (frame.current !== null) {
      cancelAnimationFrame(frame.current);
      frame.current = null;
    }
  }, []);

  const runSpring = useCallback(() => {
    if (frame.current !== null) return;

    const step = (now: number) => {
      const from = current.current;
      if (!from) {
        frame.current = null;
        return;
      }
      const dt = Math.min(0.032, Math.max(0.001, (now - lastTime.current) / 1000));
      lastTime.current = now;

      const dx = target.current.x - from.x;
      const acceleration = dx * STIFFNESS - velocity.current * DAMPING;
      velocity.current += acceleration * dt;
      from.x += velocity.current * dt;
      from.width = target.current.width;

      const root = containerRef.current;
      if (root) {
        from.x = Math.min(Math.max(0, from.x), Math.max(0, root.clientWidth - from.width));
      }

      if (Math.abs(dx) < STOP_DISTANCE && Math.abs(velocity.current) < STOP_VELOCITY) {
        from.x = target.current.x;
        from.width = target.current.width;
        velocity.current = 0;
        apply(from);
        frame.current = null;
        return;
      }

      apply(from);
      frame.current = requestAnimationFrame(step);
    };

    lastTime.current = performance.now();
    frame.current = requestAnimationFrame(step);
  }, [apply]);

  const measure = useCallback(() => {
    const root = containerRef.current;
    if (!root) return;
    const active = root.querySelector<HTMLElement>('[aria-current="page"], [aria-selected="true"]');
    const rootRect = root.getBoundingClientRect();
    const activeRect = active?.getBoundingClientRect();
    target.current = activeRect
      ? {
          x: activeRect.left - rootRect.left + root.scrollLeft - root.clientLeft,
          width: activeRect.width,
        }
      : { x: 0, width: 0 };

    const reduceMotion =
      typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!current.current || reduceMotion) {
      current.current = { ...target.current };
      velocity.current = 0;
      apply(current.current);
      settle();
      return;
    }

    current.current.width = target.current.width;
    apply(current.current);
    runSpring();
  }, [apply, runSpring, settle]);

  useLayoutEffect(() => {
    measure();
  }, [activeKey, measure]);

  useEffect(() => {
    const root = containerRef.current;
    if (!root) return;

    const observe = (element: Element) => {
      if (typeof ResizeObserver === 'undefined') return undefined;
      const observer = new ResizeObserver(measure);
      observer.observe(element);
      return observer;
    };
    const observers = [observe(root), ...Array.from(root.children).map(observe)].filter(
      (observer): observer is ResizeObserver => Boolean(observer),
    );
    const onScroll = () => measure();
    root.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', measure);
    const fontsReady = document.fonts?.ready;
    if (fontsReady) void fontsReady.then(measure).catch(() => undefined);

    return () => {
      observers.forEach((observer) => observer.disconnect());
      root.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', measure);
      settle();
    };
  }, [measure, settle]);

  return containerRef;
}
