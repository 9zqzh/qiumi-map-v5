// 秋米地图 v5.1 — 404 页面
import { useNavigate } from 'react-router-dom';

export default function NotFoundPage() {
  const navigate = useNavigate();

  return (
    <div className="flex flex-col items-center justify-center h-dvh bg-bg">
      <div className="text-center">
        <div className="text-6xl mb-4">🐾</div>
        <h2 className="font-display text-2xl text-text mb-2">页面走丢了</h2>
        <p className="text-text-secondary text-sm mb-6">
          这个路径不存在，可能是链接输错了
        </p>
        <button
          className="px-6 py-2 rounded-md bg-primary text-white font-body btn-hover"
          onClick={() => navigate('/')}
        >
          回到首页
        </button>
      </div>
    </div>
  );
}
