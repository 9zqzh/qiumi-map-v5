// 秋米地图 v5.1 — DataPanel 数据管理浮动面板
// 规范 §8.5 — 数据管理浮动面板（左侧，毛玻璃，wheat 边框，圆角 18px）
// 规范 §8.6 — 操作按钮图标 ⬡（数据管理）
// 规范 §9.8 — F8 导入导出：JSON 导出/导入 + 分享码生成/导入

import { useState, useRef, useCallback, useEffect } from 'react';
import { SyncApi } from '../../lib/api';
import { showToast } from '../common/Toast';
import { Modal } from '../common/Modal';
import { useSyncFile } from '../../hooks/useSyncFile';

interface DataPanelProps {
  mapId: string;
  onDataChanged: () => void;
}

export function DataPanel({ mapId, onDataChanged }: DataPanelProps) {
  const [open, setOpen] = useState(false);
  const [shareCodeModal, setShareCodeModal] = useState(false);
  const [importCodeModal, setImportCodeModal] = useState(false);
  const [shareCode, setShareCode] = useState('');
  const [importCodeInput, setImportCodeInput] = useState('');
  const [loading, setLoading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // spec §9.8: File System Access API 同步盘直存（渐进增强）
  const { supported: syncFileSupported, linked: syncFileLinked, linkFile, unlinkFile } = useSyncFile(mapId);

  // spec §8.8: Escape 键隐藏数据面板
  useEffect(() => {
    if (!open) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', handleEsc);
    return () => document.removeEventListener('keydown', handleEsc);
  }, [open]);

  // spec §9.8: JSON 导出 — 下载 <mapId>.json 文件
  const handleExport = useCallback(async () => {
    setLoading(true);
    try {
      const res = await SyncApi.export(mapId);
      if (res.code === 0 && res.data) {
        const blob = new Blob([JSON.stringify(res.data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${mapId}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        showToast('导出成功');
      } else {
        showToast(res.message || '导出失败');
      }
    } catch {
      showToast('网络错误，导出失败');
    } finally {
      setLoading(false);
    }
  }, [mapId]);

  // spec §9.8: JSON 导入 — 选择文件 → 解析 → 上传
  const handleImportClick = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  const handleFileSelected = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    // 重置 input 以便重复选择同一文件
    e.target.value = '';

    setLoading(true);
    try {
      const text = await file.text();
      const data = JSON.parse(text);
      const res = await SyncApi.import(mapId, data);
      if (res.code === 0) {
        const imp = res.data?.imported;
        showToast(`导入成功：${imp?.cities || 0} 城市，${imp?.categories || 0} 分类，${imp?.markers || 0} 标记，${imp?.routes || 0} 路线`);
        onDataChanged();
      } else {
        showToast(res.message || '导入失败');
      }
    } catch {
      showToast('文件格式无效或导入失败');
    } finally {
      setLoading(false);
    }
  }, [mapId, onDataChanged]);

  // spec §9.8: 生成分享码 — Base64 编码精简数据
  const handleGetShareCode = useCallback(async () => {
    setLoading(true);
    try {
      const res = await SyncApi.getShareCode(mapId);
      if (res.code === 0 && res.data) {
        setShareCode(res.data.code);
        setShareCodeModal(true);
      } else {
        showToast(res.message || '生成分享码失败');
      }
    } catch {
      showToast('网络错误，生成分享码失败');
    } finally {
      setLoading(false);
    }
  }, [mapId]);

  // spec §9.8: 复制到剪贴板 — 优先 navigator.clipboard，降级 execCommand
  const handleCopyCode = useCallback(async () => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(shareCode);
      } else {
        // 降级方案
        const textarea = document.createElement('textarea');
        textarea.value = shareCode;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
      showToast('已复制到剪贴板');
    } catch {
      showToast('复制失败，请手动选择复制');
    }
  }, [shareCode]);

  // spec §9.8: 从分享码导入 — 粘贴码 → 解码 → 导入
  const handleImportCode = useCallback(async () => {
    const code = importCodeInput.trim();
    if (!code) {
      showToast('请粘贴分享码');
      return;
    }
    setLoading(true);
    try {
      const res = await SyncApi.importCode(mapId, code);
      if (res.code === 0) {
        const imp = res.data?.imported;
        showToast(`导入成功：${imp?.cities || 0} 城市，${imp?.categories || 0} 分类，${imp?.markers || 0} 标记，${imp?.routes || 0} 路线`);
        setImportCodeModal(false);
        setImportCodeInput('');
        onDataChanged();
      } else {
        showToast(res.message || '导入失败');
      }
    } catch {
      showToast('分享码无效或导入失败');
    } finally {
      setLoading(false);
    }
  }, [mapId, importCodeInput, onDataChanged]);

  return (
    <>
      {/* 数据管理按钮（spec §8.6: ⬡ 图标，左侧浮动） */}
      <button
        className={`absolute top-3 left-3 z-10 w-10 h-10 rounded-full flex items-center justify-center text-lg shadow-float transition-all btn-hover ${
          open
            ? 'bg-clay text-white'
            : 'glass text-text-secondary'
        }`}
        onClick={() => setOpen(!open)}
        title={open ? '关闭数据管理' : '数据管理'}
        aria-label="数据管理"
      >
        ⬡
      </button>

      {/* 数据管理浮动面板（spec §8.5: 左侧，毛玻璃，wheat 边框，圆角 18px） */}
      {open && (
        <div
          className="absolute top-16 left-3 z-10 animate-float-up p-3 flex flex-col gap-2"
          style={{
            maxWidth: '200px',
            backgroundColor: 'rgba(250, 245, 238, 0.92)',
            backdropFilter: 'blur(12px)',
            WebkitBackdropFilter: 'blur(12px)',
            border: '2px solid #E8D5B7',
            borderRadius: '18px',
            boxShadow: '0 8px 24px rgba(44, 36, 16, 0.15)',
          }}
        >
          <p className="font-display text-sm text-text text-center mb-1">数据管理</p>

          {/* 导出 JSON */}
          <button
            className="px-3 py-2 rounded-md bg-primary text-white text-xs font-body text-center btn-hover disabled:opacity-50"
            onClick={handleExport}
            disabled={loading}
          >
            ↓ 导出 JSON
          </button>

          {/* 导入 JSON */}
          <button
            className="px-3 py-2 rounded-md bg-bg-card text-text-secondary text-xs font-body text-center border-2 border-dashed border-wheat hover:border-primary transition-colors disabled:opacity-50"
            onClick={handleImportClick}
            disabled={loading}
          >
            ↑ 导入 JSON
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleFileSelected}
            className="hidden"
          />

          {/* 分享码 */}
          <button
            className="px-3 py-2 rounded-md bg-sage text-white text-xs font-body text-center btn-hover disabled:opacity-50"
            onClick={handleGetShareCode}
            disabled={loading}
          >
            ✦ 生成分享码
          </button>

          {/* 从分享码导入 */}
          <button
            className="px-3 py-2 rounded-md bg-bg-card text-text-secondary text-xs font-body text-center border-2 border-dashed border-wheat hover:border-primary transition-colors disabled:opacity-50"
            onClick={() => setImportCodeModal(true)}
            disabled={loading}
          >
            ✦ 从分享码导入
          </button>

          {/* spec §9.8: File System Access API 同步盘直存（渐进增强，仅支持的浏览器显示） */}
          {syncFileSupported && !syncFileLinked && (
            <button
              className="px-3 py-2 rounded-md bg-bg-card text-text-secondary text-xs font-body text-center border-2 border-dashed border-wheat hover:border-primary transition-colors disabled:opacity-50"
              onClick={linkFile}
              disabled={loading}
            >
              📁 绑定同步文件
            </button>
          )}
          {syncFileSupported && syncFileLinked && (
            <div className="flex flex-col gap-1">
              <p className="text-xs text-sage text-center font-body">✓ 同步文件已绑定</p>
              <button
                className="px-3 py-1.5 rounded-md bg-bg-card text-text-secondary text-xs font-body text-center border border-wheat hover:border-clay transition-colors"
                onClick={unlinkFile}
              >
                解绑同步文件
              </button>
            </div>
          )}
        </div>
      )}

      {/* 分享码展示弹窗（spec §9.8: 只读 textarea + 复制按钮） */}
      <Modal open={shareCodeModal} onClose={() => setShareCodeModal(false)} title="分享码" maxWidth="420px">
        <div className="flex flex-col gap-3">
          <p className="text-xs text-text-secondary">复制以下分享码，通过聊天软件发送给朋友：</p>
          <textarea
            readOnly
            value={shareCode}
            rows={6}
            className="w-full px-3 py-2 text-xs font-mono border-2 border-wheat rounded-md bg-bg/50 outline-none resize-none"
            onFocus={(e) => e.target.select()}
          />
          <button
            className="px-4 py-2 rounded-md bg-primary text-white text-sm font-body btn-hover"
            onClick={handleCopyCode}
          >
            复制到剪贴板
          </button>
        </div>
      </Modal>

      {/* 从分享码导入弹窗 */}
      <Modal open={importCodeModal} onClose={() => setImportCodeModal(false)} title="从分享码导入" maxWidth="420px">
        <div className="flex flex-col gap-3">
          <p className="text-xs text-text-secondary">粘贴收到的分享码：</p>
          <textarea
            value={importCodeInput}
            onChange={(e) => setImportCodeInput(e.target.value)}
            rows={6}
            placeholder="在此粘贴分享码..."
            className="w-full px-3 py-2 text-xs font-mono border-2 border-wheat rounded-md bg-bg/50 outline-none focus:border-primary resize-none"
          />
          <button
            className="px-4 py-2 rounded-md bg-primary text-white text-sm font-body btn-hover disabled:opacity-50"
            onClick={handleImportCode}
            disabled={loading || !importCodeInput.trim()}
          >
            {loading ? '导入中...' : '导入'}
          </button>
        </div>
      </Modal>
    </>
  );
}
