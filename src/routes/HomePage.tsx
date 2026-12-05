// 秋米地图 v5.1 — 首页
import { useNavigate } from 'react-router-dom';
import { SiameseCatLogo } from '../components/common/SiameseCatLogo';

export default function HomePage() {
  const navigate = useNavigate();

  return (
    <div className="flex flex-col items-center justify-center min-h-dvh bg-bg px-4 py-8">
      <div className="animate-wobble-in mb-4">
        <SiameseCatLogo size={56} />
      </div>
      <h1 className="font-display text-4xl text-text mb-1">秋米地图</h1>
      <p className="text-text-secondary text-sm mb-8 text-center max-w-xs">
        小邱和小米的专属地图
      </p>

      <div className="w-full max-w-sm glass-card rounded-2xl p-6" style={{ backgroundColor: 'rgba(250, 245, 238, 0.9)', border: '2px solid #E8D5B7' }}>
        <button
          className="w-full py-3 px-6 rounded-lg bg-primary text-white font-display text-lg btn-hover shadow-card"
          onClick={() => navigate('/map')}
        >
          ✦ 进入我们的地图
        </button>
      </div>

      <p className="text-text-muted text-xs mt-8 text-center max-w-xs">
        我们的足迹都在这里，点一下就能回来
      </p>
    </div>
  );
}
