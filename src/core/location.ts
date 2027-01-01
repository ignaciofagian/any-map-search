import type { Position, ProviderPlace } from './types.js';

export class LocationError extends Error {
  override name = 'LocationError';
}

export function currentPosition(): Promise<Position> {
  return new Promise((resolve, reject) => {
    if (!globalThis.navigator?.geolocation) {
      reject(new LocationError('Geolocation is not available'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve({ lng: coords.longitude, lat: coords.latitude }),
      ({ message }) => reject(new LocationError(message)),
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  });
}

export function moveTo<T extends ProviderPlace>(place: T, position: Position): T {
  const moved = { ...place, position };
  delete moved.bounds;
  return moved;
}

const METERS_PER_DEGREE = 111_320;
const NEARBY = 50;

function distance(a: Position, b: Position): number {
  // 179.9 and -179.9 are close.
  const x = (((a.lng - b.lng + 540) % 360) - 180) * Math.cos((a.lat * Math.PI) / 180);
  return Math.hypot(x, a.lat - b.lat) * METERS_PER_DEGREE;
}

/** Describes a position with the closest place, without borrowing the number or name of a distant one. */
export function describe(found: ProviderPlace, position: Position, keepNumber: boolean): ProviderPlace {
  const place = moveTo(found, position);
  const isPrecise = found.kind === 'address' || found.kind === 'poi';
  if (!isPrecise || (keepNumber && distance(found.position, position) <= NEARBY)) return place;

  const { houseNumber: _number, name: _name, ...address } = found.address;
  const { street, district, city, state, country } = address;
  const [title = found.title, ...rest] = [...new Set([street, district, city, state, country])].filter((part) => part);
  return { ...place, kind: street ? 'street' : 'area', title, subtitle: rest.join(', '), address };
}
