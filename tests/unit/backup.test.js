import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { exportBackup, parseBackup } from '../../src/storage/backup.js';
import { migrateLegacy, readLegacy } from '../../src/storage/legacy-keys.js';
import { buildExerciseIndex } from '../../src/engine/resolve-exercise.js';
import { live } from '../../src/storage/records.js';

const LIB = JSON.parse(fs.readFileSync('data/exercises/core.json', 'utf8'));
const PLATES = JSON.parse(fs.readFileSync('data/atlas/plates.json', 'utf8'));
const WHY = new Set(PLATES.filter(p => p.group === 'why').map(p => p.no));
const FILE = fs.readFileSync('tests/fixtures/nico-backup-2026-09-30.json', 'utf8');
const NICO = JSON.parse(FILE).data;
let n = 0;
const ctx = () => ({ now: () => '2026-10-01T10:00:00.000Z', newId: p => p + '-' + (++n), exerciseIndex: buildExerciseIndex(LIB), isGoalPlate: no => WHY.has(no) });
const fresh = () => migrateLegacy(NICO, ctx()).db;
const v2 = (db, extra) => exportBackup(db, Object.assign({ now: '2026-10-01T11:00:00.000Z', theme: 'dark' }, extra));

describe('exporting', () => {
  it('writes a version 2 Training Atlas backup with every record', () => {
    const db = fresh(), o = JSON.parse(v2(db));
    expect(o.app).toBe('training-atlas'); expect(o.version).toBe(2); expect(o.schemaVersion).toBe(1);
    expect(o.exportedAt).toBe('2026-10-01T11:00:00.000Z'); expect(o.theme).toBe('dark');
    expect(Object.keys(o.db.sessions).length).toBe(6);
    expect(Object.keys(o.db.customExercises).length).toBe(8);
    expect(Object.keys(o.db.plans).length).toBe(1);
  });
  it('leaves out what only describes this device', () => {
    const db = fresh(); db.kv.gymState = '{"sid":"x"}'; db.kv.lastBackupAt = '123';
    const o = JSON.parse(v2(db));
    expect('gymState' in o.db.kv).toBe(false);
    expect('lastBackupAt' in o.db.kv).toBe(false);
    expect('legacySnapshot' in o.db.kv).toBe(false);
  });
  it('includes records marked deleted, so history and undo survive a restore', () => {
    const db = fresh(); const id = Object.keys(db.sessions)[0]; db.sessions[id].deleted = true;
    expect(JSON.parse(v2(db)).db.sessions[id].deleted).toBe(true);
  });
});

describe('reading a version 2 backup', () => {
  it('gives back the same records', () => {
    const db = fresh(), r = parseBackup(v2(db), ctx());
    expect(r.error).toBeUndefined(); expect(r.version).toBe(2); expect(r.theme).toBe('dark');
    for (const c of ['plans', 'seasons', 'goals', 'blocks', 'sessions', 'customExercises', 'athletes']) expect(r.db[c], c).toEqual(db[c]);
    expect(readLegacy(r.db, 'ta2-practice-plan')).toBe(readLegacy(db, 'ta2-practice-plan'));
  });
  it('ignores collections and single values it does not know', () => {
    const o = JSON.parse(v2(fresh())); o.db.evil = { x: { id: 'x' } }; o.db.kv.gymState = 'x';
    const r = parseBackup(JSON.stringify(o), ctx());
    expect('evil' in r.db).toBe(false);
    expect('gymState' in r.db.kv).toBe(false);
  });
  it('refuses a file from a newer version instead of half-reading it', () => {
    const o = JSON.parse(v2(fresh())); o.schemaVersion = 99;
    expect(parseBackup(JSON.stringify(o), ctx()).error).toBe('This backup was made by a newer version of Training Atlas. Update the app, then try again.');
  });
  it('refuses records with the wrong shape, naming the part', () => {
    const bad = (edit) => { const o = JSON.parse(v2(fresh())); edit(o.db); return parseBackup(JSON.stringify(o), ctx()).error; };
    expect(bad(db => { const id = Object.keys(db.sessions)[0]; delete db.sessions[id].sections; })).toBe('The backup has an entry that looks damaged (sessions).');
    expect(bad(db => { const id = Object.keys(db.sessions)[0]; db.sessions[id].id = 'other'; })).toBe('The backup has an entry that looks damaged (sessions).');
    expect(bad(db => { db.plans = []; })).toBe('The backup has an entry that looks damaged (plans).');
    expect(bad(db => { const id = Object.keys(db.blocks)[0]; db.blocks[id].days = 'x'; })).toBe('The backup has an entry that looks damaged (blocks).');
    expect(bad(db => { const id = Object.keys(db.plans)[0]; delete db.plans[id].deleted; })).toBe('The backup has an entry that looks damaged (plans).');
  });
  it('refuses a backup with no records', () => {
    expect(parseBackup(JSON.stringify({ app: 'training-atlas', version: 2, schemaVersion: 1, db: {} }), ctx()).error).toBe('That backup is empty.');
  });
});

describe('reading a version 2 backup: ids and the Phase 2 records', () => {
  const EVIL = 'x" autofocus onfocus="window.__pwned=1" data-y="';
  const now = '2026-10-01T10:00:00.000Z';
  const rec = (id, extra) => Object.assign({ id, createdAt: now, updatedAt: now, deleted: false }, extra);
  const read = edit => { const o = JSON.parse(v2(fresh())); edit(o.db); return parseBackup(JSON.stringify(o), ctx()); };
  const bad = edit => read(edit).error;
  const first = coll => coll[Object.keys(coll)[0]];
  const firstRow = db => { const s = Object.values(db.sessions).find(x => x.sections.main && x.sections.main.length); return s.sections.main[0]; };
  const goodGroup = () => rec('group-1', { athleteId: null, name: 'Warm-up', section: 'warmup', rows: [{ id: 'gr-1', exerciseId: null, customExerciseId: null, name: 'Jump rope', sets: 2 }] });
  it('refuses a record whose id is not a plain id', () => {
    expect(bad(db => { const g = first(db.goals); delete db.goals[g.id]; g.id = EVIL; db.goals[EVIL] = g; })).toBe('The backup has an entry that looks damaged (goals).');
    expect(bad(db => { const s = first(db.sessions); delete db.sessions[s.id]; s.id = 'a b'; db.sessions['a b'] = s; })).toBe('The backup has an entry that looks damaged (sessions).');
    expect(bad(db => { firstRow(db).id = EVIL; })).toBe('The backup has an entry that looks damaged (sessions).');
    expect(bad(db => { firstRow(db).group = { id: 'group-1', rowId: 'gr-1', inst: EVIL }; })).toBe('The backup has an entry that looks damaged (sessions).');
    expect(bad(db => { first(db.goals).plate = '<b>'; })).toBe('The backup has an entry that looks damaged (goals).');
    expect(bad(db => { const g = goodGroup(); g.rows[0].id = EVIL; db.groups = { [g.id]: g }; })).toBe('The backup has an entry that looks damaged (groups).');
  });
  it('refuses a damaged group', () => {
    const withGroup = fix => db => { const g = goodGroup(); fix(g); db.groups = { [g.id]: g }; };
    expect(bad(withGroup(g => { g.section = 'nope'; }))).toBe('The backup has an entry that looks damaged (groups).');
    expect(bad(withGroup(g => { delete g.rows; }))).toBe('The backup has an entry that looks damaged (groups).');
    expect(bad(withGroup(g => { g.name = 7; }))).toBe('The backup has an entry that looks damaged (groups).');
    expect(bad(withGroup(g => { g.rows = ['Jump rope']; }))).toBe('The backup has an entry that looks damaged (groups).');
    expect(bad(withGroup(g => { delete g.rows[0].id; }))).toBe('The backup has an entry that looks damaged (groups).');
  });
  it('refuses damaged goals, activities and seasons', () => {
    expect(bad(db => { first(db.goals).rank = '1'; })).toBe('The backup has an entry that looks damaged (goals).');
    expect(bad(db => { first(db.goals).plate = 204; })).toBe('The backup has an entry that looks damaged (goals).');
    expect(bad(db => { db.activities = { 'act-1': rec('act-1', { date: now }) }; })).toBe('The backup has an entry that looks damaged (activities).');
    expect(bad(db => { db.activities = { 'act-1': rec('act-1', { name: 'Walk', date: 5 }) }; })).toBe('The backup has an entry that looks damaged (activities).');
    expect(bad(db => { delete first(db.seasons).startedAt; })).toBe('The backup has an entry that looks damaged (seasons).');
  });
  it('reads good groups, linked rows and activities', () => {
    const r = read(db => { const g = goodGroup(); db.groups = { [g.id]: g }; firstRow(db).group = { id: 'group-1', rowId: 'gr-1', inst: 'gi-1' }; db.activities = { 'act-1': rec('act-1', { name: 'Walk', date: now }) }; });
    expect(r.error).toBeUndefined();
    expect(r.db.groups['group-1'].rows[0].name).toBe('Jump rope');
    expect(r.db.activities['act-1'].name).toBe('Walk');
  });
  it('still reads a version 2 file from Phase 1, with no groups or activities', () => {
    const r = read(db => { delete db.groups; delete db.activities; delete db.adjustments; });
    expect(r.error).toBeUndefined();
    expect(live(r.db.sessions).length).toBe(6);
  });
});

describe('reading a version 1 backup: ids', () => {
  const v1 = data => JSON.stringify({ app: 'training-atlas', version: 1, data });
  const pp = JSON.parse(NICO['ta2-practice-plan']);
  it('refuses a session or exercise id that is not a plain id', () => {
    const p1 = JSON.parse(JSON.stringify(pp)), sid = Object.keys(p1.sessions)[0];
    p1.sessions['x"y'] = p1.sessions[sid]; delete p1.sessions[sid]; p1.sessions['x"y'].id = 'x"y';
    expect(parseBackup(v1({ 'ta2-practice-plan': JSON.stringify(p1) }), ctx()).error).toBe('The backup has an entry that looks damaged (ta2-practice-plan).');
    const p2 = JSON.parse(JSON.stringify(pp)), s2 = Object.values(p2.sessions).find(s => s.items.main && s.items.main.length);
    s2.items.main[0].id = '<img>';
    expect(parseBackup(v1({ 'ta2-practice-plan': JSON.stringify(p2) }), ctx()).error).toBe('The backup has an entry that looks damaged (ta2-practice-plan).');
  });
  it('refuses a goal number that is not a plain id', () => {
    expect(parseBackup(v1({ 'ta2-draft-plan': '["204","<b>"]' }), ctx()).error).toBe('The backup has an entry that looks damaged (ta2-draft-plan).');
  });
});

describe('reading a version 1 backup (files made by the old app)', () => {
  it('converts a real one', () => {
    const r = parseBackup(FILE, ctx());
    expect(r.error).toBeUndefined(); expect(r.version).toBe(1);
    expect(live(r.db.sessions).length).toBe(6);
    expect(r.report.relinked.length).toBe(2);
    expect(r.db.kv.legacySnapshot['ta2-practice-plan']).toBe(NICO['ta2-practice-plan']);
  });
  it('carries the theme separately', () => {
    const o = JSON.parse(FILE); o.data['ta2-theme'] = 'dark';
    const r = parseBackup(JSON.stringify(o), ctx());
    expect(r.theme).toBe('dark');
    expect('ta2-theme' in r.db.kv.legacySnapshot).toBe(false);
  });
  it('keeps every refusal the old app had, word for word', () => {
    const v1 = data => JSON.stringify({ app: 'training-atlas', version: 1, data });
    expect(parseBackup('hello', ctx()).error).toBe('That is not a readable backup. Paste the whole text, from the first { to the last }.');
    expect(parseBackup(JSON.stringify({ app: 'other', version: 1, data: {} }), ctx()).error).toBe('That is not a Training Atlas backup.');
    expect(parseBackup(JSON.stringify({ app: 'training-atlas', version: 3, data: {} }), ctx()).error).toBe('That is not a Training Atlas backup.');
    expect(parseBackup(JSON.stringify({ app: 'training-atlas', version: 1, data: [] }), ctx()).error).toBe('That is not a Training Atlas backup.');
    expect(parseBackup(v1({ 'something-else': '1' }), ctx()).error).toBe('That backup is empty.');
    expect(parseBackup(v1({ 'ta2-practice-plan': '{"sessions":{},"days":{}}' }), ctx()).error).toBe('The backup has an entry that looks damaged (ta2-practice-plan).');
    expect(parseBackup(v1({ 'ta2-practice-plan': '{"sessions":{},"days":{},"log":[],"mode":"sideways"}' }), ctx()).error).toBe('The backup has an entry that looks damaged (ta2-practice-plan).');
    expect(parseBackup(v1({ 'ta2-draft-plan': '[1,2]' }), ctx()).error).toBe('The backup has an entry that looks damaged (ta2-draft-plan).');
    expect(parseBackup(v1({ 'ta2-tests': '{"entries":[{"test":"x"}]}' }), ctx()).error).toBe('The backup has an entry that looks damaged (ta2-tests).');
    expect(parseBackup(v1({ 'ta2-plan-prefs': '[]' }), ctx()).error).toBe('The backup has an entry that looks damaged (ta2-plan-prefs).');
    expect(parseBackup(v1({ 'ta2-committed': 1 }), ctx()).error).toBe('The backup has an entry that looks damaged (ta2-committed).');
  });
  it('never writes a value the app does not know', () => {
    const r = parseBackup(JSON.stringify({ app: 'training-atlas', version: 1, data: { 'ta2-draft-plan': '["204"]', 'evil-key': 'x' } }), ctx());
    expect('evil-key' in r.db.kv.legacySnapshot).toBe(false);
  });
});
