export function initErrorTracking(): () => void {
  if (typeof window === 'undefined') return () => {};

  const report = (message: string, source?: string) => {
    try {
      fetch('/api/telemetry/error', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: message.slice(0, 300), source }),
        keepalive: true,
      }).catch(() => {});
    } catch {
      // Ignore in offline mode
    }
  };

  const onError = (event: ErrorEvent) => {
    report(event.message || 'Unhandled error', event.filename);
  };

  const onRejection = (event: PromiseRejectionEvent) => {
    const msg =
      event.reason instanceof Error ? event.reason.message : String(event.reason);
    report(msg || 'Unhandled promise rejection', 'promise');
  };

  window.addEventListener('error', onError);
  window.addEventListener('unhandledrejection', onRejection);

  return () => {
    window.removeEventListener('error', onError);
    window.removeEventListener('unhandledrejection', onRejection);
  };
}
