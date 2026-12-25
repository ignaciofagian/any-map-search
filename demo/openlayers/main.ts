import { createSearch, createSearchBox, photon } from 'any-map-search';
import { openlayers } from 'any-map-search/openlayers';
import 'any-map-search/style.css';
import Map from 'ol/Map.js';
import View from 'ol/View.js';
import Attribution from 'ol/control/Attribution.js';
import TileLayer from 'ol/layer/Tile.js';
import 'ol/ol.css';
import { fromLonLat } from 'ol/proj.js';
import OSM from 'ol/source/OSM.js';
import { print } from '../print.js';

const map = new Map({
  target: 'map',
  layers: [new TileLayer({ source: new OSM() })],
  view: new View({ center: fromLonLat([13.4, 52.52]), zoom: 12 }),
  controls: [new Attribution({ collapsible: false })],
});

const search = createSearch({
  provider: photon(),
  map: openlayers(map),
  countries: ['DE', 'AT', 'CH'],
  language: 'en',
});

createSearchBox(search, {
  text: {
    placeholder: 'Delivery address',
    adjustPin: (missing) =>
      missing.length > 0 ? `Number ${missing.join(', ')} was not found. Move the pin to your door.` : 'Is this your door?',
    confirm: 'Deliver here',
  },
});

search.on('select', print);
search.on('confirm', print);
