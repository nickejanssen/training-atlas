/* Turns the text people typed for a prescription into numbers, and numbers back into text.
   Pure: no DOM, no storage. Nothing is guessed: text that does not parse returns null and the caller keeps the original. */

const NUM = '(\\d+(?:\\.\\d+)?)';
const SIDE = '(each side|each way|each leg|each arm|per side|each)';
const TARGET_RE = new RegExp('^' + NUM + '(?:\\s*(?:-|\\u2013|to)\\s*' + NUM + ')?\\s*(minutes|mins|min|seconds|secs|sec|s|km|mi|m|reps|rep)?(?:\\s+' + SIDE + ')?$', 'i');

/* "8-12 each" -> {measure:'reps', lo:8, hi:12, unit:null, side:'each'}
   "30-45 s"   -> {measure:'time', lo:30, hi:45, unit:'s', side:null}      (time is held in seconds)
   "5 min"     -> {measure:'time', lo:300, hi:300, unit:'min', side:null}
   "20 m"      -> {measure:'distance', lo:20, hi:20, unit:'m', side:null}
   anything else -> null */
export function parseTarget(text) {
  const t = String(text == null ? '' : text).trim().replace(/\s+/g, ' ');
  if (!t) return null;
  const m = TARGET_RE.exec(t);
  if (!m) return null;
  let lo = +m[1], hi = m[2] === undefined ? lo : +m[2];
  if (hi < lo) return null;
  const u = (m[3] || '').toLowerCase();
  const side = m[4] ? m[4].toLowerCase() : null;
  if (u === 'min' || u === 'mins' || u === 'minutes') return { measure: 'time', lo: lo * 60, hi: hi * 60, unit: 'min', side };
  if (u === 's' || u === 'sec' || u === 'secs' || u === 'seconds') return { measure: 'time', lo, hi, unit: 's', side };
  if (u === 'm' || u === 'km' || u === 'mi') return { measure: 'distance', lo, hi, unit: u, side };
  return { measure: 'reps', lo, hi, unit: null, side };
}

const range = (lo, hi) => (lo === hi ? String(lo) : lo + '-' + hi);

export function formatTarget(target) {
  if (!target) return '';
  let body;
  if (target.measure === 'time') body = target.unit === 'min' ? range(target.lo / 60, target.hi / 60) + ' min' : range(target.lo, target.hi) + ' s';
  else if (target.measure === 'distance') body = range(target.lo, target.hi) + ' ' + target.unit;
  else body = range(target.lo, target.hi);
  return target.side ? body + ' ' + target.side : body;
}

/* Sets were kept as text. The app only ever accepted whole numbers from 1 to 20 and treated anything else as 1. */
export function parseSets(text) {
  const n = parseInt(text, 10);
  return isNaN(n) || n < 1 ? 1 : Math.min(20, n);
}

const LEVEL_WORD = { easy: 'Easy', hard: 'Hard', max: 'Max' };

/* "Hard" -> {kind:'level', level:'hard'}; "2 reps left" -> {kind:'rir', rir:2}; other words are kept as a cue. */
export function parseEffort(text) {
  const t = String(text == null ? '' : text).trim().replace(/\s+/g, ' ');
  if (!t) return null;
  if (LEVEL_WORD[t.toLowerCase()]) return { kind: 'level', level: t.toLowerCase() };
  const m = /^(\d+)\s*reps?\s*left$/i.exec(t);
  if (m) return { kind: 'rir', rir: +m[1] };
  return { kind: 'cue', text: t };
}

export function formatEffort(effort) {
  if (!effort) return '';
  if (effort.kind === 'level') return LEVEL_WORD[effort.level] || '';
  if (effort.kind === 'rir') return effort.rir === 1 ? '1 rep left' : effort.rir + ' reps left';
  return effort.text || '';
}

/* The three-step level shown as chips: 'easy' | 'hard' | 'max', or null when a cue does not say.
   For lifts: several reps left is easy, one or two is hard, none is max. A convention, not a research finding. */
const CUE_LEVEL = { 'talk pace': 'easy', 'very hard': 'hard', 'all-out': 'max' };
export function effortLevel(effort) {
  if (!effort) return null;
  if (effort.kind === 'level') return effort.level;
  if (effort.kind === 'rir') return effort.rir >= 3 ? 'easy' : (effort.rir >= 1 ? 'hard' : 'max');
  return CUE_LEVEL[String(effort.text || '').toLowerCase()] || null;
}

/* The same three levels in RPE words, for people who think in RPE. RPE here is 10 minus reps left. */
export function rpeLabel(level) {
  return { easy: 'RPE 7 or lower', hard: 'RPE 8 to 9', max: 'RPE 10' }[level] || '';
}

/* "90 s" -> {sec:90, unit:'s', note:''}; "3 min easy" -> {sec:180, unit:'min', note:'easy'}; '' -> null; "5" -> null */
export function parseRest(text) {
  const t = String(text == null ? '' : text).trim().replace(/\s+/g, ' ');
  if (!t) return null;
  let m = /^(\d+)\s*(?:minutes|mins|min)(?:\s+(.+))?$/i.exec(t);
  if (m) return { sec: +m[1] * 60, unit: 'min', note: m[2] || '' };
  m = /^(\d+)\s*(?:seconds|secs|sec|s)(?:\s+(.+))?$/i.exec(t);
  if (m) return { sec: +m[1], unit: 's', note: m[2] || '' };
  return null;
}

export function formatRest(rest) {
  if (!rest) return '';
  const body = rest.unit === 'min' ? rest.sec / 60 + ' min' : rest.sec + ' s';
  return rest.note ? body + ' ' + rest.note : body;
}
