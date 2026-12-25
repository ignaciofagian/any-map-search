// Countries that write "10 Downing Street" instead of "Gran Vía 28".
const NUMBER_FIRST = new Set('AU CA FR GB IE IL IN LU MY NZ PH SG US ZA'.split(' '));

export const joinParts = (...parts: (string | undefined)[]): string =>
  [...new Set(parts.filter((part) => part))].join(', ');

export function streetLine(street?: string, houseNumber?: string, countryCode = ''): string {
  const isNumberFirst = NUMBER_FIRST.has(countryCode.toUpperCase());
  return (isNumberFirst ? [houseNumber, street] : [street, houseNumber]).filter(Boolean).join(' ');
}

export function compact<T extends object>(value: { [K in keyof T]: T[K] | undefined }): T {
  return Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined && v !== '')) as T;
}
