import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {buildHtml} from '../automation/scripts/digest-static-publisher.mjs';

test('homepage exposes audio only for the recorded edition, even after a newer issue arrives',()=>{
 const {date, variants}=JSON.parse(fs.readFileSync(new URL('../audio/manifest.json',import.meta.url)));
 const {path,revision}=variants['story-sohee'];
 const other={date:'2026-12-21'};
 const html=buildHtml([other,{date}]);
 assert.ok(html.includes('id="listen" data-date="'+date+'"'));
 assert.ok(html.includes('href="'+path+'?v='+revision+'"'));
 assert.ok(html.includes('listen.hidden = listen.dataset.date !== d.date'));
 assert.ok(html.indexOf('listen.hidden =') < html.indexOf('<script defer src="audio/media-chrome.js"'));
 assert.doesNotMatch(buildHtml([other]), /id="listen"|media-chrome\.js|story-sohee\.mp3/);
});

test('display omits global audit banner but preserves stored audit',()=>{
 const d=JSON.parse(fs.readFileSync(new URL('../digest-history.json',import.meta.url)));
 const html=buildHtml(d.entries);
 assert.ok(d.entries[0].quality);
 assert.ok(!html.includes('配图或引用上下文未完整核实。'));
 assert.ok(!html.includes('Tweets Used'));
 assert.ok(html.includes('<blockquote class="editor-note">'));
 assert.ok(!html.includes('洞察 · 编辑归纳，非作者原话'));
 assert.ok(html.includes('.editor-note { border-left: 0;'));
 assert.ok(html.includes('.editor-note p { margin: 0; }'));
 assert.ok(html.includes('.editor-note p + p { margin-top: 8px; }'));
 assert.ok(html.includes('return sources + (commentary'));
 assert.ok(d.entries[0].highlights.every(h=>h.detail.editorial.length));
});

test('preserve header to Insights divider while later sections stay borderless',()=>{
 const html=buildHtml([]);
 assert.ok(html.includes('section + section { border-top: 0; }'));
 assert.ok(!html.includes('#content > section { border-top: 0; }'));
 assert.match(html,/section \{[^}]*border-top: \.5px solid var\(--line\)/);
});

test('player graphics and timing font ship locally with both entry points and daily renders', () => {
  const read = file => fs.readFileSync(new URL('../' + file, import.meta.url), 'utf8');
  const {date} = JSON.parse(read('audio/manifest.json'));
  const rendered = buildHtml([{date}]);
  for (const html of [rendered, read('index.html'), read('listen.html')]) {
    if (!html.includes('id="listen"')) continue;
    const files = new Set(html.match(/audio\/player\/[\w.-]+\.(?:svg|woff2|png)/g));
    assert.equal(files.size, 9);
    assert.ok(files.has('audio/player/fade-closed.png'));
    assert.ok(files.has('audio/player/fade-open.png'));
    for (const file of files) assert.ok(fs.statSync(new URL('../' + file, import.meta.url)).size > 0, file);
  }
});
