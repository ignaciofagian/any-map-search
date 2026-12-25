import { expect, it } from 'vitest';
import { assess } from '../src/core/accuracy.js';
import { house, street } from './helpers.js';

it('keeps an address when its number was typed', () => {
  expect(assess('10 downing street', house)).toEqual({ accuracy: 'address', missingNumbers: [] });
});

it('lowers an address with a different number to its street', () => {
  expect(assess('12 downing street', house)).toEqual({ accuracy: 'street', missingNumbers: ['12'] });
});

it('reports the number missing from a street', () => {
  expect(assess('treinta y tres 600, minas', street)).toEqual({ accuracy: 'street', missingNumbers: ['600'] });
});

it('does not take numbers in the street name for house numbers', () => {
  const place = { ...street, title: '8 de Octubre', address: { street: '8 de Octubre' } };
  expect(assess('8 de octubre', place).missingNumbers).toEqual([]);
});

it('ignores accents and case', () => {
  const place = { ...street, title: 'Calle 5ª', address: { street: 'Calle 5ª', postcode: 'SW1A' } };
  expect(assess('CALLE 5ª sw1a', place).missingNumbers).toEqual([]);
});

it('accepts a named building at the typed address', () => {
  const place = { ...house, kind: 'poi' as const, title: 'Prime Minister' };
  expect(assess('10 downing street', place).accuracy).toBe('address');
  expect(assess('prime minister', place).accuracy).toBe('poi');
});

it('does not accept the typed number on another street', () => {
  const place = {
    ...house,
    title: 'Avenida República Argentina 4900',
    subtitle: 'Ministro Rivadavia, Adrogué, Buenos Aires, Argentina',
    address: {
      houseNumber: '4900',
      street: 'Avenida República Argentina',
      district: 'Ministro Rivadavia',
      city: 'Adrogué',
      state: 'Buenos Aires',
    },
  };
  expect(assess('avenida rivadavia 4900, buenos aires', place).accuracy).toBe('street');
});

it.each([
  ['mayor 5 madrid', 'Calle Mayor', '5', 'Madrid'],
  ['350 5th ave new york', '5th Avenue', '350', 'New York'],
  ['friedrichstrasse 43', 'Friedrichstraße', '43', 'Berlin'],
])('accepts %s', (query, street, houseNumber, city) => {
  const place = { ...house, title: street, subtitle: city, address: { street, houseNumber, city } };
  expect(assess(query, place).accuracy).toBe('address');
});

it('separates numbers from Japanese text', () => {
  const place = { ...street, title: '丸の内', subtitle: '東京都', address: {} };
  expect(assess('東京都丸の内1-9-1', place).missingNumbers).toEqual(['1', '9', '1']);
});

it('does not accept the same address in another city', () => {
  const place = {
    ...house,
    title: 'Treinta y Tres 600',
    subtitle: 'Canelones, Uruguay',
    address: { houseNumber: '600', street: 'Treinta y Tres', city: 'Canelones' },
  };
  expect(assess('treinta y tres 600, minas', place).accuracy).toBe('street');
  expect(assess('treinta y tres 600, canel', place).accuracy).toBe('address');
});

it('does not take a state for the city with the same name', () => {
  const inCity = (city: string) => ({
    ...house,
    title: 'Defensa 1000',
    subtitle: city,
    address: { houseNumber: '1000', street: 'Defensa', city, state: 'Buenos Aires' },
  });
  expect(assess('defensa 1000, buenos aires', inCity('Aldo Bonzi')).accuracy).toBe('street');
  expect(assess('defensa 1000, aldo bonzi, buenos aires', inCity('Aldo Bonzi')).accuracy).toBe('address');
  expect(assess('defensa 1000, buenos aires', inCity('Ciudad Autónoma de Buenos Aires')).accuracy).toBe('address');
});
