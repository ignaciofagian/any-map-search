const CJK_LETTERS = '[\\p{Script=Han}\\p{Script=Hiragana}\\p{Script=Katakana}\\p{Script=Hangul}]';
const CJK = new RegExp(`${CJK_LETTERS}+`, 'gu');
const CJK_WORD = new RegExp(`^${CJK_LETTERS}{2,}$`, 'u');

const LETTERS: Record<string, string> = { ß: 'ss', ø: 'o', ł: 'l', đ: 'd', ı: 'i', œ: 'oe', æ: 'ae' };

const ABBREVIATIONS = new Map(
  `n north, s south, e east, w west, ne northeast, nw northwest, se southeast, sw southwest,
  st street saint, rd road, ave avenue avenida, av avenida avenue, avda avenida, blvd boulevard, bd boulevard,
  dr drive doctor, ln lane, ct court, sq square, cir circle, ter terrace, trl trail, gdns gardens,
  pkwy parkway, hwy highway, c calle, cl calle, cll calle, cra carrera, cr carrera, kr carrera, kra carrera,
  ctra carretera, pl place plaza platz, pza plaza, plza plaza, bv bulevar, bvar bulevar, r rua rue, v via,
  p piazza praca, str strasse, cad caddesi, sok sokak, ул улица, просп проспект, gral general,
  1st first, 2nd second, 3rd third, 4th fourth, 5th fifth, 6th sixth, 7th seventh, 8th eighth, 9th ninth, 10th tenth,
  us usa, uk united, nsw wales, vic victoria, qld queensland, cdmx mexico, caba autonoma`
    .split(',')
    .map((line) => line.trim().split(' '))
    .map(([short, ...words]) => [short!, words]),
);

const STREET_TYPES = new Set(
  `street road avenue boulevard drive lane court way place square terrace parkway highway trail circle gardens
  calle avenida carrera plaza paseo carretera bulevar rua travessa via viale corso piazza rue strasse platz
  улица проспект caddesi sokak ulica aleja οδος`.split(/\s+/),
);

/** Words that maps often leave out of the street name. */
const OPTIONAL_TYPES = new Set('calle rua via rue ulica улица οδος'.split(' '));

/** Lowercase words without accents or punctuation. */
export const tokens = (...parts: (string | undefined)[]): string[] =>
  parts
    .join(' ')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .normalize('NFC')
    .toLowerCase()
    .replace(/[ßøłđıœæ]/g, (letter) => LETTERS[letter]!)
    .replace(/['’]s(?!\p{L})/gu, 's')
    .replace(/(?<!\p{L})o['’]/gu, 'o')
    .replace(/(?<!\p{L})([ns])\.([ew])(?!\p{L})/gu, '$1$2')
    // "nº 5", "д. 5" and "CP 5" are just 5.
    .replace(/(?<![\p{L}\p{N}])(?:n[º°]?|no|nro|num|numero|c\.?p|д|дом)[.:]?\s*(?=\d+(?![\p{L}\d]))/gu, ' ')
    .replace(/[٠-٩۰-۹０-９]/g, (digit) => String(digit.charCodeAt(0) & 15))
    .replace(/[०-९]/g, (digit) => String(digit.charCodeAt(0) - 0x966))
    .replace(CJK, ' $& ')
    .match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];

export const hasDigit = (token: string): boolean => /\p{N}/u.test(token);

/** Long enough to tell two places apart. */
export const isWord = (token: string): boolean => !hasDigit(token) && (token.length > 2 || CJK_WORD.test(token));

const expand = (token: string): string[] => [token, ...(ABBREVIATIONS.get(token) ?? [])];

export const isStreetType = (token: string): boolean => expand(token).some((word) => STREET_TYPES.has(word));

export const isOptionalType = (token: string): boolean => expand(token).some((word) => OPTIONAL_TYPES.has(word));

export function isSame(typed: string, known: string, isUnfinished: boolean): boolean {
  if (typed === known) return true;
  if (expand(typed).includes(known) || expand(known).includes(typed)) return true;
  if (hasDigit(typed) || hasDigit(known)) return false;
  const canBeShort = (isUnfinished && typed.length > 1) || CJK_WORD.test(typed) || /..str$/.test(typed);
  return canBeShort && known.startsWith(typed);
}

/** Name of a country in English and in the language of the search. */
export function countryNames(code: string | undefined, language: string | undefined): string[] {
  if (!code) return [];
  return ['en', language].flatMap((locale) => {
    try {
      return locale ? [new Intl.DisplayNames(locale.replace('_', '-'), { type: 'region' }).of(code) ?? ''] : [];
    } catch {
      return []; // The language or the code is not valid.
    }
  });
}

/** "IL" is Illinois, and "MA" is Massachusetts. */
export function isCodeOf(code: string, name: string): boolean {
  const letters = [...code].join('.*');
  return new RegExp(`^${letters}`).test(name);
}
