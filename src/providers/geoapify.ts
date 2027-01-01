import type { Address, PlaceKind, Provider, ProviderPlace } from '../core/types.js';
import { compact, joinParts } from './address.js';
import { endpoint, getJson } from './request.js';

export interface GeoapifyOptions {
  apiKey: string;
  /** A proxy keeps the key on the server. */
  url?: string;
}

interface GeoapifyResult {
  place_id: string;
  result_type: string;
  lon: number;
  lat: number;
  name?: string;
  housenumber?: string;
  street?: string;
  suburb?: string;
  district?: string;
  city?: string;
  county?: string;
  state?: string;
  postcode?: string;
  country?: string;
  country_code?: string;
  formatted: string;
  address_line1?: string;
  address_line2?: string;
  bbox?: { lon1: number; lat1: number; lon2: number; lat2: number };
}

function kindOf({ result_type, housenumber }: GeoapifyResult): PlaceKind {
  if (result_type === 'street') return 'street';
  if (result_type === 'amenity') return 'poi';
  if (result_type === 'building') return housenumber ? 'address' : 'poi';
  return 'area';
}

function toPlace(result: GeoapifyResult): ProviderPlace {
  const { bbox } = result;
  return {
    id: result.place_id,
    kind: kindOf(result),
    title: result.address_line1 || result.formatted,
    subtitle: result.address_line2 || joinParts(result.city, result.state, result.country),
    position: { lng: result.lon, lat: result.lat },
    ...(bbox && { bounds: [bbox.lon1, bbox.lat1, bbox.lon2, bbox.lat2] as [number, number, number, number] }),
    address: compact<Address>({
      name: result.name,
      houseNumber: result.housenumber,
      street: result.street,
      district: result.district ?? result.suburb,
      city: result.city,
      county: result.county,
      state: result.state,
      postcode: result.postcode,
      country: result.country,
      countryCode: result.country_code?.toUpperCase(),
    }),
    fullText: joinParts(result.formatted, result.suburb, result.district),
    raw: result,
  };
}

export function geoapify(options: GeoapifyOptions): Provider {
  const { apiKey, url = 'https://api.geoapify.com/v1/geocode' } = options;

  const get = async (path: string, params: Record<string, string>, language: string | undefined, signal: AbortSignal) => {
    const request = endpoint(url, path, { ...params, format: 'json' });
    if (language) request.searchParams.set('lang', language.split(/[-_]/)[0]!.toLowerCase());
    if (apiKey) request.searchParams.set('apiKey', apiKey);
    const { results } = await getJson<{ results: GeoapifyResult[] }>('Geoapify', request, signal);
    return results.map(toPlace);
  };

  return {
    name: 'Geoapify',
    attribution: [
      { text: 'Powered by Geoapify', url: 'https://www.geoapify.com/' },
      { text: '© OpenStreetMap', url: 'https://www.openstreetmap.org/copyright' },
    ],
    search({ text, limit, language, near, countries }, signal) {
      const params = {
        text,
        limit: String(limit),
        ...(countries?.length && { filter: `countrycode:${countries.join(',').toLowerCase()}` }),
        ...(near && { bias: `proximity:${near.lng},${near.lat}` }),
      };
      return get('autocomplete', params, language, signal);
    },
    async reverse({ position, language }, signal) {
      const params = { lat: String(position.lat), lon: String(position.lng), limit: '1' };
      const [place = null] = await get('reverse', params, language, signal);
      return place;
    },
  };
}
