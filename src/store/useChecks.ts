import { useMemo } from 'react';
import { runChecks } from '../lib/checks';
import { useAppStore } from './useAppStore';

/** 현재 배치의 경고 목록 (가구·도면이 바뀔 때만 다시 계산) */
export function useChecks() {
  const items = useAppStore((s) => s.design.items);
  const fp = useAppStore((s) => s.floorplan);
  return useMemo(() => runChecks(items, fp), [items, fp]);
}
