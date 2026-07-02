// 秋米地图 v5.1 — 城市网格组件
import type { City } from '../../types/city';
import { CityCard } from './CityCard';

interface CityGridProps {
  cities: City[];
  currentCity: City | null;
  onSelectCity: (city: City) => void;
  onAddCity: () => void;
  onDeleteCity: (cityName: string) => void;
}

export function CityGrid({ cities, currentCity, onSelectCity, onAddCity, onDeleteCity }: CityGridProps) {
  return (
    <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-3 p-4">
      {cities.map((city) => (
        <CityCard
          key={city.name}
          city={city}
          active={currentCity?.name === city.name}
          onSelect={onSelectCity}
          onDelete={onDeleteCity}
        />
      ))}

      {/* 添加城市卡片 */}
      <div
        className="border-dashed-add rounded-md p-4 flex flex-col items-center justify-center cursor-pointer min-h-[100px] btn-hover"
        onClick={onAddCity}
      >
        <div className="text-3xl mb-1 opacity-50">➕</div>
        <div className="text-text-muted text-xs font-body">添加城市</div>
      </div>
    </div>
  );
}
