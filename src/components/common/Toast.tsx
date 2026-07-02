// 秋米地图 v5.1 — 通知条组件
import { type ReactNode, useEffect, useState } from 'react';

interface ToastProps {
  message: string;
  visible: boolean;
  onClose: () => void;
  duration?: number;
}

export function Toast({ message, visible, onClose, duration = 3000 }: ToastProps) {
  useEffect(() => {
    if (!visible) return;
    const timer = setTimeout(onClose, duration);
    return () => clearTimeout(timer);
  }, [visible, duration, onClose]);

  if (!visible) return null;

  return (
    <div className="fixed bottom-8 left-1/2 -translate-x-1/2 z-50 animate-float-up">
      <div
        className="px-6 py-3 rounded-full shadow-float"
        style={{
          backgroundColor: 'rgba(44, 36, 16, 0.88)',
          color: '#FEFAF6',
          fontSize: '14px',
          maxWidth: '80vw',
        }}
      >
        {message}
      </div>
    </div>
  );
}

// Toast 管理器 — 使用 Zustand-like 模式
let toastCallback: ((message: string) => void) | null = null;

export function showToast(message: string): void {
  if (toastCallback) toastCallback(message);
}

export function ToastContainer(): ReactNode {
  const [message, setMessage] = useState('');
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    toastCallback = (msg: string) => {
      setMessage(msg);
      setVisible(true);
    };
    return () => { toastCallback = null; };
  }, []);

  return (
    <Toast
      message={message}
      visible={visible}
      onClose={() => setVisible(false)}
    />
  );
}
