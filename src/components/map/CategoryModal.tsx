// 秋米地图 v5.1 — 分类管理弹窗
// 创建、编辑、删除分类

import { useState, useCallback } from 'react';
import { Modal } from '../common/Modal';
import { showToast } from '../common/Toast';
import type { Category } from '../../types/category';
import { CategoryApi } from '../../lib/api';

const EMOJI_OPTIONS = [
  '🍜', '🏔️', '🏨', '🛍️', '🚇', '🎯', '🌙', '📍',
  '🏛️', '🌃', '🌺', '🚀', '🐼', '🍵', '🏯', '⛰️',
  '🏖️', '🏝️', '🎨', '🍻', '☕', '🎭', '🏞️', '🌄',
];

const COLOR_PRESETS = [
  '#CC7540', '#7C9A6B', '#7BA8C0', '#E8A838',
  '#8B5E3C', '#D4644A', '#6B8A5F', '#B8A99A',
  '#D4784C', '#5A8EBE', '#6B9E5A', '#D45252',
];

interface CategoryModalProps {
  open: boolean;
  onClose: () => void;
  mapId: string;
  city: string;
  categories: Category[];
  onCategoriesChanged: () => void;
}

interface EditingState {
  id: string | null;
  name: string;
  emoji: string;
  color: string;
}

export function CategoryModal({
  open,
  onClose,
  mapId,
  city,
  categories,
  onCategoriesChanged,
}: CategoryModalProps) {
  const [editing, setEditing] = useState<EditingState>({
    id: null,
    name: '',
    emoji: '📍',
    color: '#B8A99A',
  });
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const handleStartAdd = useCallback(() => {
    setEditing({ id: null, name: '', emoji: '📍', color: '#B8A99A' });
  }, []);

  const handleStartEdit = useCallback((cat: Category) => {
    setEditing({ id: cat.id, name: cat.name, emoji: cat.emoji, color: cat.color });
  }, []);

  const handleCancelEdit = useCallback(() => {
    setEditing({ id: null, name: '', emoji: '📍', color: '#B8A99A' });
  }, []);

  const handleSave = useCallback(async () => {
    if (!editing.name.trim()) {
      showToast('分类名称不能为空');
      return;
    }
    if (saving) return;
    setSaving(true);

    try {
      if (editing.id) {
        // 更新现有分类
        const res = await CategoryApi.update(mapId, editing.id, {
          name: editing.name.trim(),
          emoji: editing.emoji,
          color: editing.color,
        });
        if (res.code === 0) {
          showToast('分类已更新');
          onCategoriesChanged();
          handleCancelEdit();
        } else {
          showToast(res.message || '更新失败');
        }
      } else {
        // 创建新分类
        const res = await CategoryApi.create(mapId, {
          city,
          name: editing.name.trim(),
          emoji: editing.emoji,
          color: editing.color,
        });
        if (res.code === 0) {
          showToast('分类已创建');
          onCategoriesChanged();
          handleCancelEdit();
        } else {
          showToast(res.message || '创建失败');
        }
      }
    } catch (err) {
      showToast('网络错误，请重试');
      console.error('保存分类失败:', err);
    } finally {
      setSaving(false);
    }
  }, [editing, saving, mapId, city, onCategoriesChanged, handleCancelEdit]);

  const handleDelete = useCallback(async (categoryId: string) => {
    if (deletingId !== categoryId) {
      setDeletingId(categoryId);
      return;
    }
    try {
      const res = await CategoryApi.remove(mapId, categoryId);
      if (res.code === 0) {
        showToast('分类已删除');
        onCategoriesChanged();
        setDeletingId(null);
      } else {
        showToast(res.message || '删除失败');
      }
    } catch (err) {
      showToast('网络错误，删除失败');
      console.error('删除分类失败:', err);
    }
  }, [mapId, onCategoriesChanged, deletingId]);

  return (
    <Modal open={open} onClose={onClose} title="管理分类" maxWidth="420px">
      <div className="space-y-4">
        {/* 已有分类列表 */}
        <div className="space-y-2 max-h-48 overflow-y-auto custom-scrollbar">
          {categories.length === 0 ? (
            <div className="empty-state py-4">
              <div className="empty-state-emoji">🏷️</div>
              <p className="empty-state-text">暂无分类</p>
            </div>
          ) : (
            categories.map((cat) => (
              <div
                key={cat.id}
                className="flex items-center gap-2 px-3 py-2 rounded-md bg-bg-card/70 border border-wheat"
              >
                <span className="text-lg">{cat.emoji}</span>
                <span className="flex-1 text-sm font-body text-text">{cat.name}</span>
                <div
                  className="w-4 h-4 rounded-full shrink-0"
                  style={{ backgroundColor: cat.color }}
                />
                <button
                  className="text-xs px-2 py-1 rounded border border-wheat hover:bg-wheat/20 text-text-secondary"
                  onClick={() => handleStartEdit(cat)}
                >
                  编辑
                </button>
                <button
                  className={`text-xs px-2 py-1 rounded transition-colors ${
                    deletingId === cat.id
                      ? 'bg-error text-white'
                      : 'border border-dashed border-ember text-ember'
                  }`}
                  onClick={() => handleDelete(cat.id)}
                >
                  {deletingId === cat.id ? '确认' : '删除'}
                </button>
              </div>
            ))
          )}
        </div>

        {/* 编辑/新建表单 */}
        <div className="border-t border-wheat pt-4">
          <h4 className="font-display text-sm text-text mb-3">
            {editing.id ? '编辑分类' : '新建分类'}
          </h4>

          {/* 名称 */}
          <div className="mb-3">
            <label className="text-xs uppercase text-text-secondary font-body mb-1 block">名称</label>
            <input
              type="text"
              value={editing.name}
              onChange={(e) => setEditing({ ...editing, name: e.target.value })}
              placeholder="如: 美食、景点"
              className="w-full px-3 py-2 rounded-md border-2 border-wheat bg-bg-card text-text text-sm outline-none focus:border-primary transition-colors"
            />
          </div>

          {/* Emoji 选择 */}
          <div className="mb-3">
            <label className="text-xs uppercase text-text-secondary font-body mb-1 block">图标</label>
            <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto custom-scrollbar">
              {EMOJI_OPTIONS.map((e) => (
                <button
                  key={e}
                  className={`w-8 h-8 rounded-md flex items-center justify-center text-lg transition-all ${
                    editing.emoji === e
                      ? 'bg-primary/20 border-2 border-primary scale-110'
                      : 'bg-bg-card border border-wheat'
                  }`}
                  onClick={() => setEditing({ ...editing, emoji: e })}
                >
                  {e}
                </button>
              ))}
            </div>
          </div>

          {/* 颜色选择 */}
          <div className="mb-4">
            <label className="text-xs uppercase text-text-secondary font-body mb-1 block">颜色</label>
            <div className="flex flex-wrap gap-2">
              {COLOR_PRESETS.map((color) => (
                <button
                  key={color}
                  className={`w-7 h-7 rounded-full transition-all ${
                    editing.color === color ? 'ring-2 ring-offset-2 ring-primary scale-110' : ''
                  }`}
                  style={{ backgroundColor: color }}
                  onClick={() => setEditing({ ...editing, color })}
                />
              ))}
            </div>
          </div>

          {/* 操作按钮 */}
          <div className="flex gap-2">
            <button
              className="flex-1 py-2 rounded-md bg-primary text-white font-display text-sm btn-hover shadow-card disabled:opacity-50"
              onClick={handleSave}
              disabled={saving || !editing.name.trim()}
            >
              {saving ? '保存中...' : editing.id ? '保存修改' : '添加分类'}
            </button>
            {editing.id && (
              <button
                className="px-4 py-2 rounded-md border-2 border-wheat text-text-secondary text-sm btn-hover"
                onClick={handleCancelEdit}
              >
                取消
              </button>
            )}
            {!editing.id && categories.length > 0 && (
              <button
                className="px-4 py-2 rounded-md border-2 border-wheat text-text-secondary text-sm btn-hover"
                onClick={handleCancelEdit}
              >
                清空
              </button>
            )}
          </div>
        </div>

        {/* 新建按钮（当编辑已有分类时显示） */}
        {editing.id && (
          <button
            className="w-full py-2 rounded-md border-2 border-dashed border-wheat text-text-muted text-sm btn-hover"
            onClick={handleStartAdd}
          >
            + 新建分类
          </button>
        )}
      </div>
    </Modal>
  );
}
