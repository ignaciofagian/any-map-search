import type { Address, Bounds, PlaceKind, Provider, ProviderPlace } from '../core/types.js';
import { compact, joinParts, streetLine } from './address.js';
import { endpoint, getJson } from './request.js';

export interface PhotonOptions {
  /** The public server is only for light use. */
  url?: string;
  languages?: string[];
}

interface PhotonFeature {
  properties: {
    osm_type?: string;
    osm_id?: number;
    osm_key?: string;
    type?: string;
    name?: string;
    housenumber?: string;
    street?: string;
    district?: string;
    city?: string;
    county?: string;
    state?: string;
    postcode?: string;
    country?: string;
    countrycode?: string;
    /** [west, north, east, south] */
    extent?: [number, number, number, number];
  };
  geometry: { coordinates: [number, number] };
}

function kindOf({ type, name, housenumber }: PhotonFeature['properties']): PlaceKind {
  if (type === 'street') return 'street';
  if (type !== 'house' && type !== 'other') return 'area';
  return housenumber && !name ? 'address' : 'poi';
}

function toPlace(feature: PhotonFeature): ProviderPlace {
  const p = feature.properties;
  const [lng, lat] = feature.geometry.coordinates;
  const kind = kindOf(p);
  const street = kind === 'street' ? p.name : p.street;
  const line = streetLine(street, p.housenumber, p.countrycode);
  const title = p.name ?? (line || joinParts(p.city, p.country));
  const bounds: Bounds | undefined = p.extent && [p.extent[0], p.extent[3], p.extent[2], p.extent[1]];
  return {
    id: `${p.osm_type}${p.osm_id}`,
    kind,
    title,
    subtitle: joinParts(line === title ? undefined : line, p.district, p.city, p.state, p.country),
    position: { lng, lat },
    ...(bounds && { bounds }),
    address: compact<Address>({
      name: kind === 'street' ? undefined : p.name,
      houseNumber: p.housenumber,
      street,
      district: p.district,
      city: p.city ?? (p.type === 'city' ? p.name : undefined),
      county: p.county,
      state: p.state,
      postcode: p.postcode,
      country: p.country,
      countryCode: p.countrycode?.toUpperCase(),
    }),
    raw: feature,
  };
}

export function photon(options: PhotonOptions = {}): Provider {
  const { url = 'https://photon.komoot.io', languages = ['en', 'de', 'fr'] } = options;

  const get = async (path: string, params: URLSearchParams, language: string | undefined, signal: AbortSignal) => {
    const request = endpoint(path, url);
    const lang = language?.split('-')[0]!.toLowerCase();
    if (lang && languages.includes(lang)) params.set('lang', lang);
    request.search = String(params);
    const { features } = await getJson<{ features: PhotonFeature[] }>('Photon', request, signal);
    return features.map(toPlace);
  };

  return {
    name: 'Photon',
    attribution: [
      { text: 'Photon', url: 'https://photon.komoot.io' },
      { text: '© OpenStreetMap', url: 'https://www.openstreetmap.org/copyright' },
    ],
    search({ text, limit, language, near, countries }, signal) {
      const params = new URLSearchParams({ q: text, limit: String(limit) });
      for (const country of countries ?? []) params.append('countrycode', country);
      if (near) {
        params.set('lat', String(near.lat));
        params.set('lon', String(near.lng));
      }
      return get('api/', params, language, signal);
    },
    async reverse({ position, language }, signal) {
      const params = new URLSearchParams({ lat: String(position.lat), lon: String(position.lng), limit: '1' });
      const [place = null] = await get('reverse', params, language, signal);
      return place;
    },
  };
}
