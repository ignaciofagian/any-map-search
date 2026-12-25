import type { Accuracy, ProviderPlace } from './types.js';

const CJK = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]+/gu;

const tokens = (...parts: (string | undefined)[]): string[] =>
  parts
    .join(' ')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .normalize('NFC')
    .toLowerCase()
    .replace(/ß/g, 'ss')
    .replace(CJK, ' $& ')
    .match(/[\p{L}\p{N}]+/gu) ?? [];

const hasDigit = (token: string): boolean => /\p{N}/u.test(token);

// Prefixes also cover abbreviations and unfinished words.
const similar = (a: string, b: string): boolean =>
  hasDigit(a) || hasDigit(b) ? a === b : a.startsWith(b) || b.startsWith(a);

const includes = (list: string[], token: string): boolean => list.some((other) => similar(token, other));

const mostlyIn = (words: string[], list: string[]): boolean =>
  words.filter((word) => includes(list, word)).length > words.length / 2;

function isTypedAddress(typed: string[], missing: string[], { address }: ProviderPlace): boolean {
  if (!address.houseNumber || missing.some((token) => hasDigit(token) || token.length > 2)) return false;
  if (!tokens(address.houseNumber).every((token) => typed.includes(token))) return false;

  const words = typed.filter((token) => !hasDigit(token));
  const street = tokens(address.street);
  const city = tokens(address.city, address.district);
  const region = tokens(address.county, address.state);

  const notStreet = tokens(address.city, address.county, address.state, address.country);
  const streetWords = words.filter((word) => !notStreet.includes(word));
  if (!mostlyIn(street, typed) && !mostlyIn(streetWords, street)) return false;

  // "Buenos Aires" is a city and also the state of many others.
  const places = words.filter((word) => word.length > 2 && !includes(street, word));
  const onlyRegion = places.some((word) => includes(region, word)) && !places.some((word) => includes(city, word));
  return !address.city || !onlyRegion;
}

export function assess(query: string, place: ProviderPlace): { accuracy: Accuracy; missingNumbers: string[] } {
  const typed = tokens(query);
  const known = tokens(place.title, place.subtitle, place.fullText, ...Object.values(place.address));
  const missing = typed.filter((token) => !includes(known, token));
  const fallback = place.kind === 'address' ? 'street' : place.kind;
  return {
    accuracy: isTypedAddress(typed, missing, place) ? 'address' : fallback,
    missingNumbers: missing.filter(hasDigit),
  };
}
