import { Map as LeafletMap } from 'leaflet';
import OlMap from 'ol/Map.js';
import View from 'ol/View.js';
import { clearUserProjection, fromLonLat, useGeographic } from 'ol/proj.js';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createSearch } from '../src/core/search.js';
import type { Place, ProviderPlace } from '../src/core/types.js';
import { leaflet } from '../src/maps/leaflet.js';
import { openlayers } from '../src/maps/openlayers.js';
import { createSearchBox } from '../src/ui/search-box.js';
import { fakeProvider, house, withReverse } from './helpers.js';

let container: HTMLElement;

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('ResizeObserver', class {
    observe() {}
    unobserve() {}
    disconnect() {}
  });
  container = document.createElement('div');
  Object.defineProperties(container, { clientWidth: { value: 600 }, clientHeight: { value: 400 } });
  document.body.append(container);
});

afterEach(() => {
  clearUserProjection();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

const found = (place: ProviderPlace): Place => ({ ...place, accuracy: place.kind, missingNumbers: [] });
const fiji = found({ ...house, bounds: [177, -19, -178, -16] });
const olMap = () =>
  new OlMap({ target: container, controls: [], view: new View({ center: fromLonLat([-0.12, 51.5]), zoom: 10 }) });

it('does not click the Leaflet map when a result is chosen', async () => {
  const map = new LeafletMap(container, { center: [51.5, -0.12], zoom: 12, zoomAnimation: false });
  const onClick = vi.fn();
  map.on('click', onClick);
  const search = createSearch({ provider: fakeProvider(), map: leaflet(map) });
  const box = createSearchBox(search);
  search.query('downing');
  await vi.advanceTimersByTimeAsync(300);
  box.element.querySelector('.ams-title')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  expect(search.state.selected).not.toBeNull();
  expect(onClick).not.toHaveBeenCalled();
});

it('searches before the Leaflet map has a view', async () => {
  const search = createSearch({ provider: fakeProvider(), map: leaflet(new LeafletMap(container)) });
  search.query('downing');
  await vi.advanceTimersByTimeAsync(300);
  expect(search.state.status).toBe('ready');
});

it('shows bounds that cross the antimeridian', () => {
  const map = new LeafletMap(container, { center: [0, 0], zoom: 3, zoomAnimation: false });
  leaflet(map).show(fiji);
  expect(map.getCenter().lng).toBeCloseTo(179.5, 0);
  expect(() => openlayers(olMap()).show(fiji)).not.toThrow();
});

it('moves the OpenLayers pin only when it is dragged', async () => {
  const map = olMap();
  const provider = withReverse();
  const search = createSearch({ provider, map: openlayers(map) });
  search.select(found(house));
  map.getPixelFromCoordinate = () => [300, 200];
  map.getCoordinateFromPixel = () => fromLonLat([-0.13, 51.5]);
  const pin = map.getOverlays().item(0).getElement()!;
  pin.setPointerCapture = () => {};
  const drag = (clientX: number) => {
    pin.dispatchEvent(new MouseEvent('pointerdown'));
    pin.dispatchEvent(new MouseEvent('pointermove', { clientX }));
    pin.dispatchEvent(new Event('lostpointercapture'));
  };
  drag(1);
  expect(provider.reverse).not.toHaveBeenCalled();
  drag(20);
  expect(provider.reverse.mock.calls[0]?.[0].position.lng).toBeCloseTo(-0.13);
});

it('works with useGeographic of OpenLayers', () => {
  useGeographic();
  const map = new OlMap({ target: container, controls: [], view: new View({ center: [13.4, 52.52], zoom: 10 }) });
  const adapter = openlayers(map);
  expect(adapter.getCenter()?.lng).toBeCloseTo(13.4);
  adapter.setPin({ lng: 13.4, lat: 52.52 }, () => {});
  expect(map.getOverlays().item(0).getPosition()?.[0]).toBeCloseTo(13.4);
});
