// 체크 목록: 경고를 모아 보여주고, 누르면 해당 가구를 선택
import { useAppStore } from '../store/useAppStore';
import { useChecks } from '../store/useChecks';

export function ChecksBadge({ onClick }: { onClick: () => void }) {
  const n = useChecks().length;
  return (
    <button onClick={onClick} className={`btn flex items-center gap-1.5 ${n ? 'border-[var(--danger)] text-[var(--danger)]' : ''}`} data-testid="checks-badge">
      체크
      <span className={`inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[11px] font-bold ${n ? 'bg-[var(--danger)] text-white' : 'bg-[var(--subtle)] text-[var(--muted)]'}`}>{n ? n : '✓'}</span>
    </button>
  );
}

export function ChecksPanel({ onPick }: { onPick?: () => void }) {
  const issues = useChecks();
  const select = useAppStore((s) => s.select);
  if (!issues.length) return <p className="text-[13px] text-[var(--muted)]">겹침·벽 관통·천장 초과 문제가 없어요 👍</p>;
  return (
    <ul className="space-y-1.5 pb-6" data-testid="checks-list">
      {issues.map((i) => (
        <li key={i.id}>
          <button
            onClick={() => {
              select(i.itemId);
              onPick?.();
            }}
            className="flex min-h-11 w-full items-center gap-2 rounded-xl bg-[var(--danger-soft)] px-3 text-left text-[13px] text-[var(--danger)]"
          >
            <span className="h-2 w-2 shrink-0 rounded-full bg-[var(--danger)]" />
            {i.message}
          </button>
        </li>
      ))}
    </ul>
  );
}
