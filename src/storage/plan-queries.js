/* Questions about the saved plan, answered from records. Pure: no DOM, no storage, no clock (callers pass the time). */
import { live } from './records.js';

const one = coll => live(coll)[0] || null;
const alive = (coll, id) => { const r = id ? coll[id] : null; return r && !r.deleted ? r : null; };

export function currentAthlete(db) { return one(db.athletes); }
export function currentPlan(db) { return one(db.plans); }
export function currentSeason(db) { const p = currentPlan(db); return p ? alive(db.seasons, p.seasonId) : null; }
export function currentBlock(db) { const p = currentPlan(db); return p ? alive(db.blocks, p.blockId) : null; }

export function seasonGoals(db, seasonId) { return live(db.goals).filter(g => g.seasonId === seasonId).sort((a, b) => a.rank - b.rank); }
export function seasonBlocks(db, seasonId) { return live(db.blocks).filter(b => b.seasonId === seasonId).sort((a, b) => a.number - b.number); }
export function pastSeasons(db) {
  const cur = currentSeason(db);
  return live(db.seasons).filter(s => !cur || s.id !== cur.id).sort((a, b) => (a.startedAt < b.startedAt ? 1 : -1));
}
export function blockLogs(db, number) { return live(db.logs).filter(l => (l.blockNumber || 1) === number); }
export function blockSessions(db, blockId) { return live(db.sessions).filter(s => s.blockId === blockId).sort((a, b) => a.order - b.order); }

/* Which week of the block a moment falls in: from 1, never past the last week. */
export function blockWeek(block, nowMs) {
  const days = Math.floor((nowMs - new Date(block.startedAt).getTime()) / 86400000);
  return Math.max(1, Math.min(block.weeks, Math.floor(days / 7) + 1));
}

/* The sessions that make up one week, with how much each counts.
   Fixed days: every placement counts once. Rotation: workouts a week divided by the rotation's length,
   the same rule the review uses. */
export function weekEntries(db) {
  const p = currentPlan(db), b = currentBlock(db);
  if (!p || !b) return [];
  if (p.mode === 'rotation') {
    const list = (b.cycle || []).map(id => alive(db.sessions, id)).filter(Boolean), L = list.length;
    if (!L) return [];
    let n = +p.perWeek; if (!n || n < 1) n = Math.max(1, Math.min(7, L)); n = Math.min(7, Math.round(n));
    return list.map(session => ({ session, weight: n / L, day: -1 }));
  }
  const out = [];
  for (let d = 0; d < 7; d++) for (const id of ((b.days || {})[d] || [])) { const s = alive(db.sessions, id); if (s) out.push({ session: s, weight: 1, day: d }); }
  return out;
}
