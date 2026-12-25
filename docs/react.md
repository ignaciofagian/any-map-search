# React

For React 18 or later. It is a separate import, so it adds nothing to projects without React.

```ts
import { AddressSearch, useAddressSearch } from 'any-map-search/react';
```

## AddressSearch

The search box as a component.

```tsx
<AddressSearch provider={photon()} onSelect={(place) => setAddress(place.address)} />
```

It has the [options of createSearch](api.md#options) as props, and these:

| Prop | Type | Default | |
| --- | --- | --- | --- |
| `map` | `MapAdapter \| null` | | Can be empty until the map is ready |
| `onSelect` | `(place: Place) => void` | | A result was selected |
| `onConfirm` | `(place: Place) => void` | | The user accepted the pin |
| `onError` | `(error: Error) => void` | | A request or the location failed |
| `inline` | `boolean` | `false` | Shows the box where the component is, instead of in a corner of the map |
| `className` | `string` | | For the container, when the box is not in the map |
| `locate` | `boolean` | `false` | Adds a button to use the location of the user |
| `text` | `Partial<SearchBoxText>` | English | [Texts](api.md#texts). Read once: to change the language, change the `key` too |

You can create the provider and the map adapter inside the component, without `useMemo`. If you wrote the adapter, give it a [`target`](adapters.md#maps).

### With react-leaflet

```tsx
import { leaflet } from 'any-map-search/leaflet';
import { MapContainer, useMap } from 'react-leaflet';

function MapSearch() {
  const map = useMap();
  return <AddressSearch provider={photon()} map={leaflet(map)} />;
}

<MapContainer center={[51.5, -0.12]} zoom={11}>
  <MapSearch />
</MapContainer>;
```

### With your own map

```tsx
function MyMap() {
  const container = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<Map | null>(null);

  useEffect(() => {
    const created = new Map({ container: container.current!, style });
    setMap(created);
    return () => {
      setMap(null);
      created.remove();
    };
  }, []);

  return (
    <>
      <div ref={container} style={{ height: 400 }} />
      <AddressSearch provider={photon()} map={map && maplibre(map)} />
    </>
  );
}
```

## useAddressSearch

The state and the actions, without any interface. It has the same options, except `inline`, `className`, `locate` and `text`.

```tsx
function MySearch() {
  const { query, setQuery, results, select } = useAddressSearch({
    provider: photon(),
    onSelect: (place) => console.log(place.address),
  });

  return (
    <>
      <input value={query} onChange={(event) => setQuery(event.target.value)} aria-label="Address" />
      <ul>
        {results.map((place) => (
          <li key={place.id}>
            <button type="button" onClick={() => select(place)}>
              {place.title}, {place.subtitle}
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}
```

| Value | |
| --- | --- |
| `query`, `status`, `results`, `selected`, `needsConfirmation`, `error` | The [state](api.md#state) |
| `setQuery` | Same as `query(text)` in the [methods](api.md#methods) |
| `submit`, `select`, `pick`, `locate`, `confirm`, `clear` | Other [methods](api.md#methods) |
| `search` | The object of `createSearch` |

Show the `attribution` of the provider next to your results, as its terms ask.

## Next.js

Use it in your own component with `'use client'`, because a server component cannot pass it a provider or a function. It renders on the server without a map.

Map libraries need the browser. Load the component that has the map from another client component:

```tsx
'use client';

import dynamic from 'next/dynamic';

const MyMap = dynamic(() => import('./my-map'), { ssr: false });
```
