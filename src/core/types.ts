export interface Position {
  lng: number;
  lat: number;
}

/** [west, south, east, north] */
export type Bounds = [number, number, number, number];

export type PlaceKind = 'address' | 'street' | 'poi' | 'area';

/**
 * - `address`: the typed street and number were found.
 * - `street`: a street, or a house other than the typed one.
 * - `poi`: a named place.
 * - `area`: a city, region or country.
 * - `confirmed`: the user accepted the pin.
 */
export type Accuracy = PlaceKind | 'confirmed';

export interface Address {
  name?: string;
  houseNumber?: string;
  street?: string;
  district?: string;
  city?: string;
  county?: string;
  state?: string;
  postcode?: string;
  country?: string;
  countryCode?: string;
}

export interface ProviderPlace {
  id: string;
  kind: PlaceKind;
  title: string;
  subtitle: string;
  position: Position;
  bounds?: Bounds;
  address: Address;
  /** Everything known about the place, to compare with what was typed. */
  fullText?: string;
  /** Original provider response. */
  raw: unknown;
}

export interface Place extends ProviderPlace {
  accuracy: Accuracy;
  /** Typed numbers that are not in the result. */
  missingNumbers: string[];
}

export interface Attribution {
  text: string;
  url: string;
}

export interface ProviderQuery {
  text: string;
  limit: number;
  language?: string;
  near?: Position;
  countries?: string[];
}

export interface ReverseQuery {
  position: Position;
  language?: string;
}

export interface Provider {
  name: string;
  attribution: Attribution[];
  /** Maps the terms of the provider allow. Any map when omitted. */
  allowedMaps?: string[];
  /** `false` when the provider does not allow searching while typing. */
  autocomplete?: boolean;
  search(query: ProviderQuery, signal: AbortSignal): Promise<ProviderPlace[]>;
  /** Finds the closest address to a position. */
  reverse?(query: ReverseQuery, signal: AbortSignal): Promise<ProviderPlace | null>;
}

export interface MapAdapter {
  name: string;
  /** The map itself. Two adapters of the same map are the same for React. */
  target?: unknown;
  getCenter(): Position | null;
  show(place: ProviderPlace): void;
  setPin(position: Position, onMove: (position: Position) => void): void;
  removePin(): void;
  /** Adds an element to a corner of the map and returns how to remove it. */
  mount(element: HTMLElement): () => void;
}
