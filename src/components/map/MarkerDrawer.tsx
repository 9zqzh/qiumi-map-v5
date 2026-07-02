// 秋米地图 v5.1 — 标记编辑抽屉
// 桌面端右侧滑出 420px，移动端底部全宽弹窗

import { useState, useEffect, useCallback, useRef } from 'react';
import type { Marker } from '../../types/marker';
import type { Category } from '../../types/category';
import { showToast } from '../common/Toast';

const COLOR_PRESETS = [
  '#2C2416', '#D4784C', '#CC7540', '#7C9A6B',
  '#7BA8C0', '#E8A838', '#D45252', '#6B9E5A',
  '#8B5E3C', '#D4644A', '#6B8A5F', '#B8A99A',
];

const ICON_TYPES = [
  { value: 'pin', label: '📌' },
  { value: 'star', label: '⭐' },
  { value: 'heart', label: '❤️' },
  { value: 'flag', label: '🚩' },
  { value: 'bookmark', label: '🔖' },
  { value: 'custom', label: '📍' },
];

interface MarkerDrawerProps {
  marker: Marker | null;
  categories: Category[];
  onClose: () => void;
  onSave: (marker: Marker) => Promise<void>;
  onDelete: (markerId: string) => Promise<void>;
}

export function MarkerDrawer({ marker, categories, onClose, onSave, onDelete }: MarkerDrawerProps) {
  const [name, setName] = useState('');
  const [category, setCategory] = useState('');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [iconType, setIconType] = useState('pin');
  const [textColor, setTextColor] = useState('#2C2416');
  const [fontSize, setFontSize] = useState(14);
  const [fontBold, setFontBold] = useState(false);
  const [strokeWidth, setStrokeWidth] = useState(2);
  const [rating, setRating] = useState(0);
  const [tagsInput, setTagsInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // 移动端手势：下滑关闭抽屉
  const touchStartY = useRef<number | null>(null);

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartY.current = e.touches[0].clientY;
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    // 追踪手指移动（可选：此处仅追踪，不做实时位移）
    if (touchStartY.current === null) return;
    const deltaY = e.touches[0].clientY - touchStartY.current;
    if (deltaY > 60) {
      onClose();
      touchStartY.current = null;
    }
  };

  const handleTouchEnd = () => {
    touchStartY.current = null;
  };

  // 当 marker 变化时，重置表单
  useEffect(() => {
    if (!marker) return;
    setName(marker.name);
    setCategory(marker.category);
    setAddress(marker.address);
    setNotes(marker.notes);
    setIconType(marker.style.icon_type);
    setTextColor(marker.style.text_color);
    setFontSize(marker.style.font_size);
    setFontBold(marker.style.font_bold);
    setStrokeWidth(marker.style.stroke_width);
    setRating(marker.rating);
    setTagsInput(marker.tags.join(', '));
    setConfirmDelete(false);
  }, [marker]);

  const handleSave = useCallback(async () => {
    if (!marker) return;
    if (!name.trim()) {
      showToast('标记名称不能为空');
      return;
    }
    if (saving) return;
    setSaving(true);

    // 解析标签（支持中英文逗号和顿号）
    const tags = tagsInput
      .split(/[,，、]/)
      .map((t) => t.trim())
      .filter((t) => t.length > 0);

    const updatedMarker: Marker = {
      ...marker,
      name: name.trim(),
      category,
      address: address.trim(),
      notes: notes.trim(),
      style: {
        text_color: textColor,
        font_size: fontSize,
        font_bold: fontBold,
        stroke_width: strokeWidth,
        icon_type: iconType,
      },
      rating,
      tags,
    };

    try {
      await onSave(updatedMarker);
    } catch (err) {
      showToast('保存失败，请重试');
      console.error('保存标记失败:', err);
    } finally {
      setSaving(false);
    }
  }, [marker, name, category, address, notes, textColor, fontSize, fontBold, strokeWidth, iconType, rating, tagsInput, saving, onSave]);

  const handleDelete = useCallback(async () => {
    if (!marker) return;
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    try {
      await onDelete(marker.id);
    } catch (err) {
      showToast('删除失败，请重试');
      console.error('删除标记失败:', err);
    }
  }, [marker, confirmDelete, onDelete]);

  if (!marker) return null;

  const isNew = marker.id.startsWith('temp_');

  return (
    <>
      {/* 遮罩（移动端） */}
      <div
        className="fixed inset-0 z-40 bg-black/20 lg:hidden"
        onClick={onClose}
      />

      {/* 抽屉本体 */}
      <div
        className="fixed lg:sticky lg:top-0 lg:right-0 z-40 lg:z-30
          bottom-0 left-0 right-0 lg:h-dvh
          glass-card safe-area-bottom
          animate-slide-up lg:animate-slide-right
          flex flex-col"
        style={{
          width: '100%',
          maxWidth: '420px',
          marginLeft: 'auto',
          borderLeft: '3px solid #E8D5B7',
          maxHeight: '75vh',
        }}
      >
        {/* 头部 */}
        <div
          className="flex items-center justify-between px-5 py-3 border-b border-wheat shrink-0"
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
        >
          <h3 className="font-display text-lg text-text">
            {isNew ? '添加标记' : '编辑标记'}
          </h3>
          <button
            className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-wheat/30 transition-colors text-text-secondary"
            onClick={onClose}
          >
            ✕
          </button>
        </div>

        {/* 表单内容 */}
        <div className="flex-1 overflow-y-auto custom-scrollbar momentum-scroll px-5 py-4 space-y-4">
          {/* 名称 */}
          <div>
            <label className="text-xs uppercase text-text-secondary font-body mb-1 block">名称 *</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="输入标记名称"
              className="w-full px-3 py-2 rounded-md border-2 border-wheat bg-bg-card text-text text-sm outline-none focus:border-primary transition-colors"
            />
          </div>

          {/* 分类 */}
          <div>
            <label className="text-xs uppercase text-text-secondary font-body mb-1 block">分类</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-3 py-2 rounded-md border-2 border-wheat bg-bg-card text-text text-sm outline-none focus:border-primary transition-colors"
            >
              <option value="uncategorized">未分类</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.emoji} {cat.name}
                </option>
              ))}
            </select>
          </div>

          {/* 地址 */}
          <div>
            <label className="text-xs uppercase text-text-secondary font-body mb-1 block">地址</label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="输入地址（可选）"
              className="w-full px-3 py-2 rounded-md border-2 border-wheat bg-bg-card text-text text-sm outline-none focus:border-primary transition-colors"
            />
          </div>

          {/* 备注 */}
          <div>
            <label className="text-xs uppercase text-text-secondary font-body mb-1 block">备注</label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="添加备注（可选）"
              rows={3}
              className="w-full px-3 py-2 rounded-md border-2 border-wheat bg-bg-card text-text text-sm outline-none focus:border-primary transition-colors resize-none"
            />
          </div>

          {/* 图标类型 */}
          <div>
            <label className="text-xs uppercase text-text-secondary font-body mb-1 block">图标类型</label>
            <div className="flex flex-wrap gap-2">
              {ICON_TYPES.map((icon) => (
                <button
                  key={icon.value}
                  className={`w-10 h-10 rounded-md flex items-center justify-center text-lg transition-all ${
                    iconType === icon.value
                      ? 'bg-primary/20 border-2 border-primary scale-110'
                      : 'bg-bg-card border-2 border-wheat'
                  }`}
                  onClick={() => setIconType(icon.value)}
                >
                  {icon.label}
                </button>
              ))}
            </div>
          </div>

          {/* 文字颜色 */}
          <div>
            <label className="text-xs uppercase text-text-secondary font-body mb-1 block">文字颜色</label>
            <div className="flex flex-wrap gap-2">
              {COLOR_PRESETS.map((color) => (
                <button
                  key={color}
                  className={`w-8 h-8 rounded-full transition-all ${
                    textColor === color ? 'ring-2 ring-offset-2 ring-primary scale-110' : ''
                  }`}
                  style={{ backgroundColor: color }}
                  onClick={() => setTextColor(color)}
                />
              ))}
            </div>
          </div>

          {/* 字号 */}
          <div>
            <label className="text-xs uppercase text-text-secondary font-body mb-1 block">
              字号: <span className="text-text font-display text-base">{fontSize}px</span>
            </label>
            <input
              type="range"
              min="10"
              max="24"
              value={fontSize}
              onChange={(e) => setFontSize(Number(e.target.value))}
              className="w-full accent-primary"
            />
          </div>

          {/* 加粗 */}
          <div className="flex items-center justify-between">
            <label className="text-xs uppercase text-text-secondary font-body">加粗</label>
            <button
              className={`relative w-12 h-6 rounded-full transition-colors ${
                fontBold ? 'bg-primary' : 'bg-wheat'
              }`}
              onClick={() => setFontBold(!fontBold)}
            >
              <div
                className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-transform ${
                  fontBold ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          {/* 描边宽度 */}
          <div>
            <label className="text-xs uppercase text-text-secondary font-body mb-1 block">
              描边宽度: <span className="text-text font-display text-base">{strokeWidth}px</span>
            </label>
            <input
              type="range"
              min="0"
              max="5"
              value={strokeWidth}
              onChange={(e) => setStrokeWidth(Number(e.target.value))}
              className="w-full accent-primary"
            />
          </div>

          {/* 评分 */}
          <div>
            <label className="text-xs uppercase text-text-secondary font-body mb-1 block">评分</label>
            <div className="flex gap-1">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  className={`text-2xl transition-transform hover:scale-110 ${
                    star <= rating ? 'text-warning' : 'text-wheat'
                  }`}
                  onClick={() => setRating(star === rating ? 0 : star)}
                >
                  ★
                </button>
              ))}
            </div>
          </div>

          {/* 标签 */}
          <div>
            <label className="text-xs uppercase text-text-secondary font-body mb-1 block">
              标签 <span className="text-text-muted normal-case">(逗号分隔)</span>
            </label>
            <input
              type="text"
              value={tagsInput}
              onChange={(e) => setTagsInput(e.target.value)}
              placeholder="如: 打卡, 古街, 必去"
              className="w-full px-3 py-2 rounded-md border-2 border-wheat bg-bg-card text-text text-sm outline-none focus:border-primary transition-colors"
            />
          </div>

          {/* 坐标显示（只读） */}
          <div className="text-xs text-text-muted font-mono">
            坐标: {marker.lat.toFixed(6)}, {marker.lng.toFixed(6)}
          </div>
        </div>

        {/* 底部操作栏 */}
        <div className="flex gap-2 px-5 py-3 border-t border-wheat shrink-0">
          <button
            className="flex-1 py-2.5 rounded-md bg-primary text-white font-display btn-hover shadow-card disabled:opacity-50"
            onClick={handleSave}
            disabled={saving || !name.trim()}
          >
            {saving ? '保存中...' : '保存修改'}
          </button>
          {!isNew && (
            <button
              className={`px-4 py-2.5 rounded-md font-display btn-hover transition-colors ${
                confirmDelete
                  ? 'bg-error text-white'
                  : 'border-2 border-dashed border-ember text-ember'
              }`}
              onClick={handleDelete}
            >
              {confirmDelete ? '确认删除' : '删除'}
            </button>
          )}
        </div>
      </div>
    </>
  );
}
