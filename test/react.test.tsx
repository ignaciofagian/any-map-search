import { Map as LeafletMap } from 'leaflet';
import { act, Activity, StrictMode, useEffect, useState, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { MapContainer, useMap } from 'react-leaflet';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { Provider } from '../src/core/types.js';
import { leaflet } from '../src/maps/leaflet.js';
import { AddressSearch, useAddressSearch } from '../src/react/index.js';
import { fakeMap, fakeProvider, street, withReverse } from './helpers.js';

let root: Root;
let container: HTMLElement;

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.useFakeTimers();
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => root.unmount());
  vi.useRealTimers();
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

const render = (node: ReactNode) => act(async () => root.render(<StrictMode>{node}</StrictMode>));
const input = () => document.querySelector<HTMLInputElement>('.ams-input')!;

async function type(text: string) {
  await act(async () => {
    input().value = text;
    input().dispatchEvent(new Event('input', { bubbles: true }));
    await vi.advanceTimersByTimeAsync(300);
  });
}

const clickFirst = () => act(async () => document.querySelector<HTMLElement>('.ams-option')!.click());

it('renders one box and selects an address', async () => {
  const onSelect = vi.fn();
  await render(<AddressSearch provider={fakeProvider()} onSelect={onSelect} className="field" />);
  expect(document.querySelectorAll('.field .ams-box')).toHaveLength(1);
  await type('treinta');
  await clickFirst();
  expect(onSelect).toHaveBeenCalledTimes(1);
  expect(onSelect.mock.calls[0]?.[0].id).toBe(street.id);
});

it('works with a provider and a map created on every render', async () => {
  const target = {};
  const map = fakeMap();
  const search = vi.fn<Provider['search']>(async () => [street]);
  function App() {
    const [selected, setSelected] = useState('');
    return (
      <>
        <output>{selected}</output>
        <AddressSearch
          provider={{ ...fakeProvider(), search }}
          map={{ ...map, target }}
          onSelect={({ title }) => setSelected(title)}
        />
      </>
    );
  }
  await render(<App />);
  await type('treinta');
  await clickFirst();
  expect(document.querySelector('output')!.textContent).toBe('Treinta y Tres');
  expect(input().value).toBe('Treinta y Tres, Minas, Lavalleja, Uruguay');
  expect(search).toHaveBeenCalledTimes(1);
  expect(map.show).toHaveBeenCalledTimes(1);
});

it('uses the latest settings', async () => {
  const provider = fakeProvider();
  await render(<AddressSearch provider={provider} countries={['UY']} />);
  await render(<AddressSearch provider={provider} countries={['AR']} />);
  await type('treinta');
  expect(provider.search.mock.calls[0]?.[0].countries).toEqual(['AR']);
});

it('moves to the map when it is ready', async () => {
  const map = fakeMap();
  const provider = fakeProvider();
  await render(<AddressSearch provider={provider} map={null} />);
  await type('treinta');
  await render(<AddressSearch provider={provider} map={map} />);
  expect(document.querySelectorAll('.ams-box')).toHaveLength(1);
  expect(container.querySelector('.ams-box')).toBeNull();
  expect(input().value).toBe('treinta');
});

it('unmounts together with a map', async () => {
  let map: LeafletMap | undefined;
  function Search() {
    map = useMap();
    return <AddressSearch provider={fakeProvider()} map={leaflet(map)} />;
  }
  await render(
    <MapContainer center={[0, 0]} zoom={2}>
      <Search />
    </MapContainer>,
  );
  await type('treinta');
  await clickFirst();
  expect(document.querySelectorAll('.leaflet-control .ams-box')).toHaveLength(1);
  expect(document.querySelectorAll('.ams-pin')).toHaveLength(1);
  await render(null);
  expect(document.querySelectorAll('.ams-box, .ams-pin')).toHaveLength(0);
});

it('gives the state to build another interface', async () => {
  function Custom() {
    const { setQuery, results, select, selected } = useAddressSearch({ provider: fakeProvider() });
    useEffect(() => setQuery('treinta'), [setQuery]);
    if (selected) return <output>{selected.title}</output>;
    return results.map((place) => (
      <button key={place.id} onClick={() => select(place)}>
        {place.title}
      </button>
    ));
  }
  await render(<Custom />);
  await act(() => vi.advanceTimersByTimeAsync(300));
  await act(async () => container.querySelector('button')!.click());
  expect(container.querySelector('output')!.textContent).toBe('Treinta y Tres');
});

it('renders on the server', () => {
  expect(renderToString(<AddressSearch provider={fakeProvider()} className="field" />)).toBe('<div class="field"></div>');
});

const onlyOn = (name: string, map: string) => ({ ...fakeProvider(), name, allowedMaps: [map] });

it('changes the provider and the map together', async () => {
  await render(<AddressSearch provider={onlyOn('A', 'a')} map={fakeMap('a')} />);
  await render(<AddressSearch provider={onlyOn('B', 'b')} map={fakeMap('b')} />);
  expect(document.querySelectorAll('.ams-box')).toHaveLength(1);
});

it('keeps the address when Activity hides and shows it', async () => {
  const map = fakeMap();
  const app = (mode: 'visible' | 'hidden') => (
    <Activity mode={mode}>
      <AddressSearch provider={withReverse()} map={map} />
    </Activity>
  );
  await render(app('visible'));
  await type('treinta y tres 600');
  await clickFirst();
  const address = input().value;
  await act(async () => {
    map.drag({ lng: 1, lat: 1 });
    root.render(<StrictMode>{app('hidden')}</StrictMode>);
  });
  await render(app('visible'));
  expect(address).toContain('Treinta y Tres');
  expect(input().value).not.toBe('');
  expect(map.setPin.mock.lastCall?.[0]).toEqual({ lng: 1, lat: 1 });
  expect(document.querySelector<HTMLButtonElement>('.ams-confirm')!.disabled).toBe(false);
});

it('keeps the focus when the map is ready', async () => {
  const provider = fakeProvider();
  await render(<AddressSearch provider={provider} map={null} />);
  input().focus();
  await type('treinta');
  await render(<AddressSearch provider={provider} map={fakeMap()} />);
  expect(document.activeElement).toBe(input());
});

it('finishes a submitted search after Activity hides it', async () => {
  const provider = { ...fakeProvider(), autocomplete: false };
  const app = (mode: 'visible' | 'hidden') => (
    <Activity mode={mode}>
      <AddressSearch provider={provider} map={fakeMap()} />
    </Activity>
  );
  await render(app('visible'));
  await type('treinta y tres');
  provider.search.mockImplementationOnce(() => new Promise(() => {}));
  await act(async () => void input().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' })));
  await render(app('hidden'));
  await render(app('visible'));
  expect(document.querySelectorAll('.ams-option')).toHaveLength(2);
});
