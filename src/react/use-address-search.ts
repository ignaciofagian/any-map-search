import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { createSearch, type Search, type SearchSettings, type SearchState } from '../core/search.js';
import type { MapAdapter, Place, Provider } from '../core/types.js';

export interface AddressSearchOptions extends SearchSettings {
  provider: Provider;
  map?: MapAdapter | null | undefined;
  onSelect?: ((place: Place) => void) | undefined;
  onConfirm?: ((place: Place) => void) | undefined;
  onError?: ((error: Error) => void) | undefined;
}

export interface AddressSearchState
  extends SearchState,
    Pick<Search, 'submit' | 'select' | 'pick' | 'locate' | 'confirm' | 'clear'> {
  setQuery: Search['query'];
  search: Search;
}

const targetOf = (map: MapAdapter | null | undefined): unknown => map?.target ?? map ?? null;

export function useAddressSearch(options: AddressSearchOptions): AddressSearchState {
  const { provider, map } = options;
  const [search] = useState(() => {
    const { map: initialMap, ...rest } = options;
    return createSearch({ ...rest, ...(initialMap && { map: initialMap }) });
  });
  const latest = useRef(options);

  const subscribe = useMemo(() => (listener: () => void) => search.on('change', listener), [search]);
  const getState = () => search.state;
  const state = useSyncExternalStore(subscribe, getState, getState);

  const target = targetOf(map);
  useEffect(() => {
    latest.current = options;
    search.setSettings(options);
    // The new provider may not be allowed on the old map.
    if (provider.name !== search.provider.name && targetOf(search.map) !== target) search.setMap(null);
    search.setProvider(provider);
  });

  useEffect(() => {
    if (targetOf(search.map) !== target) search.setMap(latest.current.map ?? null);
  }, [search, target]);

  useEffect(() => {
    // Effects run again in StrictMode and Activity.
    const { selected, status, query } = search.state;
    if (selected && search.map) search.setMap(search.map);
    else if (status === 'loading') {
      search.query(query);
      // It came from submit(), and the text alone does not search.
      if (search.state.status === 'idle') search.submit();
    }
    const stops = [
      search.on('select', (place) => latest.current.onSelect?.(place)),
      search.on('confirm', (place) => latest.current.onConfirm?.(place)),
      search.on('error', (error) => latest.current.onError?.(error)),
    ];
    return () => {
      for (const stop of stops) stop();
      search.destroy();
    };
  }, [search]);

  const { submit, select, pick, locate, confirm, clear, query: setQuery } = search;
  return { ...state, submit, select, pick, locate, confirm, clear, setQuery, search };
}
