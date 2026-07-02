// 秋米地图 v5.1 — CollaborationBar 协作状态栏
// 规范 §8.5 — 底部协作状态条
// 规范 §9.6 — 在线用户显示 + 同步状态指示 + 昵称修改

import { useState, useCallback } from 'react';
import { useCollabStore } from '../../stores/useCollabStore';
import type { SyncStatus } from '../../types/presence';

// 同步状态指示器配置（spec §9.6: 🟢🟡🔴⚠️）
const STATUS_CONFIG: Record<SyncStatus, { icon: string; label: string; color: string }> = {
  synced:  { icon: '🟢', label: '已同步', color: 'text-sage' },
  syncing: { icon: '🟡', label: '同步中', color: 'text-warning' },
  offline: { icon: '🔴', label: '离线',   color: 'text-ember' },
  error:   { icon: '⚠️', label: '同步错误', color: 'text-ember' },
};

interface CollaborationBarProps {
  // 当前用户昵称
  nickname: string;
  // 昵称修改回调
  onNicknameChange: (nickname: string) => void;
}

export function CollaborationBar({ nickname, onNicknameChange }: CollaborationBarProps) {
  const { onlineUsers, syncStatus } = useCollabStore();
  const [editingName, setEditingName] = useState(false);
  const [nameInput, setNameInput] = useState('');

  const status = STATUS_CONFIG[syncStatus];

  const handleStartEdit = useCallback(() => {
    setNameInput(nickname);
    setEditingName(true);
  }, [nickname]);

  const handleSaveName = useCallback(() => {
    const trimmed = nameInput.trim();
    if (trimmed && trimmed !== nickname) {
      localStorage.setItem('qiumi_nickname', trimmed);
      onNicknameChange(trimmed);
    }
    setEditingName(false);
  }, [nameInput, nickname, onNicknameChange]);

  // 排除自己，只显示其他在线用户
  const otherUsers = onlineUsers.filter((u) => u.nickname !== nickname);

  return (
    <div
      className="glass flex items-center justify-between px-4 py-1.5 shrink-0 gap-3"
      style={{ borderTop: '1px solid rgba(232, 213, 183, 0.5)' }}
    >
      {/* 左侧：同步状态 */}
      <div className="flex items-center gap-1.5 shrink-0">
        <span className="text-xs">{status.icon}</span>
        <span className={`text-xs font-body ${status.color}`}>{status.label}</span>
      </div>

      {/* 中间：在线用户（spec §9.6: 绿色闪烁圆点 + 昵称列表 + 在线人数） */}
      <div className="flex items-center gap-2 min-w-0 flex-1 justify-center">
        <span className="text-xs font-body text-text-muted shrink-0">
          {onlineUsers.length} 人在线
        </span>
        {otherUsers.length > 0 && (
          <>
            <span className="text-xs text-text-muted shrink-0">·</span>
            <div className="flex items-center gap-2 overflow-x-auto custom-scrollbar momentum-scroll">
              {otherUsers.map((user) => (
                <div key={user.nickname} className="flex items-center gap-1 shrink-0">
                  <span className="w-2 h-2 rounded-full bg-sage animate-blink shrink-0" />
                  <span className="text-xs font-body text-text-secondary truncate">
                    {user.nickname}
                  </span>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {/* 右侧：当前昵称（spec §9.6: 可修改） */}
      <div className="flex items-center gap-1 shrink-0">
        <span className="w-2 h-2 rounded-full bg-sage animate-blink shrink-0" />
        {editingName ? (
          <div className="flex items-center gap-1">
            <input
              type="text"
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleSaveName();
                if (e.key === 'Escape') setEditingName(false);
              }}
              autoFocus
              maxLength={20}
              className="w-24 px-1.5 py-0.5 text-xs border border-wheat rounded bg-bg/50 outline-none focus:border-primary min-w-0"
            />
            <button
              className="text-xs text-sage hover:text-primary transition-colors"
              onClick={handleSaveName}
            >
              ✓
            </button>
          </div>
        ) : (
          <button
            className="text-xs font-body text-text-secondary hover:text-primary transition-colors"
            onClick={handleStartEdit}
            title="点击修改昵称"
          >
            {nickname}
          </button>
        )}
      </div>
    </div>
  );
}
