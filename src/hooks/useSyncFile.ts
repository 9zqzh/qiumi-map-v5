// 秋米地图 v5.1 — File System Access API 同步盘直存 Hook
// 规范 §9.8 — 渐进增强：showSaveFilePicker + 2 秒防抖自动写入
// 不支持 FSA API 的浏览器（Safari、移动端）降级为普通文件下载/上传

import { useState, useRef, useCallback, useEffect } from 'react';
import { useMapStore } from '../stores/useMapStore';
import { showToast } from '../components/common/Toast';

// Feature detection: window.showSaveFilePicker（Chrome/Edge 桌面端）
const isFSASupported = (): boolean =>
  typeof window !== 'undefined' &&
  typeof (window as unknown as { showSaveFilePicker?: unknown }).showSaveFilePicker === 'function';

export function useSyncFile(mapId: string) {
  const [linked, setLinked] = useState(false);
  const [supported] = useState(isFSASupported);
  // FileSystemFileHandle 类型在不支持 FSA API 的 TS lib 中可能不存在，用 unknown 兜底
  const fileHandleRef = useRef<{ createWritable: () => Promise<{ write: (data: string) => Promise<void>; close: () => Promise<void> }> } | null>(null);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // spec §9.8: 从本地 store 序列化数据并写入同步文件
  const writeData = useCallback(async () => {
    const handle = fileHandleRef.current;
    if (!handle) return;
    try {
      const state = useMapStore.getState();
      const data = {
        version: '5.1',
        map_id: mapId,
        exported_at: new Date().toISOString(),
        cities: state.cities,
        categories: state.categories,
        markers: state.markers,
        routes: state.routes,
      };
      const writable = await handle.createWritable();
      await writable.write(JSON.stringify(data, null, 2));
      await writable.close();
    } catch (err) {
      console.error('同步文件写入失败:', err);
      // 文件句柄可能已失效（文件被删除/移动），自动解绑
      fileHandleRef.current = null;
      setLinked(false);
      showToast('同步文件已失效，请重新绑定');
    }
  }, [mapId]);

  // spec §9.8: 绑定同步文件 — showSaveFilePicker
  const linkFile = useCallback(async () => {
    try {
      const picker = (window as unknown as {
        showSaveFilePicker: (opts?: {
          types?: Array<{ description: string; accept: Record<string, string[]> }>;
        }) => Promise<{ createWritable: () => Promise<{ write: (data: string) => Promise<void>; close: () => Promise<void> }> }>;
      }).showSaveFilePicker;

      const handle = await picker({
        types: [{
          description: 'JSON 同步文件',
          accept: { 'application/json': ['.json'] },
        }],
      });
      fileHandleRef.current = handle;
      setLinked(true);
      // 立即写入当前数据
      await writeData();
      showToast('已绑定同步文件，数据变更将自动写入');
    } catch (err) {
      const e = err as { name?: string };
      if (e.name !== 'AbortError') {
        showToast('绑定同步文件失败');
      }
    }
  }, [writeData]);

  // spec §9.8: 解绑同步文件
  const unlinkFile = useCallback(() => {
    fileHandleRef.current = null;
    setLinked(false);
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    showToast('已解绑同步文件');
  }, []);

  // spec §9.8: 数据变更后 2 秒防抖自动写入
  useEffect(() => {
    if (!linked) return;

    const unsubscribe = useMapStore.subscribe((state, prevState) => {
      // 仅在数据数组变化时触发（忽略 loading/error 等状态变化）
      if (
        state.cities === prevState.cities &&
        state.categories === prevState.categories &&
        state.markers === prevState.markers &&
        state.routes === prevState.routes
      ) {
        return;
      }
      // 防抖：2 秒后写入
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
      debounceTimerRef.current = setTimeout(() => {
        writeData();
      }, 2000);
    });

    return () => {
      unsubscribe();
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
    };
  }, [linked, writeData]);

  return { supported, linked, linkFile, unlinkFile };
}
