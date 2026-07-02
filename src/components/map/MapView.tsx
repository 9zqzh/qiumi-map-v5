// 秋米地图 v5.1 — 地图容器组件
// 使用 useAMap hook 管理地图实例，渲染标记和城市边界
// 规范 §9.5 — 支持同时显示多条路线（不同颜色区分）

import { useRef, useCallback, useEffect } from 'react';
import { useAMap } from '../../hooks/useAMap';
import type { City } from '../../types/city';
import type { Marker } from '../../types/marker';
import type { Category } from '../../types/category';
import type { Route } from '../../types/route';

// 已保存路线的颜色调色板（spec §9.5: 不同颜色区分）
const ROUTE_COLORS = ['#4CAF50', '#2196F3', '#9C27B0', '#FF9800', '#795548', '#00BCD4'];

function formatDistance(m: number): string {
  return m >= 1000 ? `${(m / 1000).toFixed(1)} 公里` : `${m} 米`;
}

function formatDuration(s: number): string {
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h > 0 ? `${h} 小时 ${m} 分钟` : `${m} 分钟`;
}

interface MapViewProps {
  city: City | null;
  markers: Marker[];
  categories: Category[];
  onMapClick: (lat: number, lng: number) => void;
  onMarkerClick: (marker: Marker) => void;
  onMarkerDragEnd: (markerId: string, lat: number, lng: number) => void;
  flyToRef?: { current: ((lat: number, lng: number, zoom?: number) => void) | null };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  mapRef?: { current: any | null };
  // 已保存路线（spec §9.5: 同时显示多条路线，不同颜色区分）
  savedRoutes?: Route[];
  selectedMarkerId?: string | null;
  // 通知父组件地图就绪状态（供 useAMapSearch 等依赖 AMap 的 hook 使用）
  onMapReady?: (ready: boolean) => void;
}

export function MapView({
  city,
  markers,
  categories,
  onMapClick,
  onMarkerClick,
  onMarkerDragEnd,
  flyToRef,
  mapRef: externalMapRef,
  savedRoutes,
  selectedMarkerId,
  onMapReady,
}: MapViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const internalMapRef = useRef<any | null>(null);
  const mapRef = externalMapRef || internalMapRef;

  // 已保存路线的 Polyline 实例和 InfoWindow
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const routePolylinesRef = useRef<any[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const routeInfoWindowRef = useRef<any | null>(null);

  const { mapReady, flyTo, loadError, retry } = useAMap({
    containerRef,
    mapRef,
    city,
    markers,
    categories,
    onMapClick,
    onMarkerClick,
    onMarkerDragEnd,
    selectedMarkerId,
  });

  // 暴露 flyTo 给父组件（useEffect 避免在 render 中修改 ref）
  useEffect(() => {
    if (flyToRef) {
      flyToRef.current = flyTo;
    }
  }, [flyTo, flyToRef]);

  // 通知父组件地图就绪状态（供 useAMapSearch 创建搜索实例）
  useEffect(() => {
    onMapReady?.(mapReady);
  }, [mapReady, onMapReady]);

  // 渲染已保存路线（spec §9.5: 支持同时显示多条路线，不同颜色区分）
  useEffect(() => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const AMapAny = (window as any).AMap;

    // 清除旧的路线折线
    routePolylinesRef.current.forEach((p) => p.setMap(null));
    routePolylinesRef.current = [];

    if (!mapReady || !mapRef.current || !AMapAny || !savedRoutes || savedRoutes.length === 0) {
      return;
    }

    // 创建共享 InfoWindow（用于 hover 显示路线信息）
    if (!routeInfoWindowRef.current) {
      routeInfoWindowRef.current = new AMapAny.InfoWindow({
        isCustom: true,
        content: '<div></div>',
        offset: new AMapAny.Pixel(0, -10),
      });
    }

    // 渲染每条已保存路线
    savedRoutes.forEach((route, i) => {
      try {
        const path = JSON.parse(route.polyline);
        if (!Array.isArray(path) || path.length === 0) return;

        const color = ROUTE_COLORS[i % ROUTE_COLORS.length];
        const polyline = new AMapAny.Polyline({
          path,
          strokeColor: color,
          strokeWeight: 4,
          strokeOpacity: 0.75,
          lineJoin: 'round',
          lineCap: 'round',
        });
        polyline.setMap(mapRef.current);

        // 鼠标悬停显示路线信息
        const infoContent = `<div style="background:rgba(250,245,238,0.95);padding:6px 10px;border-radius:8px;border:1px solid ${color};font-size:12px;white-space:nowrap;">
          <strong>${route.name}</strong> · 📏 ${formatDistance(route.distance)} · ⏱ ${formatDuration(route.duration)}
        </div>`;

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        polyline.on('mouseover', (e: any) => {
          routeInfoWindowRef.current.setContent(infoContent);
          routeInfoWindowRef.current.open(mapRef.current, e.lnglat);
        });
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        polyline.on('mouseout', () => {
          routeInfoWindowRef.current.close();
        });

        routePolylinesRef.current.push(polyline);
      } catch {
        // 跳过 polyline 数据无效的路线
      }
    });

    return () => {
      routePolylinesRef.current.forEach((p) => p.setMap(null));
      routePolylinesRef.current = [];
    };
  }, [mapReady, savedRoutes, mapRef]);

  const handleContainerClick = useCallback((e: React.MouseEvent) => {
    // 防止点击事件冒泡到父组件
    e.stopPropagation();
  }, []);

  // 组件卸载时清理路线 InfoWindow
  useEffect(() => {
    return () => {
      if (routeInfoWindowRef.current) {
        routeInfoWindowRef.current.close();
        routeInfoWindowRef.current = null;
      }
    };
  }, []);

  return (
    <div className="relative w-full h-full" onClick={handleContainerClick}>
      <div
        ref={containerRef}
        className="w-full h-full"
        style={{ minHeight: '200px' }}
      />
      {!mapReady && !loadError && (
        <div className="absolute inset-0 flex items-center justify-center bg-bg-map">
          <div className="text-center">
            <div className="text-4xl mb-2 animate-gentle-pulse">🗺️</div>
            <p className="text-text-muted text-sm">地图加载中...</p>
          </div>
        </div>
      )}
      {loadError && !mapReady && (
        <div className="absolute inset-0 flex items-center justify-center bg-bg-map p-4">
          <div className="text-center max-w-xs">
            <div className="text-4xl mb-3">😿</div>
            <p className="text-text-secondary text-sm font-body mb-1">地图加载失败</p>
            <p className="text-text-muted text-xs mb-4">{loadError}</p>
            <button
              className="px-6 py-2 rounded-md bg-primary text-white text-sm font-body btn-hover shadow-card"
              onClick={retry}
            >
              重新加载
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
