// 秋米地图 v5.1 — 地图空间状态管理
import { create } from 'zustand';
import type { MapSpace, MapSettings, MapFullData } from '../types/map';
import type { City } from '../types/city';
import type { Category } from '../types/category';
import type { Marker } from '../types/marker';
import type { Route } from '../types/route';
import { MapApi, api } from '../lib/api';

interface MapStore {
  mapId: string | null;
  mapInfo: MapSpace | null;
  cities: City[];
  categories: Category[];
  markers: Marker[];
  routes: Route[];
  loading: boolean;
  error: string | null;
  serverTime: string | null; // 初始加载返回的服务器时间（轮询起点）
  loadMap: (mapId: string) => Promise<void>;
  updateSettings: (settings: Partial<MapSettings>) => Promise<void>;
  applyUpdate: (changes: Partial<MapSpace>) => void;
  /** 从 MapFullData 设置完整状态（内部用） */
  setFullData: (mapId: string, data: MapFullData) => void;
  /** 重置状态（离开地图页时调用） */
  reset: () => void;
}

export const useMapStore = create<MapStore>((set, get) => ({
  mapId: null,
  mapInfo: null,
  cities: [],
  categories: [],
  markers: [],
  routes: [],
  loading: false,
  error: null,
  serverTime: null,

  loadMap: async (mapId: string) => {
    set({ loading: true, error: null, mapId });
    try {
      await MapApi.ensure(mapId);
      const res = await MapApi.getFull(mapId);
      if (res.code === 0 && res.data) {
        set({
          mapId,
          mapInfo: res.data.map,
          cities: res.data.cities,
          categories: res.data.categories,
          markers: res.data.markers,
          routes: res.data.routes,
          serverTime: res.data.server_time,
          loading: false,
          error: null,
        });
      } else {
        set({ loading: false, error: res.message || '加载失败' });
      }
    } catch (err) {
      const msg = (err as Error).message;
      set({ loading: false, error: msg });
    }
  },

  updateSettings: async (settings: Partial<MapSettings>) => {
    const { mapId, mapInfo } = get();
    if (!mapId || !mapInfo) return;
    try {
      // 发送 partial settings 到后端
      await api.patch(`/maps/${mapId}`, { settings });
      // 本地合并
      set({
        mapInfo: {
          ...mapInfo,
          settings: { ...mapInfo.settings, ...settings },
        },
      });
    } catch (err) {
      console.error('更新地图设置失败:', err);
    }
  },

  applyUpdate: (changes: Partial<MapSpace>) => {
    const { mapInfo } = get();
    if (!mapInfo) return;
    set({ mapInfo: { ...mapInfo, ...changes } });
  },

  setFullData: (mapId: string, data: MapFullData) => {
    set({
      mapId,
      mapInfo: data.map,
      cities: data.cities,
      categories: data.categories,
      markers: data.markers,
      routes: data.routes,
      serverTime: data.server_time,
      loading: false,
      error: null,
    });
  },

  reset: () => {
    set({
      mapId: null,
      mapInfo: null,
      cities: [],
      categories: [],
      markers: [],
      routes: [],
      loading: false,
      error: null,
      serverTime: null,
    });
  },
}));
