# Write an adapter

Maps and providers are plain objects. The core does not know which ones you use, so yours can live in your project.

## Providers

```ts
import type { Provider } from 'any-map-search';

export function myProvider(): Provider {
  return {
    name: 'My geocoder',
    attribution: [{ text: '© My data', url: 'https://example.com' }],
    async search({ text, limit }, signal) {
      const params = new URLSearchParams({ q: text, limit: String(limit) });
      const response = await fetch(`https://example.com/search?${params}`, { signal });
      if (!response.ok) throw new Error(`Status ${response.status}`);
      const items = await response.json();
      return items.map((item) => ({
        id: item.id,
        kind: 'address',
        title: `${item.street} ${item.number}`,
        subtitle: `${item.city}, ${item.country}`,
        position: { lng: item.lon, lat: item.lat },
        address: { street: item.street, houseNumber: item.number, city: item.city, country: item.country },
        raw: item,
      }));
    },
  };
}
```

| Property | |
| --- | --- |
| `name` | Used in error messages |
| `attribution` | Shown under the results |
| `search(query, signal)` | Gets `text`, `limit` and, if they are set, `language`, `countries` and `near` |
| `reverse(query, signal)` | Optional. Gets `position` and `language`, and returns a place or `null` |
| `autocomplete` | Optional. `false` searches only on Enter |
| `allowedMaps` | Optional. Names of the only maps where the results can be shown |

Some advice:

- Pass `signal` to `fetch`, so old requests are cancelled.
- Fill in `address` as much as you can. It is compared with the typed text to know how exact the result is.
- Set `kind` to `address` only when there is a house number.

## Maps

```ts
import type { MapAdapter } from 'any-map-search';

export function myMap(map): MapAdapter {
  return {
    name: 'my-map',
    target: map,
    getCenter: () => map.center,
    show: ({ position, bounds }) => (bounds ? map.fit(bounds) : map.goTo(position)),
    setPin: (position, onMove) => map.addPin(position, { onDragEnd: onMove }),
    removePin: () => map.removePin(),
    mount: (element) => map.addControl(element),
  };
}
```

| Property | |
| --- | --- |
| `name` | Compared with `allowedMaps` |
| `target` | The map itself. Needed in React, to know that two adapters are of the same map |
| `getCenter()` | Position used to put closer results first, or `null` if there is none yet |
| `show(place)` | Moves the map to the place |
| `setPin(position, onMove)` | Adds the pin, or moves it if there is one. Call `onMove` when the user drops it |
| `removePin()` | Must also work without a pin |
| `mount(element)` | Adds the search box to the map and returns a function that removes it |

Positions are always `{ lng, lat }` in degrees, and bounds `[west, south, east, north]`. The [included adapters](../src/maps) are good examples.
