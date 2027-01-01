import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createSearch } from '../src/core/search.js';
import { createSearchBox } from '../src/ui/search-box.js';
import type { Provider } from '../src/core/types.js';
import { fakeMap, fakeProvider, house, street, withReverse } from './helpers.js';

beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  document.body.replaceChildren();
});

async function setup(provider = fakeProvider()) {
  const map = fakeMap();
  const search = createSearch({ provider, map });
  const box = createSearchBox(search);
  const type = async (text: string) => {
    box.input.value = text;
    box.input.dispatchEvent(new Event('input'));
    await vi.advanceTimersByTimeAsync(300);
  };
  const press = (key: string) => box.input.dispatchEvent(new KeyboardEvent('keydown', { key, cancelable: true }));
  return { map, search, box, type, press };
}

it('shows suggestions and chooses one with the keyboard', async () => {
  const { search, box, type, press } = await setup();
  await type('downing street');
  expect(box.input.getAttribute('aria-expanded')).toBe('true');
  press('ArrowDown');
  press('ArrowDown');
  const active = document.getElementById(box.input.getAttribute('aria-activedescendant')!);
  expect(active?.textContent).toContain('10 Downing Street');
  press('Enter');
  expect(search.state.selected?.id).toBe('N2');
  expect(box.input.getAttribute('aria-expanded')).toBe('false');
});

it('does not choose the first result by accident', async () => {
  const { search, type, press } = await setup();
  await type('downing street');
  press('Enter');
  expect(search.state.selected).toBeNull();
  press('Enter');
  expect(search.state.selected?.id).toBe('W1');
});

it('asks to move the pin and confirms', async () => {
  const { search, box, type } = await setup();
  await type('treinta y tres 600');
  box.element.querySelector<HTMLElement>('.ams-option')!.click();
  expect(box.element.querySelector('.ams-question')!.textContent).toContain('600');
  box.element.querySelector<HTMLElement>('.ams-confirm')!.click();
  expect(search.state.selected?.accuracy).toBe('confirmed');
  expect(box.element.querySelector<HTMLElement>('.ams-pin-bar')!.hidden).toBe(true);
});

it('shows provider text as text', async () => {
  const { box, type } = await setup(fakeProvider([{ ...street, title: '<img src=x onerror=alert(1)>' }]));
  await type('whatever');
  expect(box.element.querySelector('img')).toBeNull();
});

it('moves to a new map and leaves nothing behind', async () => {
  const { map, search, box } = await setup();
  const other = fakeMap();
  search.setMap(other);
  expect(map.mount).toHaveBeenCalledTimes(1);
  expect(other.mount).toHaveBeenCalledTimes(1);
  box.destroy();
  expect(document.body.children).toHaveLength(0);
});

it('searches with Enter when it does not search while typing', async () => {
  const provider = { ...fakeProvider(), autocomplete: false };
  const { box, type, press } = await setup(provider);
  await type('downing');
  expect(box.element.querySelectorAll('.ams-option')).toHaveLength(0);
  press('Enter');
  await vi.advanceTimersByTimeAsync(0);
  expect(box.element.querySelectorAll('.ams-option')).toHaveLength(2);
});

it('shows the location button only when it can work', () => {
  const button = (provider: Provider, locate: boolean) =>
    createSearchBox(createSearch({ provider }), { container: document.body, locate }).element.querySelector('button')!;
  expect(button(withReverse(), true).hidden).toBe(false);
  expect(button(withReverse(), false).hidden).toBe(true);
  expect(button(fakeProvider(), true).hidden).toBe(true);
});

it('writes the address of a picked position', async () => {
  const search = createSearch({ provider: withReverse() });
  const box = createSearchBox(search, { container: document.body });
  await search.pick(house.position);
  expect(box.input.value).toBe('10 Downing Street, London, United Kingdom');
});

it('follows changes made from code', async () => {
  const { search, box, type } = await setup();
  await type('downing');
  search.select(search.state.results[0]!);
  search.clear();
  expect(box.input.value).toBe('');
  search.query('main street');
  expect(box.input.value).toBe('main street');
});

it('does not open the list when the user already left', async () => {
  const { box } = await setup();
  const other = document.createElement('input');
  document.body.append(other);
  box.input.focus();
  box.input.value = 'downing';
  box.input.dispatchEvent(new Event('input'));
  other.focus();
  await vi.advanceTimersByTimeAsync(300);
  expect(box.input.getAttribute('aria-expanded')).toBe('false');
  box.input.focus();
  expect(box.input.getAttribute('aria-expanded')).toBe('true');
});

it('lets Escape close a dialog only when there is nothing to close or clear', async () => {
  const { box, type, press } = await setup();
  await type('downing');
  expect(press('Escape')).toBe(false);
  expect(box.input.value).toBe('downing');
  expect(press('Escape')).toBe(false);
  expect(box.input.value).toBe('');
  expect(press('Escape')).toBe(true);
});

it('keeps the focus after confirming', async () => {
  const { search, box } = await setup(withReverse());
  await search.pick(house.position);
  const confirm = box.element.querySelector<HTMLElement>('.ams-confirm')!;
  confirm.focus();
  confirm.click();
  expect(document.activeElement).toBe(box.element);
});

it('stays destroyed when a listener destroys it', () => {
  const search = createSearch({ provider: fakeProvider() });
  search.on('change', () => box.destroy());
  const box = createSearchBox(search, { container: document.body });
  search.query('downing');
  expect(box.element.isConnected).toBe(false);
});

it('shows the results of a search button outside the box', async () => {
  const { search, box } = await setup({ ...fakeProvider(), autocomplete: false } as never);
  const button = document.createElement('button');
  document.body.append(button);
  box.input.focus();
  box.input.value = 'downing';
  box.input.dispatchEvent(new Event('input'));
  button.focus();
  search.submit();
  await vi.advanceTimersByTimeAsync(0);
  expect(box.input.getAttribute('aria-expanded')).toBe('true');
});

it('does not cover the next field with "No results"', async () => {
  const { box } = await setup(fakeProvider([]));
  const other = document.createElement('input');
  document.body.append(other);
  box.input.focus();
  box.input.value = 'zzzz';
  box.input.dispatchEvent(new Event('input'));
  other.focus();
  await vi.advanceTimersByTimeAsync(300);
  const panel = box.element.querySelector<HTMLElement>('.ams-panel')!;
  expect(panel.hidden).toBe(true);
  box.input.focus();
  expect(panel.hidden).toBe(false);
});

it('is emptied when its form is reset', () => {
  const form = document.createElement('form');
  document.body.append(form);
  const search = createSearch({ provider: fakeProvider() });
  const box = createSearchBox(search, { container: form });
  search.select({ ...house, accuracy: 'address', missingNumbers: [] });
  form.reset();
  expect(search.state.selected).toBeNull();
  expect(box.input.value).toBe('');
});

it('keeps the focus in a shadow root', async () => {
  const host = document.createElement('div');
  document.body.append(host);
  const root = host.attachShadow({ mode: 'open' });
  const search = createSearch({ provider: withReverse(), map: fakeMap() });
  const box = createSearchBox(search, { container: root as never });
  await search.pick(house.position);
  const confirm = box.element.querySelector<HTMLElement>('.ams-confirm')!;
  confirm.focus();
  confirm.click();
  expect(root.activeElement).toBe(box.element);
  box.element.blur();
  expect(box.element.hasAttribute('tabindex')).toBe(false);
});

it('keeps the typed number when its house is confirmed', async () => {
  const street = { ...house, kind: 'street' as const, title: 'Calle Betis', fullText: '', address: { street: 'Calle Betis', city: 'Sevilla' } };
  const { search, box } = await setup(fakeProvider([street]));
  search.setMap(fakeMap());
  search.query('Calle Betis 21, Sevilla');
  await vi.advanceTimersByTimeAsync(300);
  search.select(search.state.results[0]!);
  expect(box.input.value).not.toContain('21');
  search.confirm();
  expect(box.input.value).toBe('Calle Betis 21, Sevilla');
});

const panelOf = (element: HTMLElement) => element.querySelector<HTMLElement>('.ams-panel')!;

it('does not choose with the Enter that ends a composition in Safari', async () => {
  const { search, box, type, press } = await setup();
  await type('downing street');
  press('ArrowDown');
  box.input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', keyCode: 229 }));
  expect(search.state.selected).toBeNull();
});

it('opens the results again with a click', async () => {
  const { box, type, press } = await setup();
  box.input.focus();
  await type('downing street');
  press('Escape');
  expect(panelOf(box.element).hidden).toBe(true);
  box.input.click();
  expect(panelOf(box.element).hidden).toBe(false);
});

it('closes the panel of a picked position with a click outside', async () => {
  const { search, box } = await setup(withReverse(null));
  await search.pick({ lng: 0, lat: 0 });
  panelOf(box.element).dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, composed: true }));
  expect(panelOf(box.element).hidden).toBe(false);
  document.body.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
  expect(panelOf(box.element).hidden).toBe(true);
});

it('keeps the focus in the credits when something changes', async () => {
  const { search, box, type } = await setup();
  box.input.focus();
  await type('downing street');
  const link = box.element.querySelector('a')!;
  link.focus();
  search.setMap(search.map);
  expect(document.activeElement).toBe(link);
});
