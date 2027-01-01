import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createSearch } from '../src/core/search.js';
import type { ProviderPlace } from '../src/core/types.js';
import { fakeMap, fakeProvider, house, street, withReverse } from './helpers.js';

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

const settle = () => vi.advanceTimersByTimeAsync(300);

it('sends one request after the last key, near the map center', async () => {
  const provider = fakeProvider();
  const search = createSearch({ provider, map: fakeMap() });
  search.query('downi');
  search.query('downing');
  await settle();
  expect(provider.search).toHaveBeenCalledTimes(1);
  expect(provider.search.mock.calls[0]?.[0]).toEqual({ text: 'downing', limit: 5, near: { lng: -170, lat: 10 } });
  expect(search.state.status).toBe('ready');
});

it('does not search short texts', async () => {
  const provider = fakeProvider();
  createSearch({ provider }).query('ab ');
  await settle();
  expect(provider.search).not.toHaveBeenCalled();
});

it('ignores an old answer that arrives late', async () => {
  const provider = fakeProvider();
  const answers: ((places: ProviderPlace[]) => void)[] = [];
  provider.search.mockImplementation(() => new Promise((resolve) => void answers.push(resolve)));
  const search = createSearch({ provider });
  search.query('first');
  await settle();
  search.query('second');
  await settle();
  answers[1]?.([house]);
  answers[0]?.([street]);
  await settle();
  expect(provider.search.mock.calls[0]?.[1].aborted).toBe(true);
  expect(search.state.results.map(({ id }) => id)).toEqual(['N2']);
});

it('asks to check the pin only when a number was not found', async () => {
  const search = createSearch({ provider: fakeProvider(), map: fakeMap() });
  search.query('treinta y tres 600');
  await settle();
  search.select(search.state.results[0]!);
  expect(search.state.needsConfirmation).toBe(true);

  search.query('treinta y tres');
  await settle();
  search.select(search.state.results[0]!);
  expect(search.state.needsConfirmation).toBe(false);
});

it('returns the position of the pin once confirmed', async () => {
  const map = fakeMap();
  const search = createSearch({ provider: fakeProvider(), map });
  const confirmed = vi.fn();
  search.on('confirm', confirmed);
  search.query('treinta y tres 600');
  await settle();
  search.select(search.state.results[0]!);
  map.drag({ lng: -55.2, lat: -34.3 });
  search.confirm();
  expect(confirmed.mock.calls[0]?.[0]).toMatchObject({
    accuracy: 'confirmed',
    missingNumbers: ['600'],
    position: { lng: -55.2, lat: -34.3 },
  });
  expect(search.state.needsConfirmation).toBe(false);
});

it('reports errors and recovers', async () => {
  const provider = fakeProvider();
  provider.search.mockRejectedValueOnce(new Error('down'));
  const search = createSearch({ provider });
  search.query('downing');
  await settle();
  expect(search.state).toMatchObject({ status: 'error', results: [] });
  search.query('downing s');
  await settle();
  expect(search.state).toMatchObject({ status: 'ready', error: null });
});

it('moves the selection to another map', async () => {
  const first = fakeMap();
  const second = fakeMap();
  const search = createSearch({ provider: fakeProvider(), map: first });
  search.query('downing');
  await settle();
  search.select(search.state.results[1]!);
  search.setMap(second);
  expect(first.removePin).toHaveBeenCalled();
  expect(second.setPin).toHaveBeenCalledTimes(1);
});

it('rejects a provider on a map it does not allow', () => {
  const provider = { ...fakeProvider(), allowedMaps: ['google'] };
  expect(() => createSearch({ provider, map: fakeMap('leaflet') })).toThrow('can only be shown on: google');
  expect(() => createSearch({ provider, map: fakeMap('google') })).not.toThrow();
});

it('does not answer after destroy', async () => {
  const search = createSearch({ provider: fakeProvider() });
  const change = vi.fn();
  search.query('downing');
  search.on('change', change);
  search.destroy();
  await settle();
  expect(change).not.toHaveBeenCalled();
});

it('puts the typed address first', async () => {
  const search = createSearch({ provider: fakeProvider([street, house]) });
  search.query('10 downing street');
  await settle();
  expect(search.state.results.map(({ id }) => id)).toEqual(['N2', 'W1']);
});

it('asks to check the pin of a place without the typed number', async () => {
  const shop: ProviderPlace = { ...house, kind: 'poi', title: 'Corso Roma', address: { city: 'Noventa di Piave' } };
  const search = createSearch({ provider: fakeProvider([shop]), map: fakeMap() });
  search.query('via del corso 300, roma');
  await settle();
  search.select(search.state.results[0]!);
  expect(search.state.needsConfirmation).toBe(true);
});

it('waits for submit when the provider does not allow autocomplete', async () => {
  const provider = { ...fakeProvider(), autocomplete: false };
  const search = createSearch({ provider });
  search.query('downing');
  await settle();
  expect(provider.search).not.toHaveBeenCalled();
  search.submit();
  search.submit();
  await settle();
  expect(provider.search).toHaveBeenCalledTimes(1);
  expect(search.state.status).toBe('ready');
});

it('submits at once without repeating the request', async () => {
  const provider = fakeProvider();
  const search = createSearch({ provider });
  search.query('downing');
  search.submit();
  await settle();
  expect(provider.search).toHaveBeenCalledTimes(1);
});

it('updates the address when the pin moves', async () => {
  const map = fakeMap();
  const search = createSearch({ provider: withReverse(), map });
  search.select({ ...street, accuracy: 'street', missingNumbers: [] });
  map.drag(house.position);
  await settle();
  expect(search.state.selected).toMatchObject({ title: house.title, accuracy: 'address', position: house.position });
});

it('keeps the typed number as missing when the pin moves', async () => {
  const map = fakeMap();
  const search = createSearch({ provider: withReverse(), map });
  search.select({ ...street, accuracy: 'street', missingNumbers: ['600'] });
  map.drag(house.position);
  await settle();
  expect(search.state.selected).toMatchObject({ title: 'Downing Street', accuracy: 'street', missingNumbers: ['600'] });
});

it('keeps the new position when its address fails', async () => {
  const map = fakeMap();
  const provider = withReverse();
  provider.reverse.mockRejectedValue(new Error('down'));
  const search = createSearch({ provider, map });
  search.select({ ...street, accuracy: 'street', missingNumbers: [] });
  map.drag(house.position);
  await settle();
  expect(search.state).toMatchObject({ status: 'idle', selected: { title: street.title, position: house.position } });
});

it('selects the address of a position', async () => {
  const map = fakeMap();
  const search = createSearch({ provider: withReverse(), map });
  await search.pick(house.position);
  expect(search.state).toMatchObject({ selected: { id: 'N2', accuracy: 'address' }, needsConfirmation: true });
  expect(map.setPin).toHaveBeenCalled();
});

it('has no selection where there are no addresses', async () => {
  const search = createSearch({ provider: withReverse(null) });
  await search.pick(house.position);
  expect(search.state).toMatchObject({ status: 'ready', results: [], selected: null });
});

it('reports when the location is not available', async () => {
  const search = createSearch({ provider: withReverse() });
  await search.locate();
  expect(search.state.error?.name).toBe('LocationError');
});

it('gives the newest state last when a listener selects', async () => {
  const search = createSearch({ provider: fakeProvider([house]) });
  search.on('change', ({ results }) => {
    if (results[0]) search.select(results[0]);
  });
  const later = vi.fn();
  search.on('change', later);
  search.query('downing');
  await settle();
  expect(search.state.selected).not.toBeNull();
  expect(later.mock.lastCall?.[0]).toBe(search.state);
});

it('does not add a pin when a listener clears the selection', () => {
  const map = fakeMap();
  const search = createSearch({ provider: fakeProvider(), map });
  search.on('change', ({ selected }) => selected && search.clear());
  search.select({ ...house, accuracy: 'address', missingNumbers: [] });
  expect(map.setPin).not.toHaveBeenCalled();
});

it('does not hide an error of the map', async () => {
  const map = fakeMap();
  map.show.mockImplementation(() => {
    throw new Error('map');
  });
  const search = createSearch({ provider: withReverse(), map });
  await expect(search.pick(house.position)).rejects.toThrow('map');
});

it('runs the other listeners when one fails', () => {
  const errors: unknown[] = [];
  vi.stubGlobal('queueMicrotask', (task: () => void) => {
    try {
      task();
    } catch (error) {
      errors.push(error);
    }
  });
  const search = createSearch({ provider: fakeProvider() });
  const later = vi.fn();
  search.on('select', () => {
    throw new Error('app');
  });
  search.on('select', later);
  search.select({ ...house, accuracy: 'address', missingNumbers: [] });
  vi.unstubAllGlobals();
  expect(later).toHaveBeenCalledTimes(1);
  expect(errors).toHaveLength(1);
});

it('does not keep the accuracy of a moved pin without a new address', async () => {
  const map = fakeMap();
  const provider = withReverse();
  provider.reverse.mockRejectedValue(new Error('offline'));
  const search = createSearch({ provider, map });
  search.select({ ...house, accuracy: 'address', missingNumbers: [] });
  search.confirm();
  map.drag({ lng: 5, lat: 5 });
  await settle();
  expect(search.state).toMatchObject({ needsConfirmation: true, selected: { accuracy: 'street' } });
});

it('keeps the question about the pin in another map', () => {
  const search = createSearch({ provider: fakeProvider() });
  search.select({ ...street, accuracy: 'street', missingNumbers: ['600'] });
  search.setMap(fakeMap());
  expect(search.state.needsConfirmation).toBe(true);
  search.confirm();
  search.setMap(fakeMap());
  expect(search.state.needsConfirmation).toBe(false);
});

it('reports a malformed answer of a provider', async () => {
  const provider = fakeProvider();
  provider.search.mockResolvedValue(null as never);
  const search = createSearch({ provider });
  const onError = vi.fn();
  search.on('error', onError);
  search.query('downing');
  await settle();
  expect(search.state.status).toBe('error');
  expect(onError).toHaveBeenCalledTimes(1);
});

it('does not continue when a listener destroys the search', async () => {
  const start = () => {
    const map = fakeMap();
    const provider = withReverse();
    const search = createSearch({ provider, map });
    search.on('change', () => search.destroy());
    return { map, provider, search };
  };
  const typing = start();
  typing.search.query('downing');
  await settle();
  expect(typing.provider.search).not.toHaveBeenCalled();
  const picking = start();
  await picking.search.pick(house.position);
  expect(picking.map.setPin).not.toHaveBeenCalled();
});

it('keeps a confirmation made while the pin moves', async () => {
  const map = fakeMap();
  const search = createSearch({ provider: withReverse(), map });
  search.select({ ...house, accuracy: 'address', missingNumbers: [] });
  search.on('change', ({ needsConfirmation }) => needsConfirmation && search.confirm());
  map.drag({ lng: 5, lat: 5 });
  await settle();
  expect(search.state.selected?.accuracy).toBe('confirmed');
});

it('does not call a listener removed by another one', () => {
  const search = createSearch({ provider: fakeProvider() });
  const removed = vi.fn();
  let stop = () => {};
  search.on('select', () => stop());
  stop = search.on('select', removed);
  search.select({ ...house, accuracy: 'address', missingNumbers: [] });
  expect(removed).not.toHaveBeenCalled();
});
