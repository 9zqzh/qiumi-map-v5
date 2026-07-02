// 秋米地图 v5.1 — 错误边界组件
import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    console.error('ErrorBoundary caught:', error, errorInfo);
  }

  handleReset = (): void => {
    this.setState({ hasError: false, error: null });
  };

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="flex flex-col items-center justify-center h-full p-8 text-center">
          <div className="text-6xl mb-4">🐱</div>
          <h2 className="font-display text-2xl text-text mb-2">哎呀，出了点小问题</h2>
          <p className="text-text-secondary text-sm mb-6">
            {this.state.error?.message || '页面加载时发生了错误'}
          </p>
          <button
            onClick={this.handleReset}
            className="px-6 py-2 rounded-md bg-primary text-white font-body btn-hover"
          >
            重试
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
