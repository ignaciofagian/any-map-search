import { createSearch, createSearchBox, nominatim } from 'any-map-search';
import { leaflet } from 'any-map-search/leaflet';
import 'any-map-search/style.css';
import { Map, TileLayer } from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { print } from '../print.js';

const map = new Map('map', { center: [40.42, -3.7], zoom: 13, zoomControl: false });
new TileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
  attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  maxZoom: 19,
}).addTo(map);

function pin() {
  const dot = document.createElement('div');
  dot.className = 'dot';
  return dot;
}

const search = createSearch({ provider: nominatim(), map: leaflet(map, { pin, anchor: 'center' }) });
createSearchBox(search, { text: { placeholder: 'Type an address and press Enter' } });

search.on('select', print);
search.on('confirm', print);
