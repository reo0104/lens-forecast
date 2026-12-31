'use client';

import { useCallback, useMemo, useSyncExternalStore } from 'react';
import {
  buildUrlSearch,
  parseUrlState,
  type BuildUrlParams,
  type ParsedUrlState,
} from '@/lib/url-state';

const URL_STATE_EVENT = 'lens-forecast:url-state-changed';

function subscribeUrlSearch(callback: () => void): () => void {
  window.addEventListener('popstate', callback);
  window.addEventListener(URL_STATE_EVENT, callback);
  return () => {
    window.removeEventListener('popstate', callback);
    window.removeEventListener(URL_STATE_EVENT, callback);
  };
}

function getUrlSearchSnapshot(): string {
  return window.location.search;
}

function getServerUrlSearchSnapshot(): string {
  return '';
}

export function useUrlState() {
  const search = useSyncExternalStore(
    subscribeUrlSearch,
    getUrlSearchSnapshot,
    getServerUrlSearchSnapshot
  );

  const urlState = useMemo<ParsedUrlState>(() => parseUrlState(search), [search]);

  const syncUrlState = useCallback((params: BuildUrlParams) => {
    if (typeof window === 'undefined') return;
    const nextSearch = buildUrlSearch(params);
    if (window.location.search === nextSearch) return;
    const nextUrl = `${window.location.pathname}${nextSearch}${window.location.hash}`;
    window.history.replaceState(null, '', nextUrl);
    window.dispatchEvent(new Event(URL_STATE_EVENT));
  }, []);

  return {
    urlState,
    syncUrlState,
  };
}
