// 秋米地图 v5.1 — 城市卡片组件
// 删除按钮常显 + 触屏长按支持
import { useState, useRef, useCallback } from 'react';
import type { City } from '../../types/city';

interface CityCardProps {
  city: City;
  active: boolean;
  onSelect: (city: City) => void;
  onDelete: (cityName: string) => void;
}

export function CityCard({ city, active, onSelect, onDelete }: CityCardProps) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const longPressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // 鼠标长按（桌面端备用）
  const handleMouseDown = useCallback(() => {
    longPressTimer.current = setTimeout(() => {
      setConfirmDelete(true);
    }, 600);
  }, []);

  const handleMouseUp = useCallback(() => {
    if (longPressTimer.current) {
      clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }
  }, []);

  const handleMouseLeave = useCallback(() => {
    handleMouseUp();
  }, [handleMouseUp]);

  // 触屏长按（移动端）
  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    // 阻止浏览器默认长按菜单
    e.preventDefault();
    longPressTimer.current = setTimeout(() => {
      setConfirmDelete(true);
    }, 600);
  }, []);

  const handleTouchEnd = useCallback(() => {
    if (longPressTimer.current) {
      clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }
  }, []);

  const handleClick = useCallback(() => {
    if (confirmDelete) {
      setConfirmDelete(false);
      return;
    }
    onSelect(city);
  }, [confirmDelete, city, onSelect]);

  const handleDeleteClick = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    setConfirmDelete(true);
  }, []);

  const handleConfirmDelete = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    onDelete(city.name);
    setConfirmDelete(false);
  }, [city.name, onDelete]);

  const handleCancelDelete = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    setConfirmDelete(false);
  }, []);

  return (
    <div
      className="relative rounded-md p-4 cursor-pointer transition-all duration-normal btn-hover"
      style={{
        backgroundColor: active ? 'rgba(212, 120, 76, 0.12)' : 'rgba(255, 255, 255, 0.7)',
        border: active ? '2px solid #D4784C' : '2px solid #E8D5B7',
      }}
      onMouseDown={handleMouseDown}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseLeave}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={handleTouchEnd}
      onClick={handleClick}
    >
      {/* 删除按钮 — 常显 */}
      <button
        className="absolute top-1 right-1 w-6 h-6 flex items-center justify-center rounded-full bg-error/80 text-white text-xs transition-opacity hover:bg-error"
        onClick={handleDeleteClick}
        title="删除城市"
      >
        ✕
      </button>

      {/* 删除确认弹层 */}
      {confirmDelete && (
        <div className="absolute inset-0 z-10 rounded-md flex flex-col items-center justify-center gap-2 p-2"
          style={{ backgroundColor: 'rgba(255, 255, 255, 0.95)' }}
        >
          <p className="text-xs text-text text-center font-body">删除「{city.name}」？</p>
          <p className="text-[10px] text-text-muted text-center">标记和路线将保留，重新添加城市可恢复</p>
          <div className="flex gap-2">
            <button
              className="px-3 py-1 rounded text-xs bg-error text-white hover:opacity-90"
              onClick={handleConfirmDelete}
            >
              删除
            </button>
            <button
              className="px-3 py-1 rounded text-xs bg-wheat text-text-secondary hover:opacity-90"
              onClick={handleCancelDelete}
            >
              取消
            </button>
          </div>
        </div>
      )}

      <div className="text-3xl mb-2 text-center">{city.cover_emoji || '🏙️'}</div>
      <div className="font-display text-base text-text text-center truncate">{city.name}</div>
    </div>
  );
}
