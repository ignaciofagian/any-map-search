import 'leaflet/dist/leaflet.css';
import 'maplibre-gl/dist/maplibre-gl.css';
import 'ol/ol.css';
import 'any-map-search/style.css';
import { Map as LeafletMap, TileLayer } from 'leaflet';
import { Map as MapLibreMap, setWorkerUrl } from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import OlMap from 'ol/Map.js';
import View from 'ol/View.js';
import Attribution from 'ol/control/Attribution.js';
import OlTileLayer from 'ol/layer/Tile.js';
import { fromLonLat } from 'ol/proj.js';
import OSM from 'ol/source/OSM.js';
import { print } from '../print.js';
import flag from './flag.svg?no-inline';
import {
  createSearch,
  createSearchBox,
  geoapify,
  nominatim,
  photon,
  type MapAdapter,
  type PinOptions,
  type Provider,
} from 'any-map-search';
import { leaflet } from 'any-map-search/leaflet';
import { maplibre } from 'any-map-search/maplibre';
import { openlayers } from 'any-map-search/openlayers';

setWorkerUrl(workerUrl);

const get = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const mapName = get<HTMLSelectElement>('map-name');
const pinName = get<HTMLSelectElement>('pin-name');
const providerName = get<HTMLSelectElement>('provider-name');
const key = get<HTMLInputElement>('key');

const center = { lng: 0, lat: 25 };

const pins: Record<string, PinOptions> = {
  default: {},
  image: {
    pin() {
      const image = new Image();
      image.src = flag;
      image.alt = '';
      return image;
    },
  },
  dot: {
    anchor: 'center',
    pin() {
      const dot = document.createElement('div');
      dot.className = 'dot';
      return dot;
    },
  },
};

const maps: Record<string, (container: HTMLElement, pin: PinOptions) => { adapter: MapAdapter; remove: () => void }> = {
  maplibre(container, pin) {
    const map = new MapLibreMap({ container, center, zoom: 1.5, style: 'https://tiles.openfreemap.org/styles/liberty' });
    return { adapter: maplibre(map, pin), remove: () => map.remove() };
  },
  leaflet(container, pin) {
    const map = new LeafletMap(container, { center, zoom: 2, zoomControl: false });
    new TileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      maxZoom: 19,
    }).addTo(map);
    return { adapter: leaflet(map, pin), remove: () => map.remove() };
  },
  openlayers(container, pin) {
    const map = new OlMap({
      target: container,
      layers: [new OlTileLayer({ source: new OSM() })],
      view: new View({ center: fromLonLat([center.lng, center.lat]), zoom: 2 }),
      controls: [new Attribution({ collapsible: false })],
    });
    return { adapter: openlayers(map, pin), remove: () => map.setTarget() };
  },
};

function openMap() {
  const container = document.createElement('div');
  container.className = 'map';
  get('map').append(container);
  const { adapter, remove } = maps[mapName.value]!(container, pins[pinName.value]!);
  return {
    adapter,
    close() {
      remove();
      container.remove();
    },
  };
}

let current = openMap();
const search = createSearch({ provider: photon(), map: current.adapter });
const box = createSearchBox(search, { locate: true });

function changeMap() {
  const next = openMap();
  search.setMap(next.adapter);
  current.close();
  current = next;
}
mapName.addEventListener('change', changeMap);
pinName.addEventListener('change', changeMap);

const providers: Record<string, () => Provider> = {
  photon: () => photon(),
  nominatim: () => nominatim(),
  geoapify: () => geoapify({ apiKey: key.value }),
};

function changeProvider() {
  get('key-field').hidden = providerName.value !== 'geoapify';
  search.setProvider(providers[providerName.value]!());
}
providerName.addEventListener('change', changeProvider);
key.addEventListener('change', changeProvider);

for (const example of document.querySelectorAll<HTMLButtonElement>('.examples button')) {
  example.addEventListener('click', () => {
    box.input.value = example.textContent ?? '';
    box.input.focus();
    search.query(box.input.value);
    search.submit();
  });
}

search.on('change', ({ selected }) => selected && print(selected));
