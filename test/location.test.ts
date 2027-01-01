import { expect, it } from 'vitest';
import { describe } from '../src/core/location.js';
import { house, street } from './helpers.js';

it('keeps the number of a close house', () => {
  const position = { lng: house.position.lng + 0.0001, lat: house.position.lat };
  expect(describe(house, position, true)).toMatchObject({ kind: 'address', title: house.title, position });
});

it('uses only the street of a distant house', () => {
  const position = { lng: house.position.lng + 0.01, lat: house.position.lat };
  const place = describe(house, position, true);
  expect(place).toMatchObject({ kind: 'street', title: 'Downing Street', subtitle: 'London', position });
  expect(place.address.houseNumber).toBeUndefined();
});

it('does not replace a typed number with the one next door', () => {
  expect(describe(house, house.position, false).address).toEqual({ street: 'Downing Street', city: 'London' });
});

it('does not keep the bounds of the whole street', () => {
  expect(describe({ ...street, bounds: [0, 0, 1, 1] }, house.position, true).bounds).toBeUndefined();
});

it('measures across the antimeridian', () => {
  const found = { ...house, position: { lng: 179.99999, lat: 0 } };
  expect(describe(found, { lng: -179.99999, lat: 0 }, true).address.houseNumber).toBe('10');
});
