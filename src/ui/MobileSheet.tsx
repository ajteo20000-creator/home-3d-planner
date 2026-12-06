// 모바일 바텀시트: 손잡이를 끌어 반/전체 높이, 아래로 끌면 닫힘
import { useRef, useState, type ReactNode } from 'react';

export function MobileSheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const [full, setFull] = useState(false);
  const [drag, setDrag] = useState(0);
  const startY = useRef<number | null>(null);

  const onDown = (e: React.PointerEvent) => {
    startY.current = e.clientY;
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  };
  const onMove = (e: React.PointerEvent) => {
    if (startY.current !== null) setDrag(e.clientY - startY.current);
  };
  const onUp = () => {
    if (startY.current === null) return;
    if (drag < -60) setFull(true);
    else if (drag > 80) full ? setFull(false) : onClose();
    else if (Math.abs(drag) < 5) setFull((f) => !f);
    startY.current = null;
    setDrag(0);
  };

  return (
    <div
      className="absolute inset-x-0 bottom-0 z-20 flex flex-col rounded-t-2xl bg-[var(--panel)] shadow-[0_-8px_30px_rgba(0,0,0,0.12)]"
      style={{ height: full ? '88%' : '50%', transform: `translateY(${Math.max(drag, full ? 0 : -9999)}px)`, transition: startY.current === null ? 'height .2s, transform .2s' : 'none' }}
      data-testid="mobile-sheet"
    >
      <div className="flex cursor-grab touch-none items-center px-4 pt-2" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
        <div className="flex-1" />
        <div className="h-1.5 w-10 rounded-full bg-[var(--border)]" />
        <div className="flex flex-1 justify-end">
          <button aria-label="닫기" onClick={onClose} onPointerDown={(e) => e.stopPropagation()} className="icon-btn">
            ✕
          </button>
        </div>
      </div>
      <h2 className="px-4 pb-2 text-base font-bold">{title}</h2>
      <div className="flex-1 overflow-y-auto overscroll-contain px-4">{children}</div>
    </div>
  );
}
