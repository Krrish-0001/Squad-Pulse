import React, { Component, ErrorInfo, ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    errorMessage: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, errorMessage: error.message };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught error:', error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#0B1120] text-slate-100 flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[#131C31] border border-slate-800 rounded-xl p-6 space-y-4">
            <h2 className="text-xl font-bold font-['Outfit']">Arena Recovery Mode</h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              Something unexpected interrupted the session. Your cloud profile progress remains safe.
            </p>
            <p className="text-xs font-mono text-rose-300 bg-slate-950/60 p-3 rounded-lg break-words">
              {this.state.errorMessage || 'Runtime exception'}
            </p>
            <button
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-lg bg-emerald-500 text-slate-950 font-semibold text-sm hover:bg-emerald-400 transition-colors"
            >
              Reload Arena
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
