import { assess } from './accuracy.js';
import { currentPosition, describe, moveTo } from './location.js';
import type { MapAdapter, Place, Position, Provider } from './types.js';

export interface SearchSettings {
  debounce?: number;
  minLength?: number;
  limit?: number;
  language?: string;
  countries?: string[];
  /** `false` waits for `submit()`, which the search box calls on Enter. */
  searchWhileTyping?: boolean;
  /** `auto` asks only when the typed address was not found. */
  confirmPin?: 'auto' | 'always' | 'never';
}

export interface SearchOptions extends SearchSettings {
  provider: Provider;
  map?: MapAdapter;
}

export interface SearchState {
  query: string;
  status: 'idle' | 'loading' | 'ready' | 'error';
  results: Place[];
  selected: Place | null;
  needsConfirmation: boolean;
  error: Error | null;
}

export interface SearchEvents {
  change: SearchState;
  select: Place;
  confirm: Place;
  error: Error;
}

export interface Search {
  readonly state: SearchState;
  readonly provider: Provider;
  readonly map: MapAdapter | null;
  query(text: string): void;
  /** Searches the current text now. */
  submit(): void;
  select(place: Place): void;
  /** Selects the address of a position. */
  pick(position: Position): Promise<void>;
  /** Selects the address where the user is. */
  locate(): Promise<void>;
  confirm(): void;
  clear(): void;
  setProvider(provider: Provider): void;
  setMap(map: MapAdapter | null): void;
  /** Used from the next search on. */
  setSettings(settings: SearchSettings): void;
  on<K extends keyof SearchEvents>(event: K, listener: (value: SearchEvents[K]) => void): () => void;
  destroy(): void;
}

const EMPTY: SearchState = {
  query: '',
  status: 'idle',
  results: [],
  selected: null,
  needsConfirmation: false,
  error: null,
};

const wrap = ({ lng, lat }: Position): Position => ({
  lng: Math.abs(lng) <= 180 ? lng : ((((lng + 180) % 360) + 360) % 360) - 180,
  lat,
});

function checkMap(provider: Provider, map: MapAdapter | null): void {
  if (map && provider.allowedMaps && !provider.allowedMaps.includes(map.name)) {
    throw new Error(`${provider.name} results can only be shown on: ${provider.allowedMaps.join(', ')}`);
  }
}

export function createSearch(options: SearchOptions): Search {
  const listeners: { [K in keyof SearchEvents]: Set<(value: SearchEvents[K]) => void> } = {
    change: new Set(),
    select: new Set(),
    confirm: new Set(),
    error: new Set(),
  };
  let settings: SearchSettings = options;
  let provider = options.provider;
  let map = options.map ?? null;
  let state = EMPTY;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let request: AbortController | undefined;
  let isPinInDoubt = false;
  let turn = 0;

  checkMap(provider, map);

  const emit = <K extends keyof SearchEvents>(event: K, value: SearchEvents[K]) => {
    for (const listener of [...listeners[event]]) {
      // A listener can change the state again: the others already have the new one.
      if (event === 'change' && value !== state) return;
      if (!listeners[event].has(listener)) continue;
      try {
        listener(value);
      } catch (error) {
        queueMicrotask(() => {
          throw error;
        });
      }
    }
  };

  /** Returns `false` when a listener started something else. */
  const update = (changes: Partial<SearchState>): boolean => {
    const current = turn;
    state = { ...state, ...changes };
    emit('change', state);
    return turn === current;
  };

  const cancel = () => {
    turn++;
    clearTimeout(timer);
    request?.abort();
    request = undefined;
  };

  /** Runs one task at a time. The result of a replaced task is ignored. */
  const run = async <T>(
    task: (signal: AbortSignal) => Promise<T>,
    done: (result: T) => void,
    failed: (error: Error) => void,
  ) => {
    cancel();
    const current = new AbortController();
    request = current;
    let result: T;
    try {
      result = await task(current.signal);
    } catch (cause) {
      if (request !== current) return;
      request = undefined;
      const error = cause instanceof Error ? cause : new Error(String(cause));
      failed(error);
      emit('error', error);
      return;
    }
    if (request !== current) return;
    request = undefined;
    done(result);
  };

  const needsConfirmation = (place: Place | null): boolean => {
    const { confirmPin = 'auto' } = settings;
    if (!map || !place || place.accuracy === 'confirmed' || confirmPin === 'never') return false;
    return confirmPin === 'always' || isPinInDoubt;
  };

  const showError = (error: Error) => update({ status: 'error', results: [], error });

  const find = (text: string) => {
    const { limit = 5, language, countries } = settings;
    const center = map?.getCenter();
    const query = {
      text,
      limit,
      ...(language && { language }),
      ...(countries && { countries }),
      ...(center && { near: wrap(center) }),
    };
    void run(
      async (signal) => {
        const found = await provider.search(query, signal);
        const results = found.map((place) => ({ ...place, ...assess(text, place, language) }));
        return results.sort((a, b) => Number(b.accuracy === 'address') - Number(a.accuracy === 'address'));
      },
      (results) => update({ status: 'ready', results }),
      showError,
    );
  };

  const reverse = async (position: Position, signal: AbortSignal) => {
    if (!provider.reverse) throw new Error(`${provider.name} cannot find the address of a position`);
    const { language } = settings;
    return provider.reverse({ position, ...(language && { language }) }, signal);
  };

  const onPinMoved = (moved: Position) => {
    const before = state.selected;
    if (!before) return;
    const position = wrap(moved);
    const accuracy = before.address.street ? 'street' : 'area';
    const selected: Place = { ...moveTo(before, position), accuracy };
    isPinInDoubt = true;
    const changes = { selected, needsConfirmation: needsConfirmation(selected) };
    if (!provider.reverse) {
      update(changes);
      return;
    }
    if (!update({ status: 'loading', ...changes })) return;
    const { missingNumbers } = before;
    void run(
      async (signal) => {
        const found = await reverse(position, signal);
        return found && describe(found, position, missingNumbers.length === 0);
      },
      (place) => {
        update({ status: 'idle', ...(place && { selected: { ...place, accuracy: place.kind, missingNumbers } }) });
      },
      () => update({ status: 'idle' }),
    );
  };

  const choose = (place: Place, askToConfirm: boolean) => {
    cancel();
    isPinInDoubt = askToConfirm;
    const isCurrent = update({
      status: 'idle',
      results: [],
      selected: place,
      error: null,
      needsConfirmation: needsConfirmation(place),
    });
    if (!isCurrent) return;
    map?.show(place);
    map?.setPin(place.position, onPinMoved);
    emit('select', place);
  };

  const selectPosition = (getPosition: () => Promise<Position>) => {
    cancel();
    map?.removePin();
    if (!update({ ...EMPTY, status: 'loading' })) return Promise.resolve();
    return run(
      async (signal) => {
        const position = wrap(await getPosition());
        signal.throwIfAborted();
        const found = await reverse(position, signal);
        return found && describe(found, position, true);
      },
      (place) => {
        if (place) choose({ ...place, accuracy: place.kind, missingNumbers: [] }, true);
        else update({ status: 'ready' });
      },
      showError,
    );
  };

  return {
    get state() {
      return state;
    },
    get provider() {
      return provider;
    },
    get map() {
      return map;
    },
    query(text) {
      const { searchWhileTyping = true, minLength = 3, debounce = 300 } = settings;
      cancel();
      map?.removePin();
      const trimmed = text.trim();
      const waits = !searchWhileTyping || provider.autocomplete === false;
      if (waits || trimmed.length < minLength) {
        update({ ...EMPTY, query: text });
        return;
      }
      if (!update({ ...EMPTY, query: text, status: 'loading' })) return;
      timer = setTimeout(() => find(trimmed), debounce);
    },
    submit() {
      const text = state.query.trim();
      if (!text || state.selected || request) return;
      if (!update({ status: 'loading', results: [], error: null })) return;
      find(text);
    },
    select(place) {
      const isOtherHouse = place.accuracy === 'street' && place.address.houseNumber !== undefined;
      choose(place, place.missingNumbers.length > 0 || isOtherHouse);
    },
    pick: (position) => selectPosition(async () => position),
    locate: () => selectPosition(currentPosition),
    confirm() {
      if (!state.selected) return;
      cancel();
      const place: Place = { ...state.selected, accuracy: 'confirmed' };
      update({ status: 'idle', selected: place, needsConfirmation: false });
      emit('confirm', place);
    },
    clear() {
      cancel();
      map?.removePin();
      update(EMPTY);
    },
    setProvider(next) {
      checkMap(next, map);
      if (next.name === provider.name) {
        provider = next;
        return;
      }
      cancel();
      map?.removePin();
      provider = next;
      update({ ...EMPTY, query: state.query });
    },
    setMap(next) {
      checkMap(provider, next);
      map?.removePin();
      map = next;
      if (state.selected) {
        map?.show(state.selected);
        map?.setPin(state.selected.position, onPinMoved);
      }
      update({ needsConfirmation: needsConfirmation(state.selected) });
    },
    setSettings(next) {
      settings = next;
    },
    on(event, listener) {
      listeners[event].add(listener);
      return () => void listeners[event].delete(listener);
    },
    destroy() {
      cancel();
      map?.removePin();
      if (state.selected) state = { ...state, status: 'idle' };
      for (const set of Object.values(listeners)) set.clear();
    },
  };
}
