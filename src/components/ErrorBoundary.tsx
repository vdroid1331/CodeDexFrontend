import { Component, type ReactNode } from "react";

/** Shows a way out if a page crashes, instead of nothing at all. */
class ErrorBoundary extends Component<{ children: ReactNode }, { hasFailed: boolean }> {
  state = { hasFailed: false };

  static getDerivedStateFromError() {
    return { hasFailed: true };
  }

  render() {
    if (!this.state.hasFailed) return this.props.children;
    return (
      <main className="page" role="alert">
        <h1>Something went wrong</h1>
        <p className="ws-muted mt-2">Your code is saved in this browser. Loading the page again usually helps.</p>
        <button className="btn btn-sm mt-4" onClick={() => window.location.reload()}>
          Load again
        </button>
      </main>
    );
  }
}

export default ErrorBoundary;
