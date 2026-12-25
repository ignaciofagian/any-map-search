import type { Accuracy, Address, ProviderPlace } from './types.js';
import { hasDigit, isCodeOf, isOptionalType, isSame, isStreetType, isWord, tokens } from './words.js';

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

const matches = (word: Word, known: string): boolean => isSame(word.text, known, word.isLast);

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
  if (!houseNumber.some(hasDigit)) return -1;
  return typed.findIndex((_, start) => houseNumber.every((token, i) => typed[start + i]?.text === token));
}

/** Compares the words next to the house number with the street. */
function isTypedStreet(near: Word[], others: Word[], address: Address): boolean {
  const street = tokens(address.street);
  const isTyped = (token: string) => near.some((word) => matches(word, token));

  // "N Main St" is not "S Main St", and "Calle C" is not "Calle A".
  const isDecisive = ({ text }: Word) => /^([a-z]|[ns][ew])$/.test(text) || (text.length < 4 && isStreetType(text));
  const isRepeated = (token: string) => near.some(({ text }) => text === token);
  const isFound = (word: Word) =>
    street.some((token) => token === word.text || (matches(word, token) && !isRepeated(token)));
  if (near.some((word) => isDecisive(word) && !isFound(word))) return false;

  // With its type, the name is complete: "Park Road" is not "Holland Park Road".
  const untyped = street.filter((token) => isWord(token) && !isTyped(token));
  const hasType = street.some((token) => isStreetType(token) && isTyped(token));
  const isMinor = (token: string) => isStreetType(token) || /^(del|las|los|des|general)$/.test(token);
  if (hasType && !untyped.every(isMinor)) return false;

  // "San Martín 10, San Juan" is not "San Juan 10, San Martín".
  const hasOtherName = near.some((word) => isWord(word.text) && !isIn(street, word));
  if (hasOtherName && untyped.some((token) => others.some((word) => matches(word, token)))) return false;

  const places = tokens(address.city, address.county, address.state, address.country);
  const names = near.filter(({ text }) => !hasDigit(text) && (others.length > 0 || !places.includes(text)));
  const used = names.filter((word) => isIn(street, word)).length;
  return isMost(street.filter(isTyped).length, street.length) || isMost(used, names.length);
}

/** Compares the rest of the words with the city, the state and the country. */
function isTypedPlace(typed: Word[], others: Word[], address: Address): boolean {
  const { street: streetName, houseNumber: _number, ...rest } = address;
  const street = tokens(streetName);
  const known = tokens(...Object.values(rest));
  if (others.some((word) => isIn(street, word) && !isIn(known, word))) return false;

  const names = [rest.city, rest.county, rest.state, rest.country, rest.countryCode].map((name) => tokens(name).join(''));
  const postcode = tokens(rest.postcode).join('');
  const last = typed.filter(({ text }) => !hasDigit(text)).at(-1);
  const isCode = ({ text }: Word) =>
    /^[a-z]{2}$/.test(text) && !/^(de|da|do|la|el|ul|cp)$/.test(text) && !postcode.endsWith(text);
  const codes = typed.filter((word) => isCode(word) && (word === last || others.includes(word)));
  const isKnownCode = ({ text }: Word) =>
    names.some((name) => isCodeOf(text, name)) || [...street, ...known].some((token) => isSame(text, token, false));
  if (!codes.every(isKnownCode)) return false;

  // "Buenos Aires" is a city and also the state of many others.
  const city = tokens(address.city, address.district);
  const region = tokens(address.county, address.state);
  const words = typed.filter((word) => isWord(word.text) && !isIn(street, word));
  const isOnlyIn = (list: string[], other: string[]) => words.some((word) => isIn(list, word) && !isIn(other, word));
  return !address.city || !isOnlyIn(region, city) || isOnlyIn(city, region);
}

function isTypedAddress(typed: Word[], start: number, place: ProviderPlace): boolean {
  const { title, subtitle, fullText, address } = place;
  const known = tokens(title, subtitle, fullText, ...Object.values(address));
  if (typed.some((word) => isWord(word.text) && !isIn(known, word))) return false;

  const street = tokens(address.street);
  const { part } = typed[start]!;
  const before = typed.slice(0, start);
  const after = typed.slice(start + tokens(address.houseNumber).length);
  const sides = [before, after].map((words) => words.filter((word) => word.part === part));
  const near = sides.find((words) => words.some((word) => isIn(street, word))) ?? [...before, ...after];
  const others = [...before, ...after].filter((word) => !near.includes(word));
  return isTypedStreet(near, others, address) && isTypedPlace(typed, others, address);
}

export function assess(query: string, place: ProviderPlace): { accuracy: Accuracy; missingNumbers: string[] } {
  const { houseNumber, street: streetName, ...others } = place.address;
  const street = tokens(streetName);
  const number = tokens(houseNumber);
  const all = tokens(...Object.values(place.address));
  const hasType = street.some(isStreetType);
  const typed = parse(query).filter(({ text }) => hasType || !isOptionalType(text) || all.includes(text));
  const rest = withoutStreetNumbers(typed, street);
  const start = findHouseNumber(rest, number);

  const texts = tokens(place.title, place.subtitle, place.fullText).filter((token) => !street.includes(token));
  const known = [...number, ...texts, ...tokens(...Object.values(others))];

  // "1012 LG" is "1012LG", and "10118-0110" is in "10118".
  const postcode = tokens(others.postcode).join('');
  const isPostcode = (index: number): boolean => {
    const [before = '', text = '', after = ''] = [-1, 0, 1].map((step) => rest[index + step]?.text);
    const isExtension = /^\d{5}$/.test(before) && /^\d{4}$/.test(text) && before === postcode;
    return postcode !== '' && ([text, before + text, text + after].includes(postcode) || isExtension);
  };

  // In "Mitre 1636" the number is a house, even if the postcode is also 1636.
  const isOtherHouse = (index: number): boolean => {
    const { text, part } = rest[index]!;
    if (start >= 0 || !/^\d{1,4}$/.test(text) || number.includes(text)) return false;
    return [typed[index - 1], typed[index + 1]].some(
      (near) => near?.part === part && !hasDigit(near.text) && (isIn(street, near) || (near.text.length > 1 && !isIn(known, near))),
    );
  };

  const isMissing = (index: number) => (!known.includes(rest[index]!.text) && !isPostcode(index)) || isOtherHouse(index);
  const missingNumbers = rest.filter(({ text }, index) => hasDigit(text) && isMissing(index)).map(({ text }) => text);
  const isExact = start >= 0 && !missingNumbers.length && isTypedAddress(typed, start, place);
  const isHouse = place.kind === 'address' || start >= 0;
  return { accuracy: isExact ? 'address' : isHouse ? 'street' : place.kind, missingNumbers };
}
