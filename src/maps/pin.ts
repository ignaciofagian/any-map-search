export interface PinOptions {
  /** Creates your own pin. */
  pin?: () => HTMLElement;
  /** Part of the pin that marks the position. */
  anchor?: 'bottom' | 'center';
}

const DEFAULT_PIN =
  '<svg viewBox="0 0 24 32" width="30" height="40" aria-hidden="true">' +
  '<path d="M12 0a12 12 0 0 0-12 12c0 9 12 20 12 20s12-11 12-20A12 12 0 0 0 12 0Z" fill="currentColor"/>' +
  '<circle cx="12" cy="12" r="4.5" fill="#fff"/></svg>';

export function createPin({ pin }: PinOptions): HTMLElement {
  const element = document.createElement('div');
  element.className = 'ams-pin';
  if (pin) element.append(pin());
  else element.innerHTML = DEFAULT_PIN;
  // Without this, a click on the pin is also a click on the map.
  element.addEventListener('click', (event) => event.stopPropagation());
  // Images have their own drag, which would cancel ours.
  element.addEventListener('dragstart', (event) => event.preventDefault());
  return element;
}
