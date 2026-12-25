import type { Address, PlaceKind, Provider, ProviderPlace } from '../core/types.js';
import { compact, joinParts, streetLine } from './address.js';
import { getJson } from './request.js';

export interface NominatimOptions {
  /** The public server allows one request per second and no autocomplete. */
  url?: string;
  /** Turn it on only for your own server. */
  autocomplete?: boolean;
}

interface NominatimResult {
  osm_type?: string;
  osm_id?: number;
  place_id: number;
  lat: string;
  lon: string;
  category: string;
  name?: string;
  display_name: string;
  address: Record<string, string | undefined>;
  /** [south, north, west, east] */
  boundingbox: [string, string, string, string];
}

function kindOf({ category, name, address }: NominatimResult): PlaceKind {
  if (category === 'highway' && name && name === address.road) return 'street';
  if (category === 'boundary' || (category === 'place' && !address.house_number)) return 'area';
  return address.house_number && !name ? 'address' : 'poi';
}

function toPlace(result: NominatimResult): ProviderPlace {
  const { address: a } = result;
  const kind = kindOf(result);
  const line = streetLine(a.road, a.house_number, a.country_code);
  const title = result.name || line || result.display_name;
  const district = a.suburb ?? a.city_district ?? a.neighbourhood;
  const city = a.city ?? a.town ?? a.village ?? a.municipality;
  const [south, north, west, east] = result.boundingbox.map(Number) as [number, number, number, number];
  return {
    id: `${result.osm_type ?? 'place'}/${result.osm_id ?? result.place_id}`,
    kind,
    title,
    subtitle: joinParts(...[line, district, city, a.state, a.country].filter((part) => part !== title)),
    position: { lng: Number(result.lon), lat: Number(result.lat) },
    bounds: [west, south, east, north],
    address: compact<Address>({
      name: kind === 'street' ? undefined : result.name,
      houseNumber: a.house_number,
      street: a.road,
      district,
      city,
      county: a.county,
      state: a.state,
      postcode: a.postcode,
      country: a.country,
      countryCode: a.country_code?.toUpperCase(),
    }),
    fullText: result.display_name,
    raw: result,
  };
}

export function nominatim(options: NominatimOptions = {}): Provider {
  const { url = 'https://nominatim.openstreetmap.org', autocomplete = false } = options;

  const get = <T>(path: string, params: Record<string, string>, language: string | undefined, signal: AbortSignal) => {
    const request = new URL(path, url.endsWith('/') ? url : `${url}/`);
    request.search = String(new URLSearchParams({ ...params, format: 'jsonv2', addressdetails: '1' }));
    if (language) request.searchParams.set('accept-language', language);
    return getJson<T>('Nominatim', request, signal);
  };

  return {
    name: 'Nominatim',
    autocomplete,
    attribution: [{ text: '© OpenStreetMap', url: 'https://www.openstreetmap.org/copyright' }],
    async search({ text, limit, language, countries }, signal) {
      const params = { q: text, limit: String(limit), ...(countries && { countrycodes: countries.join(',').toLowerCase() }) };
      const results = await get<NominatimResult[]>('search', params, language, signal);
      return results.map(toPlace);
    },
    async reverse({ position, language }, signal) {
      const params = { lat: String(position.lat), lon: String(position.lng) };
      const result = await get<NominatimResult | { error: string }>('reverse', params, language, signal);
      return 'error' in result ? null : toPlace(result);
    },
  };
}
