/* The quick log: one sheet for training that did not come from the plan. */
import { S } from './context.js';
import { db } from './db.js';
import { unitPref } from './data-access.js';
import { chipRow, esc } from './html.js';
import { DAYS_L, TYPES } from '../engine/constants.js';
import { weekStartMs } from '../engine/schedule.js';
import { activitiesBetween } from '../storage/activities.js';

/* What is in the sheet while it is open. id is set when changing an existing activity. */
export const logSheet = { open: false, id: null, name: '', plate: null, type: 'other', minutes: 30, intensity: 'moderate', distance: '', unit: 'km', err: '' };

export const KIND_LABEL = { strength: TYPES.strength.label, cardio: TYPES.cardio.label, mobility: TYPES.mobility.label, skill: TYPES.skill.label, recovery: TYPES.recovery.label, other: 'Something else' };
const KINDS = ['strength', 'cardio', 'mobility', 'skill', 'recovery', 'other'].map(k => [k, KIND_LABEL[k]]);
const LEVELS = [['easy', 'Easy'], ['moderate', 'Moderate'], ['hard', 'Hard']];
const hasDistance = type => type === 'cardio' || type === 'skill';

export function openQuickLog(seed) {
  Object.assign(logSheet, { open: true, id: null, name: '', plate: null, type: 'other', minutes: 30, intensity: 'moderate', distance: '', unit: unitPref() === 'kg' ? 'km' : 'mi', err: '' }, seed || {});
}
export function editQuickLog(a) {
  openQuickLog({ id: a.id, name: a.name, plate: a.plate, type: a.type, minutes: a.minutes === null ? 0 : a.minutes, intensity: a.intensity,
    distance: a.distance ? String(a.distance.value) : '', unit: a.distance ? a.distance.unit : (unitPref() === 'kg' ? 'km' : 'mi') });
}

export function quickLogHTML() {
  const s = logSheet;
  return '<div class="ta-scrim" data-act="ql-close"></div><div class="ta-sheetwrap" style="max-width:520px"><div class="ta-sheet' + (S.sheetAnim ? ' ta-enter' : '') + '" style="max-height:90vh;overflow:auto" role="dialog" aria-modal="true" aria-label="Log something you did">' +
    '<h2 class="ta-title" style="margin:0 0 4px">' + (s.id ? 'Change what you logged' : 'Log something you did') + '</h2>' +
    '<p class="ta-muted ta-body-sm" style="margin:0 0 14px">For training outside your plan: a walk, a class, a game.</p>' +
    '<label class="ta-body-sm ta-muted" style="display:block">What<input id="ql-name" class="ta-in" maxlength="60" value="' + esc(s.name) + '" placeholder="For example, a walk"></label>' +
    '<div class="ta-body-sm ta-muted" style="margin:14px 0 6px">What kind</div><div class="ta-lenses ta-ql-chips" style="flex-wrap:wrap">' + chipRow(KINDS, 'ql-type', s.type) + '</div>' +
    '<div class="ta-ql-grid">' +
    '<div><div class="ta-body-sm ta-muted" style="margin-bottom:6px">Minutes</div><div class="ta-rx-step">' +
    '<button class="ta-btn ta-btn--quiet ta-mini-btn" data-act="ql-min-dec" aria-label="Fewer minutes"' + (s.minutes <= 0 ? ' disabled' : '') + '>−</button>' +
    '<span class="ta-data" data-ql="minutes" aria-live="polite">' + (s.minutes > 0 ? s.minutes : 'Not set') + '</span>' +
    '<button class="ta-btn ta-btn--quiet ta-mini-btn" data-act="ql-min-inc" aria-label="More minutes"' + (s.minutes >= 600 ? ' disabled' : '') + '>+</button></div></div>' +
    (hasDistance(s.type) ? '<div><div class="ta-body-sm ta-muted" style="margin-bottom:6px">Distance (optional)</div><div class="ta-rx-range" style="margin-top:0"><input id="ql-dist" class="ta-in" inputmode="decimal" value="' + esc(s.distance) + '" aria-label="Distance, optional"><button class="ta-btn ta-btn--quiet" data-act="ql-unit" aria-label="Switch between kilometres and miles">' + esc(s.unit) + '</button></div></div>' : '') +
    '</div>' +
    '<div class="ta-body-sm ta-muted" style="margin:14px 0 6px">How hard</div><div class="ta-lenses ta-ql-chips">' + chipRow(LEVELS, 'ql-int', s.intensity) + '</div>' +
    '<p id="ql-err" class="ta-body-sm" style="margin:12px 0 0;min-height:20px;color:var(--danger)" role="alert">' + esc(s.err) + '</p>' +
    '<div style="display:flex;gap:8px"><button class="ta-btn ta-btn--quiet" data-act="ql-close">Cancel</button><button class="ta-btn ta-btn--commit" style="flex:1" data-act="ql-save">Save</button></div>' +
    '</div></div>';
}

/* "Cardio · 40 min · easy · 3 mi" */
export function activityLine(a) {
  const parts = [KIND_LABEL[a.type] || KIND_LABEL.other];
  if (a.minutes) parts.push(a.minutes + ' min');
  parts.push(a.intensity);
  if (a.distance) parts.push(a.distance.value + ' ' + a.distance.unit);
  return parts.join(' · ');
}
export function activityRowHTML(a) {
  return '<div class="ta-act-row"><div style="min-width:0"><div style="font-weight:500">' + esc(a.name) + '</div><div class="ta-muted ta-body-sm">' + esc(activityLine(a)) + '</div></div>' +
    '<div class="ta-act-row__btns"><button class="ta-btn ta-btn--text" data-act="ql-edit" data-id="' + esc(a.id) + '">Change</button><button class="ta-btn ta-btn--text" data-act="act-remove" data-id="' + esc(a.id) + '">Remove</button></div></div>';
}
export function todayActivities() {
  const d0 = new Date(); d0.setHours(0, 0, 0, 0);
  return activitiesBetween(db(), d0.getTime(), d0.getTime() + 86400000);
}
/* "Outside the plan this week: Walk on Tuesday, Climbing on Saturday." or '' */
export function weekActivitiesLine() {
  const t0 = weekStartMs(), list = activitiesBetween(db(), t0, t0 + 7 * 86400000).reverse();
  if (!list.length) return '';
  return 'Outside the plan this week: ' + list.map(a => a.name + ' on ' + DAYS_L[(new Date(a.date).getDay() + 6) % 7]).join(', ') + '.';
}
