// 秋米地图 v5.1 — 侧边面板组件
// 桌面端左侧固定 320px，移动端底部抽屉
// 包含分类筛选 + 标记列表

import { useRef } from 'react';
import type { Marker } from '../../types/marker';
import type { Category } from '../../types/category';
import type { RouteWaypoint } from '../../types/route';
import { RoutePanel } from '../route/RoutePanel';

interface SidePanelProps {
  markers: Marker[];
  categories: Category[];
  categoryFilter: string | null;
  selectedMarkerId: string | null;
  onCategoryFilter: (categoryId: string | null) => void;
  onMarkerClick: (marker: Marker) => void;
  onManageCategories: () => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  // 路线模式（spec §9.5）
  routeMode: boolean;
  onAddToRoute: (marker: Marker) => void;
  onPlanRoute: () => void;
  onSaveRoute: (name: string) => Promise<boolean>;
  onFlyToWaypoint: (wp: RouteWaypoint) => void;
  onExitRouteMode: () => void;
}

export function SidePanel({
  markers,
  categories,
  categoryFilter,
  selectedMarkerId,
  onCategoryFilter,
  onMarkerClick,
  onManageCategories,
  collapsed,
  onToggleCollapse,
  routeMode,
  onAddToRoute,
  onPlanRoute,
  onSaveRoute,
  onFlyToWaypoint,
  onExitRouteMode,
}: SidePanelProps) {
  // 移动端手势：滑动追踪
  const touchStartY = useRef<number | null>(null);

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartY.current = e.touches[0].clientY;
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (touchStartY.current === null) return;
    const deltaY = e.touches[0].clientY - touchStartY.current;
    // 向下滑动 > 60px → 收起
    if (deltaY > 60) {
      onToggleCollapse();
      touchStartY.current = null;
    }
    // 向上滑动不触发（避免误操作，列表可正常滚动）
  };

  const handleTouchEnd = () => {
    touchStartY.current = null;
  };

  if (collapsed) {
    return (
      <>
        {/* 桌面端：左侧展开按钮 */}
        <button
          className="hidden lg:flex absolute left-2 top-1/2 -translate-y-1/2 z-20
            glass rounded-md w-10 h-10 items-center justify-center text-text-secondary btn-hover"
          onClick={onToggleCollapse}
          title="展开侧边栏"
        >
          →
        </button>
        {/* 移动端：底部浮动按钮 */}
        <button
          className="lg:hidden absolute bottom-4 left-1/2 -translate-x-1/2 z-20
            glass-card rounded-full px-5 py-2.5 flex items-center gap-2 text-text text-sm font-body btn-hover shadow-card safe-area-bottom"
          onClick={onToggleCollapse}
          title="展开标记列表"
        >
          <span className="text-base">📍</span>
          <span>标记列表</span>
          <span className="text-text-muted text-xs">({markers.length})</span>
        </button>
      </>
    );
  }

  return (
    <div
      className="absolute lg:relative z-20 lg:z-10
        bottom-0 left-0 right-0 lg:left-0 lg:top-0 lg:bottom-0
        lg:w-80 glass-card safe-area-bottom flex flex-col"
      style={{
        borderRight: '1px solid rgba(232, 213, 183, 0.5)',
        maxHeight: '60vh',
      }}
    >
      {/* 移动端拖拽手柄 */}
      <div
        className="lg:hidden flex justify-center pt-2 pb-1 shrink-0 cursor-grab"
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      >
        <div className="w-10 h-1 rounded-full bg-wheat/60" />
      </div>

      {/* 头部 */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-wheat shrink-0">
        <h3 className="font-display text-base text-text">
          标记列表 <span className="text-text-muted text-xs">({markers.length})</span>
        </h3>
        <div className="flex items-center gap-2">
          <button
            className="text-xs text-text-secondary px-2 py-1 rounded border border-wheat hover:bg-wheat/20 transition-colors"
            onClick={onManageCategories}
          >
            管理分类
          </button>
          <button
            className="flex w-6 h-6 items-center justify-center rounded hover:bg-wheat/30 text-text-secondary"
            onClick={onToggleCollapse}
            title="收起侧边栏"
          >
            ←
          </button>
        </div>
      </div>

      {/* 路线面板（路线模式时显示，spec §9.5） */}
      {routeMode && (
        <RoutePanel
          onPlanRoute={onPlanRoute}
          onSaveRoute={onSaveRoute}
          onFlyToWaypoint={onFlyToWaypoint}
          onExitRouteMode={onExitRouteMode}
        />
      )}

      {/* 分类筛选（非路线模式时显示） */}
      {!routeMode && categories.length > 0 && (
        <div className="flex flex-wrap gap-1.5 px-4 py-2 border-b border-wheat/50 shrink-0">
          <button
            className={`px-3 py-1 rounded-full text-xs font-body transition-all ${
              !categoryFilter
                ? 'bg-primary text-white'
                : 'bg-bg-card/70 text-text-secondary border border-wheat'
            }`}
            onClick={() => onCategoryFilter(null)}
          >
            全部
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              className={`px-3 py-1 rounded-full text-xs font-body transition-all ${
                categoryFilter === cat.id
                  ? 'bg-primary text-white'
                  : 'bg-bg-card/70 text-text-secondary border border-wheat'
              }`}
              onClick={() => onCategoryFilter(cat.id)}
            >
              {cat.emoji} {cat.name}
            </button>
          ))}
        </div>
      )}

      {/* 标记列表 */}
      <div className="flex-1 overflow-y-auto custom-scrollbar momentum-scroll">
        {markers.length === 0 ? (
          <div className="empty-state p-8">
            <div className="empty-state-emoji">📍</div>
            <p className="empty-state-text">
              {categoryFilter ? '该分类下暂无标记' : '点击地图添加标记'}
            </p>
          </div>
        ) : (
          markers.map((marker) => {
            const cat = categories.find((c) => c.id === marker.category);
            const isSelected = selectedMarkerId === marker.id;

            return (
              <div
                key={marker.id}
                className={`px-4 py-3 cursor-pointer transition-colors border-b border-wheat/30 ${
                  isSelected ? 'bg-primary/10' : 'hover:bg-wheat/15'
                }`}
                onClick={() => onMarkerClick(marker)}
              >
                <div className="flex items-start gap-2">
                  <span className="text-lg shrink-0">{cat?.emoji || '📍'}</span>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1">
                      <span className="font-body text-sm font-bold text-text truncate">
                        {marker.name}
                      </span>
                      {marker.rating > 0 && (
                        <span className="text-xs text-warning shrink-0">
                          {'★'.repeat(marker.rating)}
                        </span>
                      )}
                    </div>
                    {marker.address && (
                      <div className="text-xs text-text-muted truncate mt-0.5">
                        {marker.address}
                      </div>
                    )}
                    {marker.tags.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-1">
                        {marker.tags.slice(0, 3).map((tag, i) => (
                          <span
                            key={i}
                            className="text-xs px-1.5 py-0.5 rounded bg-wheat/30 text-text-secondary"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                  {/* 路线模式：+ 号按钮添加到路线（spec §9.5） */}
                  {routeMode && (
                    <button
                      className="shrink-0 w-6 h-6 rounded-full bg-sage/20 border border-sage text-sage flex items-center justify-center text-sm hover:bg-sage hover:text-white transition-all"
                      onClick={(e) => {
                        e.stopPropagation();
                        onAddToRoute(marker);
                      }}
                      title="添加到路线"
                    >
                      +
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
