import { Control, DivIcon, DomEvent, Marker, type Map } from 'leaflet';
import type { MapAdapter, Position } from '../core/types.js';
import { createPin, moveWithKeys, type PinOptions } from './pin.js';
import { boundsOf, MAX_ZOOM, paddingOf } from './view.js';

/** Negative padding, as if the map were 300 pixels wide. */
const HIDDEN = { top: -150, right: -150, bottom: -150, left: -150 };

export function leaflet(map: Map, options: PinOptions = {}): MapAdapter {
  const { anchor = 'bottom' } = options;
  let hasBox = false;
  let pin: Marker | undefined;
  let cancelKeys: (() => void) | undefined;
  let onMove: ((position: Position) => void) | undefined;

  return {
    name: 'leaflet',
    target: map,
    getCenter() {
      try {
        const { lng, lat } = map.getCenter();
        return { lng, lat };
      } catch {
        return null; // The map has no view yet.
      }
    },
    show(place) {
      const [west, south, east, north] = boundsOf(place);
      const { x, y } = map.getSize();
      // A hidden map has no size, and Leaflet would use the closest zoom for a whole country.
      const { top, right, bottom, left } = x && y ? paddingOf(x, y, hasBox) : HIDDEN;
      map.fitBounds([[south, west], [north, east]], {
        paddingTopLeft: [left, top],
        paddingBottomRight: [right, bottom],
        maxZoom: MAX_ZOOM,
      });
    },
    setPin(position, listener) {
      onMove = listener;
      if (!pin) {
        const element = createPin(options);
        element.style.transform = anchor === 'center' ? 'translate(-50%, -50%)' : 'translate(-50%, -100%)';
        const icon = new DivIcon({ html: element, className: '', iconSize: [0, 0] });
        const marker = new Marker([position.lat, position.lng], { icon, draggable: true, keyboard: false });
        const drop = () => {
          const { lng, lat } = marker.getLatLng();
          onMove?.({ lng, lat });
        };
        marker.on('dragend', drop);
        const move = (x: number, y: number) =>
          marker.setLatLng(map.containerPointToLatLng(map.latLngToContainerPoint(marker.getLatLng()).add([x, y])));
        cancelKeys = moveWithKeys(element, move, drop);
        pin = marker.addTo(map);
      }
      pin.setLatLng([position.lat, position.lng]);
    },
    removePin() {
      cancelKeys?.();
      pin?.remove();
      pin = undefined;
    },
    mount(element) {
      const wrapper = document.createElement('div');
      wrapper.className = 'ams-control';
      wrapper.append(element);
      DomEvent.disableClickPropagation(wrapper);
      // The chosen option is already removed when Leaflet looks for its parents.
      DomEvent.on(wrapper, 'click', DomEvent.stopPropagation);
      DomEvent.disableScrollPropagation(wrapper);
      const control = new Control({ position: 'topleft' });
      control.onAdd = () => wrapper;
      control.addTo(map);
      hasBox = true;
      return () => {
        hasBox = false;
        control.remove();
      };
    },
  };
}
