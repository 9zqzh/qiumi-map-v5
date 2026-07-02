// 秋米地图 v5.1 — 离线操作队列（IndexedDB + localStorage 降级）
// 规范 §9.9 — F9 离线编辑：网络断开时写操作存入队列，恢复后逐条重放
// 规范 §10.3 — 微信 WebView 兼容：IndexedDB 不可用时降级 localStorage

import type { OfflineOperation } from '../types/offline';

const DB_NAME = 'qiumi-offline';
const DB_VERSION = 1;
const STORE_NAME = 'operations';
const LS_KEY = 'qiumi_offline_queue';

// 检测 IndexedDB 是否可用
function isIndexedDBAvailable(): boolean {
  try {
    return typeof indexedDB !== 'undefined' && indexedDB !== null;
  } catch {
    return false;
  }
}

// 打开 IndexedDB 数据库
function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        store.createIndex('timestamp', 'timestamp', { unique: false });
      }
    };
  });
}

// === IndexedDB 实现 ===

async function idbEnqueue(operation: OfflineOperation): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const request = store.add(operation);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
}

async function idbGetAll(): Promise<OfflineOperation[]> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const index = store.index('timestamp');
    const request = index.getAll();
    request.onsuccess = () => resolve(request.result as OfflineOperation[]);
    request.onerror = () => reject(request.error);
  });
}

async function idbRemove(id: string): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const request = store.delete(id);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
}

async function idbClear(): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const request = store.clear();
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
}

// === localStorage 降级实现 (spec §9.9) ===

function lsGetQueue(): OfflineOperation[] {
  try {
    const raw = localStorage.getItem(LS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function lsSaveQueue(queue: OfflineOperation[]): void {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(queue));
  } catch {
    // localStorage 也不可用，静默放弃
  }
}

function lsEnqueue(operation: OfflineOperation): void {
  const queue = lsGetQueue();
  queue.push(operation);
  lsSaveQueue(queue);
}

function lsGetAll(): OfflineOperation[] {
  return lsGetQueue().sort((a, b) => a.timestamp - b.timestamp);
}

function lsRemove(id: string): void {
  const queue = lsGetQueue().filter((op) => op.id !== id);
  lsSaveQueue(queue);
}

function lsClear(): void {
  lsSaveQueue([]);
}

// === 统一接口 ===

const useIDB = isIndexedDBAvailable();

// spec §9.9: enqueue — 离线操作入队
export async function enqueue(operation: OfflineOperation): Promise<void> {
  if (useIDB) {
    await idbEnqueue(operation);
  } else {
    lsEnqueue(operation);
  }
}

// spec §9.9: getAll — 获取所有待同步操作（按时间戳排序）
export async function getAllOffline(): Promise<OfflineOperation[]> {
  if (useIDB) {
    return idbGetAll();
  }
  return lsGetAll();
}

// spec §9.9: remove — 成功重放后从队列删除
export async function removeFromQueue(id: string): Promise<void> {
  if (useIDB) {
    await idbRemove(id);
  } else {
    lsRemove(id);
  }
}

// spec §9.9: clear — 清空队列
export async function clearQueue(): Promise<void> {
  if (useIDB) {
    await idbClear();
  } else {
    lsClear();
  }
}

// spec §9.9: getQueueLength — 获取队列长度
export async function getQueueLength(): Promise<number> {
  const all = await getAllOffline();
  return all.length;
}
