import { describe, it, expect } from 'vitest';
import { sectionHTML, pageHeadHTML } from '../../src/app/section.js';

describe('the section component', () => {
  it('has a heading, a description, a body and actions', () => {
    const h = sectionHTML({ id: 'week', title: 'This week', desc: 'Three sessions.', body: '<p>body</p>', actions: '<button>Open</button>' });
    expect(h).toMatch(/^<section class="ta-section" id="sec-week" aria-label="This week">/);
    expect(h).toContain('<h2 class="ta-title">This week</h2>');
    expect(h).toContain('<p class="ta-section__desc ta-muted ta-body-sm">Three sessions.</p>');
    expect(h).toContain('<div class="ta-section__actions no-print"><button>Open</button></div>');
    expect(h).toContain('<div class="ta-section__body"><p>body</p></div>');
  });
  it('leaves out the parts it was not given', () => {
    const h = sectionHTML({ title: 'Units', body: 'x' });
    expect(h).not.toContain('ta-section__desc');
    expect(h).not.toContain('ta-section__actions');
    expect(h).not.toContain(' id=');
  });
  it('escapes the title and the description, and trusts the body', () => {
    const h = sectionHTML({ title: 'A <b> & c', desc: '"quoted"', body: '<i>ok</i>' });
    expect(h).toContain('A &lt;b&gt; &amp; c');
    expect(h).toContain('&quot;quoted&quot;');
    expect(h).toContain('<i>ok</i>');
  });
  it('escapes the id, so a stored id cannot break out of the attribute', () => {
    const h = sectionHTML({ id: 'x"><img src=x>', title: 'T', body: '' });
    const attr = /id="([^"]*)"/.exec(h)[1];
    expect(attr).toBe('sec-x&quot;&gt;&lt;img src=x&gt;');
    expect(h).not.toContain('<img');
  });
  it('takes an extra class', () => {
    expect(sectionHTML({ title: 'Suggestions', body: '', cls: 'no-print' })).toMatch(/^<section class="ta-section no-print"/);
  });
});

describe('the page head', () => {
  it('has a way back, a title and a lead', () => {
    const h = pageHeadHTML({ back: { nav: 'plan', label: 'Your plan' }, kicker: 'Block 1', title: 'Your goals', lead: 'Higher goals count more.' });
    expect(h).toContain('<button class="ta-btn ta-btn--text ta-back" data-nav="plan">Your plan</button>');
    expect(h).toContain('<h1 class="ta-display ta-page-title">Your goals</h1>');
    expect(h).toContain('Block 1');
    expect(h).toContain('Higher goals count more.');
  });
});
