/* “待验 · 自用”信任提示：下划线标签 + 点击气泡。
 *
 * 气泡用 portal 挂到 body，避免被 .table-wrap 的 overflow 裁剪；点击外部或按
 * Esc 关闭。文案解释“如需共享算力请联系管理员”。
 */

import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

interface TooltipPosition {
  left: number;
  top: number;
}

type Placement = 'below' | 'above';

const TOOLTIP_MAX_WIDTH = 240;
const VIEWPORT_MARGIN = 12;
const TOOLTIP_ESTIMATED_HEIGHT = 78;

export function TrustHint() {
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState<TooltipPosition | null>(null);
  const [placement, setPlacement] = useState<Placement>('below');
  const buttonRef = useRef<HTMLButtonElement>(null);
  const bubbleId = `trust-hint-${useId().replace(/:/g, '')}`;

  const toggle = () => {
    if (open) {
      setOpen(false);
      return;
    }
    const rect = buttonRef.current?.getBoundingClientRect();
    if (!rect) return;
    const half = Math.min(TOOLTIP_MAX_WIDTH, window.innerWidth - VIEWPORT_MARGIN * 2) / 2;
    const left = Math.min(
      window.innerWidth - half - VIEWPORT_MARGIN,
      Math.max(half + VIEWPORT_MARGIN, rect.left + rect.width / 2),
    );
    // 气泡默认在下方；下方空间不足且上方够放时翻到上方，避免在手机底部被裁掉。
    const above = rect.bottom + TOOLTIP_ESTIMATED_HEIGHT > window.innerHeight && rect.top > TOOLTIP_ESTIMATED_HEIGHT;
    setPlacement(above ? 'above' : 'below');
    setPosition({ left, top: above ? rect.top - 10 : rect.bottom + 10 });
    setOpen(true);
  };

  useEffect(() => {
    if (!open) return;
    const close = () => setOpen(false);
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (buttonRef.current?.contains(target)) return;
      if (document.getElementById(bubbleId)?.contains(target)) return;
      close();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close();
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    window.addEventListener('scroll', close, true);
    window.addEventListener('resize', close);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('resize', close);
    };
  }, [open, bubbleId]);

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        className="trust-hint"
        aria-expanded={open}
        aria-controls={open ? bubbleId : undefined}
        onClick={toggle}
      >
        待验 · 自用
      </button>
      {open && position && typeof document !== 'undefined'
        ? createPortal(
            <span
              id={bubbleId}
              role="tooltip"
              className="trust-tooltip"
              data-placement={placement}
              style={{ left: position.left, top: position.top }}
            >
              如需共享算力请联系管理员
            </span>,
            document.body,
          )
        : null}
    </>
  );
}
