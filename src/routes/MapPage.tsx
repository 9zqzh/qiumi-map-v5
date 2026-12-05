// 秋米地图 v5.1 — 地图编辑页（Phase 3：地图核心与标记管理）
import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { DEFAULT_MAP_ID } from '../lib/config';
import { useMapStore } from '../stores/useMapStore';
import { useCityStore } from '../stores/useCityStore';
import { useMarkerStore } from '../stores/useMarkerStore';
import { useAMapSearch } from '../hooks/useAMapSearch';
import type { SearchResult } from '../hooks/useAMapSearch';
import { MapView } from '../components/map/MapView';
import { SidePanel } from '../components/map/SidePanel';
import { MarkerDrawer } from '../components/map/MarkerDrawer';
import { CategoryModal } from '../components/map/CategoryModal';
import { SearchBar } from '../components/map/SearchBar';
import { CityGrid } from '../components/city/CityGrid';
import { AddCityModal } from '../components/city/AddCityModal';
import { CityApi, MarkerApi, RouteApi } from '../lib/api';
import { showToast } from '../components/common/Toast';
import { SiameseCatLogo } from '../components/common/SiameseCatLogo';
import { genTempId, getOrCreateNickname } from '../lib/id';
import type { City } from '../types/city';
import type { Marker } from '../types/marker';
import type { RouteWaypoint } from '../types/route';
import { useRouteStore } from '../stores/useRouteStore';
import { useAMapRoute } from '../hooks/useAMapRoute';
import { RouteModeButton } from '../components/map/RouteModeButton';
import { RouteInfoBar } from '../components/map/RouteInfoBar';
import { useSync } from '../hooks/useSync';
import { CollaborationBar } from '../components/common/CollaborationBar';
import { useCollabStore } from '../stores/useCollabStore';
import { DataPanel } from '../components/map/DataPanel';
import { useOfflineQueue } from '../hooks/useOfflineQueue';

export default function MapPage() {
  const mapId = DEFAULT_MAP_ID;
  const navigate = useNavigate();

  // === Stores ===
  const { mapInfo, cities, markers: allMarkers, categories: allCategories, routes: allRoutes, loading, error, loadMap, reset } = useMapStore();
  const { currentCity, setCities, selectCity, removeCity } = useCityStore();
  const {
    selectedMarker,
    categoryFilter,
    setMarkers,
    setCategories,
    addMarker,
    updateMarker,
    removeMarker,
    replaceTempId,
    selectMarker,
    setCategoryFilter,
  } = useMarkerStore();

  // === Local state ===
  const [showAddModal, setShowAddModal] = useState(false);
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [sidePanelCollapsed, setSidePanelCollapsed] = useState(false);
  const [mapReady, setMapReady] = useState(false);
  const flyToRef = useRef<((lat: number, lng: number, zoom?: number) => void) | null>(null);
  const cityLongPressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [nickname, setNickname] = useState(() => getOrCreateNickname());

  // === 搜索 Hook（Phase 4）===
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const mapRef = useRef<any | null>(null);
  const {
    search, directSearch, searchResults, isSearching,
    selectResult, clearSearch, selectedResult, infoWindowDiv,
  } = useAMapSearch({ mapRef, city: currentCity, mapReady });

  // === Route Store & Hook (Phase 5) ===
  const {
    routeMode,
    routeResult,
    isPlanning: isRoutePlanning,
    toggleRouteMode,
    addToRoute,
    clearRouteEditing,
    setRouteResult,
    setIsPlanning,
    addRoute: addRouteToStore,
    setRoutes: setSavedRoutes,
  } = useRouteStore();
  const { planRoute, clearRoute: clearRouteMap } = useAMapRoute({ mapRef, city: currentCity });

  // === 轮询同步 Hook（Phase 6, spec §7.5）===
  useSync(mapId || '', nickname);

  // === 离线操作队列 Hook（Phase 7, spec §9.9）===
  // spec §9.9: 重放完成后执行全量同步（loadMap → GET /full）
  const handleReplayComplete = useCallback(() => {
    if (mapId) loadMap(mapId);
  }, [mapId, loadMap]);
  const { enqueueOperation } = useOfflineQueue(mapId || '', handleReplayComplete);

  // spec §9.6: 防止编辑冲突 — 正在编辑的标记被其他设备修改时提示用户
  const conflictMarkerId = useCollabStore((s) => s.conflictMarkerId);
  const setConflictMarkerId = useCollabStore((s) => s.setConflictMarkerId);
  useEffect(() => {
    if (conflictMarkerId) {
      const confirmed = window.confirm('该地点已在其他设备上被修改，是否刷新？');
      if (confirmed) {
        // 刷新标记数据：从服务器重新加载
        if (mapId) loadMap(mapId);
        // 重新选中该标记以显示最新数据
        const updated = useMarkerStore.getState().markers.find((m) => m.id === conflictMarkerId);
        if (updated) selectMarker(updated);
      }
      setConflictMarkerId(null);
    }
  }, [conflictMarkerId, setConflictMarkerId, mapId, loadMap, selectMarker]);

  // === Effects ===

  // 加载地图数据
  useEffect(() => {
    if (!mapId) return;
    loadMap(mapId);
    return () => { reset(); };
  }, [mapId, loadMap, reset]);

  // 同步 cities 到 useCityStore
  useEffect(() => {
    setCities(cities);
    if (cities.length > 0 && !currentCity) {
      selectCity(cities[0]);
    }
  }, [cities, setCities, currentCity, selectCity]);

  // 同步 markers 到 useMarkerStore
  useEffect(() => {
    setMarkers(allMarkers);
  }, [allMarkers, setMarkers]);

  // 同步 categories 到 useMarkerStore
  useEffect(() => {
    setCategories(allCategories);
  }, [allCategories, setCategories]);

  // 同步 routes 到 useRouteStore (Phase 5)
  useEffect(() => {
    setSavedRoutes(allRoutes);
  }, [allRoutes, setSavedRoutes]);

  // === 城市相关数据 ===
  const cityCategories = useMemo(
    () => allCategories.filter((c) => c.city === currentCity?.name),
    [allCategories, currentCity],
  );

  const cityMarkers = useMemo(
    () => allMarkers.filter((m) => m.city === currentCity?.name),
    [allMarkers, currentCity],
  );

  // 当前城市的已保存路线（spec §9.5: 同时显示多条路线）
  const cityRoutes = useMemo(
    () => allRoutes.filter((r) => r.city === currentCity?.name),
    [allRoutes, currentCity],
  );

  const filteredCityMarkers = useMemo(
    () => cityMarkers.filter((m) => !categoryFilter || m.category === categoryFilter),
    [cityMarkers, categoryFilter],
  );

  // === Handlers ===

  const handleSelectCity = useCallback((city: City) => {
    selectCity(city);
    setCategoryFilter(null);
    // 城市切换时清除路线编辑状态和地图渲染
    if (routeMode) {
      clearRouteMap();
      clearRouteEditing();
    }
  }, [selectCity, setCategoryFilter, routeMode, clearRouteMap, clearRouteEditing]);

  const handleAddCity = useCallback(() => {
    setShowAddModal(true);
  }, []);

  const handleCityAdded = useCallback(() => {
    if (!mapId) return;
    loadMap(mapId);
  }, [mapId, loadMap]);

  const handleDeleteCity = useCallback(async (cityName: string) => {
    if (!mapId) return;
    // spec §9.9: 离线时入队
    if (!navigator.onLine) {
      removeCity(cityName);
      await enqueueOperation('delete', 'city', { entityId: cityName });
      showToast('离线已保存，恢复网络后自动同步');
      return;
    }
    try {
      const res = await CityApi.remove(mapId, cityName);
      if (res.code === 0) {
        showToast('城市已删除（标记和路线已保留）');
        removeCity(cityName);
      } else {
        showToast(res.message || '删除失败');
      }
    } catch (err) {
      showToast('网络错误，删除失败');
      console.error('删除城市失败:', err);
    }
  }, [mapId, removeCity, enqueueOperation]);

  // 地图点击 → 路线模式：添加临时途经点 / 正常模式：创建临时标记
  const handleMapClick = useCallback((lat: number, lng: number) => {
    if (!currentCity || !mapId) return;
    // 清除搜索临时标记和 InfoWindow
    clearSearch();

    // 路线模式：添加临时途经点（spec §9.5）
    if (routeMode) {
      addToRoute({ lat, lng, name: '途经点', order: 0 });
      return;
    }

    const tempId = genTempId();
    const now = new Date().toISOString();
    const tempMarker: Marker = {
      id: tempId,
      map_id: mapId,
      city: currentCity.name,
      name: '',
      category: cityCategories[0]?.id || 'uncategorized',
      address: '',
      notes: '',
      lat,
      lng,
      style: {
        text_color: '#2C2416',
        font_size: 14,
        font_bold: false,
        stroke_width: 2,
        icon_type: 'pin',
      },
      rating: 0,
      tags: [],
      created_by: nickname,
      updated_by: nickname,
      created_at: now,
      updated_at: now,
    };
    addMarker(tempMarker);
    selectMarker(tempMarker);
  }, [currentCity, mapId, cityCategories, nickname, addMarker, selectMarker, clearSearch, routeMode, addToRoute]);

  // 标记点击 → 路线模式：添加为途经点 / 正常模式：打开编辑抽屉
  const handleMarkerClick = useCallback((marker: Marker) => {
    // 路线模式：添加标记为途经点（spec §9.5）
    if (routeMode) {
      addToRoute({ lat: marker.lat, lng: marker.lng, name: marker.name, order: 0 });
      return;
    }
    selectMarker(marker);
  }, [selectMarker, routeMode, addToRoute]);

  // 侧边栏标记点击 → 飞到标记 + 打开抽屉
  const handleMarkerClickFromList = useCallback((marker: Marker) => {
    if (flyToRef.current) {
      flyToRef.current(marker.lat, marker.lng, 16);
    }
    selectMarker(marker);
  }, [selectMarker]);

  // 搜索结果 → 添加为标记（spec §9.2: 从搜索结果创建标记，预填名称和地址）
  const handleAddMarkerFromSearch = useCallback((result: SearchResult) => {
    if (!currentCity || !mapId) return;

    // 清除搜索临时标记和 InfoWindow
    clearSearch();

    // 创建临时标记，预填搜索结果的名称、地址、坐标
    const tempId = genTempId();
    const now = new Date().toISOString();
    const tempMarker: Marker = {
      id: tempId,
      map_id: mapId,
      city: currentCity.name,
      name: result.name,
      category: cityCategories[0]?.id || 'uncategorized',
      address: result.address,
      notes: '',
      lat: result.lat,
      lng: result.lng,
      style: {
        text_color: '#2C2416',
        font_size: 14,
        font_bold: false,
        stroke_width: 2,
        icon_type: 'pin',
      },
      rating: 0,
      tags: [],
      created_by: nickname,
      updated_by: nickname,
      created_at: now,
      updated_at: now,
    };
    addMarker(tempMarker);
    selectMarker(tempMarker);
  }, [currentCity, mapId, cityCategories, nickname, addMarker, selectMarker, clearSearch]);

  // 标记拖拽结束 → 乐观更新坐标 + API
  const handleMarkerDragEnd = useCallback(async (markerId: string, lat: number, lng: number) => {
    updateMarker(markerId, { lat, lng });
    if (markerId.startsWith('temp_')) return;
    // spec §9.9: 离线时入队
    if (!navigator.onLine) {
      await enqueueOperation('move', 'marker', {
        entityId: markerId,
        body: { lat, lng, updated_by: nickname },
      });
      return;
    }
    try {
      await MarkerApi.move(mapId || '', markerId, lat, lng, nickname);
    } catch (err) {
      showToast('位置更新失败');
      if (mapId) loadMap(mapId);
      console.error('标记拖拽保存失败:', err);
    }
  }, [mapId, nickname, updateMarker, loadMap, enqueueOperation]);

  // 保存标记（新建或更新）
  const handleSaveMarker = useCallback(async (marker: Marker) => {
    if (!mapId) return;

    if (marker.id.startsWith('temp_')) {
      // 新建标记
      // spec §9.9: 离线时入队，保留乐观更新
      if (!navigator.onLine) {
        await enqueueOperation('create', 'marker', {
          body: {
            city: marker.city, name: marker.name, category: marker.category,
            address: marker.address, notes: marker.notes,
            lat: marker.lat, lng: marker.lng, style: marker.style,
            rating: marker.rating, tags: marker.tags, created_by: nickname,
          },
        });
        showToast('离线已保存，恢复网络后自动同步');
        return;
      }
      try {
        const res = await MarkerApi.create(mapId, {
          city: marker.city,
          name: marker.name,
          category: marker.category,
          address: marker.address,
          notes: marker.notes,
          lat: marker.lat,
          lng: marker.lng,
          style: marker.style,
          rating: marker.rating,
          tags: marker.tags,
          created_by: nickname,
        });
        if (res.code === 0 && res.data) {
          replaceTempId(marker.id, res.data);
          showToast('标记已保存');
        } else {
          removeMarker(marker.id);
          selectMarker(null);
          showToast(res.message || '保存失败');
        }
      } catch (err) {
        removeMarker(marker.id);
        selectMarker(null);
        showToast('网络错误，保存失败');
        console.error('创建标记失败:', err);
      }
    } else {
      // 更新已有标记 — 乐观更新
      const oldMarker = allMarkers.find((m) => m.id === marker.id);
      updateMarker(marker.id, marker);
      selectMarker(marker);
      // spec §9.9: 离线时入队，保留乐观更新
      if (!navigator.onLine) {
        await enqueueOperation('update', 'marker', {
          entityId: marker.id,
          body: {
            name: marker.name, category: marker.category,
            address: marker.address, notes: marker.notes,
            lat: marker.lat, lng: marker.lng, style: marker.style,
            rating: marker.rating, tags: marker.tags, updated_by: nickname,
          },
        });
        showToast('离线已保存，恢复网络后自动同步');
        return;
      }
      try {
        const res = await MarkerApi.update(mapId, marker.id, {
          name: marker.name,
          category: marker.category,
          address: marker.address,
          notes: marker.notes,
          lat: marker.lat,
          lng: marker.lng,
          style: marker.style,
          rating: marker.rating,
          tags: marker.tags,
          updated_by: nickname,
        });
        if (res.code !== 0) {
          if (oldMarker) { updateMarker(marker.id, oldMarker); selectMarker(oldMarker); }
          showToast(res.message || '保存失败');
        }
      } catch (err) {
        if (oldMarker) { updateMarker(marker.id, oldMarker); selectMarker(oldMarker); }
        showToast('网络错误，保存失败');
        console.error('更新标记失败:', err);
      }
    }
  }, [mapId, nickname, allMarkers, updateMarker, selectMarker, replaceTempId, removeMarker, enqueueOperation]);

  // 删除标记
  const handleDeleteMarker = useCallback(async (markerId: string) => {
    if (markerId.startsWith('temp_')) {
      removeMarker(markerId);
      selectMarker(null);
      return;
    }
    removeMarker(markerId);
    selectMarker(null);
    // spec §9.9: 离线时入队
    if (!navigator.onLine) {
      await enqueueOperation('delete', 'marker', { entityId: markerId });
      showToast('离线已保存，恢复网络后自动同步');
      return;
    }
    try {
      const res = await MarkerApi.remove(mapId || '', markerId);
      if (res.code !== 0) {
        showToast('删除失败');
        if (mapId) loadMap(mapId);
      }
    } catch (err) {
      showToast('网络错误，删除失败');
      if (mapId) loadMap(mapId);
      console.error('删除标记失败:', err);
    }
  }, [mapId, removeMarker, selectMarker, loadMap, enqueueOperation]);

  const handleCategoriesChanged = useCallback(() => {
    if (mapId) loadMap(mapId);
  }, [mapId, loadMap]);

  // === Route handlers (Phase 5) ===

  // 切换路线模式（spec §9.5: 点击⌒按钮 → 进入/退出路线模式）
  const handleToggleRouteMode = useCallback(() => {
    clearRouteMap(); // 清除地图上的路线渲染
    toggleRouteMode();
  }, [toggleRouteMode, clearRouteMap]);

  // 从侧边栏 + 号按钮添加标记到路线（spec §9.5）
  const handleAddMarkerToRoute = useCallback((marker: Marker) => {
    addToRoute({ lat: marker.lat, lng: marker.lng, name: marker.name, order: 0 });
  }, [addToRoute]);

  // 计算路线（spec §9.5: 点击"计算路线" → 调用高德路线规划 API）
  const handlePlanRoute = useCallback(async () => {
    const { routeWaypoints, travelMode } = useRouteStore.getState();
    if (routeWaypoints.length < 2) {
      showToast('至少需要 2 个途经点');
      return;
    }
    setIsPlanning(true);
    try {
      const result = await planRoute(routeWaypoints, travelMode);
      if (result) {
        setRouteResult(result);
      } else {
        showToast('路线规划失败，请检查途经点位置');
      }
    } catch (err) {
      showToast('路线规划失败');
      console.error('路线规划失败:', err);
    } finally {
      setIsPlanning(false);
    }
  }, [planRoute, setRouteResult, setIsPlanning]);

  // 保存路线（spec §9.5: 输入名称 → POST API）
  const handleSaveRoute = useCallback(async (name: string): Promise<boolean> => {
    if (!mapId || !currentCity) return false;
    const { routeWaypoints, travelMode, routeResult } = useRouteStore.getState();
    if (!routeResult) return false;

    // spec §9.9: 离线时入队，添加临时路线到本地
    if (!navigator.onLine) {
      const tempRoute = {
        id: genTempId(),
        map_id: mapId,
        city: currentCity.name,
        name,
        travel_mode: travelMode,
        waypoints: routeWaypoints,
        polyline: routeResult.polyline,
        distance: routeResult.distance,
        duration: routeResult.duration,
        created_by: nickname,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      addRouteToStore(tempRoute);
      await enqueueOperation('create', 'route', {
        body: {
          city: currentCity.name, name, travel_mode: travelMode,
          waypoints: routeWaypoints, polyline: routeResult.polyline,
          distance: routeResult.distance, duration: routeResult.duration,
          created_by: nickname,
        },
      });
      showToast('离线已保存，恢复网络后自动同步');
      clearRouteEditing();
      clearRouteMap();
      return true;
    }

    try {
      const res = await RouteApi.create(mapId, {
        city: currentCity.name,
        name,
        travel_mode: travelMode,
        waypoints: routeWaypoints,
        polyline: routeResult.polyline,
        distance: routeResult.distance,
        duration: routeResult.duration,
        created_by: nickname,
      });
      if (res.code === 0 && res.data) {
        addRouteToStore(res.data);
        showToast('路线已保存');
        clearRouteEditing();
        clearRouteMap();
        return true;
      } else {
        showToast(res.message || '保存失败');
        return false;
      }
    } catch (err) {
      showToast('网络错误，保存失败');
      console.error('保存路线失败:', err);
      return false;
    }
  }, [mapId, currentCity, nickname, addRouteToStore, clearRouteEditing, clearRouteMap, enqueueOperation]);

  // 点击途经点 → 飞至该位置（spec §9.5: 可点击飞至）
  const handleFlyToWaypoint = useCallback((wp: RouteWaypoint) => {
    if (flyToRef.current) {
      flyToRef.current(wp.lat, wp.lng, 16);
    }
  }, []);

  // === 渲染 ===

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-dvh bg-bg">
        <div className="animate-gentle-pulse mb-4">
          <SiameseCatLogo size={48} />
        </div>
        <p className="text-text-secondary text-sm font-body">正在加载地图空间...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center h-dvh bg-bg px-4">
        <div className="text-5xl mb-4">😿</div>
        <h2 className="font-display text-2xl text-text mb-2">地图加载失败</h2>
        <p className="text-text-secondary text-sm mb-6 text-center">{error}</p>
        <button
          className="px-6 py-2 rounded-md bg-primary text-white font-body btn-hover"
          onClick={() => navigate('/')}
        >
          回到首页
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-dvh bg-bg-map overflow-hidden">
      {/* 顶部工具栏 */}
      <div
        className="glass flex items-center justify-between px-4 py-3 shrink-0"
        style={{ borderBottom: '1px solid rgba(232, 213, 183, 0.5)' }}
      >
        <div className="flex items-center gap-2 min-w-0">
          <button
            className="text-text-secondary text-sm shrink-0 btn-hover"
            onClick={() => navigate('/')}
          >
            ← 首页
          </button>
          <span className="text-wheat mx-1">|</span>
          <h1 className="font-display text-base text-text truncate">
            {mapInfo?.name || '未命名地图'}
          </h1>
        </div>
        <span className="text-text-muted text-xs font-mono shrink-0">
          ID: {mapId}
        </span>
      </div>

      {/* 城市胶囊栏 */}
      <div
        className="glass flex items-center gap-2 px-4 py-2 shrink-0 overflow-x-auto custom-scrollbar momentum-scroll"
        style={{ borderBottom: '1px solid rgba(232, 213, 183, 0.5)' }}
      >
        {cities.map((city) => (
          <div
            key={city.name}
            className={`group relative px-4 py-1.5 rounded-full text-sm font-body whitespace-nowrap transition-all shrink-0 cursor-pointer ${
              currentCity?.name === city.name
                ? 'bg-primary text-white shadow-card'
                : 'bg-bg-card/70 text-text-secondary border border-wheat'
            }`}
            onClick={() => handleSelectCity(city)}
            onTouchStart={() => {
              if (cityLongPressTimer.current) clearTimeout(cityLongPressTimer.current);
              cityLongPressTimer.current = setTimeout(() => {
                if (window.confirm(`确定删除城市"${city.name}"吗？\n（标记和路线将保留）`)) {
                  handleDeleteCity(city.name);
                }
              }, 500);
            }}
            onTouchEnd={() => {
              if (cityLongPressTimer.current) {
                clearTimeout(cityLongPressTimer.current);
                cityLongPressTimer.current = null;
              }
            }}
            onTouchMove={() => {
              if (cityLongPressTimer.current) {
                clearTimeout(cityLongPressTimer.current);
                cityLongPressTimer.current = null;
              }
            }}
          >
            {city.cover_emoji} {city.name}
            {/* 桌面端 hover 显示删除按钮 */}
            <button
              className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-error text-white text-[10px] flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity z-10"
              onClick={(e) => {
                e.stopPropagation();
                if (window.confirm(`确定删除城市"${city.name}"吗？\n（标记和路线将保留）`)) {
                  handleDeleteCity(city.name);
                }
              }}
              title="删除城市"
            >
              ✕
            </button>
          </div>
        ))}
        <button
          className="border-dashed-add px-4 py-1.5 rounded-full text-sm font-body text-text-muted whitespace-nowrap shrink-0"
          onClick={handleAddCity}
        >
          + 添加城市
        </button>
      </div>

      {/* 主内容区 */}
      {currentCity ? (
        <div className="flex-1 flex relative overflow-hidden">
          {/* 侧边面板 */}
          <SidePanel
            markers={filteredCityMarkers}
            categories={cityCategories}
            categoryFilter={categoryFilter}
            selectedMarkerId={selectedMarker?.id || null}
            onCategoryFilter={setCategoryFilter}
            onMarkerClick={handleMarkerClickFromList}
            onManageCategories={() => setShowCategoryModal(true)}
            collapsed={sidePanelCollapsed}
            onToggleCollapse={() => setSidePanelCollapsed(!sidePanelCollapsed)}
            routeMode={routeMode}
            onAddToRoute={handleAddMarkerToRoute}
            onPlanRoute={handlePlanRoute}
            onSaveRoute={handleSaveRoute}
            onFlyToWaypoint={handleFlyToWaypoint}
            onExitRouteMode={handleToggleRouteMode}
          />

          {/* 地图区域 */}
          <div className="flex-1 relative">
            <MapView
              city={currentCity}
              markers={cityMarkers}
              categories={cityCategories}
              onMapClick={handleMapClick}
              onMarkerClick={handleMarkerClick}
              onMarkerDragEnd={handleMarkerDragEnd}
              flyToRef={flyToRef}
              mapRef={mapRef}
              savedRoutes={cityRoutes}
              selectedMarkerId={selectedMarker?.id || null}
              onMapReady={setMapReady}
            />

            {/* 搜索栏 — 浮动在地图顶部（spec §8.5 浮动工具栏） */}
            <div className="absolute top-3 left-1/2 -translate-x-1/2 z-10">
              <SearchBar
                onSearch={search}
                onDirectSearch={directSearch}
                onClear={clearSearch}
                isSearching={isSearching}
                searchResults={searchResults}
                onSelectResult={selectResult}
              />
            </div>

            {/* 路线模式按钮 — 浮动在地图右上角（spec §9.5: ⌒） */}
            <RouteModeButton active={routeMode} onToggle={handleToggleRouteMode} />

            {/* 数据管理面板 — 浮动在地图左侧（spec §8.5/§9.8: 导入导出+分享码） */}
            <DataPanel mapId={mapId || ''} onDataChanged={handleCityAdded} />

            {/* 路线信息条 — 底部居中（spec §8.5: paper+sage 胶囊形） */}
            {routeResult && !isRoutePlanning && (
              <RouteInfoBar result={routeResult} />
            )}

            {/* 标记编辑抽屉 */}
            {selectedMarker && (
              <MarkerDrawer
                marker={selectedMarker}
                categories={cityCategories}
                onClose={() => selectMarker(null)}
                onSave={handleSaveMarker}
                onDelete={handleDeleteMarker}
              />
            )}
          </div>
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto custom-scrollbar momentum-scroll p-4">
          <CityGrid
            cities={cities}
            currentCity={null}
            onSelectCity={handleSelectCity}
            onAddCity={handleAddCity}
            onDeleteCity={handleDeleteCity}
          />
          {cities.length === 0 && (
            <div className="empty-state mt-8">
              <div className="empty-state-emoji">🌏</div>
              <p className="empty-state-text">还没有城市，点击"添加城市"开始吧</p>
            </div>
          )}
        </div>
      )}

      {/* InfoWindow 内容 — 通过 React Portal 渲染到 AMap InfoWindow DOM 节点（spec §7.5） */}
      {selectedResult && infoWindowDiv && createPortal(
        <div className="glass-card rounded-lg p-3 shadow-float" style={{ minWidth: '200px', maxWidth: '280px' }}>
          <h3 className="font-display text-sm text-text mb-1">{selectedResult.name}</h3>
          {selectedResult.address && (
            <p className="text-xs text-text-muted mb-2">{selectedResult.address}</p>
          )}
          <button
            className="w-full px-3 py-1.5 rounded-md bg-primary text-white text-xs font-body btn-hover"
            onClick={() => handleAddMarkerFromSearch(selectedResult)}
          >
            ✦ 添加为标记
          </button>
        </div>,
        infoWindowDiv
      )}

      {/* 添加城市弹窗 */}
      <AddCityModal
        open={showAddModal}
        onClose={() => setShowAddModal(false)}
        mapId={mapId || ''}
        onAdded={handleCityAdded}
      />

      {/* 分类管理弹窗 */}
      <CategoryModal
        open={showCategoryModal}
        onClose={() => setShowCategoryModal(false)}
        mapId={mapId || ''}
        city={currentCity?.name || ''}
        categories={cityCategories}
        onCategoriesChanged={handleCategoriesChanged}
      />

      {/* 协作状态栏（spec §9.6: 底部，在线用户 + 同步状态 + 昵称修改） */}
      <CollaborationBar
        nickname={nickname}
        onNicknameChange={setNickname}
      />
    </div>
  );
}
