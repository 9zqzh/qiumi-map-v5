// 秋米地图 v5.1 — 标记与分类状态管理 (useMarkerStore)
// 管理标记列表、分类列表、选中标记、分类筛选

import { create } from 'zustand';
import type { Marker } from '../types/marker';
import type { Category } from '../types/category';

interface MarkerStore {
  markers: Marker[];
  categories: Category[];
  selectedMarker: Marker | null;
  categoryFilter: string | null;

  // Marker methods
  setMarkers: (markers: Marker[]) => void;
  addMarker: (marker: Marker) => void;
  updateMarker: (markerId: string, changes: Partial<Marker>) => void;
  removeMarker: (markerId: string) => void;
  replaceTempId: (tempId: string, realMarker: Marker) => void;
  selectMarker: (marker: Marker | null) => void;

  // Category methods
  setCategories: (categories: Category[]) => void;
  addCategory: (category: Category) => void;
  updateCategory: (categoryId: string, changes: Partial<Category>) => void;
  removeCategory: (categoryId: string) => void;

  // Filter methods
  setCategoryFilter: (filter: string | null) => void;
  getCityMarkers: (city: string) => Marker[];
  getFilteredMarkers: (city: string) => Marker[];
}

export const useMarkerStore = create<MarkerStore>((set, get) => ({
  markers: [],
  categories: [],
  selectedMarker: null,
  categoryFilter: null,

  // === Marker methods ===
  setMarkers: (markers) => set({ markers }),

  addMarker: (marker) =>
    set((state) => ({ markers: [...state.markers, marker] })),

  updateMarker: (markerId, changes) =>
    set((state) => ({
      markers: state.markers.map((m) =>
        m.id === markerId ? { ...m, ...changes } : m,
      ),
      selectedMarker:
        state.selectedMarker?.id === markerId
          ? { ...state.selectedMarker, ...changes }
          : state.selectedMarker,
    })),

  removeMarker: (markerId) =>
    set((state) => ({
      markers: state.markers.filter((m) => m.id !== markerId),
      selectedMarker:
        state.selectedMarker?.id === markerId ? null : state.selectedMarker,
    })),

  replaceTempId: (tempId, realMarker) =>
    set((state) => ({
      markers: state.markers.map((m) =>
        m.id === tempId ? realMarker : m,
      ),
      selectedMarker:
        state.selectedMarker?.id === tempId ? realMarker : state.selectedMarker,
    })),

  selectMarker: (marker) => set({ selectedMarker: marker }),

  // === Category methods ===
  setCategories: (categories) => set({ categories }),

  addCategory: (category) =>
    set((state) => ({ categories: [...state.categories, category] })),

  updateCategory: (categoryId, changes) =>
    set((state) => ({
      categories: state.categories.map((c) =>
        c.id === categoryId ? { ...c, ...changes } : c,
      ),
    })),

  removeCategory: (categoryId) =>
    set((state) => ({
      categories: state.categories.filter((c) => c.id !== categoryId),
      categoryFilter:
        state.categoryFilter === categoryId ? null : state.categoryFilter,
    })),

  // === Filter methods ===
  setCategoryFilter: (filter) => set({ categoryFilter: filter }),

  getCityMarkers: (city) =>
    get().markers.filter((m) => m.city === city),

  getFilteredMarkers: (city) => {
    const { markers, categoryFilter } = get();
    return markers.filter((m) => {
      if (m.city !== city) return false;
      if (categoryFilter && m.category !== categoryFilter) return false;
      return true;
    });
  },
}));
