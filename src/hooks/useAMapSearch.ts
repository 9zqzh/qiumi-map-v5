// 秋米地图 v5.1 — useAMapSearch Hook
// POI 搜索：AutoComplete 输入建议 + PlaceSearch 详情检索 + 临时标记 + InfoWindow (React Portal)
// 规范 §9.2 — 两步搜索架构、中文输入法处理、城市切换重建实例

import { useState, useEffect, useCallback, useRef } from 'react';
import type { City } from '../types/city';

// === 类型定义 ===

export interface SearchResult {
  id: string;
  name: string;
  district: string;
  address: string;
  lat: number;
  lng: number;
  type: string;
}

interface UseAMapSearchOptions {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  mapRef: { current: any | null };
  city: City | null;
  // AMap 是否已加载完毕（由 MapView 传入，解决时序问题：AMap 未加载时 effect 提前返回）
  mapReady?: boolean;
}

interface UseAMapSearchReturn {
  search: (keyword: string) => void;
  directSearch: (keyword: string) => void;
  searchResults: SearchResult[];
  isSearching: boolean;
  selectResult: (result: SearchResult) => void;
  clearSearch: () => void;
  selectedResult: SearchResult | null;
  infoWindowDiv: HTMLDivElement | null;
}

// AMap AutoComplete tip 类型
interface AMapTip {
  id?: string;
  name: string;
  district?: string;
  address?: string;
  type?: string;
  location?: { lat: number; lng: number };
}

// AMap PlaceSearch poi 类型
interface AMapPoi {
  id?: string;
  name: string;
  type?: string;
  address?: string;
  cityname?: string;
  adname?: string;
  location?: { lat: number; lng: number };
}

// === 临时搜索标记 HTML（蓝色图钉 + 半透明，区别于已保存标记）===
function buildSearchMarkerContent(): string {
  return `<div style="opacity:0.85;">
    <div style="width:18px;height:18px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:#5A8EBE;border:2px solid white;box-shadow:0 2px 6px rgba(0,0,0,0.3);"></div>
  </div>`;
}

export function useAMapSearch({ mapRef, city, mapReady }: UseAMapSearchOptions): UseAMapSearchReturn {
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [selectedResult, setSelectedResult] = useState<SearchResult | null>(null);
  const [infoWindowDiv, setInfoWindowDiv] = useState<HTMLDivElement | null>(null);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const autoCompleteRef = useRef<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const placeSearchRef = useRef<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const infoWindowRef = useRef<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const tempMarkerRef = useRef<any>(null);
  const infoWindowDivRef = useRef<HTMLDivElement | null>(null);

  // === 清除搜索：移除临时标记 + 关闭 InfoWindow + 清空结果 ===
  // 定义在城市切换 effect 之前，避免 TDZ 错误
  const clearSearch = useCallback(() => {
    if (tempMarkerRef.current) {
      tempMarkerRef.current.setMap(null);
      tempMarkerRef.current = null;
    }

    if (infoWindowRef.current) {
      infoWindowRef.current.close();
    }

    setSearchResults([]);
    setSelectedResult(null);
    setInfoWindowDiv(null);
  }, []);

  // === 实例生命周期：城市切换 / AMap 就绪时重建 AutoComplete / PlaceSearch 实例 ===
  useEffect(() => {
    // 城市切换时清除搜索状态（临时标记、InfoWindow、搜索结果）
    clearSearch();

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const AMapAny = (window as any).AMap;
    // mapReady 未到时跳过 — AMap 加载完成后 effect 会重新运行（依赖 mapReady）
    if (!AMapAny || !city || !mapReady) return;

    // 销毁旧实例
    autoCompleteRef.current = null;
    placeSearchRef.current = null;

    // 创建绑定新城市的实例（spec §9.2: city + citylimit: true）
    autoCompleteRef.current = new AMapAny.AutoComplete({
      city: city.name,
      citylimit: true,
    });

    placeSearchRef.current = new AMapAny.PlaceSearch({
      city: city.name,
      citylimit: true,
      pageSize: 10,
      pageIndex: 1,
    });

    return () => {
      autoCompleteRef.current = null;
      placeSearchRef.current = null;
    };
  }, [city, clearSearch, mapReady]);

  // === 第一步搜索：AutoComplete 输入建议 ===
  const search = useCallback((keyword: string) => {
    if (!autoCompleteRef.current || keyword.length < 2) {
      setSearchResults([]);
      return;
    }

    setIsSearching(true);
    autoCompleteRef.current.search(keyword, (status: string, result: { tips?: AMapTip[] }) => {
      setIsSearching(false);
      if (status !== 'complete' || !result.tips) {
        setSearchResults([]);
        return;
      }

      const results: SearchResult[] = result.tips
        .filter((tip) => tip.location)
        .slice(0, 10)
        .map((tip) => ({
          id: String(tip.id || tip.name),
          name: tip.name,
          district: tip.district || '',
          address: tip.address || tip.district || '',
          lat: tip.location!.lat,
          lng: tip.location!.lng,
          type: tip.type || '',
        }));

      setSearchResults(results);
    });
  }, []);

  // === 实时搜索模式：直接调用 PlaceSearch（按回车时不选候选项）===
  const directSearch = useCallback((keyword: string) => {
    if (!placeSearchRef.current || keyword.length < 1) return;

    setIsSearching(true);
    placeSearchRef.current.search(keyword, (status: string, result: { pois?: AMapPoi[] }) => {
      setIsSearching(false);
      if (status !== 'complete' || !result.pois) {
        setSearchResults([]);
        return;
      }

      const results: SearchResult[] = result.pois
        .filter((poi) => poi.location)
        .slice(0, 10)
        .map((poi) => ({
          id: String(poi.id || poi.name),
          name: poi.name,
          district: poi.cityname || poi.adname || '',
          address: poi.address || '',
          lat: poi.location!.lat,
          lng: poi.location!.lng,
          type: poi.type || '',
        }));

      setSearchResults(results);
    });
  }, []);

  // === 第二步：选中候选 → PlaceSearch 详情 + flyTo + 临时标记 + InfoWindow ===
  // 规范 §9.2：用户从候选列表中选择一项后，调用 AMap.PlaceSearch 获取精确 POI 信息
  const selectResult = useCallback((result: SearchResult) => {
    const map = mapRef.current;
    if (!map) return;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const AMapAny = (window as any).AMap;
    if (!AMapAny) return;

    // 清除上一个临时标记
    if (tempMarkerRef.current) {
      tempMarkerRef.current.setMap(null);
      tempMarkerRef.current = null;
    }

    // 渲染临时标记 + InfoWindow 的内部函数
    const renderOnMap = (poi: SearchResult) => {
      // 地图飞至坐标，缩放至 16 级（spec §9.2）
      map.setZoomAndCenter(16, [poi.lng, poi.lat]);

      // 创建临时搜索标记（蓝色图钉 + 半透明，spec §9.2）
      const tempMarker = new AMapAny.Marker({
        position: [poi.lng, poi.lat],
        content: buildSearchMarkerContent(),
        offset: new AMapAny.Pixel(-9, -18),
        draggable: false,
      });
      tempMarker.setMap(map);
      tempMarkerRef.current = tempMarker;

      // 创建 InfoWindow（isCustom: true，使用 DOM 节点作为内容，支持 React Portal）
      if (!infoWindowDivRef.current) {
        infoWindowDivRef.current = document.createElement('div');
      }

      if (!infoWindowRef.current) {
        infoWindowRef.current = new AMapAny.InfoWindow({
          isCustom: true,
          content: infoWindowDivRef.current,
          offset: new AMapAny.Pixel(0, -32),
        });
      }

      infoWindowRef.current.open(map, [poi.lng, poi.lat]);

      // 触发 re-render，让 MapPage 通过 createPortal 渲染 InfoWindow 内容
      setSelectedResult(poi);
      setInfoWindowDiv(infoWindowDivRef.current);
      setIsSearching(false);
    };

    // 调用 PlaceSearch 获取精确 POI 信息（spec §9.2 两步搜索）
    setIsSearching(true);
    if (placeSearchRef.current) {
      placeSearchRef.current.search(result.name, (status: string, searchResult: { pois?: AMapPoi[] }) => {
        if (status === 'complete' && searchResult.pois && searchResult.pois.length > 0) {
          const poi = searchResult.pois[0];
          if (poi.location) {
            // 使用 PlaceSearch 的精确数据
            renderOnMap({
              id: String(poi.id || poi.name),
              name: poi.name,
              district: poi.cityname || poi.adname || result.district,
              address: poi.address || result.address,
              lat: poi.location.lat,
              lng: poi.location.lng,
              type: poi.type || result.type,
            });
            return;
          }
        }
        // PlaceSearch 失败或无结果 — 降级使用 AutoComplete 数据
        renderOnMap(result);
      });
    } else {
      // 无 PlaceSearch 实例 — 降级使用 AutoComplete 数据
      renderOnMap(result);
    }
  }, [mapRef]);

  // === 组件卸载时清理所有资源 ===
  useEffect(() => {
    return () => {
      if (tempMarkerRef.current) {
        tempMarkerRef.current.setMap(null);
        tempMarkerRef.current = null;
      }
      if (infoWindowRef.current) {
        infoWindowRef.current.close();
        infoWindowRef.current = null;
      }
      infoWindowDivRef.current = null;
      autoCompleteRef.current = null;
      placeSearchRef.current = null;
    };
  }, []);

  return {
    search,
    directSearch,
    searchResults,
    isSearching,
    selectResult,
    clearSearch,
    selectedResult,
    infoWindowDiv,
  };
}
