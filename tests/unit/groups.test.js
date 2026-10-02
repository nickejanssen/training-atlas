import { describe, it, expect } from 'vitest';
import { emptyDb, live } from '../../src/storage/records.js';
import { createGroupIn, groupFromRowsIn, addGroupToSessionIn, removeGroupFromSessionIn, editGroupIn, detachIn, deleteGroupIn, groupUses, rowFromDefaults } from '../../src/storage/groups.js';

const rec = (id, extra) => Object.assign({ id, createdAt: 'a', updatedAt: 'a', deleted: false }, extra);
const row = (id, name, sets, extra) => Object.assign({ id, exerciseId: null, customExerciseId: null, name, sets, target: null, targetRaw: null, effort: null, rest: null, restRaw: null, load: null, tempo: null, progression: null, notes: '', weeks: {} }, extra || {});
const empty = () => ({ warmup: [], skill: [], main: [], acc: [], cond: [], cool: [] });
const tools = db => { const touched = []; let n = 0; return { db, touched, touch: (c, id) => touched.push(c + ':' + id), now: () => 'later', newId: p => p + '-' + (++n) }; };
function db1() {
  const db = emptyDb();
  for (let i = 1; i <= 7; i++) db.sessions['s' + i] = rec('s' + i, { blockId: 'b', order: i, name: 'Session ' + i, sections: Object.assign(empty(), { main: [row('m' + i, 'Squat', 3)] }) });
  db.sessions.s1.sections.warmup = [row('w1', 'Jump rope', 2), row('w2', 'Leg swings', 1), row('w3', 'Cat-cow', 1)];
  return db;
}
const names = (db, sid, sec) => db.sessions[sid].sections[sec].map(r => r.name);
const linked = (db, sid, sec) => db.sessions[sid].sections[sec].filter(r => r.group);

describe('making a group', () => {
  it('from scratch: a name and the section it goes into', () => {
    const t = tools(db1());
    const r = createGroupIn(t, { name: '  Warm-up A ', section: 'warmup' });
    expect(r.ok).toBe(true);
    expect(r.group).toMatchObject({ name: 'Warm-up A', section: 'warmup', rows: [], deleted: false });
    expect(createGroupIn(t, { name: '  ' })).toEqual({ ok: false, error: 'A group needs a name.' });
    expect(createGroupIn(t, { name: 'X', section: 'nowhere' }).group.section).toBe('warmup');
  });
  it('from chosen rows: copies them and links the originals', () => {
    const t = tools(db1());
    const r = groupFromRowsIn(t, 's1', ['w1', 'w3'], 'Warm-up A');
    expect(r.ok).toBe(true);
    expect(r.group.rows.map(x => x.name)).toEqual(['Jump rope', 'Cat-cow']);
    expect(r.group.section).toBe('warmup');
    const w = t.db.sessions.s1.sections.warmup;
    expect(w.map(x => x.id)).toEqual(['w1', 'w2', 'w3']);
    expect(w[0].group.id).toBe(r.group.id); expect(w[0].group.rowId).toBe(r.group.rows[0].id);
    expect(w[1].group).toBeUndefined();
    expect(w[2].group.inst).toBe(w[0].group.inst);
  });
  it('refuses when nothing is chosen or there is no name', () => {
    const t = tools(db1());
    expect(groupFromRowsIn(t, 's1', [], 'X')).toEqual({ ok: false, error: 'Choose at least one exercise.' });
    expect(groupFromRowsIn(t, 's1', ['w1'], '').error).toBe('A group needs a name.');
    expect(live(t.db.groups)).toEqual([]);
  });
  it('saving some rows of a linked copy as a new group leaves no half copy behind', () => {
    const t = tools(db1());
    const a = groupFromRowsIn(t, 's1', ['w1', 'w2'], 'Warm-up A').group;
    groupFromRowsIn(t, 's1', ['w1'], 'Just rope');
    editGroupIn(t, a.id, g => { g.rows[1].sets = 5; });
    expect(names(t.db, 's1', 'warmup')).toEqual(['Jump rope', 'Leg swings', 'Cat-cow']);
    const w = t.db.sessions.s1.sections.warmup;
    expect(w[0].group.id).not.toBe(a.id);
    expect(w[1].group).toBeNull();
    expect(w[1].sets).toBe(1);
  });
});

describe('using a group', () => {
  function setup() {
    const t = tools(db1());
    const g = groupFromRowsIn(t, 's1', ['w1', 'w2'], 'Warm-up A').group;
    for (let i = 2; i <= 7; i++) addGroupToSessionIn(t, g.id, 's' + i);
    return { t, g };
  }
  it('adding it to a session appends linked copies with new ids', () => {
    const { t, g } = setup();
    expect(names(t.db, 's4', 'warmup')).toEqual(['Jump rope', 'Leg swings']);
    const w = t.db.sessions.s4.sections.warmup;
    expect(w[0].id).not.toBe('w1'); expect(w[0].group.id).toBe(g.id); expect(w[0].weeks).toEqual({}); expect(w[0].sets).toBe(2);
    expect(new Set(live(t.db.sessions).flatMap(s => s.sections.warmup.map(r => r.id))).size).toBe(15);
  });
  it('it can go into another section', () => {
    const { t, g } = setup();
    addGroupToSessionIn(t, g.id, 's2', 'cool');
    expect(names(t.db, 's2', 'cool')).toEqual(['Jump rope', 'Leg swings']);
  });
  it('one group made once is in seven sessions', () => {
    const { t, g } = setup();
    expect(groupUses(t.db, g.id).map(u => u.sessionId)).toEqual(['s1', 's2', 's3', 's4', 's5', 's6', 's7']);
  });
  it('changing the group changes every session, and keeps ids and single-week changes', () => {
    const { t, g } = setup();
    const before = t.db.sessions.s3.sections.warmup[0];
    t.db.sessions.s3.sections.warmup[0] = Object.assign({}, before, { weeks: { 4: { sets: 1 } } });
    expect(editGroupIn(t, g.id, d => { d.rows[0].sets = 3; d.rows[0].name = 'Skipping'; }).ok).toBe(true);
    for (let i = 1; i <= 7; i++) { expect(t.db.sessions['s' + i].sections.warmup[0].sets).toBe(3); expect(t.db.sessions['s' + i].sections.warmup[0].name).toBe('Skipping'); }
    const after = t.db.sessions.s3.sections.warmup[0];
    expect(after.id).toBe(before.id); expect(after.weeks).toEqual({ 4: { sets: 1 } });
    expect(t.db.sessions.s1.sections.warmup[2].name).toBe('Cat-cow');
  });
  it('a row added to the group appears in every session, and a removed one disappears', () => {
    const { t, g } = setup();
    editGroupIn(t, g.id, d => { d.rows.push(Object.assign({ id: 'gr-new' }, row('x', 'Arm circles', 1))); delete d.rows[2].weeks; d.rows.shift(); });
    expect(names(t.db, 's5', 'warmup')).toEqual(['Leg swings', 'Arm circles']);
    expect(names(t.db, 's1', 'warmup')).toEqual(['Leg swings', 'Arm circles', 'Cat-cow']);
    expect(linked(t.db, 's5', 'warmup').length).toBe(2);
  });
  it('reordering the group reorders every session', () => {
    const { t, g } = setup();
    editGroupIn(t, g.id, d => { d.rows.reverse(); });
    expect(names(t.db, 's6', 'warmup')).toEqual(['Leg swings', 'Jump rope']);
    expect(names(t.db, 's1', 'warmup')).toEqual(['Leg swings', 'Jump rope', 'Cat-cow']);
  });
  it('a detached copy stops following the group', () => {
    const { t, g } = setup();
    const inst = t.db.sessions.s2.sections.warmup[0].group.inst;
    detachIn(t, 's2', inst);
    expect(linked(t.db, 's2', 'warmup')).toEqual([]);
    editGroupIn(t, g.id, d => { d.rows[0].sets = 5; });
    expect(t.db.sessions.s2.sections.warmup[0].sets).toBe(2);
    expect(t.db.sessions.s3.sections.warmup[0].sets).toBe(5);
    expect(groupUses(t.db, g.id).length).toBe(6);
  });
  it('a single-week change that the group now matches is dropped, and one that still differs stays', () => {
    const { t, g } = setup();
    const row = () => t.db.sessions.s3.sections.warmup[0];
    t.db.sessions.s3.sections.warmup[0].weeks = { 2: { sets: 5 }, 3: { sets: 6 } };
    editGroupIn(t, g.id, d => { d.rows[0].sets = 5; });
    expect(row().sets).toBe(5);
    expect(row().weeks).toEqual({ 3: { sets: 6 } });
  });
  it('taking a group out of a session removes its rows there only', () => {
    const { t, g } = setup();
    removeGroupFromSessionIn(t, g.id, 's7');
    expect(names(t.db, 's7', 'warmup')).toEqual([]); expect(names(t.db, 's7', 'main')).toEqual(['Squat']);
    expect(names(t.db, 's6', 'warmup').length).toBe(2);
  });
  it('deleting the group leaves the exercises in every session, unlinked', () => {
    const { t, g } = setup();
    deleteGroupIn(t, g.id);
    expect(t.db.groups[g.id].deleted).toBe(true);
    for (let i = 1; i <= 7; i++) { expect(names(t.db, 's' + i, 'warmup').slice(0, 2)).toEqual(['Jump rope', 'Leg swings']); expect(linked(t.db, 's' + i, 'warmup')).toEqual([]); }
  });
  it('a group keeps its name within 40 characters and refuses an empty one', () => {
    const { t, g } = setup();
    expect(editGroupIn(t, g.id, d => { d.name = '   '; })).toEqual({ ok: false, error: 'A group needs a name.' });
    editGroupIn(t, g.id, d => { d.name = 'n'.repeat(60); });
    expect(t.db.groups[g.id].name.length).toBe(40);
  });
});

describe('a new row from an exercise\'s defaults', () => {
  it('reads the library\'s default prescription into numbers', () => {
    const ex = { id: 'jrope', name: 'Jump rope', defaults: { sets: 2, reps: '45 s', effort: 'Easy', rest: '30 s' } };
    expect(rowFromDefaults('gr-1', ex, null, null)).toEqual({ id: 'gr-1', exerciseId: 'jrope', customExerciseId: null, name: 'Jump rope', sets: 2,
      target: { measure: 'time', lo: 45, hi: 45, unit: 's', side: null }, targetRaw: null, effort: { kind: 'level', level: 'easy' }, rest: { sec: 30, unit: 's', note: '' }, restRaw: null,
      load: null, tempo: null, progression: null, notes: '' });
  });
  it('makes a plain row for your own exercise', () => {
    expect(rowFromDefaults('gr-2', null, 'Band dislocates', 'cx-1')).toMatchObject({ exerciseId: null, customExerciseId: 'cx-1', name: 'Band dislocates', sets: 3, target: null, effort: null, rest: null });
  });
});

describe('small guards', () => {
  it('a name cut at 40 characters never leaves half of an emoji', () => {
    const t = tools(db1());
    const g = createGroupIn(t, { name: 'a'.repeat(39) + '\u{1F600}' + 'b' }).group;
    expect(Array.from(g.name).length).toBe(40);
    expect(g.name.endsWith('\u{1F600}')).toBe(true);
    expect(/[\ud800-\udbff](?![\udc00-\udfff])/.test(g.name)).toBe(false);
  });
  it('a library exercise with no defaults still makes a row', () => {
    expect(() => rowFromDefaults('gr-3', { id: 'x', name: 'Thing' }, null, null)).not.toThrow();
    expect(rowFromDefaults('gr-3', { id: 'x', name: 'Thing' }, null, null)).toMatchObject({ exerciseId: 'x', name: 'Thing', target: null, effort: null, rest: null });
  });
  it('a row added to a group without an id is given one', () => {
    const t = tools(db1());
    const g = groupFromRowsIn(t, 's1', ['w1'], 'Warm-up A').group;
    editGroupIn(t, g.id, d => { const r = row('x', 'Arm circles', 1); delete r.id; d.rows.push(r); });
    const ids = t.db.groups[g.id].rows.map(r => r.id);
    expect(ids.length).toBe(2); expect(ids.every(Boolean)).toBe(true); expect(new Set(ids).size).toBe(2);
    expect(names(t.db, 's1', 'warmup')).toEqual(['Jump rope', 'Arm circles', 'Leg swings', 'Cat-cow']);
  });
});
