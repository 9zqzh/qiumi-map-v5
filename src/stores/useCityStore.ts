// 秋米地图 v5.1 — 城市列表状态管理 (useCityStore)
// 管理城市列表和当前选中城市

import { create } from 'zustand';
import type { City } from '../types/city';

interface CityStore {
  cities: City[];
  currentCity: City | null;

  setCities: (cities: City[]) => void;
  addCity: (city: City) => void;
  removeCity: (cityName: string) => void;
  updateCity: (cityName: string, changes: Partial<City>) => void;
  selectCity: (city: City | null) => void;
}

export const useCityStore = create<CityStore>((set) => ({
  cities: [],
  currentCity: null,

  setCities: (cities) => set({ cities }),

  addCity: (city) => set((state) => ({ cities: [...state.cities, city] })),

  removeCity: (cityName) =>
    set((state) => ({
      cities: state.cities.filter((c) => c.name !== cityName),
      currentCity:
        state.currentCity?.name === cityName ? null : state.currentCity,
    })),

  updateCity: (cityName, changes) =>
    set((state) => ({
      cities: state.cities.map((c) =>
        c.name === cityName ? { ...c, ...changes } : c,
      ),
      currentCity:
        state.currentCity?.name === cityName
          ? { ...state.currentCity, ...changes }
          : state.currentCity,
    })),

  selectCity: (city) => set({ currentCity: city }),
}));
