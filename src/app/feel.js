/* Instrument feel: the dial motion on a value that just changed. A value is any stepper readout on the page. */
const SEL = '[data-rxv],[data-ql],[data-ns-v]';

/* Pure: the keys present in both renders whose text differs. */
export function changedKeys(before, after) {
  return Object.keys(after).filter(k => k in before && before[k] !== after[k]);
}

function keyOf(el) {
  const row = el.closest('[data-row]');
  return (row ? row.getAttribute('data-row') : '') + '|' + (el.getAttribute('data-rxv') || el.getAttribute('data-ql') || el.getAttribute('data-ns-v'));
}
export function readTicks(doc) { const m = {}; doc.querySelectorAll(SEL).forEach(el => { m[keyOf(el)] = el.textContent; }); return m; }
export function markTicks(doc, before) {
  const changed = changedKeys(before, readTicks(doc));
  if (!changed.length) return;
  doc.querySelectorAll(SEL).forEach(el => { if (changed.indexOf(keyOf(el)) > -1) el.classList.add('is-ticking'); });
}
