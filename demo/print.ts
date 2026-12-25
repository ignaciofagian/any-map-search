import type { Place } from 'any-map-search';

const output = document.getElementById('output')!;

export function print({ accuracy, missingNumbers, position, address }: Place) {
  output.textContent = JSON.stringify({ accuracy, missingNumbers, position, address }, null, 2);
}
