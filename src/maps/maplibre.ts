import { Marker, type Map } from 'maplibre-gl';
import type { MapAdapter, Position } from '../core/types.js';
import { createPin, type PinOptions } from './pin.js';

export function maplibre(map: Map, options: PinOptions = {}): MapAdapter {
  const { anchor = 'bottom' } = options;
  let pin: Marker | undefined;
  let onMove: ((position: Position) => void) | undefined;

  return {
    name: 'maplibre',
    target: map,
    getCenter() {
      const { lng, lat } = map.getCenter();
      return { lng, lat };
    },
    show({ position, bounds }) {
      if (bounds) map.fitBounds(bounds, { padding: 40, maxZoom: 17 });
      else map.flyTo({ center: position, zoom: 17 });
    },
    setPin(position, listener) {
      onMove = listener;
      if (!pin) {
        const marker = new Marker({ element: createPin(options), anchor, draggable: true });
        marker.on('dragend', () => {
          const { lng, lat } = marker.getLngLat();
          onMove?.({ lng, lat });
        });
        pin = marker;
      }
      pin.setLngLat(position).addTo(map);
    },
    removePin() {
      pin?.remove();
      pin = undefined;
    },
    mount(element) {
      const wrapper = document.createElement('div');
      wrapper.className = 'maplibregl-ctrl ams-control';
      wrapper.append(element);
      const control = { onAdd: () => wrapper, onRemove: () => wrapper.remove() };
      map.addControl(control, 'top-left');
      return () => void map.removeControl(control);
    },
  };
}
