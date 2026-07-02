// 秋米地图 v5.1 — RoutePanel 路线面板
// 规范 §9.5 — 途经点列表 + 排序 + 保存
// 规范 §8.5 — 面板设计（SidePanel 内集成）

import { useState } from 'react';
import { useRouteStore } from '../../stores/useRouteStore';
import type { TravelMode } from '../../stores/useRouteStore';
import type { RouteWaypoint } from '../../types/route';
import { RouteItem } from './RouteItem';

interface RoutePanelProps {
  onPlanRoute: () => void;
  onSaveRoute: (name: string) => Promise<boolean>;
  onFlyToWaypoint: (wp: RouteWaypoint) => void;
  onExitRouteMode: () => void;
}

const TRAVEL_MODES: { mode: TravelMode; label: string; icon: string }[] = [
  { mode: 'driving', label: '驾车', icon: '🚗' },
  { mode: 'walking', label: '步行', icon: '🚶' },
  { mode: 'riding', label: '骑行', icon: '🚴' },
  { mode: 'transit', label: '公交', icon: '🚌' },
];

function formatDistance(m: number): string {
  if (m === 0) return '—';
  return m >= 1000 ? `${(m / 1000).toFixed(1)} 公里` : `${m} 米`;
}

function formatDuration(s: number): string {
  if (s === 0) return '—';
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h > 0 ? `${h} 时 ${m} 分` : `${m} 分钟`;
}

export function RoutePanel({ onPlanRoute, onSaveRoute, onFlyToWaypoint, onExitRouteMode }: RoutePanelProps) {
  const {
    routeWaypoints,
    travelMode,
    routeResult,
    isPlanning,
    setTravelMode,
    removeFromRoute,
    reorderRoute,
    clearRouteEditing,
  } = useRouteStore();

  const [showSaveInput, setShowSaveInput] = useState(false);
  const [routeName, setRouteName] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const handleSave = async () => {
    if (!routeName.trim() || isSaving) return;
    setIsSaving(true);
    const ok = await onSaveRoute(routeName.trim());
    setIsSaving(false);
    if (ok) {
      setRouteName('');
      setShowSaveInput(false);
    }
  };

  return (
    <div className="flex flex-col border-b border-wheat/50">
      {/* 面板头部 */}
      <div className="flex items-center justify-between px-3 py-2 bg-wheat/15">
        <span className="font-display text-sm text-text">⌒ 路线规划</span>
        <button
          className="text-xs text-text-secondary hover:text-ember transition-colors"
          onClick={onExitRouteMode}
        >
          退出
        </button>
      </div>

      {/* 空状态提示 */}
      {routeWaypoints.length === 0 ? (
        <div className="px-3 py-4 text-center">
          <p className="text-xs text-text-muted italic">
            点击地图添加途经点
          </p>
          <p className="text-xs text-text-muted italic mt-1">
            或点击标记卡片上的 + 号
          </p>
        </div>
      ) : (
        <>
          {/* 途经点列表（spec §9.5: 带序号、可飞至、可拖拽排序、可删除） */}
          <div className="max-h-[200px] overflow-y-auto custom-scrollbar">
            {routeWaypoints.map((wp, i) => (
              <RouteItem
                key={`${wp.lat}-${wp.lng}-${i}`}
                waypoint={wp}
                index={i}
                total={routeWaypoints.length}
                onFlyTo={onFlyToWaypoint}
                onRemove={removeFromRoute}
                onReorder={reorderRoute}
              />
            ))}
          </div>

          {/* 清空按钮 */}
          <div className="px-2 py-1">
            <button
              className="text-[10px] text-text-muted hover:text-ember transition-colors"
              onClick={clearRouteEditing}
            >
              清空途经点
            </button>
          </div>

          {/* 出行方式选择（spec §9.5: 驾车/步行/骑行/公交） */}
          <div className="flex gap-1 px-2 py-1.5">
            {TRAVEL_MODES.map(({ mode, label, icon }) => (
              <button
                key={mode}
                className={`flex-1 px-1 py-1 rounded text-[10px] font-body transition-all ${
                  travelMode === mode
                    ? 'bg-primary text-white'
                    : 'bg-bg-card/70 text-text-secondary border border-wheat hover:bg-wheat/20'
                }`}
                onClick={() => setTravelMode(mode)}
              >
                {icon} {label}
              </button>
            ))}
          </div>

          {/* 计算路线按钮（spec §9.5） */}
          <div className="px-2 py-1.5">
            <button
              className="w-full px-3 py-1.5 rounded-md bg-primary text-white text-xs font-body btn-hover disabled:opacity-50"
              onClick={onPlanRoute}
              disabled={isPlanning || routeWaypoints.length < 2}
            >
              {isPlanning ? '规划中...' : '计算路线'}
            </button>
          </div>

          {/* 路线信息（spec §9.5: 距离和时长） */}
          {routeResult && !isPlanning && (
            <div className="px-3 py-1.5 bg-sage/10 text-xs text-text-secondary flex items-center gap-2">
              <span>📏 {formatDistance(routeResult.distance)}</span>
              <span>⏱ {formatDuration(routeResult.duration)}</span>
            </div>
          )}

          {/* 保存路线（spec §9.5: 输入名称 → POST API） */}
          {routeResult && !isPlanning && !showSaveInput && (
            <div className="px-2 py-1.5">
              <button
                className="w-full px-3 py-1.5 rounded-md border-2 border-dashed border-sage text-sage text-xs font-body hover:bg-sage/10 transition-colors"
                onClick={() => setShowSaveInput(true)}
              >
                ✦ 保存路线
              </button>
            </div>
          )}

          {showSaveInput && (
            <div className="px-2 py-1.5 flex gap-1">
              <input
                type="text"
                value={routeName}
                onChange={(e) => setRouteName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleSave();
                  if (e.key === 'Escape') { setShowSaveInput(false); setRouteName(''); }
                }}
                placeholder="路线名称"
                autoFocus
                className="flex-1 px-2 py-1 text-xs border border-wheat rounded bg-bg/50 outline-none focus:border-primary min-w-0"
              />
              <button
                className="px-2 py-1 rounded bg-primary text-white text-xs btn-hover disabled:opacity-50"
                onClick={handleSave}
                disabled={!routeName.trim() || isSaving}
              >
                {isSaving ? '...' : '确认'}
              </button>
              <button
                className="px-2 py-1 rounded border border-wheat text-xs text-text-secondary hover:bg-wheat/20"
                onClick={() => { setShowSaveInput(false); setRouteName(''); }}
              >
                取消
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
