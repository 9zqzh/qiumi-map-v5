// 秋米地图 v5.1 — useSync Hook
// 规范 §7.5 — 轮询启动 + 变更应用 + 心跳
// 规范 §6.4 — 客户端轮询逻辑
// 规范 §9.6 — 在线/离线事件监听

import { useEffect, useRef } from 'react';
import { SyncClient } from '../lib/sync';
import { useMapStore } from '../stores/useMapStore';
import { useCollabStore } from '../stores/useCollabStore';
import type { SyncStatus } from '../types/presence';
import type { Presence } from '../types/presence';

interface UseSyncReturn {
  syncStatus: SyncStatus;
  onlineUsers: Presence[];
  lastSyncTime: string | null;
}

/**
 * 轮询同步 Hook（spec §7.5）
 * 1. 在 MapPage 加载完初始数据后，使用 server_time 初始化 SyncClient
 * 2. 每 5 秒轮询 GET /changes
 * 3. 将变更应用到对应 Zustand Store
 * 4. 每 60 秒发送心跳
 * 5. 网络错误时 10 秒后自动重试
 * 6. navigator.onLine 为 false 时停止轮询
 * 7. 页面不可见时降低轮询频率至 30 秒
 * 8. 组件卸载时调用 syncClient.stop()
 */
export function useSync(mapId: string, nickname: string): UseSyncReturn {
  const clientRef = useRef<SyncClient | null>(null);
  const serverTime = useMapStore((s) => s.serverTime);
  const syncStatus = useCollabStore((s) => s.syncStatus);
  const onlineUsers = useCollabStore((s) => s.onlineUsers);
  const lastSyncTime = useCollabStore((s) => s.lastSyncTime);

  useEffect(() => {
    if (!serverTime) return;

    const client = new SyncClient(mapId, nickname);
    clientRef.current = client;
    client.start(serverTime);

    // spec §9.6: 监听 online/offline 事件
    const handleOnline = () => {
      const lastSync = useCollabStore.getState().lastSyncTime || serverTime;
      client.start(lastSync);
    };
    const handleOffline = () => {
      client.stop();
      useCollabStore.getState().setSyncStatus('offline');
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      client.stop();
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [mapId, nickname, serverTime]);

  return { syncStatus, onlineUsers, lastSyncTime };
}
