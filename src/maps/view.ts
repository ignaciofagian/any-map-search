import type { Bounds, ProviderPlace } from '../core/types.js';

const MARGIN = 40;
const BOX_WIDTH = 370;
const BOX_HEIGHT = 220;

export const MAX_ZOOM = 17;

/** Bounds of a place, with the east after the west also when they cross the antimeridian. */
export function boundsOf({ position: { lng, lat }, bounds = [lng, lat, lng, lat] }: ProviderPlace): Bounds {
  const [west, south, east, north] = bounds;
  return [west, south, east < west ? east + 360 : east, north];
}

/** Space around the place. On small maps it leaves the pin below the search box. */
export function paddingOf(width: number, height: number, hasBox: boolean) {
  const isCovered = hasBox && width < BOX_WIDTH * 2;
  // More padding than map leaves no place to show.
  const x = Math.min(MARGIN, width / 4);
  const y = Math.min(MARGIN, height / 4);
  const top = isCovered ? Math.max(y, Math.min(BOX_HEIGHT, height * 0.6)) : y;
  return { top, right: x, bottom: y, left: x };
}
