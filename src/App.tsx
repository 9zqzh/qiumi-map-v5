// 秋米地图 v5.1 — App 根组件
import { HashRouter, Routes, Route, Navigate } from 'react-router-dom';
import { lazy, Suspense } from 'react';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { ToastContainer } from './components/common/Toast';

const HomePage = lazy(() => import('./routes/HomePage'));
const MapPage = lazy(() => import('./routes/MapPage'));
const NotFoundPage = lazy(() => import('./routes/NotFoundPage'));

function LoadingFallback() {
  return (
    <div className="flex items-center justify-center h-dvh">
      <div className="text-center">
        <div className="text-4xl mb-2">🗺️</div>
        <p className="text-text-muted text-sm">加载中...</p>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <HashRouter>
        <Suspense fallback={<LoadingFallback />}>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/map" element={<MapPage />} />
            <Route path="/m/:mapId" element={<Navigate to="/map" replace />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </Suspense>
      </HashRouter>
      <ToastContainer />
    </ErrorBoundary>
  );
}
