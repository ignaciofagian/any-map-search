# API

- [createSearch](#createsearch)
- [createSearchBox](#createsearchbox)
- [Place](#place)
- [Maps](#maps)
- [Providers](#providers)
- [Errors](#errors)

## createSearch

```ts
const search = createSearch({ provider: photon(), map: maplibre(map) });
```

It has the state and the logic, without any interface.

### Options

| Option | Type | Default | |
| --- | --- | --- | --- |
| `provider` | `Provider` | required | Where to search |
| `map` | `MapAdapter` | | Where to show the result |
| `countries` | `string[]` | | Two-letter country codes, such as `['AU', 'NZ']` |
| `language` | `string` | | Language of the results, if the provider has it |
| `limit` | `number` | `5` | Number of results |
| `minLength` | `number` | `3` | Characters needed to search while typing |
| `debounce` | `number` | `300` | Milliseconds to wait after the last key |
| `searchWhileTyping` | `boolean` | `true` | `false` waits for `submit()` |
| `confirmPin` | `'auto' \| 'always' \| 'never'` | `'auto'` | When to ask the user to check the pin. `auto` asks when the typed address was not found and after `pick()` or `locate()` |

Results near the center of the map come first, if the provider supports it.

### Methods

| Method | |
| --- | --- |
| `query(text)` | Changes the text and searches after the debounce time |
| `submit()` | Searches the current text now |
| `select(place)` | Selects a result and shows it on the map |
| `pick(position)` | Selects the address of a position |
| `locate()` | Selects the address where the user is. The browser asks for permission |
| `confirm()` | Accepts the position of the pin. While `status` is `loading`, the address is still the previous one |
| `clear()` | Removes the text, the results and the pin |
| `setProvider(provider)` | Changes the provider and keeps the text. One with the same `name` also keeps the results |
| `setMap(map \| null)` | Changes the map and keeps the selection |
| `setSettings(settings)` | Replaces the options, except `provider` and `map`. Used from the next search on |
| `on(event, listener)` | Listens to an event and returns a function to stop |
| `destroy()` | Cancels everything and removes the pin |

`pick()` and `locate()` need a provider with `reverse`. All the included ones have it.

For example, to select an address with a click on the map:

```ts
map.on('click', ({ lngLat }) => search.pick(lngLat));
```

### Events

| Event | Value | When |
| --- | --- | --- |
| `select` | `Place` | A result was selected |
| `confirm` | `Place` | The user accepted the pin |
| `change` | `SearchState` | Anything changed, including when the pin moves |
| `error` | `Error` | A request or the location failed |

### State

`search.state` has the current state.

| Property | Type | |
| --- | --- | --- |
| `query` | `string` | Typed text |
| `status` | `'idle' \| 'loading' \| 'ready' \| 'error'` | |
| `results` | `Place[]` | |
| `selected` | `Place \| null` | |
| `needsConfirmation` | `boolean` | The user should check the pin |
| `error` | `Error \| null` | |

`search.provider` and `search.map` have the current provider and map.

## createSearchBox

```ts
const box = createSearchBox(search, { locate: true });
```

| Option | Type | Default | |
| --- | --- | --- | --- |
| `container` | `HTMLElement` | a corner of the map | Where to add the box. Required without a map |
| `locate` | `boolean` | `false` | Adds a button to use the location of the user |
| `text` | `Partial<SearchBoxText>` | English | [Texts](#texts) |

It returns `element`, `input` and `destroy()`. `box.destroy()` does not destroy the search.

| Key | |
| --- | --- |
| Up and Down | Move through the results |
| Enter | Selects the highlighted result. Without one, highlights the first, or searches if there are no results |
| Escape | Closes the results, then clears the text. After that it reaches the page, for example to close a dialog |

### Texts

```ts
createSearchBox(search, {
  text: {
    placeholder: 'Delivery address',
    clear: 'Clear',
    noResults: 'We could not find that address',
    error: 'The search is not available right now',
    locate: 'Deliver to my location',
    locationError: 'We could not get your location',
    results: (count) => `${count} addresses`,
    adjustPin: (missing) =>
      missing.length > 0 ? `Number ${missing.join(', ')} was not found. Move the pin to your door.` : 'Is this your door?',
    confirm: 'Deliver here',
  },
});
```

### Styles

Import `any-map-search/style.css` and change these variables on `.ams-box`:

| Variable | Default |
| --- | --- |
| `--ams-accent` | `#0b63ce` |
| `--ams-text` | `#1b1f24` |
| `--ams-muted` | `#57606a` |
| `--ams-background` | `#fff` |
| `--ams-hover` | `#eef4fc` |
| `--ams-border` | `#d0d7de` |

## Place

| Property | Type | |
| --- | --- | --- |
| `id` | `string` | Identifier in the provider |
| `title` | `string` | First line, such as `10 Downing Street` |
| `subtitle` | `string` | Second line, such as `London, England, United Kingdom` |
| `position` | `{ lng, lat }` | Follows the pin when it moves |
| `bounds` | `[west, south, east, north]` | Optional |
| `address` | `Address` | |
| `kind` | `'address' \| 'street' \| 'poi' \| 'area'` | What the provider found |
| `accuracy` | `kind` or `'confirmed'` | How it compares with what was typed |
| `missingNumbers` | `string[]` | Typed numbers that are not in the result |
| `raw` | `unknown` | Original response |

`address` can have `name`, `houseNumber`, `street`, `district`, `city`, `county`, `state`, `postcode`, `country` and `countryCode`. All are optional.

When the pin moves, the address is updated with the closest one:

- The house number is used only if the house is less than 50 meters away.
- If the user typed a number that was not found, it stays in `missingNumbers` and is not replaced with the one next door.
- If the provider fails, the new position is kept with the previous address, but it is no longer exact.

## Maps

```ts
import { maplibre } from 'any-map-search/maplibre';
import { leaflet } from 'any-map-search/leaflet';
import { openlayers } from 'any-map-search/openlayers';
```

All of them take the map and the same options.

| Option | Type | Default | |
| --- | --- | --- | --- |
| `pin` | `() => HTMLElement` | a red pin | Creates your own pin, with any size |
| `anchor` | `'bottom' \| 'center'` | `'bottom'` | Part of the pin that marks the position |
| `label` | `string` | English | What screen readers say about the pin |

The pin also moves with the arrow keys, 10 pixels at a time, or 1 with Shift. The address is updated after the last key.

To change only the color, use `.ams-pin { color: ... }`.

## Providers

### photon

[Photon](https://photon.komoot.io), without a key. Its [demo server](https://github.com/komoot/photon#demo-server) is only for projects with very occasional searches and can stop answering if you send many. For anything else, [run your own](https://github.com/komoot/photon#installation) and set `url`.

| Option | Default | |
| --- | --- | --- |
| `url` | `https://photon.komoot.io` | Your own server |
| `languages` | `['en', 'de', 'fr']` | Languages of the server. Others are not sent, because it would reject them |

### nominatim

[Nominatim](https://nominatim.org), without a key. Its [usage policy](https://operations.osmfoundation.org/policies/nominatim/) does not allow autocomplete on the public server, so it searches on Enter.

| Option | Default | |
| --- | --- | --- |
| `url` | `https://nominatim.openstreetmap.org` | Your own server |
| `autocomplete` | `false` | Turn it on only for your own server |

### geoapify

[Geoapify](https://www.geoapify.com), with a key.

| Option | Default | |
| --- | --- | --- |
| `apiKey` | required | It is visible in the browser, so restrict it to your domains |
| `url` | `https://api.geoapify.com/v1/geocode` | A proxy, to keep the key on your server, such as `/api/geocode`. Use an empty `apiKey` |

## Errors

| Class | |
| --- | --- |
| `ProviderError` | The provider answered with an error. `status` has the HTTP code, such as `429` |
| `LocationError` | The location is not available or the user did not allow it |

`createSearch`, `setMap` and `setProvider` throw when the provider does not allow the map.
