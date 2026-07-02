// 秋米地图 v5.1 — 城市卡片组件
import { useState, useRef, useCallback } from 'react';
import type { City } from '../../types/city';

interface CityCardProps {
  city: City;
  active: boolean;
  onSelect: (city: City) => void;
  onDelete: (cityName: string) => void;
}

export function CityCard({ city, active, onSelect, onDelete }: CityCardProps) {
  const [showDelete, setShowDelete] = useState(false);
  const longPressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleMouseDown = useCallback(() => {
    longPressTimer.current = setTimeout(() => {
      setShowDelete(true);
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
    setShowDelete(false);
  }, [handleMouseUp]);

  const handleClick = useCallback(() => {
    if (showDelete) {
      setShowDelete(false);
      return;
    }
    onSelect(city);
  }, [showDelete, city, onSelect]);

  const handleDelete = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    onDelete(city.name);
  }, [city.name, onDelete]);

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
      onClick={handleClick}
    >
      {/* 删除按钮 */}
      <button
        className={`absolute top-1 right-1 w-6 h-6 flex items-center justify-center rounded-full bg-error text-white text-xs transition-opacity ${showDelete ? 'opacity-100' : 'opacity-0'}`}
        onClick={handleDelete}
        title="删除城市"
      >
        ✕
      </button>

      <div className="text-3xl mb-2 text-center">{city.cover_emoji || '🏙️'}</div>
      <div className="font-display text-base text-text text-center truncate">{city.name}</div>
    </div>
  );
}
