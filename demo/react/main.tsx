import { photon, type Place } from 'any-map-search';
import { maplibre } from 'any-map-search/maplibre';
import { AddressSearch } from 'any-map-search/react';
import 'any-map-search/style.css';
import { setWorkerUrl } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Map, useMap } from 'react-map-gl/maplibre';

setWorkerUrl(workerUrl);

function MapSearch({ onChange }: { onChange: (place: Place) => void }) {
  const { current: map } = useMap();
  return (
    <AddressSearch
      provider={photon()}
      map={map && maplibre(map.getMap())}
      locate
      onSelect={onChange}
      onConfirm={onChange}
    />
  );
}

function App() {
  const [place, setPlace] = useState<Place>();
  return (
    <>
      <main id="map">
        <Map
          initialViewState={{ longitude: -0.12, latitude: 51.5, zoom: 11 }}
          mapStyle="https://tiles.openfreemap.org/styles/liberty"
        >
          <MapSearch onChange={setPlace} />
        </Map>
      </main>
      <pre>
        {place
          ? JSON.stringify({ accuracy: place.accuracy, position: place.position, address: place.address }, null, 2)
          : 'Choose an address to see the result.'}
      </pre>
    </>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
