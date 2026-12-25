import type Map from 'ol/Map.js';
import Overlay from 'ol/Overlay.js';
import Control from 'ol/control/Control.js';
import { fromLonLat, getUserProjection, toLonLat, transformExtent } from 'ol/proj.js';
import type { MapAdapter, Position } from '../core/types.js';
import { createPin, type PinOptions } from './pin.js';
import { boundsOf, MAX_ZOOM, paddingOf } from './view.js';

const CLICK_TOLERANCE = 3;

export function openlayers(map: Map, options: PinOptions = {}): MapAdapter {
  const { anchor = 'bottom' } = options;
  const projection = () => getUserProjection() ?? map.getView().getProjection();
  const toMap = ({ lng, lat }: Position) => fromLonLat([lng, lat], projection());
  let hasBox = false;
  let pin: Overlay | undefined;
  let onMove: ((position: Position) => void) | undefined;

  const createOverlay = () => {
    const element = createPin(options);
    const overlay = new Overlay({ element, positioning: `${anchor}-center` });
    element.style.touchAction = 'none';
    element.addEventListener('pointerdown', (start) => {
      if (start.button !== 0) return;
      const from = map.getPixelFromCoordinate(overlay.getPosition()!);
      let moved = false;
      const move = (event: PointerEvent) => {
        const [x, y] = [event.clientX - start.clientX, event.clientY - start.clientY];
        if (!moved && Math.hypot(x, y) < CLICK_TOLERANCE) return;
        moved = true;
        overlay.setPosition(map.getCoordinateFromPixel([from[0]! + x, from[1]! + y]));
      };
      const end = () => {
        element.removeEventListener('pointermove', move);
        if (!moved) return;
        const [lng, lat] = toLonLat(overlay.getPosition()!, projection());
        onMove?.({ lng: lng!, lat: lat! });
      };
      element.setPointerCapture(start.pointerId);
      element.addEventListener('pointermove', move);
      element.addEventListener('lostpointercapture', end, { once: true });
    });
    return overlay;
  };

  return {
    name: 'openlayers',
    target: map,
    getCenter() {
      const [lng = 0, lat = 0] = toLonLat(map.getView().getCenter() ?? [0, 0], projection());
      return { lng, lat };
    },
    show(place) {
      const [width = 0, height = 0] = map.getSize() ?? [];
      const { top, right, bottom, left } = paddingOf(width, height, hasBox);
      const extent = transformExtent(boundsOf(place), 'EPSG:4326', projection());
      map.getView().fit(extent, { padding: [top, right, bottom, left], maxZoom: MAX_ZOOM, duration: 500 });
    },
    setPin(position, listener) {
      onMove = listener;
      if (!pin) {
        pin = createOverlay();
        map.addOverlay(pin);
      }
      pin.setPosition(toMap(position));
    },
    removePin() {
      if (pin) map.removeOverlay(pin);
      pin = undefined;
    },
    mount(element) {
      const wrapper = document.createElement('div');
      wrapper.className = 'ams-ol-control';
      wrapper.append(element);
      const control = new Control({ element: wrapper });
      map.addControl(control);
      hasBox = true;
      return () => {
        hasBox = false;
        map.removeControl(control);
      };
    },
  };
}
