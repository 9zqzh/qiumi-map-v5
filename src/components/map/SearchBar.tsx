// 秋米地图 v5.1 — SearchBar 搜索输入组件
// 规范 §9.2 — 输入框 + 300ms 防抖 + 中文输入法处理 + 来源标签 + 焦点行为

import { useState, useEffect, useRef } from 'react';
import { useDebounce } from '../../hooks/useDebounce';
import { SearchResultList } from './SearchResultList';
import type { SearchResult } from '../../hooks/useAMapSearch';

interface SearchBarProps {
  onSearch: (keyword: string) => void;
  onDirectSearch: (keyword: string) => void;
  onClear: () => void;
  isSearching: boolean;
  searchResults: SearchResult[];
  onSelectResult: (result: SearchResult) => void;
}

export function SearchBar({
  onSearch,
  onDirectSearch,
  onClear,
  isSearching,
  searchResults,
  onSelectResult,
}: SearchBarProps) {
  const [keyword, setKeyword] = useState('');
  const [isComposing, setIsComposing] = useState(false);
  const [showResults, setShowResults] = useState(false);
  const [sourceLabelOpacity, setSourceLabelOpacity] = useState(0);

  const inputRef = useRef<HTMLInputElement>(null);
  const blurTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sourceLabelTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // 防抖搜索（300ms，spec §9.2）
  const debouncedSearch = useDebounce((kw: string) => {
    onSearch(kw);
  }, 300);

  // 搜索来源标签：结果返回后显示 "来自高德"，3 秒后淡出（spec §9.2）
  useEffect(() => {
    if (searchResults.length > 0 && !isSearching) {
      setSourceLabelOpacity(1);
      if (sourceLabelTimerRef.current) clearTimeout(sourceLabelTimerRef.current);
      sourceLabelTimerRef.current = setTimeout(() => {
        setSourceLabelOpacity(0); // 淡出
      }, 3000);
    } else {
      // 结果为空或正在搜索时立即隐藏（DEV-2 fix）
      setSourceLabelOpacity(0);
      if (sourceLabelTimerRef.current) clearTimeout(sourceLabelTimerRef.current);
    }
    return () => {
      if (sourceLabelTimerRef.current) clearTimeout(sourceLabelTimerRef.current);
    };
  }, [searchResults, isSearching]);

  // === 事件处理 ===

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setKeyword(value);
    if (value.length === 0) {
      debouncedSearch.cancel();
      onClear();
      setShowResults(false);
    } else if (!isComposing && value.length >= 2) {
      // isComposing === false 时才启动防抖计时器（spec §9.2 中文输入法处理）
      debouncedSearch(value);
      setShowResults(true);
    }
  };

  const handleCompositionStart = () => {
    setIsComposing(true);
    debouncedSearch.cancel(); // 取消 pending 防抖，防止输入法组合期间触发搜索
  };

  const handleCompositionEnd = (e: React.CompositionEvent<HTMLInputElement>) => {
    setIsComposing(false);
    const value = e.currentTarget.value;
    if (value.length >= 2) {
      debouncedSearch(value);
      setShowResults(true);
    }
  };

  // Enter → 直接触发 PlaceSearch（实时搜索模式，spec §9.2）
  // Escape → 收起搜索结果（spec §8.8）
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (keyword.length >= 1) {
        onDirectSearch(keyword);
        setShowResults(true);
      }
    } else if (e.key === 'Escape') {
      debouncedSearch.cancel();
      setKeyword('');
      onClear();
      setShowResults(false);
      inputRef.current?.blur();
    }
  };

  // 焦点行为：获得焦点时显示上次结果，失去焦点时延迟收起（spec §9.2）
  const handleFocus = () => {
    if (blurTimerRef.current) {
      clearTimeout(blurTimerRef.current);
      blurTimerRef.current = null;
    }
    if (keyword.length >= 1) {
      setShowResults(true);
    }
  };

  const handleBlur = () => {
    // 200ms 延迟，允许点击结果项
    blurTimerRef.current = setTimeout(() => {
      setShowResults(false);
    }, 200);
  };

  const handleSelectResult = (result: SearchResult) => {
    if (blurTimerRef.current) {
      clearTimeout(blurTimerRef.current);
      blurTimerRef.current = null;
    }
    setShowResults(false);
    onSelectResult(result);
  };

  const handleClear = () => {
    debouncedSearch.cancel();
    setKeyword('');
    onClear();
    setShowResults(false);
    inputRef.current?.focus();
  };

  // 清理
  useEffect(() => {
    return () => {
      if (blurTimerRef.current) clearTimeout(blurTimerRef.current);
      if (sourceLabelTimerRef.current) clearTimeout(sourceLabelTimerRef.current);
    };
  }, []);

  return (
    <div className="relative">
      {/* 搜索框 — 毛玻璃胶囊形（spec §8.5：浮动工具栏） */}
      <div
        className="glass flex items-center gap-2 px-3 py-2 rounded-full shadow-float w-[160px] md:w-[260px]"
      >
        <span className="text-text-muted text-sm shrink-0">🔍</span>
        <input
          ref={inputRef}
          type="text"
          value={keyword}
          onChange={handleChange}
          onCompositionStart={handleCompositionStart}
          onCompositionEnd={handleCompositionEnd}
          onKeyDown={handleKeyDown}
          onFocus={handleFocus}
          onBlur={handleBlur}
          placeholder="搜索地点..."
          className="flex-1 bg-transparent text-sm font-body text-text placeholder:text-text-muted outline-none min-w-0"
        />
        {isSearching && (
          <span className="text-text-muted text-xs animate-gentle-pulse shrink-0">...</span>
        )}
        {keyword && !isSearching && (
          <button
            onClick={handleClear}
            className="text-text-muted text-sm shrink-0 btn-hover"
            aria-label="清除搜索"
          >
            ✕
          </button>
        )}
      </div>

      {/* 搜索来源标签 — sage 背景白字，9px，3 秒淡出（spec §9.2） */}
      <div
        className="absolute -bottom-5 left-2 text-white bg-sage px-1.5 py-0.5 font-body pointer-events-none"
        style={{
          fontSize: '9px',
          borderRadius: '6px',
          opacity: sourceLabelOpacity,
          transition: 'opacity 0.3s ease-out',
        }}
      >
        来自高德
      </div>

      {/* 搜索结果下拉列表 */}
      {showResults && searchResults.length > 0 && (
        <SearchResultList
          results={searchResults}
          onSelectResult={handleSelectResult}
        />
      )}
    </div>
  );
}
