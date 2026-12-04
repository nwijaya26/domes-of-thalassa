// The discovery log: every site the crew finds, stamped with its sol, plus
// the short toasts that flash over the map when something is found.
export const LOG_MAX = 40;

export function makeJournal() {
  return { entries: [], toasts: [] };
}

export function logEntry(journal, sol, text, kind) {
  journal.entries.unshift({ sol, text, kind: kind || 'note' });
  if (journal.entries.length > LOG_MAX) journal.entries.length = LOG_MAX;
  return journal.entries[0];
}

export function toast(journal, text, kind) {
  journal.toasts.push({ text, kind: kind || 'info', life: 4.5 });
  if (journal.toasts.length > 4) journal.toasts.shift();
}

export function stepJournal(journal, dt) {
  for (let i = journal.toasts.length - 1; i >= 0; i -= 1) {
    journal.toasts[i].life -= dt;
    if (journal.toasts[i].life <= 0) journal.toasts.splice(i, 1);
  }
}

// The five first-findings, written as the crew would write them.
export const DISCOVERY_TEXT = {
  ice: 'Ice Field mapped — meltwater locked under pale blue dust.',
  vent: 'Geothermal Vent found — the ground here breathes heat.',
  wreck: 'Lander Wreck found — hull of the first ship down, salvage inside.',
  fossil: 'Fossil Bed found — ribs of something huge, asleep in the stone.',
  relay: 'Buried Relay found — an old beacon, still humming under the dust.',
};
