import { Map as LeafletMap } from 'leaflet';
import OlMap from 'ol/Map.js';
import View from 'ol/View.js';
import { clearUserProjection, fromLonLat, useGeographic } from 'ol/proj.js';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createSearch } from '../src/core/search.js';
import type { Place, ProviderPlace } from '../src/core/types.js';
import { leaflet } from '../src/maps/leaflet.js';
import { openlayers } from '../src/maps/openlayers.js';
import { paddingOf } from '../src/maps/view.js';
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

it('leaves the pin below the search box on a small map', () => {
  const map = new LeafletMap(container, { center: [0, 0], zoom: 3, zoomAnimation: false });
  const adapter = leaflet(map);
  const place = found({ ...house, position: { lng: 10, lat: 10 } });
  const y = () => map.latLngToContainerPoint([10, 10]).y;
  adapter.show(place);
  expect(y()).toBeCloseTo(200, -1);
  expect(map.getZoom()).toBe(17);
  map.setView([0, 0], 3);
  const unmount = adapter.mount(document.createElement('div'));
  adapter.show(place);
  expect(y()).toBeCloseTo(290, -1);
  unmount();
});

it('does not click the map when the pin is clicked', () => {
  const map = new LeafletMap(container, { center: [51.5, -0.12], zoom: 12 });
  const onClick = vi.fn();
  map.on('click', onClick);
  leaflet(map).setPin({ lng: -0.12, lat: 51.5 }, () => {});
  container.querySelector('.ams-pin')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  expect(onClick).not.toHaveBeenCalled();
});

it('has no center before the OpenLayers view has one', () => {
  expect(openlayers(new OlMap({ target: container, controls: [], view: new View() })).getCenter()).toBeNull();
});

it('does not use the closest zoom for a large place on a hidden Leaflet map', () => {
  const hidden = document.createElement('div');
  const map = new LeafletMap(hidden, { center: [0, 0], zoom: 3, zoomAnimation: false });
  leaflet(map).show(found({ ...house, bounds: [-3, 50, 3, 53] }));
  expect(map.getZoom()).toBeLessThan(8);
  expect(map.getCenter().lat).toBeCloseTo(51.5, 0);
});

it('leaves room for the place on any size of map', () => {
  for (const [width, height] of [[300, 70], [60, 400], [30, 30]] as const) {
    for (const hasBox of [true, false]) {
      const { top, right, bottom, left } = paddingOf(width, height, hasBox);
      expect(top + bottom).toBeLessThan(height);
      expect(left + right).toBeLessThan(width);
    }
  }
});

const press = (key: string, shiftKey = false) => {
  const event = new KeyboardEvent('keydown', { key, shiftKey, bubbles: true, cancelable: true });
  container.querySelector('.ams-pin')!.dispatchEvent(event);
  return event;
};

it('moves the pin with the arrow keys and answers once', () => {
  const map = new LeafletMap(container, { center: [51.5, -0.12], zoom: 12, zoomAnimation: false });
  const onMove = vi.fn();
  leaflet(map).setPin({ lng: -0.12, lat: 51.5 }, onMove);
  const from = map.latLngToContainerPoint([51.5, -0.12]);
  expect(press('ArrowRight').defaultPrevented).toBe(true);
  press('ArrowRight');
  press('ArrowUp', true);
  expect(press('Tab').defaultPrevented).toBe(false);
  expect(onMove).not.toHaveBeenCalled();
  vi.advanceTimersByTime(500);
  expect(onMove).toHaveBeenCalledTimes(1);
  const to = map.latLngToContainerPoint(onMove.mock.calls[0]![0]);
  expect([to.x - from.x, to.y - from.y]).toEqual([20, -1]);
});

it('answers at once when the pin loses the focus, and never after it is removed', () => {
  const map = new LeafletMap(container, { center: [51.5, -0.12], zoom: 12, zoomAnimation: false });
  const adapter = leaflet(map);
  const onMove = vi.fn();
  adapter.setPin({ lng: -0.12, lat: 51.5 }, onMove);
  press('ArrowLeft');
  container.querySelector('.ams-pin')!.dispatchEvent(new Event('blur'));
  vi.advanceTimersByTime(500);
  expect(onMove).toHaveBeenCalledTimes(1);
  press('ArrowLeft');
  adapter.removePin();
  vi.advanceTimersByTime(500);
  expect(onMove).toHaveBeenCalledTimes(1);
});
