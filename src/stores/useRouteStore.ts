// 秋米地图 v5.1 — useRouteStore 路线状态管理
// 规范 §7.3 — RouteStore 接口
// 注：routeStops 在规范中为 string[]，实际实现使用 RouteWaypoint[] 以存储完整坐标信息

import { create } from 'zustand';
import type { Route, RouteWaypoint } from '../types/route';

export type TravelMode = 'driving' | 'walking' | 'riding' | 'transit';

export interface RouteResult {
  polyline: string;   // JSON string of [lng, lat][]
  distance: number;   // meters
  duration: number;   // seconds
}

interface RouteStore {
  // 已保存路线
  routes: Route[];
  selectedRoute: Route | null;

  // 路线编辑状态
  routeMode: boolean;
  routeWaypoints: RouteWaypoint[];
  travelMode: TravelMode;
  routeResult: RouteResult | null;
  isPlanning: boolean;

  // CRUD — 已保存路线
  setRoutes: (routes: Route[]) => void;
  addRoute: (route: Route) => void;
  updateRoute: (id: string, data: Partial<Route>) => void;
  removeRoute: (id: string) => void;
  selectRoute: (route: Route | null) => void;

  // 路线编辑
  toggleRouteMode: () => void;
  setRouteMode: (mode: boolean) => void;
  addToRoute: (waypoint: RouteWaypoint) => void;
  removeFromRoute: (index: number) => void;
  reorderRoute: (from: number, to: number) => void;
  setTravelMode: (mode: TravelMode) => void;
  setRouteResult: (result: RouteResult | null) => void;
  setIsPlanning: (planning: boolean) => void;
  clearRouteEditing: () => void;
}

export const useRouteStore = create<RouteStore>((set) => ({
  routes: [],
  selectedRoute: null,

  routeMode: false,
  routeWaypoints: [],
  travelMode: 'driving',
  routeResult: null,
  isPlanning: false,

  setRoutes: (routes) => set({ routes }),
  addRoute: (route) => set((state) => ({ routes: [...state.routes, route] })),
  updateRoute: (id, data) => set((state) => ({
    routes: state.routes.map((r) => (r.id === id ? { ...r, ...data } : r)),
  })),
  removeRoute: (id) => set((state) => ({
    routes: state.routes.filter((r) => r.id !== id),
    selectedRoute: state.selectedRoute?.id === id ? null : state.selectedRoute,
  })),
  selectRoute: (route) => set({ selectedRoute: route }),

  // 进入/退出路线模式时清空编辑状态
  toggleRouteMode: () => set((state) => ({
    routeMode: !state.routeMode,
    routeWaypoints: [],
    routeResult: null,
    isPlanning: false,
  })),
  setRouteMode: (mode) => set({
    routeMode: mode,
    routeWaypoints: [],
    routeResult: null,
    isPlanning: false,
  }),

  // 添加途经点（自动分配 order）
  addToRoute: (waypoint) => set((state) => ({
    routeWaypoints: [...state.routeWaypoints, { ...waypoint, order: state.routeWaypoints.length }],
  })),

  // 删除途经点（重新编号 order）
  removeFromRoute: (index) => set((state) => ({
    routeWaypoints: state.routeWaypoints
      .filter((_, i) => i !== index)
      .map((wp, i) => ({ ...wp, order: i })),
  })),

  // 拖拽排序：将 from 位置的项移动到 to 位置
  reorderRoute: (from, to) => set((state) => {
    if (from === to || from < 0 || to < 0 || from >= state.routeWaypoints.length) return state;
    const waypoints = [...state.routeWaypoints];
    const [moved] = waypoints.splice(from, 1);
    waypoints.splice(to, 0, moved);
    return {
      routeWaypoints: waypoints.map((wp, i) => ({ ...wp, order: i })),
    };
  }),

  setTravelMode: (mode) => set({ travelMode: mode }),
  setRouteResult: (result) => set({ routeResult: result }),
  setIsPlanning: (planning) => set({ isPlanning: planning }),

  // 清空路线编辑状态（保留 routeMode）
  clearRouteEditing: () => set({
    routeWaypoints: [],
    routeResult: null,
    isPlanning: false,
  }),
}));
