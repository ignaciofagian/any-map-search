import { createSearch, createSearchBox, photon } from 'any-map-search';
import 'any-map-search/style.css';

const form = document.querySelector<HTMLFormElement>('#form')!;
const hint = document.querySelector('#hint')!;

const search = createSearch({ provider: photon() });
createSearchBox(search, { container: document.querySelector<HTMLElement>('#search')! });

search.on('select', ({ address, missingNumbers }) => {
  for (const name of ['street', 'houseNumber', 'city', 'postcode', 'country'] as const) {
    form.querySelector<HTMLInputElement>(`[name=${name}]`)!.value = address[name] ?? '';
  }
  hint.textContent = missingNumbers.length > 0 ? `We could not find ${missingNumbers.join(', ')}. Check the number.` : '';
});
