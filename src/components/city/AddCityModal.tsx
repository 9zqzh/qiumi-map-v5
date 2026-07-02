// 秋米地图 v5.1 — 添加城市弹窗（高德 AutoComplete 城市搜索）
import { useState, useRef, useEffect, useCallback } from 'react';
import { Modal } from '../common/Modal';
import { showToast } from '../common/Toast';
import { loadAMap } from '../../lib/amap';
import { debounce } from '../../lib/utils';
import { CityApi } from '../../lib/api';

const EMOJI_OPTIONS = [
  '🏙️', '🏛️', '🌃', '🌺', '🚀', '🐼',
  '🍵', '🏯', '⛰️', '🏖️', '🏝️', '🎨',
];

interface SearchResult {
  name: string;
  district: string;
  lat: number;
  lng: number;
}

interface AMapDistrict {
  name: string;
  level: string;
  adcode: string;
  center: { lng: number; lat: number };
}

interface AMapDistrictSearchResult {
  districtList?: AMapDistrict[];
}

interface AMapDistrictSearchInstance {
  search: (
    keyword: string,
    callback: (status: string, result: AMapDistrictSearchResult) => void,
  ) => void;
}

interface AddCityModalProps {
  open: boolean;
  onClose: () => void;
  mapId: string;
  onAdded: () => void;
}

export function AddCityModal({ open, onClose, mapId, onAdded }: AddCityModalProps) {
  const [keyword, setKeyword] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [selected, setSelected] = useState<SearchResult | null>(null);
  const [emoji, setEmoji] = useState('🏙️');
  const [zoom, setZoom] = useState(11);
  const [adding, setAdding] = useState(false);
  const districtSearchRef = useRef<AMapDistrictSearchInstance | null>(null);

  // 重置状态
  const resetState = useCallback(() => {
    setKeyword('');
    setResults([]);
    setSelected(null);
    setEmoji('🏙️');
    setZoom(11);
    setAdding(false);
  }, []);

  // 关闭弹窗时重置
  useEffect(() => {
    if (!open) resetState();
  }, [open, resetState]);

  // 防抖搜索
  const debouncedSearch = useRef(
    debounce((kw: string) => {
      const ds = districtSearchRef.current;
      if (!ds) return;
      ds.search(kw, (status: string, result: AMapDistrictSearchResult) => {
        if (status !== 'complete' || !result.districtList) {
          setResults([]);
          return;
        }
        // 只返回 city 级别的行政区划（过滤掉 province/district 级别）
        const filtered = result.districtList
          .filter((d) => d.level === 'city' || d.level === 'district')
          .map((d) => ({
            name: d.name,
            district: d.level === 'city' ? '地级市' : '区/县',
            lat: d.center.lat,
            lng: d.center.lng,
          }));
        setResults(filtered);
      });
    }, 300),
  );

  // 初始化 AMap DistrictSearch（行政区划搜索，精确到城市级别）
  useEffect(() => {
    if (!open) return;
    let cancelled = false;

    loadAMap()
      .then((AMapInstance) => {
        if (cancelled || districtSearchRef.current) return;
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const AMapAny = AMapInstance as any;
        districtSearchRef.current = new AMapAny.DistrictSearch({
          level: 'city',
          subdistrict: 1,
          extensions: 'base',
        }) as AMapDistrictSearchInstance;
      })
      .catch((err) => {
        console.error('AMap 加载失败:', err);
        showToast('地图服务加载失败，请检查网络');
      });

    return () => {
      cancelled = true;
    };
  }, [open]);

  const handleKeywordChange = (value: string) => {
    setKeyword(value);
    setSelected(null);
    if (value.trim().length >= 2) {
      debouncedSearch.current(value.trim());
    } else {
      setResults([]);
    }
  };

  const handleSelect = (result: SearchResult) => {
    setSelected(result);
    setKeyword(result.name);
    setResults([]);
  };

  const handleAdd = async () => {
    if (!selected) {
      showToast('请先选择一个城市');
      return;
    }
    if (adding) return;
    setAdding(true);
    try {
      const res = await CityApi.add(mapId, {
        name: selected.name,
        lat: selected.lat,
        lng: selected.lng,
        zoom,
        cover_emoji: emoji,
      });
      if (res.code === 0) {
        showToast('城市添加成功');
        onAdded();
        onClose();
      } else {
        showToast(res.message || '添加失败');
      }
    } catch (err) {
      showToast('网络错误，添加失败');
      console.error('添加城市失败:', err);
    } finally {
      setAdding(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="添加城市" maxWidth="420px">
      <div className="space-y-4">
        {/* 搜索输入框 */}
        <div className="relative">
          <input
            type="text"
            value={keyword}
            onChange={(e) => handleKeywordChange(e.target.value)}
            placeholder="输入城市名（至少2字）"
            className="w-full px-4 py-3 rounded-md border-2 border-wheat bg-bg-card text-text text-sm outline-none focus:border-primary transition-colors"
            autoFocus
          />
          {/* 搜索结果下拉 */}
          {results.length > 0 && (
            <div className="absolute top-full left-0 right-0 mt-1 glass-card rounded-md shadow-float max-h-60 overflow-y-auto custom-scrollbar z-10">
              {results.map((r, i) => (
                <div
                  key={`${r.name}-${i}`}
                  className="px-4 py-3 cursor-pointer hover:bg-wheat/20 transition-colors border-b border-wheat/30 last:border-0"
                  onClick={() => handleSelect(r)}
                >
                  <div className="text-sm font-body text-text">{r.name}</div>
                  {r.district && (
                    <div className="text-xs text-text-muted">{r.district}</div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 已选城市信息 */}
        {selected && (
          <div className="p-3 rounded-md bg-wheat/15 border border-wheat">
            <div className="text-sm font-body text-text">
              已选择: <span className="font-display">{selected.name}</span>
            </div>
            <div className="text-xs text-text-muted mt-1">
              坐标: {selected.lat.toFixed(4)}, {selected.lng.toFixed(4)}
            </div>
          </div>
        )}

        {/* Emoji 选择 */}
        <div>
          <label className="text-xs uppercase text-text-secondary font-body mb-2 block">封面图标</label>
          <div className="flex flex-wrap gap-2">
            {EMOJI_OPTIONS.map((e) => (
              <button
                key={e}
                className={`w-10 h-10 rounded-md flex items-center justify-center text-xl transition-all ${
                  emoji === e
                    ? 'bg-primary/20 border-2 border-primary scale-110'
                    : 'bg-bg-card border-2 border-wheat hover:border-wheat/60'
                }`}
                onClick={() => setEmoji(e)}
              >
                {e}
              </button>
            ))}
          </div>
        </div>

        {/* 缩放级别滑块 */}
        <div>
          <label className="text-xs uppercase text-text-secondary font-body mb-2 block">
            缩放级别: <span className="text-text font-display text-base">{zoom}</span>
          </label>
          <input
            type="range"
            min="8"
            max="18"
            value={zoom}
            onChange={(e) => setZoom(Number(e.target.value))}
            className="w-full accent-primary"
          />
          <div className="flex justify-between text-xs text-text-muted mt-1">
            <span>省级</span>
            <span>街道级</span>
          </div>
        </div>

        {/* 确认按钮 */}
        <button
          className="w-full py-3 rounded-md bg-primary text-white font-display btn-hover shadow-card disabled:opacity-50"
          onClick={handleAdd}
          disabled={!selected || adding}
        >
          {adding ? '添加中...' : '确认添加'}
        </button>
      </div>
    </Modal>
  );
}
