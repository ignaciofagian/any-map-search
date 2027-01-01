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

const built = (street: string, houseNumber: string, city: string) => ({
  ...house,
  title: `${houseNumber} ${street}`,
  subtitle: city,
  address: { houseNumber, street, city },
});

it.each([
  ['100 N Main St, Springfield', 'South Main Street', '100', 'Springfield'],
  ['1200 E Street Northwest, Washington', 'Kirby Street Northwest', '1200', 'Washington'],
  ['500 Pine Street NW, Atlanta', 'Pine Street Northeast', '500', 'Atlanta'],
  ['Calle Delgado 10, Madrid', 'Calle de Goya', '10', 'Madrid'],
  ['10 Park Street, London', 'Parker Street', '10', 'London'],
  ['10 Churchill Street, London', 'Church Street', '10', 'London'],
  ['10 London Road, Croydon', 'Croydon Road', '10', 'London'],
  ['Calle Toledo 10, Madrid', 'Calle de Madrid', '10', 'Toledo'],
  ['18 de Julio, Montevideo', 'Avenida 18 de Julio', '18', 'Montevideo'],
  ['Carrera 7 26-20, Bogota', 'Carrera 26', '7-20', 'Bogotá'],
  ['राम मार्ग 10', 'रमा मार्ग', '10', 'दिल्ली'],
  ['Calle Mayor, Madrid', 'Calle Mayor', '-', 'Madrid'],
])('does not take %s for %s %s', (query, street, houseNumber, city) => {
  expect(assess(query, built(street, houseNumber, city)).accuracy).toBe('street');
});

it.each([
  ['100 N Main St, Springfield', 'North Main Street', '100', 'Springfield'],
  ['1200 E St NW, Washington', 'E Street Northwest', '1200', 'Washington'],
  ['18 de Julio 1234, Montevideo', 'Avenida 18 de Julio', '1234', 'Montevideo'],
  ['Carrera 7 26-20, Bogota', 'Carrera 7', '26-20', 'Bogotá'],
  ['شارع النيل ١٠', 'شارع النيل', '10', 'القاهرة'],
  ['Norrebrogade 10', 'Nørrebrogade', '10', 'København'],
  ['Friedrichstr. 43, Berlin', 'Friedrichstraße', '43', 'Berlin'],
  ['Madrid, Gran Via 28', 'Gran Vía', '28', 'Madrid'],
  ['221B Baker Street London', 'Baker Street', '221B', 'London'],
  ['10 Downing St SW1A 2AA', 'Downing Street', '10', 'London SW1A 2AA'],
])('takes %s for %s %s', (query, street, houseNumber, city) => {
  expect(assess(query, built(street, houseNumber, city))).toEqual({ accuracy: 'address', missingNumbers: [] });
});

it('reports a house number that is also in the street or the postcode', () => {
  const mitre = { ...street, title: 'Mitre', address: { street: 'Mitre', city: 'Olivos', postcode: '1636' } };
  expect(assess('Mitre 1636, Olivos', mitre).missingNumbers).toEqual(['1636']);
  expect(assess('Mitre, 1636 Olivos', mitre).missingNumbers).toEqual([]);
  const julio = { ...street, title: '18 de Julio', address: { street: '18 de Julio' } };
  expect(assess('18 de Julio 18', julio).missingNumbers).toEqual(['18']);
});

it.each([
  ['100 S Main St, Springfield', 'North Main Street', '100', 'Springfield'],
  ['100 Main St, Springfield', 'North Main Street', '100', 'Springfield'],
  ['12 Avenue A, New York', 'Avenue B', '12', 'New York'],
  ['Calle C 10, Sevilla', 'Calle A', '10', 'Sevilla'],
  ['10 Oak St, Dallas', 'Oakwood Street', '10', 'Dallas'],
  ['10 Oak Hill Ct, Dallas', 'Oak Hill Drive', '10', 'Dallas'],
  ['10 Park Road, London', 'Holland Park Road', '10', 'London'],
  ['Calle Sol 5, Madrid', 'Calle Soledad', '5', 'Madrid'],
  ['Av. Santa Fe 1000, Santa Fe', 'Avenida Santa Fe', '1000', 'Buenos Aires'],
  ['Calle San Martín 10, San Juan', 'Calle San Juan', '10', 'San Martín'],
  ['Rua Direita, S/N, Lisboa', 'Rua Direita', 'S/N', 'Lisboa'],
  ['부산 중앙로 10', '중앙로', '10', '대구광역시'],
])('does not take %s for %s %s, %s', (query, street, houseNumber, city) => {
  expect(assess(query, built(street, houseNumber, city)).accuracy).toBe('street');
});

it.each([
  ['10 Mill Ln, York', 'Mill Lane', '10', 'York'],
  ['10 Kings Road, London', "King's Road", '10', 'London'],
  ['80 Saint Marks Pl, New York', 'St. Marks Place', '80', 'New York'],
  ['Cra 7 # 26-20, Bogotá', 'Carrera 7', '26-20', 'Bogotá'],
  ['Rua Augusta, 1500 - São Paulo', 'Rua Augusta', '1500', 'São Paulo'],
  ['Calle Mayor, nº 5, Madrid', 'Calle Mayor', '5', 'Madrid'],
  ['Calle Treinta y Tres 600, Minas', 'Treinta y Tres', '600', 'Minas'],
  ['ул. Ленина, д. 5, Москва', 'улица Ленина', '5', 'Москва'],
  ['서울 세종대로 110', '세종대로', '110', '서울특별시'],
])('takes %s for %s %s, %s', (query, street, houseNumber, city) => {
  expect(assess(query, built(street, houseNumber, city))).toEqual({ accuracy: 'address', missingNumbers: [] });
});

it.each([
  ['100 Main St, Springfield, IL', 'address'],
  ['100 Main St Springfield IL', 'address'],
  ['100 Main St, Springfield, IL 62701-1234', 'address'],
  ['100 Main St, Springfield, MA', 'street'],
  ['100 Main St Springfield MA', 'street'],
])('checks the state and the postcode of %s', (query, accuracy) => {
  const place = built('Main Street', '100', 'Springfield');
  const address = { ...place.address, state: 'Illinois', postcode: '62701' };
  expect(assess(query, { ...place, address }).accuracy).toBe(accuracy);
});

it('accepts postcodes with another spacing', () => {
  const place = built('Damrak', '1', 'Amsterdam');
  const address = { ...place.address, postcode: '1012LG' };
  expect(assess('Damrak 1, 1012 LG Amsterdam', { ...place, address }).accuracy).toBe('address');
});

it('reports a number that is only in the name or the district', () => {
  const place = built('Main Street', '5', 'Dublin');
  const studio = { ...place, title: 'Studio 24', address: { ...place.address, name: 'Studio 24' } };
  expect(assess('24 Main Street, Dublin', studio).missingNumbers).toEqual(['24']);
  const district = { ...place, address: { ...place.address, district: 'Dublin 10' } };
  expect(assess('10 Main Street, Dublin', district).missingNumbers).toEqual(['10']);
});

it('asks when the typed number is in another city', () => {
  const shop = { ...built('High Street', '10', 'London'), kind: 'poi' as const, title: 'Shop' };
  expect(assess('10 High Street, Oxford', shop).accuracy).toBe('street');
});

it.each([
  ['Calle Mayor 14, Madrid', 'Calle Mayor', '12;14', 'Madrid'],
  ['Calle Mayor 12A, Madrid', 'Calle Mayor', '12 A', 'Madrid'],
  ['Calle Mayor 12 A, Madrid', 'Calle Mayor', '12A', 'Madrid'],
  ['10 bis rue de Rivoli, Paris', 'Rue de Rivoli', '10bis', 'Paris'],
  ['350 Fifth Avenue, New York', '5th Avenue', '350', 'New York'],
  ['350 5th Ave, New York', 'Fifth Avenue', '350', 'New York'],
  ['Dr. Luis A. de Herrera 1000, Montevideo', 'Avenida Doctor Luis Alberto de Herrera', '1000', 'Montevideo'],
  ['Dr. Luis A. de Herrera 1000, Montevideo', 'Avenida Luis Alberto de Herrera', '1000', 'Montevideo'],
  ['Avda. Luis A. de Herrera 1000, Montevideo', 'Avenida Doctor Luis Alberto de Herrera', '1000', 'Montevideo'],
])('accepts %s for %s %s, %s', (query, street, houseNumber, city) => {
  expect(assess(query, built(street, houseNumber, city))).toEqual({ accuracy: 'address', missingNumbers: [] });
});

it.each([
  ['Calle Mayor 13, Madrid', 'Calle Mayor', '12;14', 'Madrid'],
  ['Calle Mayor 12 B, Madrid', 'Calle Mayor', '12A', 'Madrid'],
  ['Carrera 7 262-0, Bogota', 'Carrera 7', '26-20', 'Bogotá'],
  ['10 Oak Dr, Dallas', 'Oak Street', '10', 'Dallas'],
  ['Calle A 10, Sevilla', 'Calle Alberto', '10', 'Sevilla'],
  ['350 Fifth Avenue, New York', '6th Avenue', '350', 'New York'],
  ['Luis B. de Herrera 1000, Montevideo', 'Avenida Luis Alberto de Herrera', '1000', 'Montevideo'],
])('does not accept %s for %s %s, %s', (query, street, houseNumber, city) => {
  expect(assess(query, built(street, houseNumber, city)).accuracy).toBe('street');
});

it('knows the country in English and in the language of the search', () => {
  const place = built('Calle Mayor', '5', 'Madrid');
  const inSpain = { ...place, address: { ...place.address, country: 'España', countryCode: 'ES' } };
  expect(assess('Calle Mayor 5, Madrid, Spain', inSpain).accuracy).toBe('address');
  expect(assess('Calle Mayor 5, Madrid, Spagna', inSpain, 'it_IT').accuracy).toBe('address');
  expect(assess('Calle Mayor 5, Madrid, Colombia', inSpain).accuracy).toBe('street');
  const badCode = { ...place, address: { ...place.address, countryCode: '?' } };
  expect(assess('Calle Mayor 5, Madrid', badCode, 'not a language').accuracy).toBe('address');
});

it('knows that CABA is the city of Buenos Aires', () => {
  const place = built('Avenida Corrientes', '1000', 'Buenos Aires');
  const address = { ...place.address, state: 'Ciudad Autónoma de Buenos Aires' };
  expect(assess('Avda. Corrientes 1000, CABA', { ...place, address }).accuracy).toBe('address');
});
