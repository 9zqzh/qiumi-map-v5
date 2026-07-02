// 秋米地图 v5.1 — 协作状态管理 (useCollabStore)
// 规范 §7.3 — CollabStore 接口
// 规范 §9.6 — 同步状态指示、在线用户显示

import { create } from 'zustand';
import type { Presence, SyncStatus } from '../types/presence';

interface CollabStore {
  // 在线用户列表（来自 presence 表）
  onlineUsers: Presence[];
  // 同步状态（spec §9.6: 🟢已同步 🟡同步中 🔴离线 ⚠️错误）
  syncStatus: SyncStatus;
  // 待同步变更数（离线操作队列长度）
  pendingChanges: number;
  // 最后同步时间
  lastSyncTime: string | null;
  // 编辑冲突标记（spec §9.6: 正在编辑的标记被其他设备修改时设置）
  conflictMarkerId: string | null;

  setOnlineUsers: (users: Presence[]) => void;
  setSyncStatus: (status: SyncStatus) => void;
  setLastSyncTime: (time: string) => void;
  incrementPending: () => void;
  decrementPending: () => void;
  setPendingChanges: (count: number) => void;
  setConflictMarkerId: (id: string | null) => void;
}

export const useCollabStore = create<CollabStore>((set) => ({
  onlineUsers: [],
  syncStatus: 'synced',
  pendingChanges: 0,
  lastSyncTime: null,
  conflictMarkerId: null,

  setOnlineUsers: (users) => set({ onlineUsers: users }),
  setSyncStatus: (status) => set({ syncStatus: status }),
  setLastSyncTime: (time) => set({ lastSyncTime: time }),
  incrementPending: () => set((state) => ({ pendingChanges: state.pendingChanges + 1 })),
  decrementPending: () => set((state) => ({ pendingChanges: Math.max(0, state.pendingChanges - 1) })),
  setPendingChanges: (count) => set({ pendingChanges: Math.max(0, count) }),
  setConflictMarkerId: (id) => set({ conflictMarkerId: id }),
}));
