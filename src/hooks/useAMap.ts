// 秋米地图 v5.1 — useAMap Hook
// 管理高德地图实例的完整生命周期：创建/销毁、标记增量同步、城市边界渲染、点击/拖拽事件

import { useRef, useEffect, useCallback, useState } from 'react';
import { loadAMap, resetAMapLoad } from '../lib/amap';
import type { City } from '../types/city';
import type { Marker } from '../types/marker';
import type { Category } from '../types/category';

interface UseAMapOptions {
  containerRef: React.RefObject<HTMLDivElement>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  mapRef: React.MutableRefObject<any | null>;
  city: City | null;
  markers: Marker[];
  categories: Category[];
  onMapClick: (lat: number, lng: number) => void;
  onMarkerClick: (marker: Marker) => void;
  onMarkerDragEnd: (markerId: string, lat: number, lng: number) => void;
  selectedMarkerId?: string | null;
}

interface UseAMapReturn {
  mapReady: boolean;
  flyTo: (lat: number, lng: number, zoom?: number) => void;
  loadError: string | null;
  retry: () => void;
}

// 生成描边 text-shadow（多层叠加实现可变描边宽度）
function generateTextShadow(strokeWidth: number, color: string = '#000000'): string {
  if (strokeWidth <= 0) return 'none';
  const shadows: string[] = [];
  for (let i = 1; i <= strokeWidth; i++) {
    shadows.push(`-${i}px -${i}px 0 ${color}`);
    shadows.push(`${i}px -${i}px 0 ${color}`);
    shadows.push(`-${i}px ${i}px 0 ${color}`);
    shadows.push(`${i}px ${i}px 0 ${color}`);
    if (i >= 2) {
      shadows.push(`-${i}px 0 0 ${color}`);
      shadows.push(`${i}px 0 0 ${color}`);
      shadows.push(`0 -${i}px 0 ${color}`);
      shadows.push(`0 ${i}px 0 ${color}`);
    }
  }
  return shadows.join(', ');
}

// 截断标记名称（超过 8 字符截为 7 字 + …）
function truncateName(name: string): string {
  if (name.length <= 8) return name;
  return name.slice(0, 7) + '…';
}

// 生成标记 HTML 内容
function buildMarkerContent(marker: Marker, categories: Category[], isNew: boolean = false, isSelected: boolean = false): string {
  const cat = categories.find((c) => c.id === marker.category);
  const emoji = cat?.emoji || '📍';
  const dotColor = cat?.color || marker.style.text_color || '#D4784C';
  const textShadow = generateTextShadow(marker.style.stroke_width);

  return `<div class="marker-label-wrap${isNew ? ' marker-appear' : ''}" data-marker-id="${marker.id}" style="display:flex;align-items:center;gap:4px;cursor:pointer;">
    <div class="${isSelected ? 'marker-pulse' : ''}" style="width:12px;height:12px;border-radius:50%;background:${dotColor};border:3px solid white;box-shadow:0 1px 3px rgba(0,0,0,0.3);flex-shrink:0;${isSelected ? 'transform-origin:center;' : ''}"></div>
    <div class="marker-label-text" style="color:${marker.style.text_color};font-size:${marker.style.font_size}px;font-weight:${marker.style.font_bold ? 'bold' : 'normal'};text-shadow:${textShadow};white-space:nowrap;">
      ${emoji} ${truncateName(marker.name)}
    </div>
  </div>`;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AMapMarker = any;

export function useAMap({
  containerRef,
  mapRef,
  city,
  markers,
  categories,
  onMapClick,
  onMarkerClick,
  onMarkerDragEnd,
  selectedMarkerId,
}: UseAMapOptions): UseAMapReturn {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const markersMapRef = useRef<Map<string, AMapMarker>>(new Map());
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const boundaryPolygonsRef = useRef<any[]>([]);
  const [mapReady, setMapReady] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);

  const retry = useCallback(() => {
    resetAMapLoad();
    setMapReady(false);
    setLoadError(null);
    setRetryKey((k) => k + 1);
  }, []);

  // 使用 ref 存储回调以避免 stale closure
  const callbacksRef = useRef({ onMapClick, onMarkerClick, onMarkerDragEnd });
  useEffect(() => {
    callbacksRef.current = { onMapClick, onMarkerClick, onMarkerDragEnd };
  });

  // 存储 categories 和 markers 的 ref，供事件回调使用
  const categoriesRef = useRef(categories);
  const markersRef = useRef(markers);
  useEffect(() => { categoriesRef.current = categories; }, [categories]);
  useEffect(() => { markersRef.current = markers; }, [markers]);

  // 移动端检测 — 长按 500ms 启用拖拽（spec §9.x: 移动端标记拖拽优化）
  const isMobileRef = useRef(false);
  const longPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    const checkMobile = () => {
      isMobileRef.current = typeof window !== 'undefined' && window.matchMedia('(max-width: 1023px)').matches;
    };
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  // === 1. 地图初始化（retry 变化时重新初始化） ===
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let cancelled = false;
    setLoadError(null);

    loadAMap().then((AMapInstance) => {
      if (cancelled || !container) return;

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const AMapAny = AMapInstance as any;
      const initialCenter: [number, number] = city
        ? [city.lng, city.lat]
        : [116.4074, 39.9042]; // 默认北京
      const initialZoom = city?.zoom ?? 11;

      const map = new AMapAny.Map(container, {
        center: initialCenter,
        zoom: initialZoom,
        viewMode: '2D',
        resizeEnable: true,
      });

      mapRef.current = map;

      // 地图点击事件
      map.on('click', (e: { lnglat: { getLng: () => number; getLat: () => number } }) => {
        const lng = e.lnglat.getLng();
        const lat = e.lnglat.getLat();
        callbacksRef.current.onMapClick(lat, lng);
      });

      setMapReady(true);
    }).catch((err) => {
      console.error('AMap 加载失败:', err);
      if (!cancelled) {
        setLoadError(err instanceof Error ? err.message : '地图加载失败，请检查网络');
      }
    });

    return () => {
      cancelled = true;
      if (mapRef.current) {
        mapRef.current.destroy();
        mapRef.current = null;
      }
      markersMapRef.current.clear();
      boundaryPolygonsRef.current = [];
      setMapReady(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [retryKey]);

  // === 2. 城市切换 — 移动中心 + 渲染边界 ===
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !city) return;

    let cancelled = false;

    // 移动地图中心
    map.setZoomAndCenter(city.zoom, [city.lng, city.lat]);

    // 清除旧边界
    boundaryPolygonsRef.current.forEach((p) => p.setMap(null));
    boundaryPolygonsRef.current = [];

    // 渲染新城市边界（DistrictSearch，带 10s 超时自动重试 — spec §9.7）
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const AMapAny = (window as any).AMap;
    if (AMapAny?.DistrictSearch) {
      const districtSearch = new AMapAny.DistrictSearch({
        level: 'city',
        subdistrict: 0,
        extensions: 'all',
      });

      let retryCount = 0;
      const maxRetries = 1;

      const doSearch = () => {
        if (cancelled) return;
        let settled = false;

        const timer = setTimeout(() => {
          if (settled || cancelled) return;
          settled = true;
          if (retryCount < maxRetries) {
            retryCount++;
            console.warn(`DistrictSearch 超时，第 ${retryCount} 次重试...`);
            doSearch();
          } else {
            console.warn('DistrictSearch 超时且重试次数已用尽，跳过边界渲染');
          }
        }, 10000);

        districtSearch.search(city.name, (status: string, result: { districtList?: Array<{ boundaries?: unknown[][] }> }) => {
          if (settled || cancelled) return;
          settled = true;
          clearTimeout(timer);

          if (status !== 'complete' || !result.districtList?.[0]?.boundaries) {
            // 搜索未完成，若仍有重试次数则重试
            if (retryCount < maxRetries) {
              retryCount++;
              console.warn(`DistrictSearch 返回非 complete，第 ${retryCount} 次重试...`);
              doSearch();
            }
            return;
          }

          const bounds = result.districtList[0].boundaries as unknown[][];
          if (!bounds || bounds.length === 0) return;

          bounds.forEach((bound) => {
            const polygon = new AMapAny.Polygon({
              path: bound,
              strokeColor: '#7BA8C0',
              strokeWeight: 3,
              strokeOpacity: 0.8,
              strokeStyle: 'dashed',
              strokeDasharray: [10, 8],
              fillColor: '#F0C4A8',
              fillOpacity: 0.08,
              interactive: false,
            });
            polygon.setMap(map);
            boundaryPolygonsRef.current.push(polygon);
          });
        });
      };

      doSearch();
    }

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [city, mapReady]);

  // === 3. 标记增量同步 ===
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const AMapAny = (window as any).AMap;
    if (!AMapAny) return;

    const currentMap = markersMapRef.current;
    const newMarkerIds = new Set(markers.map((m) => m.id));

    // 移除已删除的标记
    currentMap.forEach((markerObj, id) => {
      if (!newMarkerIds.has(id)) {
        markerObj.setMap(null);
        currentMap.delete(id);
      }
    });

    // 添加或更新标记
    markers.forEach((marker) => {
      const existing = currentMap.get(marker.id);

      if (existing) {
        // 更新已有标记
        const content = buildMarkerContent(marker, categories, false, marker.id === selectedMarkerId);
        existing.setContent(content);
        existing.setPosition([marker.lng, marker.lat]);
      } else {
        // 创建新标记
        const content = buildMarkerContent(marker, categories, true, marker.id === selectedMarkerId);
        const amapMarker = new AMapAny.Marker({
          position: [marker.lng, marker.lat],
          content,
          offset: new AMapAny.Pixel(-9, -9),
          draggable: !isMobileRef.current,
          topWhenClick: true,
        });

        // 将 marker id 存入 extData，供事件回调中查找最新数据
        amapMarker.setExtData({ markerId: marker.id });

        // 标记点击事件 — 使用 getExtData + markersRef 避免 stale closure
        amapMarker.on('click', () => {
          const extData = amapMarker.getExtData();
          const markerId = extData?.markerId as string | undefined;
          if (markerId) {
            const latest = markersRef.current.find((m) => m.id === markerId);
            if (latest) {
              callbacksRef.current.onMarkerClick(latest);
            }
          }
        });

        // 标记拖拽结束 — 同样使用 getExtData 获取 markerId
        amapMarker.on('dragend', (e: { lnglat: { getLng: () => number; getLat: () => number } }) => {
          const lng = e.lnglat.getLng();
          const lat = e.lnglat.getLat();
          const extData = amapMarker.getExtData();
          const markerId = extData?.markerId as string | undefined;
          if (markerId) {
            callbacksRef.current.onMarkerDragEnd(markerId, lat, lng);
          }
          // 移动端：拖拽结束后重置为不可拖拽（需再次长按才能拖拽）
          if (isMobileRef.current) {
            amapMarker.setDraggable(false);
            if (markerId) {
              const el = document.querySelector(`[data-marker-id="${markerId}"]`);
              if (el) el.classList.remove('marker-drag-active');
            }
          }
        });

        amapMarker.setMap(map);

        // 移动端长按 500ms 启用拖拽 — 通过原生 DOM 事件监听
        if (isMobileRef.current) {
          setTimeout(() => {
            const el = document.querySelector(`[data-marker-id="${marker.id}"]`);
            if (!el) return;

            const touchStartHandler = () => {
              if (!isMobileRef.current) return;
              if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current);
              longPressTimerRef.current = setTimeout(() => {
                amapMarker.setDraggable(true);
                const dragEl = document.querySelector(`[data-marker-id="${marker.id}"]`);
                if (dragEl) dragEl.classList.add('marker-drag-active');
              }, 500);
            };

            const touchMoveHandler = () => {
              if (longPressTimerRef.current) {
                clearTimeout(longPressTimerRef.current);
                longPressTimerRef.current = null;
              }
            };

            const touchEndHandler = () => {
              if (longPressTimerRef.current) {
                clearTimeout(longPressTimerRef.current);
                longPressTimerRef.current = null;
              }
            };

            el.addEventListener('touchstart', touchStartHandler, { passive: true });
            el.addEventListener('touchmove', touchMoveHandler, { passive: true });
            el.addEventListener('touchend', touchEndHandler, { passive: true });
          }, 0);
        }

        currentMap.set(marker.id, amapMarker);
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [markers, categories, mapReady]);

  // === 3.5 选中标记高亮（spec §8.7: gentlePulse） ===
  useEffect(() => {
    const currentMap = markersMapRef.current;
    currentMap.forEach((amapMarker, id) => {
      const marker = markersRef.current.find((m) => m.id === id);
      if (!marker) return;
      const isSelected = id === selectedMarkerId;
      const content = buildMarkerContent(marker, categoriesRef.current, false, isSelected);
      amapMarker.setContent(content);
    });
  }, [selectedMarkerId]);

  // === flyTo 函数 ===
  const flyTo = useCallback((lat: number, lng: number, zoom?: number) => {
    const map = mapRef.current;
    if (!map) return;
    map.setZoomAndCenter(zoom ?? 16, [lng, lat]);
  }, []);

  return { mapReady, flyTo, loadError, retry };
}
