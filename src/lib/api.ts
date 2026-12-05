// 秋米地图 v5.1 — API 请求封装
import type { ApiResponse } from '../types/sync';

const API_BASE = import.meta.env.VITE_API_BASE || '/api';

class ApiClient {
  private base: string;

  constructor(base: string) {
    this.base = base;
  }

  private async request<T>(
    path: string,
    options: RequestInit = {},
  ): Promise<ApiResponse<T>> {
    const url = `${this.base}${path}`;
    const res = await fetch(url, {
      headers: {
        'Content-Type': 'application/json',
        ...options.headers,
      },
      ...options,
    });

    if (!res.ok) {
      const errorBody = await res.json().catch(() => ({}));
      throw new Error(
        (errorBody as ApiResponse<unknown>)?.message ||
        `HTTP ${res.status}: ${res.statusText}`
      );
    }

    return res.json() as Promise<ApiResponse<T>>;
  }

  get<T>(path: string): Promise<ApiResponse<T>> {
    return this.request<T>(path, { method: 'GET' });
  }

  post<T>(path: string, body?: unknown): Promise<ApiResponse<T>> {
    return this.request<T>(path, {
      method: 'POST',
      body: body ? JSON.stringify(body) : undefined,
    });
  }

  patch<T>(path: string, body?: unknown): Promise<ApiResponse<T>> {
    return this.request<T>(path, {
      method: 'PATCH',
      body: body ? JSON.stringify(body) : undefined,
    });
  }

  delete<T>(path: string): Promise<ApiResponse<T>> {
    return this.request<T>(path, { method: 'DELETE' });
  }
}

export const api = new ApiClient(API_BASE);

// Typed API methods
import type { MapSpace, MapFullData } from '../types/map';
import type { City } from '../types/city';
import type { Marker } from '../types/marker';
import type { Category } from '../types/category';
import type { Route } from '../types/route';
import type { ChangesResponse } from '../types/sync';
import type { ExportData } from '../types/offline';

export const MapApi = {
  ensure: (mapId: string) =>
    api.post<{ map_id: string; created: boolean }>(`/maps/${encodeURIComponent(mapId)}/ensure`),

  create: (name: string, description: string = '') =>
    api.post<{ map_id: string; name: string; description: string; created_at: string }>('/maps', { name, description }),

  getFull: (mapId: string) =>
    api.get<MapFullData>(`/maps/${mapId}/full`),

  update: (mapId: string, data: Partial<MapSpace>) =>
    api.patch<MapSpace>(`/maps/${mapId}`, data),
};

export const CityApi = {
  add: (mapId: string, data: Omit<City, 'id' | 'map_id' | 'created_at' | 'updated_at' | 'sort_order'>) =>
    api.post<City>(`/maps/${mapId}/cities`, data),

  remove: (mapId: string, cityName: string) =>
    api.delete<void>(`/maps/${mapId}/cities/${encodeURIComponent(cityName)}`),

  update: (mapId: string, cityName: string, data: Partial<City>) =>
    api.patch<City>(`/maps/${mapId}/cities/${encodeURIComponent(cityName)}`, data),
};

export const MarkerApi = {
  create: (mapId: string, data: Partial<Marker>) =>
    api.post<Marker>(`/maps/${mapId}/markers`, data),

  update: (mapId: string, markerId: string, data: Partial<Marker>) =>
    api.patch<Marker>(`/maps/${mapId}/markers/${markerId}`, data),

  remove: (mapId: string, markerId: string) =>
    api.delete<void>(`/maps/${mapId}/markers/${markerId}`),

  move: (mapId: string, markerId: string, lat: number, lng: number, updatedBy?: string) =>
    api.patch<Marker>(`/maps/${mapId}/markers/${markerId}/move`, { lat, lng, updated_by: updatedBy }),
};

export const CategoryApi = {
  create: (mapId: string, data: Omit<Category, 'id' | 'map_id' | 'created_at' | 'sort_order'>) =>
    api.post<Category>(`/maps/${mapId}/categories`, data),

  update: (mapId: string, categoryId: string, data: Partial<Category>) =>
    api.patch<Category>(`/maps/${mapId}/categories/${categoryId}`, data),

  remove: (mapId: string, categoryId: string) =>
    api.delete<void>(`/maps/${mapId}/categories/${categoryId}`),
};

export const RouteApi = {
  create: (mapId: string, data: Partial<Route>) =>
    api.post<Route>(`/maps/${mapId}/routes`, data),

  update: (mapId: string, routeId: string, data: Partial<Route>) =>
    api.patch<Route>(`/maps/${mapId}/routes/${routeId}`, data),

  remove: (mapId: string, routeId: string) =>
    api.delete<void>(`/maps/${mapId}/routes/${routeId}`),
};

export const SyncApi = {
  getChanges: (mapId: string, since: string, limit: number = 100) =>
    api.get<ChangesResponse>(`/maps/${mapId}/changes?since=${encodeURIComponent(since)}&limit=${limit}`),

  heartbeat: (mapId: string, nickname: string, city: string = '') =>
    api.post<{ server_time: string }>(`/maps/${mapId}/heartbeat`, { nickname, city }),

  export: (mapId: string) =>
    api.get<ExportData>(`/maps/${mapId}/export`),

  import: (mapId: string, data: Partial<ExportData>) =>
    api.post<{ imported: { cities: number; categories: number; markers: number; routes: number } }>(`/maps/${mapId}/import`, data),

  getShareCode: (mapId: string) =>
    api.get<{ code: string }>(`/maps/${mapId}/share-code`),

  importCode: (mapId: string, code: string) =>
    api.post<{ imported: { cities: number; categories: number; markers: number; routes: number } }>(`/maps/${mapId}/import-code`, { code }),
};
