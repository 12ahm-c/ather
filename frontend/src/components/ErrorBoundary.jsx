import { Component } from 'react';

export class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="mx-auto flex min-h-screen max-w-lg flex-col items-center justify-center px-6 text-center">
          <h1 className="font-display text-2xl font-semibold text-[#142326]">
            Something went wrong
          </h1>
          <p className="mt-2 text-sm text-[#44575a]">
            An unexpected interface error occurred. Reload the page to continue.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-6 rounded-lg bg-[#0d5c57] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#094642]"
          >
            Reload
          </button>
        </main>
      );
    }

    return this.props.children;
  }
}
