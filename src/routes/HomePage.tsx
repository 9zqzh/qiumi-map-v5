// 秋米地图 v5.1 — 首页（Phase 2 完整实现）
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { SiameseCatLogo } from '../components/common/SiameseCatLogo';
import { showToast } from '../components/common/Toast';
import { MapApi } from '../lib/api';

export default function HomePage() {
  const navigate = useNavigate();
  const [creating, setCreating] = useState(false);
  const [joinId, setJoinId] = useState('');

  const handleCreate = async () => {
    if (creating) return;
    setCreating(true);
    try {
      const res = await MapApi.create('我的地图', '');
      if (res.code === 0 && res.data) {
        showToast('地图创建成功，正在跳转...');
        navigate(`/m/${res.data.map_id}`);
      } else {
        showToast(res.message || '创建失败，请重试');
      }
    } catch (err) {
      showToast('网络错误，创建失败');
      console.error('创建地图失败:', err);
    } finally {
      setCreating(false);
    }
  };

  const handleJoin = () => {
    const value = joinId.trim();
    if (!value) {
      showToast('请输入地图ID');
      return;
    }
    navigate(`/m/${value}`);
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-dvh bg-bg px-4 py-8">
      <div className="animate-wobble-in mb-4">
        <SiameseCatLogo size={56} />
      </div>
      <h1 className="font-display text-4xl text-text mb-1">秋米地图</h1>
      <p className="text-text-secondary text-sm mb-8 text-center max-w-xs">
        你的个人专属地图标记与路线规划空间
      </p>

      <div className="w-full max-w-sm glass-card rounded-2xl p-6 space-y-5" style={{ backgroundColor: 'rgba(250, 245, 238, 0.9)', border: '2px solid #E8D5B7' }}>
        {/* 创建新地图 */}
        <button
          className="w-full py-3 px-6 rounded-lg bg-primary text-white font-display text-lg btn-hover shadow-card disabled:opacity-50 disabled:cursor-not-allowed"
          onClick={handleCreate}
          disabled={creating}
        >
          {creating ? '创建中...' : '✦ 创建新地图'}
        </button>

        {/* 分隔线 */}
        <div className="flex items-center gap-3">
          <div className="flex-1 h-px bg-wheat/40" />
          <span className="text-xs text-text-muted font-body">或</span>
          <div className="flex-1 h-px bg-wheat/40" />
        </div>

        {/* 输入ID加入 */}
        <div className="flex gap-2">
          <input
            type="text"
            value={joinId}
            onChange={(e) => setJoinId(e.target.value)}
            placeholder="输入地图ID加入..."
            className="flex-1 px-4 py-3 rounded-lg border-2 border-dashed border-wheat bg-bg-card/50 text-text text-sm outline-none focus:border-primary focus:border-solid transition-all"
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleJoin();
            }}
          />
          <button
            className="px-5 py-3 rounded-lg border-2 border-wheat bg-bg-card text-text-secondary font-body text-sm btn-hover"
            onClick={handleJoin}
          >
            加入
          </button>
        </div>
      </div>

      <p className="text-text-muted text-xs mt-8 text-center max-w-xs">
        无需注册登录，创建地图后保存链接即可随时回来
      </p>
    </div>
  );
}
