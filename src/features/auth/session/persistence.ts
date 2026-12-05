"use client";
import { apiUrl } from '@/shared/lib/config';
export interface RefreshRecord {
  version: 1;
  id: string;
  refresh_token: string;
  pending: boolean;
}
const key = 'passanorte.refresh.v1:' + apiUrl('/session');
export const persistence = {
  key,
  available(): boolean {
    try {
      if (typeof window === 'undefined' || !navigator.locks?.request) return false;
      const probe = key + ':probe';
      window.localStorage.setItem(probe, '1');
      window.localStorage.removeItem(probe);
      return true;
    } catch { return false; }
  },
  async lock<T>(operation: () => Promise<T>): Promise<T> {
    return await navigator.locks.request(key, operation);
  },
  read(): RefreshRecord | null {
    const value = window.localStorage.getItem(key);
    if (!value) return null;
    try {
      const item = JSON.parse(value) as RefreshRecord;
      if (item?.version !== 1 || typeof item.id !== 'string' || !item.id ||
          typeof item.refresh_token !== 'string' || !item.refresh_token || typeof item.pending !== 'boolean') throw new Error();
      return item;
    } catch { window.localStorage.removeItem(key); return null; }
  },
  write(item: RefreshRecord) { window.localStorage.setItem(key, JSON.stringify(item)); },
  remove() { window.localStorage.removeItem(key); },
};
