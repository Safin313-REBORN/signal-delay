export function trackEvent(eventName: string, screen?: string): void {
  if (typeof window === 'undefined') return;
  try {
    fetch('/api/analytics/event', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ eventName, screen }),
      keepalive: true,
    }).catch(() => {});
  } catch {
    // Silent fallback in offline mode
  }
}
