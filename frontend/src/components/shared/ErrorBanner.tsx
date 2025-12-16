"use client";

type Props = {
  message: string;
  onRetry?: () => void;
  onSnapshot?: () => void;
};

export function ErrorBanner({ message, onRetry, onSnapshot }: Props) {
  return (
    <div className="error-banner">
      <span>{message}</span>
      <div style={{ display: "flex", gap: 10 }}>
        {onRetry && (
          <button className="secondary" onClick={onRetry}>
            Retry
          </button>
        )}
        {onSnapshot && (
          <button onClick={onSnapshot}>
            Use Snapshot
          </button>
        )}
      </div>
    </div>
  );
}
