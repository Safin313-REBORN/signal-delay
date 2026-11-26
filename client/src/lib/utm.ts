export interface UtmParams {
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_term?: string;
  utm_content?: string;
  capturedAt: string;
}

const UTM_STORAGE_KEY = 'signal_delay_utm_v1';
const UTM_KEYS = [
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_term',
  'utm_content',
] as const;

export function captureUtmParams(): UtmParams | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  const found: Partial<UtmParams> = {};
  let hasAny = false;

  for (const key of UTM_KEYS) {
    const val = params.get(key);
    if (val) {
      found[key] = val.slice(0, 64);
      hasAny = true;
    }
  }

  if (hasAny) {
    const record: UtmParams = {
      ...found,
      capturedAt: new Date().toISOString(),
    };
    try {
      sessionStorage.setItem(UTM_STORAGE_KEY, JSON.stringify(record));
    } catch {
      // Ignore storage errors
    }
    return record;
  }

  try {
    const existing = sessionStorage.getItem(UTM_STORAGE_KEY);
    return existing ? (JSON.parse(existing) as UtmParams) : null;
  } catch {
    return null;
  }
}
