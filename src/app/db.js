/* The running app's way into records. Screens built from Phase 2 on use this, not the ta2- bridge. */
import { ctx } from './context.js';
import { newId } from '../storage/records.js';

export const db = () => ctx.store.db;
export const tools = () => ({ db: ctx.store.db, touch: ctx.store.touch, now: () => new Date().toISOString(), newId });

/* Run one direct record change, then let the screens that still read the old format see it. */
export function change(fn) {
  const result = fn(tools());
  ctx.LS.invalidate();
  return result;
}
