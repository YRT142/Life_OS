import { WorkspaceFrame } from './WorkspaceFrame';
import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryProps {
  workspaceName: string;
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public state: ErrorBoundaryState = { hasError: false, errorMessage: '' };

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, errorMessage: error.message || 'Unexpected rendering error.' };
  }

  public componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error(`[${this.props.workspaceName}] ErrorBoundary caught:`, error, info.componentStack);
  }

  private handleReset = () => {
    this.setState({ hasError: false, errorMessage: '' });
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="bento-card p-8 flex flex-col items-center justify-center text-center min-h-[280px]">
          <div className="w-12 h-12 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center mb-4">
            <AlertTriangle className="w-6 h-6 text-amber-400" />
          </div>
          <h2 className="text-base font-bold text-white mb-1">
            {this.props.workspaceName} encountered an issue
          </h2>
          <p className="text-xs text-muted max-w-md mb-5">{this.state.errorMessage}</p>
          <button
            onClick={this.handleReset}
            className="midnight-btn-primary px-4 py-2 text-xs flex items-center gap-2"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reload Workspace</span>
          </button>
        </div>
      );
    }

    return <WorkspaceFrame>{this.props.children}</WorkspaceFrame>;
  }
}
