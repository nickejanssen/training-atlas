/* The body map: a plain front and back figure drawn for this app from simple shapes, with one region for each
   muscle group in data/muscles.json. It is a schematic, not an anatomical drawing. Nothing is traced or copied.
   Shade says how much, never good or bad. Pure: returns a string. */

/* Each figure is 120 wide and 262 tall. Shapes are drawn for the figure's right half (x from 60 to 120) and mirrored
   across the middle line, unless the region sits on the middle line (mid: true). */
const MIRROR = 'matrix(-1 0 0 1 120 0)';
const E = (cx, cy, rx, ry) => '<ellipse cx="' + cx + '" cy="' + cy + '" rx="' + rx + '" ry="' + ry + '"/>';
const R = (x, y, w, h, r) => '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="' + r + '"/>';
const P = points => '<polygon points="' + points + '"/>';

export const REGIONS = [
  { m: 'neck', view: 'front', mid: true, shape: R(54, 33, 12, 9, 3) },
  { m: 'traps', view: 'front', shape: P('67,37 85,45 67,45') },
  { m: 'shoulders', view: 'front', shape: E(91, 54, 8, 10) },
  { m: 'chest', view: 'front', shape: R(61.5, 48, 21, 19, 6) },
  { m: 'biceps', view: 'front', shape: E(96, 80, 6, 14) },
  { m: 'forearms', view: 'front', shape: E(102, 112, 5, 15) },
  { m: 'abs', view: 'front', mid: true, shape: R(49, 70, 22, 46, 6) },
  { m: 'abductors', view: 'front', shape: E(86, 130, 4.5, 11) },
  { m: 'adductors', view: 'front', shape: E(64.5, 152, 3.5, 15) },
  { m: 'quads', view: 'front', shape: E(76, 168, 9.5, 26) },
  { m: 'calves', view: 'front', shape: E(76, 222, 6, 17) },
  { m: 'neck', view: 'back', mid: true, shape: R(54, 33, 12, 9, 3) },
  { m: 'traps', view: 'back', shape: P('60.5,36 85,45 60.5,60') },
  { m: 'shoulders', view: 'back', shape: E(91, 54, 8, 10) },
  { m: 'upper-back', view: 'back', shape: R(61.5, 61, 21, 14, 5) },
  { m: 'lats', view: 'back', shape: P('61.5,78 84,76 80,102 61.5,108') },
  { m: 'triceps', view: 'back', shape: E(96, 80, 6, 14) },
  { m: 'forearms', view: 'back', shape: E(102, 112, 5, 15) },
  { m: 'lower-back', view: 'back', mid: true, shape: R(49, 110, 22, 13, 5) },
  { m: 'abductors', view: 'back', shape: E(87, 130, 4, 10) },
  { m: 'glutes', view: 'back', shape: E(72, 137, 11, 11) },
  { m: 'hamstrings', view: 'back', shape: E(76, 172, 9.5, 23) },
  { m: 'calves', view: 'back', shape: E(76, 222, 8, 18) }
];

/* The outline of the right half: head, shoulder, arm, side, leg, foot. Mirrored for the left. */
const OUTLINE = 'M60,8 C67,8 72,13 72,21 C72,28 69,32 66,34 L66,41 L84,44 C96,45 101,51 101,62 L105,92 L109,126 C110,132 104,133 102,128 L96,100 L91,78 L89,104 L91,124 C93,150 91,172 88,196 L85,240 L90,252 L70,252 L70,240 L66,200 L61,152 L60,152';

function figure(view, dx, levels, selected) {
  const regions = REGIONS.filter(r => r.view === view).map(r => {
    const lv = Math.max(0, Math.min(1, +levels[r.m] || 0));
    return '<g class="ta-bm-m' + (lv > 0 ? ' is-worked' : '') + (selected === r.m ? ' is-selected' : '') + '" data-act="map-muscle" data-v="' + r.m + '"' +
      (lv > 0 ? ' style="fill-opacity:' + (0.12 + 0.78 * lv).toFixed(2) + '"' : '') + '>' +
      r.shape + (r.mid ? '' : '<g transform="' + MIRROR + '">' + r.shape + '</g>') + '</g>';
  }).join('');
  return '<g transform="translate(' + dx + ' 0)"><g class="ta-bm-outline"><path d="' + OUTLINE + '"/><path d="' + OUTLINE + '" transform="' + MIRROR + '"/></g>' + regions + '</g>';
}

/* levels: { muscleId: 0 to 1 }.  o = { selected: muscleId, label: text for screen readers } */
export function bodyMapSVG(levels, o) {
  o = o || {};
  return '<svg class="ta-bodymap" viewBox="0 0 270 262" role="img" aria-label="' + String(o.label || 'Body map').replace(/"/g, '&quot;') + '">' +
    figure('front', 0, levels || {}, o.selected) + figure('back', 150, levels || {}, o.selected) + '</svg>';
}
