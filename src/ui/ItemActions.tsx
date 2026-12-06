// 모바일: 선택한 가구 옆 플로팅 버튼 (회전·복제·삭제·층 이동·상세)
import { useAppStore } from '../store/useAppStore';
import { useIsMobile } from './useIsMobile';

export function ItemActions({ id }: { id: string }) {
  const isMobile = useIsMobile();
  const it = useAppStore((s) => s.design.items.find((i) => i.id === id));
  const rotate = useAppStore((s) => s.rotateItem);
  const dup = useAppStore((s) => s.duplicateItem);
  const remove = useAppStore((s) => s.removeItem);
  const moveToLevel = useAppStore((s) => s.moveToLevel);
  const setPanel = useAppStore((s) => s.setPanel);
  const panel = useAppStore((s) => s.panel);
  if (!isMobile || !it || panel) return null; // 시트가 열려 있으면 숨김
  const btn = 'flex h-11 min-w-11 flex-col items-center justify-center rounded-xl px-1.5 text-[10px] font-semibold leading-tight text-[var(--text)] active:bg-[var(--subtle)] disabled:opacity-30';
  return (
    <div className="pointer-events-auto mt-24 flex gap-0.5 rounded-2xl bg-[var(--panel)] p-1 shadow-lg" data-testid="item-actions" onPointerDown={(e) => e.stopPropagation()}>
      <button className={btn} disabled={it.locked} onClick={() => rotate(id, 90)} aria-label="90도 회전">
        <span className="text-base leading-none">⟳</span>회전
      </button>
      <button className={btn} onClick={() => dup(id)} aria-label="복제">
        <span className="text-base leading-none">⧉</span>복제
      </button>
      <button className={btn} disabled={it.locked} onClick={() => moveToLevel(id, it.level === 'ground' ? 'loft' : 'ground')} aria-label="층 이동">
        <span className="text-base leading-none">⇅</span>
        {it.level === 'ground' ? '복층↑' : '1층↓'}
      </button>
      <button className={btn} onClick={() => setPanel('inspector')} aria-label="상세">
        <span className="text-base leading-none">⋯</span>상세
      </button>
      <button className={`${btn} text-[var(--danger)]`} disabled={it.locked} onClick={() => remove(id)} aria-label="삭제">
        <span className="text-base leading-none">🗑</span>삭제
      </button>
    </div>
  );
}
