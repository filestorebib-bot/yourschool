import React from 'react';
import {
  FIREBASE_PROJECT_ID,
  FIRESTORE_DATABASE_ID,
  isQuotaExceededError,
} from '../lib/firebase';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error): void {
    console.error('Application error:', error);
  }

  render() {
    if (this.state.hasError) {
      const quotaHit = isQuotaExceededError(this.state.message);
      const upgradeUrl = `https://console.firebase.google.com/project/${FIREBASE_PROJECT_ID}/firestore/databases/${FIRESTORE_DATABASE_ID}/data?openUpgradeDialog=true`;
      let displayDetail = this.state.message;
      try {
        const parsed = JSON.parse(this.state.message) as { error?: string; operationType?: string; path?: string };
        if (parsed.error) {
          displayDetail = `${parsed.error}${parsed.path ? ` (${parsed.operationType} on ${parsed.path})` : ''}`;
        }
      } catch {
        // Leave plain text message as-is
      }

      return (
        <div className="min-h-screen bg-[#FBF9F5] flex items-center justify-center p-6">
          <div className="w-full max-w-lg bg-white border border-[#E5DFD5] p-8">
            <h1 className="font-serif text-3xl text-[#1C1917] mb-3">
              {quotaHit ? 'Database Limit Reached' : 'Unable to Load Page'}
            </h1>
            <p className="text-sm text-[#57534E] leading-relaxed mb-6">
              {quotaHit
                ? 'Daily free-tier Firestore usage has been reached. Quota resets daily at midnight Pacific Time.'
                : displayDetail}
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="px-4 py-2 text-sm font-medium bg-[#1E3A5F] text-white hover:bg-[#162B47] transition-colors cursor-pointer"
              >
                Reload Page
              </button>
              {quotaHit && (
                <a
                  href={upgradeUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="px-4 py-2 text-sm font-medium border border-[#E5DFD5] text-[#1C1917] hover:bg-[#F3EFE8] transition-colors"
                >
                  Open Firebase Console
                </a>
              )}
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
