// worker/src/utils/id.ts
// mapId 生成算法 — 8 位 base62 随机字符串

const BASE62 = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';

export function generateMapId(): string {
  let id = '';
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  for (let i = 0; i < 8; i++) {
    id += BASE62[bytes[i] % 62];
  }
  return id;
}
