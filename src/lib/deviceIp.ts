export function isValidIpAddress(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 45) return false;

  // IPv4 validation
  const ipv4Match = trimmed.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    return [1, 2, 3, 4].every((idx) => {
      const n = Number(ipv4Match[idx]);
      return n >= 0 && n <= 255;
    });
  }

  // IPv6 validation (must contain at least two colons and only hex/colon chars)
  if (trimmed.includes(':') && /^[0-9a-fA-F:]+$/.test(trimmed)) {
    return trimmed.split(':').length >= 3;
  }

  return false;
}

export function detectDeviceLabel(): string {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return 'অজানা ডিভাইস';
  }
  const ua = navigator.userAgent || '';
  const uaLower = ua.toLowerCase();

  let os = 'ডিভাইস';
  if (/android/.test(uaLower)) os = 'Android';
  else if (/iphone/.test(uaLower)) os = 'iPhone';
  else if (/ipad/.test(uaLower)) os = 'iPad';
  else if (/windows/.test(uaLower)) os = 'Windows';
  else if (/mac os x|macintosh/.test(uaLower)) os = 'Mac';
  else if (/linux/.test(uaLower)) os = 'Linux';

  let browser = '';
  if (/edg\//.test(uaLower)) browser = 'Edge';
  else if (/chrome|crios/.test(uaLower)) browser = 'Chrome';
  else if (/safari/.test(uaLower)) browser = 'Safari';
  else if (/firefox|fxios/.test(uaLower)) browser = 'Firefox';

  const isStandalone =
    window.matchMedia?.('(display-mode: standalone)')?.matches ||
    (window.navigator as any)?.standalone === true;

  const parts = [os];
  if (browser) parts.push(browser);
  if (isStandalone) parts.push('App');
  return parts.join(' · ');
}

async function fetchJsonWithTimeout(url: string, timeoutMs = 3000): Promise<any | null> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const res = await fetch(url, {
      method: 'GET',
      signal: controller.signal,
      cache: 'no-store',
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export async function fetchClientPublicIp(): Promise<string | null> {
  // Provider 1: ipify (fast IPv4/IPv6)
  const ipify64 = await fetchJsonWithTimeout('https://api64.ipify.org?format=json', 3000);
  if (ipify64 && isValidIpAddress(ipify64.ip)) {
    return ipify64.ip.trim();
  }

  // Provider 2: ipify IPv4 fallback
  const ipify4 = await fetchJsonWithTimeout('https://api.ipify.org?format=json', 3000);
  if (ipify4 && isValidIpAddress(ipify4.ip)) {
    return ipify4.ip.trim();
  }

  // Provider 3: ipwho.is fallback
  const ipwho = await fetchJsonWithTimeout('https://ipwho.is/', 3500);
  if (ipwho && ipwho.success !== false && isValidIpAddress(ipwho.ip)) {
    return ipwho.ip.trim();
  }

  // Provider 4: seeip fallback
  const seeip = await fetchJsonWithTimeout('https://api.seeip.org/jsonip', 3500);
  if (seeip && isValidIpAddress(seeip.ip)) {
    return seeip.ip.trim();
  }

  return null;
}

export function formatLoginDateTimeBn(timestamp?: number): string {
  if (!timestamp || timestamp <= 0) return '—';
  try {
    return new Date(timestamp).toLocaleString('bn-BD', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
  } catch {
    return new Date(timestamp).toLocaleString();
  }
}
