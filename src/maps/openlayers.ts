import type Map from 'ol/Map.js';
import Overlay from 'ol/Overlay.js';
import Control from 'ol/control/Control.js';
import { fromLonLat, toLonLat, transformExtent } from 'ol/proj.js';
import type { MapAdapter, Position } from '../core/types.js';
import { createPin, type PinOptions } from './pin.js';

export function openlayers(map: Map, options: PinOptions = {}): MapAdapter {
  const { anchor = 'bottom' } = options;
  const projection = () => map.getView().getProjection();
  const toMap = ({ lng, lat }: Position) => fromLonLat([lng, lat], projection());
  let pin: Overlay | undefined;
  let onMove: ((position: Position) => void) | undefined;

  const createOverlay = () => {
    const element = createPin(options);
    const overlay = new Overlay({ element, positioning: `${anchor}-center` });
    element.style.touchAction = 'none';
    element.addEventListener('pointerdown', (start) => {
      const from = map.getPixelFromCoordinate(overlay.getPosition()!);
      const move = (event: PointerEvent) => {
        const pixel = [from[0]! + event.clientX - start.clientX, from[1]! + event.clientY - start.clientY];
        overlay.setPosition(map.getCoordinateFromPixel(pixel));
      };
      const end = () => {
        element.removeEventListener('pointermove', move);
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
    show({ position, bounds }) {
      const view = map.getView();
      if (bounds) {
        const extent = transformExtent(bounds, 'EPSG:4326', projection());
        view.fit(extent, { padding: [40, 40, 40, 40], maxZoom: 17, duration: 500 });
      } else {
        view.animate({ center: toMap(position), zoom: 17, duration: 500 });
      }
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
      return () => void map.removeControl(control);
    },
  };
}
