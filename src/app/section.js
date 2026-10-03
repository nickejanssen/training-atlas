/* One shape for every sectioned page outside the Atlas: a heading, a short plain description, content, and actions.
   title and desc are plain text and are escaped. body and actions are HTML built by the caller. */
import { esc } from './html.js';

export function sectionHTML(o) {
  return '<section class="ta-section' + (o.cls ? ' ' + o.cls : '') + '"' + (o.id ? ' id="sec-' + esc(o.id) + '"' : '') + ' aria-label="' + esc(o.title) + '">' +
    '<div class="ta-section__head"><h2 class="ta-title">' + esc(o.title) + '</h2>' +
    (o.actions ? '<div class="ta-section__actions no-print">' + o.actions + '</div>' : '') + '</div>' +
    (o.desc ? '<p class="ta-section__desc ta-muted ta-body-sm">' + esc(o.desc) + '</p>' : '') +
    '<div class="ta-section__body">' + (o.body || '') + '</div></section>';
}

/* The top of a page one level under a tab: where you came from, what this is. */
export function pageHeadHTML(o) {
  return (o.back ? '<div class="no-print"><button class="ta-btn ta-btn--text ta-back" data-nav="' + o.back.nav + '">' + esc(o.back.label) + '</button></div>' : '') +
    (o.kicker ? '<div class="ta-muted ta-body-sm ta-page-kicker">' + esc(o.kicker) + '</div>' : '') +
    '<h1 class="ta-display ta-page-title">' + esc(o.title) + '</h1>' +
    (o.lead ? '<p class="ta-muted ta-body-sm ta-page-lead">' + esc(o.lead) + '</p>' : '');
}
