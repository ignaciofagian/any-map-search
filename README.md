# any-map-search

[![CI](https://github.com/ignaciofagian/any-map-search/actions/workflows/ci.yml/badge.svg)](https://github.com/ignaciofagian/any-map-search/actions/workflows/ci.yml)
[![npm version](https://img.shields.io/npm/v/any-map-search)](https://www.npmjs.com/package/any-map-search)
[![Demos](https://img.shields.io/github/deployments/ignaciofagian/any-map-search/github-pages?label=demos)](https://ignaciofagian.github.io/any-map-search/)
[![Types included](https://img.shields.io/npm/types/any-map-search)](docs/api.md)
[![License](https://img.shields.io/npm/l/any-map-search)](LICENSE)

Address search for MapLibre, Leaflet and OpenLayers, with the geocoder you choose. For plain JavaScript and React.

[Demos](https://ignaciofagian.github.io/any-map-search/) | [API](docs/api.md) | [React](docs/react.md) | [Write an adapter](docs/adapters.md)

![A search for "Calle Betis 21, Sevilla". The street is found but the house is not, so the box says it, and the user moves the pin to number 21 and confirms.](docs/demo.gif)

- **One search box, any map.** Change the map or the geocoder without touching the rest.
- **Tells you how exact a result is.** If a house number is not in the data, the user can move the pin instead of getting a wrong address.
- **Works both ways.** From text to a position, and from a position to an address.
- **Accessible.** Keyboard navigation and screen reader support, with texts you can translate.
- **Small.** About 8 KB compressed with one provider and one map, without dependencies of its own.
- **Typed.** Written in TypeScript.

## Install

```sh
npm install any-map-search
```

Add the map library you use, if you do not have it: `maplibre-gl`, `leaflet` or `ol`.

## Quick start

### MapLibre

```ts
import { Map } from 'maplibre-gl';
import { createSearch, createSearchBox, photon } from 'any-map-search';
import { maplibre } from 'any-map-search/maplibre';
import 'maplibre-gl/dist/maplibre-gl.css';
import 'any-map-search/style.css';

const map = new Map({
  container: 'map',
  style: 'https://tiles.openfreemap.org/styles/liberty',
});

const search = createSearch({ provider: photon(), map: maplibre(map) });
createSearchBox(search);

search.on('select', (place) => {
  console.log(place.title, place.position, place.accuracy);
});
```

### Leaflet

```ts
import { leaflet } from 'any-map-search/leaflet';

const search = createSearch({ provider: photon(), map: leaflet(map) });
```

### OpenLayers

```ts
import { openlayers } from 'any-map-search/openlayers';

const search = createSearch({ provider: photon(), map: openlayers(map) });
```

### React

```tsx
import { photon } from 'any-map-search';
import { maplibre } from 'any-map-search/maplibre';
import { AddressSearch } from 'any-map-search/react';
import 'any-map-search/style.css';
import { Map, useMap } from 'react-map-gl/maplibre';

function MapSearch() {
  const { current: map } = useMap();
  return (
    <AddressSearch
      provider={photon()}
      map={map && maplibre(map.getMap())}
      onSelect={(place) => console.log(place.address)}
    />
  );
}

<Map mapStyle="https://tiles.openfreemap.org/styles/liberty">
  <MapSearch />
</Map>;
```

Without `map` it is a field for your forms. There is also a [hook](docs/react.md#useaddresssearch) to build your own interface.

### Without a map

```ts
const search = createSearch({ provider: photon() });
createSearchBox(search, { container: document.querySelector('#address') });
```

## Demos

| Demo | Shows | Code |
| --- | --- | --- |
| [Playground](https://ignaciofagian.github.io/any-map-search/) | Every map, provider and pin | [main.ts](demo/playground/main.ts) |
| [MapLibre](https://ignaciofagian.github.io/any-map-search/maplibre/) | Photon and the location button | [main.ts](demo/maplibre/main.ts) |
| [Leaflet](https://ignaciofagian.github.io/any-map-search/leaflet/) | Nominatim and a custom pin | [main.ts](demo/leaflet/main.ts) |
| [OpenLayers](https://ignaciofagian.github.io/any-map-search/openlayers/) | Some countries only, with custom texts | [main.ts](demo/openlayers/main.ts) |
| [React](https://ignaciofagian.github.io/any-map-search/react/) | The component with react-map-gl | [main.tsx](demo/react/main.tsx) |
| [Form](https://ignaciofagian.github.io/any-map-search/form/) | Filling in an address form | [main.ts](demo/form/main.ts) |

## Providers

| Provider | Key | While typing | Notes |
| --- | --- | --- | --- |
| [`photon()`](docs/api.md#photon) | No | Yes | The public server is only for trying it and very occasional searches |
| [`nominatim()`](docs/api.md#nominatim) | No | On Enter | The public server allows one request per second |
| [`geoapify()`](docs/api.md#geoapify) | Yes | Yes | |

All three use OpenStreetMap data. The credits each one asks for are shown under the results. Check the terms of the provider before going to production.

The examples use the [demo server of Photon](https://github.com/komoot/photon#demo-server) because it needs no key. Before you publish your site, change to your own server or to a provider with a plan for your traffic:

```ts
photon({ url: 'https://photon.example.com' });
geoapify({ apiKey: 'YOUR_KEY' });
```

You can also [add your own](docs/adapters.md#providers).

## How exact is a result

Geocoders often answer with the street when they do not have the house, and it is easy to miss. Every place has an `accuracy`:

| Value | Meaning |
| --- | --- |
| `address` | The typed street and number were found |
| `street` | A street, or a house other than the typed one |
| `poi` | A named place |
| `area` | A city, region or country |
| `confirmed` | The user accepted the pin |

`missingNumbers` has the typed numbers that are not in the result. When there are any, the box asks to move the pin and `confirm` has the final position:

```ts
search.on('confirm', ({ position, address, missingNumbers }) => {
  save({ position, address, missingNumbers });
});
```

It compares what was typed with what came back, so it can be wrong. Many cities share a name: set `countries` when you know them.

## Customize

```ts
maplibre(map, {
  pin: () => {
    const image = new Image();
    image.src = '/my-pin.svg';
    image.alt = '';
    return image;
  },
});
```

```css
.ams-box { --ams-accent: #1a7f37; }
.ams-pin { color: #1a7f37; }
```

See [texts](docs/api.md#texts), [styles](docs/api.md#styles) and [pins](docs/api.md#maps) in the API. To build your own interface, use `createSearch` without `createSearchBox`.

## Questions

Ask in [Discussions](https://github.com/ignaciofagian/any-map-search/discussions). For bugs, open an [issue](https://github.com/ignaciofagian/any-map-search/issues).

## Development

```sh
npm install
npm run dev
npm test
```

See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE)
