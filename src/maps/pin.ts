export interface PinOptions {
  /** Creates your own pin. */
  pin?: () => HTMLElement;
  /** Part of the pin that marks the position. */
  anchor?: 'bottom' | 'center';
  /** What screen readers say. */
  label?: string;
}

const DEFAULT_PIN =
  '<svg viewBox="0 0 24 32" width="30" height="40" aria-hidden="true">' +
  '<path d="M12 0a12 12 0 0 0-12 12c0 9 12 20 12 20s12-11 12-20A12 12 0 0 0 12 0Z" fill="currentColor"/>' +
  '<circle cx="12" cy="12" r="4.5" fill="#fff"/></svg>';

const STEP = 10;
const KEYS_WAIT = 500;

const ARROWS: Record<string, [x: number, y: number]> = {
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
};

/** Moves the pin with the arrow keys. `done` runs once after the last key. Returns how to cancel it. */
export function moveWithKeys(element: HTMLElement, move: (x: number, y: number) => void, done: () => void): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const cancel = () => {
    clearTimeout(timer);
    timer = undefined;
  };
  const finish = () => {
    if (timer === undefined) return;
    cancel();
    done();
  };
  element.addEventListener('keydown', (event) => {
    const arrow = ARROWS[event.key];
    if (!arrow || event.ctrlKey || event.altKey || event.metaKey) return;
    // The map would move too.
    event.preventDefault();
    event.stopPropagation();
    const step = event.shiftKey ? 1 : STEP;
    move(arrow[0] * step, arrow[1] * step);
    cancel();
    timer = setTimeout(finish, KEYS_WAIT);
  });
  element.addEventListener('blur', finish);
  return cancel;
}

export function createPin({ pin, label = 'Selected location. Use the arrow keys to move it.' }: PinOptions): HTMLElement {
  const element = document.createElement('div');
  element.className = 'ams-pin';
  element.tabIndex = 0;
  // With this role, screen readers leave the arrow keys to the pin.
  element.setAttribute('role', 'application');
  element.setAttribute('aria-label', label);
  if (pin) element.append(pin());
  else element.innerHTML = DEFAULT_PIN;
  // Without this, a click on the pin is also a click on the map.
  element.addEventListener('click', (event) => event.stopPropagation());
  // Images have their own drag, which would cancel ours.
  element.addEventListener('dragstart', (event) => event.preventDefault());
  return element;
}
