/* What a row or a session looks like in one week of the block: the every-week version with that week's changes on top.
   A week may change how much (sets, target, effort, rest, load, notes). It may not change which exercise a row is.
   Pure: no DOM, no storage. */
export const OVERRIDE_FIELDS = ['sets', 'target', 'targetRaw', 'effort', 'rest', 'restRaw', 'load', 'notes'];

export function hasOverride(row, week) {
  const o = row && row.weeks && week ? row.weeks[week] : null;
  return !!o && OVERRIDE_FIELDS.some(f => f in o);
}

export function rowForWeek(row, week) {
  if (!hasOverride(row, week)) return row;
  const out = Object.assign({}, row), o = row.weeks[week];
  for (const f of OVERRIDE_FIELDS) if (f in o) out[f] = o[f];
  return out;
}

export function sessionForWeek(session, week) {
  if (!week) return session;
  const sections = {};
  for (const k of Object.keys(session.sections)) sections[k] = session.sections[k].map(r => rowForWeek(r, week));
  return Object.assign({}, session, { sections });
}

/* The difference between an edited copy and the every-week row: only the fields that differ. */
export function overrideOf(base, edited) {
  const o = {}, val = v => (v === undefined ? null : v);
  for (const f of OVERRIDE_FIELDS) if (JSON.stringify(val(edited[f])) !== JSON.stringify(val(base[f]))) o[f] = val(edited[f]);
  return o;
}
