/**
 * Last-resort render-error panel (render errors only; event-handler errors
 * are not caught). `onReset`/`onReload` are injectable for tests.
 */

import { Component, type ReactNode } from 'react';
import { SAVE_KEY } from '../game/save';
import { Button } from './kit';

export interface ErrorBoundaryProps {
  children: ReactNode;
  onReset?: (() => void) | undefined;
  onReload?: (() => void) | undefined;
}

interface ErrorBoundaryState {
  failed: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { failed: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { failed: true };
  }

  private handleReload = (): void => {
    if (this.props.onReload !== undefined) {
      this.props.onReload();
      return;
    }
    try {
      window.location.reload();
    } catch {
      // Nothing else safe to do from the fallback panel.
    }
  };

  private handleReset = (): void => {
    if (this.props.onReset !== undefined) {
      this.props.onReset();
      return;
    }
    try {
      window.localStorage.removeItem(SAVE_KEY);
      window.location.reload();
    } catch {
      // Storage/reload unavailable in this context; keep the panel usable.
    }
  };

  render(): ReactNode {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="flex min-h-[100dvh] items-center justify-center p-4">
        <section aria-label="Error" className="card w-full max-w-md p-6 text-center">
          <h1 className="title text-2xl">Something went wrong</h1>
          <p className="mt-2">Reload the page, or reset your local save to start over.</p>
          <div className="mt-4 flex flex-wrap justify-center gap-3">
            <Button tone="green" onClick={this.handleReload}>
              Reload
            </Button>
            <Button tone="red" onClick={this.handleReset}>
              Reset save
            </Button>
          </div>
        </section>
      </main>
    );
  }
}
