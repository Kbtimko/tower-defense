// The targeting modes a firing tower can be set to, in the order one tap steps
// through them. `hint` is the line shown under the mode's name.
export const TARGET_MODES = Object.freeze([
  { id: 'first',  label: 'First',  hint: 'The enemy furthest along the path' },
  { id: 'last',   label: 'Last',   hint: 'The enemy least far along the path' },
  { id: 'strong', label: 'Strong', hint: 'The enemy with the most HP left' },
  { id: 'close',  label: 'Close',  hint: 'The enemy nearest this tower' },
]);

export const DEFAULT_TARGET_MODE = 'first';

export function targetMode(id) {
  return TARGET_MODES.find((m) => m.id === id)
    ?? TARGET_MODES.find((m) => m.id === DEFAULT_TARGET_MODE);
}

export function nextTargetMode(id) {
  const i = TARGET_MODES.indexOf(targetMode(id));
  return TARGET_MODES[(i + 1) % TARGET_MODES.length].id;
}
