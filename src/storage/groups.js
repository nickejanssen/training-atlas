/* Reusable groups: a set of exercises saved once and used in many sessions. A row in a session that came from a group
   is linked to it by row.group = { id, rowId, inst }: the group, the group's row, and which copy this is in the session.
   Each function takes t = { db, touch, now, newId }. Error text is shown to the person as written. */
import { addRecord, live, patchRecord, SECTION_KEYS } from './records.js';
import { currentAthlete } from './plan-queries.js';
import { parseEffort, parseRest, parseSets, parseTarget } from '../engine/prescription-text.js';
import { overrideOf, rowForWeek } from '../engine/week-view.js';

/* What a linked row takes from its group. Its id and its single-week changes stay its own. */
export const GROUP_ROW_FIELDS = ['exerciseId', 'customExerciseId', 'name', 'sets', 'target', 'targetRaw', 'effort', 'rest', 'restRaw', 'load', 'tempo', 'progression', 'notes'];

const clone = v => (v === undefined ? null : JSON.parse(JSON.stringify(v)));
const fieldsOf = r => { const o = {}; for (const f of GROUP_ROW_FIELDS) o[f] = clone(r[f]); if (o.notes === null) o.notes = ''; return o; };
const sessionRow = (t, gr, groupId, inst) => Object.assign({ id: t.newId('row') }, fieldsOf(gr), { weeks: {}, group: { id: groupId, rowId: gr.id, inst } });
const cleanName = n => Array.from(String(n || '').trim()).slice(0, 40).join('');
const isOf = (r, groupId) => !!r.group && r.group.id === groupId;
const alive = (coll, id) => { const r = coll[id]; return r && !r.deleted ? r : null; };

function editSession(t, s, fn) {
  const d = clone(s); fn(d);
  if (JSON.stringify(d) === JSON.stringify(s)) return;
  d.updatedAt = t.now(); t.db.sessions[s.id] = d; t.touch('sessions', s.id);
}

/* A row for a group, from a library exercise's default prescription, or a plain one for your own exercise. */
export function rowFromDefaults(id, ex, name, customExerciseId) {
  const d = ex ? (ex.defaults || {}) : { sets: 3, reps: '', effort: '', rest: '' };
  const target = parseTarget(d.reps), rest = parseRest(d.rest);
  return { id, exerciseId: ex ? ex.id : null, customExerciseId: ex ? null : (customExerciseId || null), name: ex ? ex.name : String(name || 'Exercise'), sets: parseSets(d.sets),
    target, targetRaw: target === null && d.reps ? String(d.reps) : null, effort: parseEffort(d.effort), rest, restRaw: rest === null && d.rest ? String(d.rest) : null,
    load: null, tempo: null, progression: null, notes: '' };
}

export function createGroupIn(t, o) {
  const name = cleanName(o && o.name);
  if (!name) return { ok: false, error: 'A group needs a name.' };
  const a = currentAthlete(t.db);
  const group = addRecord(t, 'groups', { id: t.newId('group'), athleteId: a ? a.id : null, name, section: SECTION_KEYS.indexOf(o.section) > -1 ? o.section : 'warmup', rows: [] });
  return { ok: true, group };
}

/* Make a group from rows already in a session, and link those rows to it. */
export function groupFromRowsIn(t, sessionId, rowIds, name) {
  const s = alive(t.db.sessions, sessionId);
  if (!s) return { ok: false, error: 'That session is not here any more.' };
  const picked = [];
  SECTION_KEYS.forEach(k => (s.sections[k] || []).forEach(r => { if (rowIds.indexOf(r.id) > -1) picked.push({ row: r, section: k }); }));
  if (!picked.length) return { ok: false, error: 'Choose at least one exercise.' };
  const made = createGroupIn(t, { name, section: picked[0].section });
  if (!made.ok) return made;
  const inst = t.newId('gi'), map = {};
  const rows = picked.map(p => { const gr = Object.assign({ id: t.newId('gr') }, fieldsOf(p.row)); map[p.row.id] = gr.id; return gr; });
  const group = patchRecord(t, 'groups', made.group.id, { rows });
  const oldInsts = new Set(picked.filter(p => p.row.group).map(p => p.row.group.inst));   // a copy that loses some rows is no longer whole: the rest stand on their own
  editSession(t, s, d => SECTION_KEYS.forEach(k => (d.sections[k] || []).forEach(r => {
    if (map[r.id]) r.group = { id: group.id, rowId: map[r.id], inst };
    else if (r.group && oldInsts.has(r.group.inst)) r.group = null;
  })));
  return { ok: true, group };
}

/* Append a linked copy of the group to a session. Returns the id of this copy, or null. */
export function addGroupToSessionIn(t, groupId, sessionId, section) {
  const g = alive(t.db.groups, groupId), s = alive(t.db.sessions, sessionId);
  if (!g || !s) return null;
  const sec = SECTION_KEYS.indexOf(section) > -1 ? section : g.section, inst = t.newId('gi');
  editSession(t, s, d => { d.sections[sec] = (d.sections[sec] || []).concat(g.rows.map(gr => sessionRow(t, gr, g.id, inst))); });
  return inst;
}

export function removeGroupFromSessionIn(t, groupId, sessionId) {
  const s = alive(t.db.sessions, sessionId); if (!s) return false;
  editSession(t, s, d => SECTION_KEYS.forEach(k => { d.sections[k] = (d.sections[k] || []).filter(r => !isOf(r, groupId)); }));
  return true;
}

/* Unlink one copy of a group in a session. Its rows stay, as that session's own. */
export function detachIn(t, sessionId, inst) {
  const s = alive(t.db.sessions, sessionId); if (!s) return false;
  editSession(t, s, d => SECTION_KEYS.forEach(k => (d.sections[k] || []).forEach(r => { if (r.group && r.group.inst === inst) r.group = null; })));
  return true;
}

export function groupUses(db, groupId) {
  return live(db.sessions).filter(s => SECTION_KEYS.some(k => (s.sections[k] || []).some(r => isOf(r, groupId)))).sort((a, b) => a.order - b.order).map(s => ({ sessionId: s.id, name: s.name }));
}

/* Drop any single-week change that no longer differs from the row, as the sheet does after an edit. */
function pruneWeeks(row) {
  if (!row.weeks) return;
  let weeks = null;
  for (const w of Object.keys(row.weeks)) {
    if (Object.keys(overrideOf(row, rowForWeek(row, +w))).length) continue;
    weeks = weeks || Object.assign({}, row.weeks); delete weeks[w];
  }
  if (weeks) row.weeks = weeks;
}

/* Bring every linked copy in every session in line with the group. */
function syncIn(t, g) {
  for (const s of live(t.db.sessions)) editSession(t, s, d => {
    const insts = {};
    SECTION_KEYS.forEach(k => (d.sections[k] || []).forEach(r => { if (isOf(r, g.id)) (insts[r.group.inst] = insts[r.group.inst] || []).push({ k, row: r }); }));
    for (const inst of Object.keys(insts)) {
      const have = {}; insts[inst].forEach(x => { have[x.row.group.rowId] = x.row; });
      const built = g.rows.map(gr => { if (!have[gr.id]) return sessionRow(t, gr, g.id, inst); const r = Object.assign(have[gr.id], fieldsOf(gr)); pruneWeeks(r); return r; });
      const mine = r => !!r.group && r.group.inst === inst;
      const secs = Array.from(new Set(insts[inst].map(x => x.k)));
      if (secs.length === 1) {              // all in one section: rebuild in the group's order, where the copy starts
        const list = d.sections[secs[0]], before = list.slice(0, list.findIndex(mine)).length, rest = list.filter(r => !mine(r));
        d.sections[secs[0]] = rest.slice(0, before).concat(built, rest.slice(before));
      } else {                              // spread over sections: update in place, drop what the group lost, add what it gained after the last
        // reorder does not cross sections: rows keep their own section, and only rows that share a section are ordered by the group
        const keep = {}; g.rows.forEach(gr => { keep[gr.id] = 1; });
        SECTION_KEYS.forEach(k => { d.sections[k] = (d.sections[k] || []).filter(r => !(mine(r) && !keep[r.group.rowId])); });
        const fresh = built.filter(r => !have[r.group.rowId]);
        if (fresh.length) {   // after the last row of this copy that is still here; if none is left, at the end of the first section the copy was in
          let lastSec = null; SECTION_KEYS.forEach(k => { if (d.sections[k].some(mine)) lastSec = k; });
          const list = d.sections[lastSec || secs[0]]; let at = list.length - 1; list.forEach((r, i) => { if (mine(r)) at = i; }); list.splice(at + 1, 0, ...fresh);
        }
      }
    }
  });
}

/* Change the group (name, section, rows), then every session that uses it. Rows new to the group must have an id. */
export function editGroupIn(t, groupId, fn) {
  const g = alive(t.db.groups, groupId);
  if (!g) return { ok: false, error: 'That group is not here any more.' };
  const d = clone(g); fn(d);
  const name = cleanName(d.name);
  if (!name) return { ok: false, error: 'A group needs a name.' };
  const rows = (d.rows || []).map(r => Object.assign({ id: r.id || t.newId('gr') }, fieldsOf(r)));
  const next = patchRecord(t, 'groups', groupId, { name, section: SECTION_KEYS.indexOf(d.section) > -1 ? d.section : g.section, rows });
  syncIn(t, next);
  return { ok: true, group: next };
}

/* The group goes. Its exercises stay in every session, as that session's own. */
export function deleteGroupIn(t, groupId) {
  const g = alive(t.db.groups, groupId); if (!g) return false;
  patchRecord(t, 'groups', groupId, { deleted: true });
  for (const s of live(t.db.sessions)) editSession(t, s, d => SECTION_KEYS.forEach(k => (d.sections[k] || []).forEach(r => { if (isOf(r, groupId)) r.group = null; })));
  return true;
}
