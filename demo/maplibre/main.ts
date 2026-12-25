import { createSearch, createSearchBox, photon } from 'any-map-search';
import { maplibre } from 'any-map-search/maplibre';
import 'any-map-search/style.css';
import { Map, setWorkerUrl } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import { print } from '../print.js';

setWorkerUrl(workerUrl);

const map = new Map({
  container: 'map',
  style: 'https://tiles.openfreemap.org/styles/liberty',
  center: [-0.12, 51.5],
  zoom: 11,
});

const search = createSearch({ provider: photon(), map: maplibre(map) });
createSearchBox(search, { locate: true });

search.on('select', print);
search.on('confirm', print);
