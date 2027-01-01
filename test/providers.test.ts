import { afterEach, expect, it, vi } from 'vitest';
import { geoapify } from '../src/providers/geoapify.js';
import { nominatim } from '../src/providers/nominatim.js';
import { photon } from '../src/providers/photon.js';

const signal = new AbortController().signal;

function answer(body: unknown, status = 200) {
  const mock = vi.fn(async (_: URL) => new Response(JSON.stringify(body), { status }));
  vi.stubGlobal('fetch', mock);
  return mock;
}

afterEach(() => vi.unstubAllGlobals());

// Taken from photon.komoot.io.
const photonStreet = {
  properties: {
    osm_type: 'W', osm_id: 404123762, osm_key: 'highway', type: 'street', name: 'Treinta y Tres', city: 'Minas',
    state: 'Lavalleja', country: 'Uruguay', postcode: '30000', countrycode: 'UY',
    extent: [-55.2450936, -34.3726383, -55.2442032, -34.3731988],
  },
  geometry: { type: 'Point', coordinates: [-55.2446484, -34.3729185] },
};
const photonHouse = {
  properties: {
    osm_type: 'N', osm_id: 944171957, osm_key: 'place', type: 'house', housenumber: '3456', street: 'Avenida Italia',
    district: 'Unión', city: 'Montevideo', state: 'Montevideo', country: 'Uruguay', countrycode: 'UY',
  },
  geometry: { type: 'Point', coordinates: [-56.1397055, -34.8868423] },
};

it('reads streets and houses from Photon', async () => {
  answer({ features: [photonStreet, photonHouse] });
  const [street, house] = await photon().search({ text: 'x', limit: 5 }, signal);
  expect(street).toMatchObject({
    kind: 'street',
    title: 'Treinta y Tres',
    subtitle: 'Minas, Lavalleja, Uruguay',
    bounds: [-55.2450936, -34.3731988, -55.2442032, -34.3726383],
    address: { street: 'Treinta y Tres', city: 'Minas' },
  });
  expect(house).toMatchObject({
    kind: 'address',
    title: 'Avenida Italia 3456',
    subtitle: 'Unión, Montevideo, Uruguay',
    position: { lng: -56.1397055, lat: -34.8868423 },
  });
});

it('sends Photon only the languages it supports', async () => {
  const fetch = answer({ features: [] });
  await photon().search({ text: 'x', limit: 5, language: 'es' }, signal);
  await photon().search({ text: 'x', limit: 5, language: 'de-AT' }, signal);
  expect(fetch.mock.calls.map(([url]) => url.searchParams.get('lang'))).toEqual([null, 'de']);
});

it('keeps the path of a custom Photon server', async () => {
  const fetch = answer({ features: [] });
  await photon({ url: 'https://example.com/geo' }).search({ text: 'a&b', limit: 3, near: { lng: 1, lat: 2 } }, signal);
  expect(String(fetch.mock.calls[0]?.[0])).toBe('https://example.com/geo/api/?q=a%26b&limit=3&lat=2&lon=1');
});

it('reads Geoapify results', async () => {
  const fetch = answer({
    results: [{
      place_id: 'abc', result_type: 'building', lon: 12.1, lat: 49.01, housenumber: '3', street: 'Lessingstraße',
      city: 'Regensburg', country: 'Germany', country_code: 'de', formatted: 'Lessingstraße 3, 93049 Regensburg, Germany',
      address_line1: 'Lessingstraße 3', address_line2: '93049 Regensburg, Germany',
    }],
  });
  const places = await geoapify({ apiKey: 'k' }).search({ text: 'x', limit: 5, near: { lng: 1, lat: 2 } }, signal);
  expect(places[0]).toMatchObject({ kind: 'address', title: 'Lessingstraße 3', address: { countryCode: 'DE' } });
  expect(fetch.mock.calls[0]?.[0].searchParams.get('bias')).toBe('proximity:1,2');
});

it('fails with the status of the provider', async () => {
  answer({}, 429);
  await expect(photon().search({ text: 'x', limit: 5 }, signal)).rejects.toMatchObject({ status: 429 });
});

it('limits the search to some countries', async () => {
  const fetch = answer({ features: [], results: [] });
  const query = { text: 'x', limit: 5, countries: ['AU', 'NZ'] };
  await photon().search(query, signal);
  await geoapify({ apiKey: 'k' }).search(query, signal);
  expect(fetch.mock.calls[0]?.[0].searchParams.getAll('countrycode')).toEqual(['AU', 'NZ']);
  expect(fetch.mock.calls[1]?.[0].searchParams.get('filter')).toBe('countrycode:au,nz');
});

// Taken from nominatim.openstreetmap.org.
const nominatimHouse = {
  place_id: 16083396, osm_type: 'node', osm_id: 7009150625, lat: '-34.3791696', lon: '-55.2350542', category: 'place',
  name: '', display_name: '451, Treinta y Tres, Minas, Lavalleja, 30000, Uruguay',
  address: { house_number: '451', road: 'Treinta y Tres', city: 'Minas', state: 'Lavalleja', country: 'Uruguay', country_code: 'uy' },
  boundingbox: ['-34.3792196', '-34.3791196', '-55.2351042', '-55.2350042'],
};

it('reads Nominatim results', async () => {
  const fetch = answer(nominatimHouse);
  const position = { lng: -55.2349039, lat: -34.3791745 };
  expect(await nominatim().reverse!({ position }, signal)).toMatchObject({
    kind: 'address',
    title: 'Treinta y Tres 451',
    subtitle: 'Minas, Lavalleja, Uruguay',
    bounds: [-55.2351042, -34.3792196, -55.2350042, -34.3791196],
    address: { houseNumber: '451', city: 'Minas', countryCode: 'UY' },
  });
  expect(fetch.mock.calls[0]?.[0].pathname).toBe('/reverse');
});

it('returns nothing where there are no addresses', async () => {
  const position = { lng: -30, lat: 0 };
  answer({ error: 'Unable to geocode' });
  expect(await nominatim().reverse!({ position }, signal)).toBeNull();
  answer({ features: [] });
  expect(await photon().reverse!({ position }, signal)).toBeNull();
  answer({ results: [] });
  expect(await geoapify({ apiKey: 'k' }).reverse!({ position }, signal)).toBeNull();
});

it('accepts a proxy on the same site and ignores empty countries', async () => {
  const fetch = answer({ results: [] });
  await geoapify({ apiKey: '', url: '/api/geocode' }).search({ text: 'x', limit: 5, language: 'fil', countries: [] }, signal);
  const url = fetch.mock.calls[0]![0];
  expect(url.href).toContain(`${location.origin}/api/geocode/autocomplete?`);
  expect(url.searchParams.get('lang')).toBe('fil');
  expect(url.searchParams.has('filter')).toBe(false);
});

it('keeps the path and the query of a proxy', async () => {
  const fetch = answer({ features: [] });
  await photon({ url: 'https://proxy.test/geo?token=abc' }).search({ text: 'x', limit: 5 }, signal);
  expect(String(fetch.mock.calls[0]![0])).toBe('https://proxy.test/geo/api/?token=abc&q=x&limit=5');
});

it('accepts Photon places without an id or with an empty name', async () => {
  const feature = (city: string, lng: number) => ({ properties: { city, name: '' }, geometry: { coordinates: [lng, 0] } });
  answer({ features: [feature('Oslo', 1), feature('Bergen', 2)] });
  const places = await photon().search({ text: 'x', limit: 5 }, signal);
  expect(places.map(({ title }) => title)).toEqual(['Oslo', 'Bergen']);
  expect(new Set(places.map(({ id }) => id)).size).toBe(2);
});

it('uses the hamlet when Nominatim has no city', async () => {
  const address = { road: 'Ruta 9', house_number: '5', hamlet: 'La Coronilla', country: 'Uruguay' };
  const result = { place_id: 1, lat: '1', lon: '1', category: 'building', display_name: 'Ruta 9 5', address, boundingbox: ['0', '1', '0', '1'] };
  vi.stubGlobal('fetch', async () => new Response(JSON.stringify([result])));
  const [place] = await nominatim().search({ text: 'ruta 9 5', limit: 1 }, new AbortController().signal);
  expect(place?.address.city).toBe('La Coronilla');
});

it('keeps both the district and the suburb of Geoapify', async () => {
  const result = { place_id: '1', result_type: 'building', lon: 1, lat: 1, district: 'Centro', suburb: 'Pocitos', formatted: 'Calle A 5' };
  vi.stubGlobal('fetch', async () => new Response(JSON.stringify({ results: [result] })));
  const [place] = await geoapify({ apiKey: 'k' }).search({ text: 'pocitos', limit: 1 }, new AbortController().signal);
  expect(place?.fullText).toBe('Calle A 5, Pocitos, Centro');
});
