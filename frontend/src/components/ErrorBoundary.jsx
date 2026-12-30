import React from 'react';

// ErrorBoundary — React error boundary that catches render errors with fallback UI
class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  // Capture render error and update state
  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  // Log error details to console
  componentDidCatch(error, info) {
    console.error('ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-ink px-6">
          <div className="max-w-md text-center">
            <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full border border-adaptive/10 bg-adaptive/5">
              <svg className="h-8 w-8 text-gold" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z" />
              </svg>
            </div>
            <h1 className="font-playfair text-3xl text-adaptive mb-2">Something went wrong</h1>
            <p className="text-sm text-adaptive/50 mb-6">An unexpected error occurred. Please try refreshing the page.</p>
            {import.meta.env.DEV && this.state.error?.message && (
              <p className="mb-6 rounded-lg border border-adaptive/15 bg-adaptive/5 px-3 py-2 text-left font-mono text-xs text-red-300 break-words">
                {this.state.error.message}
              </p>
            )}
            <button
              onClick={() => window.location.reload()}
              className="gold-button px-8 py-3 text-sm uppercase tracking-[0.18em]"
            >
              Refresh Page
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default ErrorBoundary;
