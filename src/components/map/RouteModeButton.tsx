// 秋米地图 v5.1 — RouteModeButton 浮动路线模式按钮
// 规范 §9.5 — 工具栏点击路线模式按钮(⌒)，激活态 sage 色填充
// 规范 §8.6 — 操作按钮图标 ⌒（路线模式）

interface RouteModeButtonProps {
  active: boolean;
  onToggle: () => void;
}

export function RouteModeButton({ active, onToggle }: RouteModeButtonProps) {
  return (
    <button
      className={`absolute top-3 right-3 z-10 w-10 h-10 rounded-full flex items-center justify-center text-lg shadow-float transition-all btn-hover ${
        active
          ? 'bg-sage text-white'           // 激活态：sage 色填充（spec §9.5）
          : 'glass text-text-secondary'     // 非激活态：毛玻璃
      }`}
      onClick={onToggle}
      title={active ? '退出路线模式' : '进入路线模式'}
      aria-label="路线模式"
    >
      ⌒
    </button>
  );
}
