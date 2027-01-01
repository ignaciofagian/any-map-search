import { Marker, type Map } from 'maplibre-gl';
import type { MapAdapter, Position } from '../core/types.js';
import { createPin, moveWithKeys, type PinOptions } from './pin.js';
import { boundsOf, MAX_ZOOM, paddingOf } from './view.js';

export function maplibre(map: Map, options: PinOptions = {}): MapAdapter {
  const { anchor = 'bottom' } = options;
  let hasBox = false;
  let pin: Marker | undefined;
  let cancelKeys: (() => void) | undefined;
  let onMove: ((position: Position) => void) | undefined;

  // The map does not hear a release over the search box, and the pin would follow the mouse.
  const endDrag = ({ target, clientX, clientY }: MouseEvent) => {
    const canvas = map.getCanvasContainer();
    if (!canvas.contains(target as Node)) canvas.dispatchEvent(new MouseEvent('mouseup', { clientX, clientY }));
  };

  return {
    name: 'maplibre',
    target: map,
    getCenter() {
      const { lng, lat } = map.getCenter();
      return { lng, lat };
    },
    show(place) {
      const { clientWidth, clientHeight } = map.getContainer();
      map.fitBounds(boundsOf(place), {
        padding: paddingOf(clientWidth, clientHeight, hasBox),
        maxZoom: MAX_ZOOM,
        bearing: map.getBearing(),
      });
    },
    setPin(position, listener) {
      onMove = listener;
      if (!pin) {
        const element = createPin(options);
        element.addEventListener('mousedown', () => window.addEventListener('mouseup', endDrag, { once: true }));
        const marker = new Marker({ element, anchor, draggable: true });
        const drop = () => {
          const { lng, lat } = marker.getLngLat();
          onMove?.({ lng, lat });
        };
        marker.on('dragend', drop);
        const move = (x: number, y: number) => {
          const from = map.project(marker.getLngLat());
          marker.setLngLat(map.unproject([from.x + x, from.y + y]));
        };
        cancelKeys = moveWithKeys(element, move, drop);
        pin = marker;
      }
      pin.setLngLat(position).addTo(map);
    },
    removePin() {
      cancelKeys?.();
      pin?.remove();
      pin = undefined;
    },
    mount(element) {
      const wrapper = document.createElement('div');
      wrapper.className = 'maplibregl-ctrl ams-control';
      wrapper.append(element);
      const control = { onAdd: () => wrapper, onRemove: () => wrapper.remove() };
      map.addControl(control, 'top-left');
      hasBox = true;
      return () => {
        hasBox = false;
        map.removeControl(control);
      };
    },
  };
}
