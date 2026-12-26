import { Component, type ErrorInfo, type ReactNode } from 'react';
import './ErrorBoundary.css';

type Props = { children: ReactNode; onReload?: () => void };
type State = { hasError: boolean };

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('The application encountered an unexpected error.', error, info);
  }

  private reload = () => {
    if (this.props.onReload) this.props.onReload();
    else window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <main className="error-boundary" role="alert">
          <div className="error-boundary-card">
            <p className="error-boundary-eyebrow">RECOVERY</p>
            <h1>Something went wrong on this screen</h1>
            <p>Your practice records remain saved in this browser. Reload the application to continue where you left off.</p>
            <button type="button" className="error-boundary-button" onClick={this.reload}>Reload application</button>
          </div>
        </main>
      );
    }
    return this.props.children;
  }
}
