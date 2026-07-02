// 秋米地图 v5.1 — RouteInfoBar 底部路线信息条
// 规范 §8.5 — paper 背景，sage 色边框，圆角胶囊形。显示距离和时长。
// 规范 §9.5 — 路线计算完成后，底部居中显示路线信息条

import type { RouteResult } from '../../stores/useRouteStore';

interface RouteInfoBarProps {
  result: RouteResult;
}

function formatDistance(m: number): string {
  return m >= 1000 ? `${(m / 1000).toFixed(1)} 公里` : `${m} 米`;
}

function formatDuration(s: number): string {
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h > 0 ? `${h} 小时 ${m} 分钟` : `${m} 分钟`;
}

export function RouteInfoBar({ result }: RouteInfoBarProps) {
  if (result.distance === 0 && result.duration === 0) return null;

  return (
    <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-10">
      <div
        className="flex items-center gap-3 px-4 py-2 rounded-full shadow-float"
        style={{
          background: 'rgba(252, 247, 237, 0.95)',
          border: '2px solid #7C9A6B',
          backdropFilter: 'blur(8px)',
        }}
      >
        <span className="text-sm font-body text-text">
          📏 {formatDistance(result.distance)}
        </span>
        <span className="text-text-muted">|</span>
        <span className="text-sm font-body text-text">
          ⏱ {formatDuration(result.duration)}
        </span>
      </div>
    </div>
  );
}
