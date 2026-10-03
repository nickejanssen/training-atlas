import { describe, it, expect } from 'vitest';
import { emptyDb } from '../../src/storage/records.js';
import { groupFromRowsIn, addGroupToSessionIn, editGroupIn, detachIn, groupUses } from '../../src/storage/groups.js';

const rec = (id, extra) => Object.assign({ id, createdAt: 'a', updatedAt: 'a', deleted: false }, extra);
const row = (id, name, sets) => ({ id, exerciseId: null, customExerciseId: null, name, sets, target: null, targetRaw: null, effort: null, rest: null, restRaw: null, load: null, tempo: null, progression: null, notes: '', weeks: {} });
const grow = (id, name, sets) => row(id, name, sets);   // a row for a group: the id is the group's own
const empty = () => ({ warmup: [], skill: [], main: [], acc: [], cool: [], cond: [] });
const tools = db => { const touched = []; let n = 0; return { db, touched, touch: (c, id) => touched.push(c + ':' + id), now: () => 'later', newId: p => p + '-' + (++n) }; };
const names = (db, sid, sec) => db.sessions[sid].sections[sec].map(r => r.name);
// s1 has rows in warmup, main (with the person's own rows around the linked one) and acc
function spread() {
  const db = emptyDb();
  db.sessions.s1 = rec('s1', { blockId: 'b', order: 1, name: 'S1', sections: Object.assign(empty(), {
    warmup: [row('w1', 'Jump rope', 2), row('w2', 'Leg swings', 1)],
    main: [row('own1', 'Own first', 3), row('m1', 'Squat', 3), row('own2', 'Own last', 3)],
    acc: [row('a1', 'Curl', 3)] }) });
  db.sessions.s2 = rec('s2', { blockId: 'b', order: 2, name: 'S2', sections: empty() });
  const t = tools(db);
  const g = groupFromRowsIn(t, 's1', ['w1', 'm1', 'a1'], 'Mixed').group;
  return { t, g };
}

describe('a group made from rows in different sections', () => {
  it('keeps the originals where they are and links them as one copy', () => {
    const { t, g } = spread();
    expect(g.section).toBe('warmup');
    expect(names(t.db, 's1', 'warmup')).toEqual(['Jump rope', 'Leg swings']);
    const insts = new Set(['warmup', 'main', 'acc'].flatMap(k => t.db.sessions.s1.sections[k].filter(r => r.group).map(r => r.group.inst)));
    expect(insts.size).toBe(1);
    expect(groupUses(t.db, g.id).map(u => u.sessionId)).toEqual(['s1']);
  });
  it('a change to a row reaches it in place and keeps its id and its single-week changes', () => {
    const { t, g } = spread();
    t.db.sessions.s1.sections.main[1].weeks = { 3: { sets: 5 } };
    editGroupIn(t, g.id, d => { d.rows[1].name = 'Front squat'; d.rows[1].sets = 4; });
    const m = t.db.sessions.s1.sections.main;
    expect(m.map(r => r.id)).toEqual(['own1', 'm1', 'own2']);
    expect(m[1]).toMatchObject({ name: 'Front squat', sets: 4, weeks: { 3: { sets: 5 } } });
    expect(names(t.db, 's1', 'warmup')).toEqual(['Jump rope', 'Leg swings']);
    expect(names(t.db, 's1', 'acc')).toEqual(['Curl']);
  });
  it('a row the group loses goes from wherever it is, and nothing else moves', () => {
    const { t, g } = spread();
    editGroupIn(t, g.id, d => { d.rows.splice(1, 1); });
    expect(names(t.db, 's1', 'main')).toEqual(['Own first', 'Own last']);
    expect(names(t.db, 's1', 'warmup')).toEqual(['Jump rope', 'Leg swings']);
    expect(names(t.db, 's1', 'acc')).toEqual(['Curl']);
  });
  it('a row the group gains goes right after the last row of the copy', () => {
    const { t, g } = spread();
    editGroupIn(t, g.id, d => { d.rows.push(grow('gr-new', 'Hammer curl', 3)); });
    expect(names(t.db, 's1', 'acc')).toEqual(['Curl', 'Hammer curl']);
    expect(t.db.sessions.s1.sections.acc[1].group.rowId).toBe('gr-new');
    expect(names(t.db, 's1', 'main')).toEqual(['Own first', 'Squat', 'Own last']);
  });
  it('a row the group gains does not jump above the person\'s own rows when the copy has left that section', () => {
    const { t, g } = spread();
    // the copy's last row (Curl, in acc) is lost in the same change that adds a row, and acc holds one of the person's own rows
    t.db.sessions.s1.sections.acc.unshift(row('own3', 'Own acc', 3));
    editGroupIn(t, g.id, d => { d.rows.pop(); d.rows.push(grow('gr-new', 'Hammer curl', 3)); });
    expect(names(t.db, 's1', 'acc')).toEqual(['Own acc']);
    expect(names(t.db, 's1', 'main')).toEqual(['Own first', 'Squat', 'Hammer curl', 'Own last']);
  });
  it('if every row of the copy is lost, a gained row goes to the end of the first section the copy was in', () => {
    const { t, g } = spread();
    editGroupIn(t, g.id, d => { d.rows = [grow('gr-new', 'Plank', 1)]; });
    expect(names(t.db, 's1', 'warmup')).toEqual(['Leg swings', 'Plank']);
    expect(names(t.db, 's1', 'main')).toEqual(['Own first', 'Own last']);
    expect(names(t.db, 's1', 'acc')).toEqual([]);
  });
  it('a copy added to another session lands whole in the group\'s section, and a later change reaches both', () => {
    const { t, g } = spread();
    addGroupToSessionIn(t, g.id, 's2');
    expect(names(t.db, 's2', 'warmup')).toEqual(['Jump rope', 'Squat', 'Curl']);
    editGroupIn(t, g.id, d => { d.rows[2].name = 'Preacher curl'; d.rows.push(grow('gr-new', 'Plank', 1)); });
    expect(names(t.db, 's2', 'warmup')).toEqual(['Jump rope', 'Squat', 'Preacher curl', 'Plank']);
    expect(names(t.db, 's1', 'acc')).toEqual(['Preacher curl', 'Plank']);
  });
  it('two sessions that share a copy id (a duplicated session) are both kept in line, and one can detach alone', () => {
    const { t, g } = spread();
    const cp = JSON.parse(JSON.stringify(t.db.sessions.s1)); cp.id = 's9'; cp.order = 9;
    Object.values(cp.sections).forEach((list, i) => list.forEach((r, j) => { r.id = 'dup' + i + j; }));
    t.db.sessions.s9 = cp;
    editGroupIn(t, g.id, d => { d.rows[0].name = 'Skipping'; });
    expect(names(t.db, 's9', 'warmup')[0]).toBe('Skipping'); expect(names(t.db, 's1', 'warmup')[0]).toBe('Skipping');
    detachIn(t, 's9', cp.sections.warmup[0].group.inst);
    editGroupIn(t, g.id, d => { d.rows[0].name = 'Rope'; });
    expect(names(t.db, 's1', 'warmup')[0]).toBe('Rope'); expect(names(t.db, 's9', 'warmup')[0]).toBe('Skipping');
  });
});
