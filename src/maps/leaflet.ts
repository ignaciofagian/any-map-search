import { Control, DivIcon, DomEvent, Marker, type Map } from 'leaflet';
import type { MapAdapter, Position } from '../core/types.js';
import { createPin, type PinOptions } from './pin.js';

export function leaflet(map: Map, options: PinOptions = {}): MapAdapter {
  const { anchor = 'bottom' } = options;
  let pin: Marker | undefined;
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
    show({ position, bounds }) {
      if (bounds) {
        const [west, south, east, north] = bounds;
        map.fitBounds([[south, west], [north, east < west ? east + 360 : east]], { padding: [40, 40], maxZoom: 17 });
      } else {
        map.setView([position.lat, position.lng], 17);
      }
    },
    setPin(position, listener) {
      onMove = listener;
      if (!pin) {
        const element = createPin(options);
        element.style.transform = anchor === 'center' ? 'translate(-50%, -50%)' : 'translate(-50%, -100%)';
        const icon = new DivIcon({ html: element, className: '', iconSize: [0, 0] });
        const marker = new Marker([position.lat, position.lng], { icon, draggable: true });
        marker.on('dragend', () => {
          const { lng, lat } = marker.getLatLng();
          onMove?.({ lng, lat });
        });
        pin = marker.addTo(map);
      }
      pin.setLatLng([position.lat, position.lng]);
    },
    removePin() {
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
      return () => void control.remove();
    },
  };
}
