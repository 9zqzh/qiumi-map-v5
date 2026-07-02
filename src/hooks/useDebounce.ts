// 秋米地图 v5.1 — useDebounce Hook
// 通用防抖 Hook，返回防抖后的函数（附带 .cancel() 方法）
// 卸载时自动清理 pending 定时器，防止内存泄漏

import { useRef, useCallback, useEffect } from 'react';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function useDebounce<T extends (...args: any[]) => void>(fn: T, delay: number): T & { cancel: () => void } {
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fnRef = useRef(fn);
  fnRef.current = fn;

  const cancel = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const debouncedFn = useCallback((...args: Parameters<T>) => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => fnRef.current(...args), delay);
  }, [delay]) as T & { cancel: () => void };

  // 挂载 .cancel() 方法到返回的函数上
  debouncedFn.cancel = cancel;

  // 卸载时清理 pending 定时器
  useEffect(() => {
    return () => cancel();
  }, [cancel]);

  return debouncedFn;
}
