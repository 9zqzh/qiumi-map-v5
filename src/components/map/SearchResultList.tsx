// 秋米地图 v5.1 — SearchResultList 搜索结果下拉列表
// 规范 §9.2 — React 完全控制渲染，每项含名称/地址/类型标签，最多 10 条，悬停高亮

import { useState } from 'react';
import type { SearchResult } from '../../hooks/useAMapSearch';

interface SearchResultListProps {
  results: SearchResult[];
  onSelectResult: (result: SearchResult) => void;
}

export function SearchResultList({ results, onSelectResult }: SearchResultListProps) {
  const [highlightedIndex, setHighlightedIndex] = useState<number | null>(null);

  return (
    <div
      className="absolute top-full mt-1 left-0 right-0 glass rounded-lg shadow-float overflow-hidden z-20 max-h-[400px] overflow-y-auto custom-scrollbar"
      // 阻止点击冒泡，防止触发地图点击
      onClick={(e) => e.stopPropagation()}
    >
      {results.slice(0, 10).map((result, index) => (
        <div
          key={`${result.id}-${index}`}
          className={`px-3 py-2 cursor-pointer transition-colors border-b border-wheat/30 last:border-b-0 ${
            highlightedIndex === index
              ? 'bg-primary-light/30'
              : 'hover:bg-bg/50'
          }`}
          onClick={() => onSelectResult(result)}
          onMouseEnter={() => setHighlightedIndex(index)}
          onMouseLeave={() => setHighlightedIndex(null)}
        >
          <div className="flex items-start gap-1.5">
            <span className="text-sm shrink-0 mt-0.5">📍</span>
            <div className="min-w-0 flex-1">
              <p className="font-body text-sm font-bold text-text truncate">
                {result.name}
              </p>
              {result.address && (
                <p className="text-xs text-text-muted truncate mt-0.5">
                  {result.address}
                </p>
              )}
              {result.type && (
                <span className="inline-block text-[10px] bg-wheat/50 text-text-secondary px-1.5 py-0.5 rounded mt-1">
                  {result.type}
                </span>
              )}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
