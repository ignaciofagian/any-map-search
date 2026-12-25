import { expect, it } from 'vitest';
import { createPin } from '../src/maps/pin.js';

it('has a default pin', () => {
  expect(createPin({}).querySelector('svg')).not.toBeNull();
});

it('uses a custom pin', () => {
  const image = new Image();
  const pin = createPin({ pin: () => image });
  expect([...pin.children]).toEqual([image]);
});

it('stops the browser from dragging images', () => {
  const event = new Event('dragstart', { bubbles: true, cancelable: true });
  const image = new Image();
  createPin({ pin: () => image });
  image.dispatchEvent(event);
  expect(event.defaultPrevented).toBe(true);
});
