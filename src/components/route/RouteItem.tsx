// 秋米地图 v5.1 — RouteItem 途经点列表项
// 规范 §9.5 — 带序号、名称，可点击飞至、可拖拽排序、可删除

import type { RouteWaypoint } from '../../types/route';

interface RouteItemProps {
  waypoint: RouteWaypoint;
  index: number;
  total: number;
  onFlyTo: (wp: RouteWaypoint) => void;
  onRemove: (index: number) => void;
  onReorder: (from: number, to: number) => void;
}

export function RouteItem({
  waypoint,
  index,
  total,
  onFlyTo,
  onRemove,
  onReorder,
}: RouteItemProps) {
  const isStart = index === 0;
  const isEnd = index === total - 1;

  // 拖拽排序 — 使用 dataTransfer 携带源索引（per-item ref 无法跨组件传递）
  const handleDragStart = (e: React.DragEvent) => {
    e.dataTransfer.setData('text/plain', String(index));
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault(); // 允许 drop
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const from = parseInt(e.dataTransfer.getData('text/plain'), 10);
    if (!isNaN(from) && from !== index) {
      onReorder(from, index);
    }
  };

  // 序号标签
  const label = isStart ? '起' : isEnd ? '终' : String(index);
  const labelColor = isStart
    ? 'bg-[#4CAF50] text-white'
    : isEnd
      ? 'bg-[#F44336] text-white'
      : 'bg-[#FF9800] text-white';

  return (
    <div
      className="flex items-center gap-1.5 px-2 py-1.5 border-b border-wheat/30 last:border-b-0 cursor-grab active:cursor-grabbing hover:bg-wheat/15 transition-colors group"
      draggable
      onDragStart={handleDragStart}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
    >
      {/* 序号标签 */}
      <span
        className={`shrink-0 w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold ${labelColor}`}
      >
        {label}
      </span>

      {/* 名称 — 点击飞至 */}
      <button
        className="flex-1 text-left text-xs font-body text-text truncate min-w-0 hover:text-primary transition-colors"
        onClick={() => onFlyTo(waypoint)}
        title="点击飞至该位置"
      >
        {waypoint.name}
      </button>

      {/* 删除按钮 */}
      <button
        className="shrink-0 text-text-muted text-xs opacity-0 group-hover:opacity-100 transition-opacity hover:text-ember"
        onClick={() => onRemove(index)}
        aria-label="删除途经点"
      >
        ✕
      </button>
    </div>
  );
}
