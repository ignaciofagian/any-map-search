import type { Accuracy, ProviderPlace } from './types.js';

const CJK = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]+/gu;
const LETTERS: Record<string, string> = { ß: 'ss', ø: 'o', ł: 'l', đ: 'd' };

const ABBREVIATIONS: Record<string, string> = {
  n: 'north',
  s: 'south',
  e: 'east',
  w: 'west',
  ne: 'northeast',
  nw: 'northwest',
  se: 'southeast',
  sw: 'southwest',
  ave: 'avenue',
  avda: 'avenida',
  blvd: 'boulevard',
  rd: 'road',
  st: 'street',
  us: 'usa',
};

// A missing one can mean another street: "N Main St" is not "S Main St".
const DECISIVE = /^([a-z]|[ns][ew])$/;

const tokens = (...parts: (string | undefined)[]): string[] =>
  parts
    .join(' ')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .normalize('NFC')
    .toLowerCase()
    .replace(/[ßøłđ]/g, (letter) => LETTERS[letter]!)
    .replace(/[٠-٩۰-۹]/g, (digit) => String(digit.charCodeAt(0) & 15))
    .replace(CJK, ' $& ')
    .match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];

const hasDigit = (token: string): boolean => /\p{N}/u.test(token);

interface Word {
  text: string;
  /** Part of the query between commas. */
  part: number;
  /** The last word can be unfinished. */
  isLast: boolean;
}

function parse(query: string): Word[] {
  const words = query.split(/[,;\n]/).flatMap((text, part) => tokens(text).map((token) => ({ text: token, part })));
  return words.map((word, index) => ({ ...word, isLast: index === words.length - 1 }));
}

function matches({ text, isLast }: Word, known: string): boolean {
  if (text === known) return true;
  if (hasDigit(text) || hasDigit(known)) return false;
  if (ABBREVIATIONS[text] === known || ABBREVIATIONS[known] === text) return true;
  return known.startsWith(text) && (isLast || text.length <= 3 || text.endsWith('str'));
}

const isIn = (known: string[], word: Word): boolean => known.some((token) => matches(word, token));

const isMost = (count: number, total: number): boolean => count > total / 2;

/** Typed words without the numbers of the street name, so "18 de Julio" is not house 18. */
function withoutStreetNumbers(typed: Word[], street: string[]): Word[] {
  const rest = [...typed];
  for (const number of street.filter(hasDigit)) {
    const index = rest.findIndex(({ text }) => text === number);
    if (index >= 0) rest[index] = { ...rest[index]!, text: '' };
  }
  return rest;
}

function findHouseNumber(typed: Word[], houseNumber: string[]): number {
  if (!houseNumber.length) return -1;
  return typed.findIndex((_, start) => houseNumber.every((token, i) => typed[start + i]?.text === token));
}

function isTypedAddress(typed: Word[], start: number, { title, subtitle, fullText, address }: ProviderPlace): boolean {
  const known = tokens(title, subtitle, fullText, ...Object.values(address));
  if (typed.some((word) => !hasDigit(word.text) && word.text.length > 2 && !isIn(known, word))) return false;

  const street = tokens(address.street);
  const end = start + tokens(address.houseNumber).length;
  const { part } = typed[start]!;
  const before = typed.slice(0, start).filter((word) => word.part === part);
  const after = typed.slice(end).filter((word) => word.part === part);
  const nearNumber = [before, after].find((words) => words.length) ?? [...typed.slice(0, start), ...typed.slice(end)];
  if (nearNumber.some((word) => DECISIVE.test(word.text) && !isIn(street, word))) return false;

  const hasOthers = typed.length - (end - start) > nearNumber.length;
  const notStreet = tokens(address.city, address.county, address.state, address.country);
  const streetWords = nearNumber.filter(({ text }) => !hasDigit(text) && (hasOthers || !notStreet.includes(text)));
  const found = street.filter((token) => nearNumber.some((word) => matches(word, token))).length;
  const used = streetWords.filter((word) => isIn(street, word)).length;
  if (!isMost(found, street.length) && !isMost(used, streetWords.length)) return false;

  // "Buenos Aires" is a city and also the state of many others.
  const city = tokens(address.city, address.district);
  const region = tokens(address.county, address.state);
  const places = typed.filter((word) => !hasDigit(word.text) && word.text.length > 2 && !isIn(street, word));
  const onlyRegion = places.some((word) => isIn(region, word)) && !places.some((word) => isIn(city, word));
  return !address.city || !onlyRegion;
}

export function assess(query: string, place: ProviderPlace): { accuracy: Accuracy; missingNumbers: string[] } {
  const { houseNumber, street: streetName, ...others } = place.address;
  const typed = parse(query);
  const street = tokens(streetName);
  const number = tokens(houseNumber);
  const rest = withoutStreetNumbers(typed, street);
  const start = findHouseNumber(rest, number);

  const texts = tokens(place.title, place.subtitle, place.fullText).filter((token) => !street.includes(token));
  const known = [...number, ...texts, ...tokens(...Object.values(others))];
  const postcode = tokens(others.postcode);

  // In "Mitre 1636" the number is a house, even if the postcode is also 1636.
  const isHouse = (index: number): boolean => {
    const word = rest[index]!;
    if (start >= 0 || !/^\d{1,4}$/.test(word.text) || !postcode.includes(word.text)) return false;
    return [typed[index - 1], typed[index + 1]].some((near) => near?.part === word.part && isIn(street, near));
  };

  const missingNumbers = rest
    .filter(({ text }, index) => hasDigit(text) && (!known.includes(text) || isHouse(index)))
    .map(({ text }) => text);
  const isExact = start >= 0 && !missingNumbers.length && isTypedAddress(typed, start, place);
  return { accuracy: isExact ? 'address' : place.kind === 'address' ? 'street' : place.kind, missingNumbers };
}
