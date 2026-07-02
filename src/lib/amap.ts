// 秋米地图 v5.1 — 高德地图 JS API 加载器
// 单例模式，确保 AMap 脚本只加载一次
// 移动端优化：30秒超时 + 错误重试

const AMAP_KEY = import.meta.env.VITE_AMAP_KEY || '';
const AMAP_SECURITY_CODE = import.meta.env.VITE_AMAP_SECURITY_CODE || '';

let loadPromise: Promise<typeof AMap> | null = null;

/** 重置加载状态，允许重试（移动端加载失败后用户可手动重试） */
export function resetAMapLoad(): void {
  loadPromise = null;
  // 清除可能残留的旧脚本标记，避免下次跳过加载
  const existing = document.querySelector('script[src*="webapi.amap.com"]');
  if (existing && !window.AMap?.AutoComplete) {
    existing.remove();
  }
}

export function loadAMap(): Promise<typeof AMap> {
  if (loadPromise) return loadPromise;
  if (window.AMap?.AutoComplete) return Promise.resolve(window.AMap);

  loadPromise = new Promise((resolve, reject) => {
    (window as any)._AMapSecurityConfig = { securityJsCode: AMAP_SECURITY_CODE };
    const script = document.createElement('script');
    script.src = `https://webapi.amap.com/maps?v=2.0&key=${AMAP_KEY}&plugin=AMap.AutoComplete,AMap.PlaceSearch,AMap.Geocoder,AMap.Driving,AMap.Walking,AMap.Riding,AMap.Transfer,AMap.DistrictSearch`;
    script.async = true;
    script.crossOrigin = 'anonymous';
    script.onload = () => {
      let retries = 0;
      // 移动端网络慢，超时从 10s 提升到 30s（300 × 100ms）
      const check = () => {
        if (window.AMap?.AutoComplete) resolve(window.AMap);
        else if (retries++ < 300) setTimeout(check, 100);
        else {
          loadPromise = null;
          reject(new Error('AMap plugins load timeout'));
        }
      };
      check();
    };
    script.onerror = () => {
      loadPromise = null;
      reject(new Error('AMap script load failed'));
    };
    document.head.appendChild(script);
  });
  return loadPromise;
}
