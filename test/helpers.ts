import { vi } from 'vitest';
import type { MapAdapter, Position, Provider, ProviderPlace } from '../src/core/types.js';

export const street: ProviderPlace = {
  id: 'W1',
  kind: 'street',
  title: 'Treinta y Tres',
  subtitle: 'Minas, Lavalleja, Uruguay',
  position: { lng: -55.24, lat: -34.37 },
  address: { street: 'Treinta y Tres', city: 'Minas' },
  raw: null,
};

export const house: ProviderPlace = {
  id: 'N2',
  kind: 'address',
  title: '10 Downing Street',
  subtitle: 'London, United Kingdom',
  position: { lng: -0.12, lat: 51.5 },
  address: { houseNumber: '10', street: 'Downing Street', city: 'London' },
  raw: null,
};

export const fakeProvider = (places: ProviderPlace[] = [street, house]) =>
  ({
    name: 'Fake',
    attribution: [{ text: 'Fake data', url: 'https://example.com' }],
    search: vi.fn<Provider['search']>(async () => places),
  }) satisfies Provider;

export const withReverse = (found: ProviderPlace | null = house) => ({
  ...fakeProvider(),
  reverse: vi.fn<NonNullable<Provider['reverse']>>(async () => found),
});

export function fakeMap(name = 'fake') {
  let onMove: ((position: Position) => void) | undefined;
  const map = {
    name,
    getCenter: vi.fn(() => ({ lng: 190, lat: 10 })),
    show: vi.fn(),
    setPin: vi.fn((_: Position, listener: (position: Position) => void) => void (onMove = listener)),
    removePin: vi.fn(),
    mount: vi.fn((element: HTMLElement) => {
      document.body.append(element);
      return () => element.remove();
    }),
  } satisfies MapAdapter;
  return { ...map, drag: (position: Position) => onMove?.(position) };
}
