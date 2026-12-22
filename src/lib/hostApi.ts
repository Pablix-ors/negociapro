'use client';

const AGENT_URL_KEY = 'hostpro_agent_url';
export const DEFAULT_LOCAL_AGENT_URL = 'http://127.0.0.1:3055';

export function isRemoteProductionHost(): boolean {
  if (typeof window === 'undefined') return false;
  const h = window.location.hostname;
  return h !== 'localhost' && h !== '127.0.0.1' && !h.startsWith('192.168.') && !h.startsWith('26.');
}

export function getAgentUrl(): string {
  if (typeof window === 'undefined') return '';
  const saved = localStorage.getItem(AGENT_URL_KEY);
  if (saved !== null) return saved.trim().replace(/\/+$/, '');
  return isRemoteProductionHost() ? DEFAULT_LOCAL_AGENT_URL : '';
}

export function setAgentUrl(url: string) {
  if (typeof window === 'undefined') return;
  const clean = url.trim().replace(/\/+$/, '');
  localStorage.setItem(AGENT_URL_KEY, clean);
}

export function getHostApiUrl(path: string): string {
  const base = getAgentUrl();
  if (!base) return path;
  return `${base}${path.startsWith('/') ? path : `/${path}`}`;
}

export function hostFetch(path: string, init?: RequestInit): Promise<Response> {
  return fetch(getHostApiUrl(path), init);
}
