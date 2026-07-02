// 秋米地图 v5.1 — useAMapRoute Hook
// 规范 §7.5 — 返回 { planRoute, clearRoute, isPlanning }
// 规范 §9.5 — 四种出行方式路线规划，Polyline + 起终点标记
// 规范 §11.4 — v5.1 初版前端调用高德 JS API

import { useState, useCallback, useEffect, useRef } from 'react';
import type { City } from '../types/city';
import type { RouteWaypoint } from '../types/route';
import type { TravelMode, RouteResult } from '../stores/useRouteStore';

interface UseAMapRouteOptions {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  mapRef: { current: any | null };
  city: City | null;
}

interface UseAMapRouteReturn {
  planRoute: (waypoints: RouteWaypoint[], travelMode: TravelMode) => Promise<RouteResult | null>;
  clearRoute: () => void;
  isPlanning: boolean;
}

// === 标记 HTML 内容生成 ===

// 起点标记：绿色圆点
function buildStartMarkerContent(): string {
  return `<div style="width:14px;height:14px;border-radius:50%;background:#4CAF50;border:3px solid white;box-shadow:0 2px 6px rgba(0,0,0,0.3);"></div>`;
}

// 终点标记：红色圆点
function buildEndMarkerContent(): string {
  return `<div style="width:14px;height:14px;border-radius:50%;background:#F44336;border:3px solid white;box-shadow:0 2px 6px rgba(0,0,0,0.3);"></div>`;
}

// 途经点标记：橙色方块
function buildWaypointMarkerContent(): string {
  return `<div style="width:12px;height:12px;background:#FF9800;border:2px solid white;box-shadow:0 2px 6px rgba(0,0,0,0.3);transform:rotate(45deg);"></div>`;
}

// AMap 路线规划回调结果类型
interface AMapRouteResult {
  routes?: Array<{
    distance: number;
    time: number;
    steps?: Array<{ path?: [number, number][] }>;
  }>;
  plans?: Array<{
    distance: number;
    time: number;
    segments?: Array<{
      riding?: { path?: [number, number][] };
      walking?: { path?: [number, number][] };
      bus?: { path?: [number, number][] };
    }>;
  }>;
}

export function useAMapRoute({ mapRef, city }: UseAMapRouteOptions): UseAMapRouteReturn {
  const [isPlanning, setIsPlanning] = useState(false);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const polylineRef = useRef<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const startMarkerRef = useRef<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const endMarkerRef = useRef<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const waypointMarkersRef = useRef<any[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const infoWindowRef = useRef<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const routeInstanceRef = useRef<any>(null);

  /** 清除地图上的路线渲染（polyline + 所有标记 + InfoWindow） */
  const clearRoute = useCallback(() => {
    if (polylineRef.current) {
      polylineRef.current.setMap(null);
      polylineRef.current = null;
    }
    if (startMarkerRef.current) {
      startMarkerRef.current.setMap(null);
      startMarkerRef.current = null;
    }
    if (endMarkerRef.current) {
      endMarkerRef.current.setMap(null);
      endMarkerRef.current = null;
    }
    waypointMarkersRef.current.forEach((m) => m.setMap(null));
    waypointMarkersRef.current = [];
    if (infoWindowRef.current) {
      infoWindowRef.current.close();
    }
    // 清除路线规划实例（Driving 等会在地图上残留渲染）
    if (routeInstanceRef.current) {
      try {
        routeInstanceRef.current.clear();
      } catch {
        // 忽略清除错误
      }
      routeInstanceRef.current = null;
    }
  }, []);

  /** 渲染路线折线和起终点/途经点标记 */
  const renderRoute = useCallback((
    map: any,
    AMapAny: any,
    path: [number, number][],
    waypoints: RouteWaypoint[],
    distance: number,
    duration: number,
  ) => {
    // 清除旧渲染
    if (polylineRef.current) { polylineRef.current.setMap(null); }
    if (startMarkerRef.current) { startMarkerRef.current.setMap(null); }
    if (endMarkerRef.current) { endMarkerRef.current.setMap(null); }
    waypointMarkersRef.current.forEach((m) => m.setMap(null));
    waypointMarkersRef.current = [];

    // 渲染折线（spec §9.5: AMap.Polyline）
    const polyline = new AMapAny.Polyline({
      path,
      strokeColor: '#D4784C',     // primary 色
      strokeWeight: 5,
      strokeOpacity: 0.9,
      lineJoin: 'round',
      lineCap: 'round',
      showDir: true,               // 显示方向箭头
    });
    polyline.setMap(map);
    polylineRef.current = polyline;

    // 鼠标悬停显示距离和时长（spec §9.5）
    if (!infoWindowRef.current) {
      infoWindowRef.current = new AMapAny.InfoWindow({
        isCustom: true,
        content: '<div></div>',
        offset: new AMapAny.Pixel(0, -10),
      });
    }

    const formatDistance = (m: number) => (m >= 1000 ? `${(m / 1000).toFixed(1)} 公里` : `${m} 米`);
    const formatDuration = (s: number) => {
      const h = Math.floor(s / 3600);
      const m = Math.floor((s % 3600) / 60);
      return h > 0 ? `${h} 小时 ${m} 分钟` : `${m} 分钟`;
    };

    const infoContent = `<div style="background:rgba(250,245,238,0.95);padding:6px 10px;border-radius:8px;border:1px solid #7C9A6B;font-size:12px;white-space:nowrap;">
      📏 ${formatDistance(distance)} · ⏱ ${formatDuration(duration)}
    </div>`;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    polyline.on('mouseover', (e: any) => {
      infoWindowRef.current.setContent(infoContent);
      infoWindowRef.current.open(map, e.lnglat);
    });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    polyline.on('mouseout', () => {
      infoWindowRef.current.close();
    });

    // 起点标记：绿色圆点（spec §9.5）
    if (waypoints.length > 0) {
      const start = waypoints[0];
      const startMarker = new AMapAny.Marker({
        position: [start.lng, start.lat],
        content: buildStartMarkerContent(),
        offset: new AMapAny.Pixel(-7, -7),
        clickable: false,
      });
      startMarker.setMap(map);
      startMarkerRef.current = startMarker;
    }

    // 终点标记：红色圆点（spec §9.5）
    if (waypoints.length > 1) {
      const end = waypoints[waypoints.length - 1];
      const endMarker = new AMapAny.Marker({
        position: [end.lng, end.lat],
        content: buildEndMarkerContent(),
        offset: new AMapAny.Pixel(-7, -7),
        clickable: false,
      });
      endMarker.setMap(map);
      endMarkerRef.current = endMarker;
    }

    // 中间途经点标记：橙色方块（spec §9.5）
    for (let i = 1; i < waypoints.length - 1; i++) {
      const wp = waypoints[i];
      const wpMarker = new AMapAny.Marker({
        position: [wp.lng, wp.lat],
        content: buildWaypointMarkerContent(),
        offset: new AMapAny.Pixel(-6, -6),
        clickable: false,
      });
      wpMarker.setMap(map);
      waypointMarkersRef.current.push(wpMarker);
    }

    // 自动调整视野以包含整条路线
    map.setFitView([polyline]);
  }, []);

  /** 计算路线 — 调用高德路线规划 API */
  const planRoute = useCallback(async (
    waypoints: RouteWaypoint[],
    travelMode: TravelMode,
  ): Promise<RouteResult | null> => {
    const map = mapRef.current;
    if (!map || waypoints.length < 2) return null;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const AMapAny = (window as any).AMap;
    if (!AMapAny) return null;

    setIsPlanning(true);

    // 清除旧路线
    if (polylineRef.current) { polylineRef.current.setMap(null); }
    if (startMarkerRef.current) { startMarkerRef.current.setMap(null); }
    if (endMarkerRef.current) { endMarkerRef.current.setMap(null); }
    waypointMarkersRef.current.forEach((m) => m.setMap(null));
    waypointMarkersRef.current = [];
    if (routeInstanceRef.current) {
      try { routeInstanceRef.current.clear(); } catch { /* ignore */ }
      routeInstanceRef.current = null;
    }

    const origin: [number, number] = [waypoints[0].lng, waypoints[0].lat];
    const destination: [number, number] = [waypoints[waypoints.length - 1].lng, waypoints[waypoints.length - 1].lat];
    const stops: [number, number][] = waypoints.slice(1, -1).map((wp) => [wp.lng, wp.lat]);

    return new Promise<RouteResult | null>((resolve) => {
      // 路线规划回调
      const onResult = (status: string, result: AMapRouteResult) => {
        setIsPlanning(false);

        if (status !== 'complete' || !result) {
          // 路线规划失败 — 降级为直线连接途经点
          const fallbackPath: [number, number][] = waypoints.map((wp) => [wp.lng, wp.lat]);
          renderRoute(map, AMapAny, fallbackPath, waypoints, 0, 0);
          resolve({
            polyline: JSON.stringify(fallbackPath),
            distance: 0,
            duration: 0,
          });
          return;
        }

        let path: [number, number][] = [];
        let distance = 0;
        let duration = 0;

        if (travelMode === 'transit') {
          // 公交：result.plans[0]（spec §9.5: 返回换乘方案）
          const plan = result.plans?.[0];
          if (!plan) {
            resolve(null);
            return;
          }
          distance = plan.distance || 0;
          duration = plan.time || 0;
          // 合并各段路径（步行 + 骑行 + 公交路段）
          if (plan.segments) {
            for (const seg of plan.segments) {
              if (seg.riding?.path) path.push(...seg.riding.path);
              if (seg.walking?.path) path.push(...seg.walking.path);
              if (seg.bus?.path) path.push(...seg.bus.path);
            }
          }
        } else {
          // 驾车/步行/骑行：result.routes[0]
          const route = result.routes?.[0];
          if (!route) {
            resolve(null);
            return;
          }
          distance = route.distance || 0;
          duration = route.time || 0;
          // 合并各 step 路径
          if (route.steps) {
            for (const step of route.steps) {
              if (step.path) path.push(...step.path);
            }
          }
        }

        // 如果无法提取路径，降级为直线
        if (path.length === 0) {
          path = waypoints.map((wp) => [wp.lng, wp.lat]);
        }

        // 渲染路线
        renderRoute(map, AMapAny, path, waypoints, distance, duration);

        resolve({
          polyline: JSON.stringify(path),
          distance,
          duration,
        });
      };

      // 根据出行方式创建对应实例并搜索（spec §9.5 四种出行方式）
      let instance: any; // eslint-disable-line @typescript-eslint/no-explicit-any

      if (travelMode === 'driving') {
        instance = new AMapAny.Driving();
        // 驾车支持途经点
        instance.search(origin, destination, { waypoints: stops }, onResult);
      } else if (travelMode === 'walking') {
        instance = new AMapAny.Walking();
        instance.search(origin, destination, onResult);
      } else if (travelMode === 'riding') {
        instance = new AMapAny.Riding();
        instance.search(origin, destination, onResult);
      } else if (travelMode === 'transit') {
        // 公交需指定城市（spec §9.5）
        instance = new AMapAny.Transfer({
          city: city?.name || '全国',
        });
        instance.search(origin, destination, onResult);
      }

      routeInstanceRef.current = instance;
    });
  }, [mapRef, city, renderRoute]);

  // 组件卸载时清理所有资源
  useEffect(() => {
    return () => {
      if (polylineRef.current) { polylineRef.current.setMap(null); polylineRef.current = null; }
      if (startMarkerRef.current) { startMarkerRef.current.setMap(null); startMarkerRef.current = null; }
      if (endMarkerRef.current) { endMarkerRef.current.setMap(null); endMarkerRef.current = null; }
      waypointMarkersRef.current.forEach((m) => m.setMap(null));
      waypointMarkersRef.current = [];
      if (infoWindowRef.current) { infoWindowRef.current.close(); infoWindowRef.current = null; }
      if (routeInstanceRef.current) {
        try { routeInstanceRef.current.clear(); } catch { /* ignore */ }
        routeInstanceRef.current = null;
      }
    };
  }, []);

  return { planRoute, clearRoute, isPlanning };
}
