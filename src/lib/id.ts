// 秋米地图 v5.1 — 客户端 ID 生成器

const BASE62 = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';

// 生成临时标记 ID（temp_ 前缀 + 随机字符串）
export function genTempId(): string {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  let id = '';
  for (let i = 0; i < 8; i++) {
    id += BASE62[bytes[i] % 62];
  }
  return `temp_${id}`;
}

// 生成匿名昵称
const ADJECTIVES = ['旅途', '漫游', '寻味', '探险', '漫步', '云端', '微风', '暖阳'];
const NOUNS = ['客', '者', '人', '家', '友', '师', '匠', '伴'];

export function genNickname(): string {
  const adj = ADJECTIVES[Math.floor(Math.random() * ADJECTIVES.length)];
  const noun = NOUNS[Math.floor(Math.random() * NOUNS.length)];
  const code = Math.random().toString(36).slice(2, 5).toUpperCase();
  return `${adj}${noun}#${code}`;
}

// 获取或生成 localStorage 中的持久昵称
export function getOrCreateNickname(): string {
  const stored = localStorage.getItem('qiumi_nickname');
  if (stored) return stored;
  const nickname = genNickname();
  localStorage.setItem('qiumi_nickname', nickname);
  return nickname;
}
