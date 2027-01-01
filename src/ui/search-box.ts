import { LocationError } from '../core/location.js';
import type { Search, SearchState } from '../core/search.js';
import type { Attribution, MapAdapter, Place } from '../core/types.js';

export interface SearchBoxText {
  placeholder: string;
  clear: string;
  noResults: string;
  error: string;
  locate: string;
  locationError: string;
  results: (count: number) => string;
  adjustPin: (missingNumbers: string[]) => string;
  confirm: string;
}

export interface SearchBoxOptions {
  /** Defaults to a corner of the map. */
  container?: HTMLElement;
  /** Adds a button to use the location of the user. */
  locate?: boolean;
  text?: Partial<SearchBoxText>;
}

export interface SearchBox {
  readonly element: HTMLElement;
  readonly input: HTMLInputElement;
  destroy(): void;
}

const ENGLISH: SearchBoxText = {
  placeholder: 'Search an address',
  clear: 'Clear',
  noResults: 'No results',
  error: 'The search is not available right now',
  locate: 'Use my location',
  locationError: 'We could not get your location',
  results: (count) => (count === 1 ? '1 result' : `${count} results`),
  adjustPin: (missing) =>
    missing.length > 0
      ? `We could not find ${missing.join(', ')}. Move the pin to the right spot.`
      : 'Is the pin in the right spot?',
  confirm: 'Confirm',
};

const LOCATE_ICON =
  '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">' +
  '<circle cx="12" cy="12" r="6"/><path d="M12 2v4m0 12v4M2 12h4m12 0h4"/></svg>';

const labelOf = (place: Place): string => [place.title, place.subtitle].filter(Boolean).join(', ');

const MIN_LIST_HEIGHT = 60;

let boxes = 0;

function make<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  attributes: Record<string, string> = {},
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  element.className = className;
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  return element;
}

export function createSearchBox(search: Search, options: SearchBoxOptions = {}): SearchBox {
  const text = { ...ENGLISH, ...options.text };
  const listId = `ams-list-${++boxes}`;
  let active = -1;
  let open = false;
  let hasLeft = true;
  let isDestroyed = false;
  let mountedOn: MapAdapter | null = null;
  let unmount: (() => void) | undefined;

  const element = make('div', 'ams-box');
  const input = make('input', 'ams-input', {
    type: 'text',
    role: 'combobox',
    autocomplete: 'off',
    spellcheck: 'false',
    enterkeyhint: 'search',
    placeholder: text.placeholder,
    'aria-label': text.placeholder,
    'aria-autocomplete': 'list',
    'aria-expanded': 'false',
    'aria-controls': listId,
  });
  const clear = make('button', 'ams-action', { type: 'button', 'aria-label': text.clear });
  clear.textContent = '×';
  const locate = make('button', 'ams-action', { type: 'button', 'aria-label': text.locate, title: text.locate });
  locate.innerHTML = LOCATE_ICON;
  const field = make('div', 'ams-field');
  field.append(input, locate, clear);
  const list = make('ul', 'ams-list', { id: listId, role: 'listbox', tabindex: '-1', 'aria-label': text.placeholder });
  const message = make('p', 'ams-message', { role: 'status' });
  const attribution = make('p', 'ams-attribution');
  const panel = make('div', 'ams-panel');
  panel.append(list, message, attribution);
  const question = make('p', 'ams-question', { role: 'status' });
  const accept = make('button', 'ams-confirm', { type: 'button' });
  accept.textContent = text.confirm;
  const pinBar = make('div', 'ams-pin-bar');
  pinBar.append(question, accept);
  element.append(field, panel, pinBar);

  const setActive = (index: number) => {
    active = index;
    [...list.children].forEach((option, i) => option.setAttribute('aria-selected', String(i === active)));
    const option = list.children[active] as HTMLElement | undefined;
    if (option) {
      input.setAttribute('aria-activedescendant', option.id);
      // scrollIntoView would also scroll the map.
      const { offsetTop: top, offsetHeight: height } = option;
      list.scrollTop = Math.max(top + height - list.clientHeight, Math.min(top, list.scrollTop));
    } else {
      input.removeAttribute('aria-activedescendant');
    }
  };

  /** Maps hide what does not fit in them, and the last results could not be reached. */
  const fitList = () => {
    list.style.maxHeight = '';
    let parent = element.parentElement;
    while (parent && getComputedStyle(parent).overflowY === 'visible') parent = parent.parentElement;
    // The others can scroll.
    if (!parent || !/hidden|clip/.test(getComputedStyle(parent).overflowY)) return;
    const hidden = panel.getBoundingClientRect().bottom - parent.getBoundingClientRect().bottom;
    if (hidden > 0) list.style.maxHeight = `${Math.max(MIN_LIST_HEIGHT, list.clientHeight - hidden - 4)}px`;
  };

  const setOpen = (value: boolean) => {
    open = value;
    panel.hidden = !open;
    if (open) fitList();
    input.setAttribute('aria-expanded', String(open && list.children.length > 0));
    if (!open) setActive(-1);
  };

  const createOption = (place: Place, index: number) => {
    const option = make('li', 'ams-option', { id: `${listId}-${index}`, role: 'option', 'aria-selected': 'false' });
    const title = make('span', 'ams-title');
    title.textContent = place.title;
    const subtitle = make('span', 'ams-subtitle');
    subtitle.textContent = place.subtitle;
    option.append(title, subtitle);
    option.addEventListener('mousedown', (event) => event.preventDefault());
    option.addEventListener('click', () => search.select(place));
    return option;
  };

  const mount = () => {
    if (options.container) {
      if (!element.isConnected) options.container.append(element);
      return;
    }
    if (search.map === mountedOn) return;
    unmount?.();
    mountedOn = search.map;
    unmount = mountedOn?.mount(element);
  };

  let shown: SearchState | undefined;
  let credited: Attribution[] | undefined;

  const render = () => {
    if (isDestroyed) return;
    const { state } = search;
    mount();
    element.classList.toggle('ams-loading', state.status === 'loading');
    if (state.selected) {
      const { accuracy, missingNumbers } = state.selected;
      const isOwnText = accuracy === 'confirmed' && missingNumbers.length > 0 && state.query !== '';
      if (state.selected !== shown?.selected) input.value = isOwnText ? state.query : labelOf(state.selected);
    } else if ((shown?.selected || state.query !== shown?.query) && input.value !== state.query) {
      input.value = state.query;
    }
    clear.hidden = input.value === '';
    locate.hidden = !options.locate || !search.provider.reverse || input.value !== '';
    if (state.results !== shown?.results) list.replaceChildren(...state.results.map(createOption));
    list.hidden = state.results.length === 0;
    message.textContent =
      state.status === 'error'
        ? state.error instanceof LocationError
          ? text.locationError
          : text.error
        : state.status === 'ready'
          ? state.results.length > 0
            ? text.results(state.results.length)
            : text.noResults
          : '';
    message.classList.toggle('ams-visually-hidden', state.results.length > 0);
    if (search.provider.attribution !== credited) {
      credited = search.provider.attribution;
      attribution.replaceChildren(
        ...credited.map(({ text: label, url }) => {
          const link = make('a', '', { href: url, target: '_blank', rel: 'noopener' });
          link.textContent = label;
          return link;
        }),
      );
    }
    if (state.status === 'loading' && shown?.status !== 'loading') hasLeft = false;
    if (state.status !== shown?.status || state.results !== shown?.results) {
      const isDone = state.status === 'ready' || state.status === 'error';
      setOpen(isDone && (!hasLeft || state.error instanceof LocationError));
    }
    pinBar.hidden = !state.needsConfirmation;
    accept.disabled = state.status === 'loading';
    question.textContent = state.needsConfirmation ? text.adjustPin(state.selected?.missingNumbers ?? []) : '';
    // Hiding the button in use would lose the focus.
    const { activeElement } = element.getRootNode() as Document | ShadowRoot;
    if (element.contains(activeElement?.closest('[hidden]') ?? null)) {
      element.tabIndex = -1;
      element.addEventListener('blur', () => element.removeAttribute('tabindex'), { once: true });
      element.focus({ preventScroll: true });
    }
    shown = state;
  };

  input.addEventListener('input', () => search.query(input.value));
  const reopen = () => {
    hasLeft = false;
    if (!open && (search.state.status === 'ready' || search.state.status === 'error')) setOpen(true);
  };
  input.addEventListener('focus', reopen);
  input.addEventListener('click', reopen);
  element.addEventListener('focusout', ({ relatedTarget }) => {
    if (element.contains(relatedTarget as Node | null)) return;
    hasLeft = true;
    setOpen(false);
  });
  input.addEventListener('keydown', (event) => {
    // Safari ends the composition before this event, and only the code tells.
    if (event.isComposing || event.keyCode === 229) return;
    const { results } = search.state;
    if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && results.length > 0) {
      event.preventDefault();
      if (!open) setOpen(true);
      const step = event.key === 'ArrowDown' ? 1 : -1;
      setActive(active < 0 ? (step > 0 ? 0 : results.length - 1) : (active + step + results.length) % results.length);
    } else if (event.key === 'Enter' && open && results.length > 0) {
      event.preventDefault();
      const place = results[active];
      if (place) search.select(place);
      else setActive(0);
    } else if (event.key === 'Enter' && input.value.trim() && !search.state.selected) {
      event.preventDefault();
      if (results.length > 0) setOpen(true);
      else search.submit();
    } else if (event.key === 'Escape' && (open || input.value)) {
      event.preventDefault();
      event.stopPropagation();
      if (open) setOpen(false);
      else clear.click();
    }
  });
  clear.addEventListener('mousedown', (event) => event.preventDefault());
  attribution.addEventListener('mousedown', (event) => event.preventDefault());
  clear.addEventListener('click', () => {
    search.clear();
    input.focus();
  });
  locate.addEventListener('click', () => void search.locate());
  accept.addEventListener('click', () => search.confirm());

  const onReset = (event: Event) => {
    if (event.target === input.form && !event.defaultPrevented) search.clear();
  };
  document.addEventListener('reset', onReset);
  // Without the focus, as after pick(), there is no focusout to close the panel.
  const onPointerDown = (event: Event) => {
    if (open && !event.composedPath().includes(element)) setOpen(false);
  };
  document.addEventListener('pointerdown', onPointerDown, true);
  const stop = search.on('change', render);
  render();

  return {
    element,
    input,
    destroy() {
      isDestroyed = true;
      stop();
      document.removeEventListener('reset', onReset);
      document.removeEventListener('pointerdown', onPointerDown, true);
      unmount?.();
      element.remove();
    },
  };
}
