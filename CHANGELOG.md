# Changelog

## Unreleased

Accuracy:

- Accepts "12 A" for "12A", one number of "12;14", "Fifth" for "5th" and initials, as in "Dr. Luis A. de Herrera".
- Knows the country in English and in the language of the search, so "Madrid, Spain" matches "Madrid, España".
- Nominatim: the hamlet is used when there is no city. Geoapify: the suburb is compared too.

Search box:

- On small maps the list fits in the map. Before, the last results could not be reached.
- A click on the field opens the results again after Escape.
- The panel closes with a click outside after `pick()` or `locate()`.
- In Safari, the Enter that ends a composition no longer chooses a result.

Maps:

- The pin can be moved with the arrow keys. `label` changes what screen readers say.
- MapLibre keeps the rotation of the map when it shows a place.
- Very small maps also move to the place.
- Leaflet no longer uses the closest zoom for a large place when the map is hidden.
- OpenLayers does not search near 0, 0 when the view has no center, and respects reduced motion.

Others:

- A listener removed by another one is not called.
- React: a search sent with Enter continues after `Activity` hides the component.

## 0.1.1

- The typed house number is kept after confirming the pin.
- In MapLibre, the pin stays where it is released over the search box.
- The documentation explains the limits of the Photon demo server.

## 0.1.0

First version.

- Maps: MapLibre, Leaflet and OpenLayers.
- Providers: Photon, Nominatim and Geoapify.
- Accuracy of each result, and a pin to correct it.
- Component and hook for React.
- Address of a position and location of the user.
