#!/usr/bin/env node
/* WorshipStage HK unit tests. Run: node tests/run-tests.js */
'use strict';
const fs = require('fs');
const path = require('path');
const C = require('../assets/core.js');
const I18N = require('../assets/i18n.js');
const BIBLE = require('../assets/bible-data.js');
let pass = 0, fail = 0;
function ok(cond, name) {
if (cond) { pass++; console.log('  ok - ' + name); }
else { fail++; console.log('  FAIL - ' + name); }
}
function eq(a, b, name) { ok(JSON.stringify(a) === JSON.stringify(b), name + ' (' + JSON.stringify(a) + ')'); }

/* reference parsing */
let r = C.parseReference('約翰福音3:16');
ok(r && r.bookId === 'JHN' && r.chapter === 3 && r.verseStart === 16, 'parse 約翰福音3:16');
r = C.parseReference('約3:16-18');
ok(r && r.bookId === 'JHN' && r.verseStart === 16 && r.verseEnd === 18, 'parse 約3:16-18');
r = C.parseReference('詩23');
ok(r && r.bookId === 'PSA' && r.wholeChapter, 'parse 詩23 whole chapter');
r = C.parseReference('詩篇23:1-6');
ok(r && r.verseEnd === 6, 'parse 詩篇23:1-6');
r = C.parseReference('John 3:16');
ok(r && r.bookId === 'JHN', 'parse John 3:16');
r = C.parseReference('JHN 3:16');
ok(r && r.bookId === 'JHN', 'parse JHN 3:16');
r = C.parseReference('創1:1');
ok(r && r.bookId === 'GEN', 'parse 創1:1');
r = C.parseReference('林前13:4-7');
ok(r && r.bookId === '1CO' && r.verseEnd === 7, 'parse 林前13:4-7');
ok(C.parseReference('不存在書1:1') === null, 'reject unknown book');
ok(C.parseReference('約99:1') === null, 'reject chapter out of range');
ok(C.parseReference('') === null, 'reject empty');
eq(C.BOOKS.length, 66, '66 books');

/* pagination */
eq(C.paginateVerses([1,2,3,4,5], 2).length, 3, 'verses per page 2');
eq(C.paginateVerses([1,2,3], 1).length, 3, 'verses per page 1');
let slides = C.paginateLyrics('[副歌]\na\nb\nc\nd\ne\n\nf\ng', '', 4);
eq(slides.length, 3, 'lyrics pagination with section');
eq(slides[0].section, '副歌', 'chorus section detected');
slides = C.paginateLyrics('a\n---\nb', 'A\n---\nB', 4);
eq(slides.length, 2, '--- separator');
eq(slides[1].second[0], 'B', 'bilingual second line aligned');
eq(C.paginateLyrics('a\nb\nc', '', 99)[0].lines.length, 3, 'invalid lines-per-page falls back');

/* i18n alignment */
const keys = Object.keys(I18N['zh-Hant']).sort();
eq(Object.keys(I18N['zh-Hans']).sort(), keys, 'zh-Hans keys align');
eq(Object.keys(I18N.en).sort(), keys, 'en keys align');
ok(keys.length > 150, 'i18n key count ' + keys.length);

/* secrets stripping */
const stripped = C.stripSecrets({ a: 1, apiKey: 'x', cloud: { clientId: 'y', accessToken: 'z', keep: 2 },
aiSlots: [{ key: 'k', model: 'm' }], oauthToken: 't' });
eq(stripped, { a: 1, cloud: { keep: 2 }, aiSlots: [{ model: 'm' }] }, 'backup strips key/clientId/token');

/* song txt round trip */
const songs = [{ title: '歌一', author: 'A', ccli: '123', copyright: '© A', text: '[副歌]\nline1\n\nline2', secondText: 'second1' },
{ title: '歌二', author: '', ccli: '', copyright: '', text: 'hello', secondText: '' }];
const roundTrip = C.parseSongTxt(C.exportSongsTxt(songs));
eq(roundTrip.length, 2, 'txt export/import song count');
eq(roundTrip[0].title, '歌一', 'txt round trip title');
eq(roundTrip[0].author, 'A', 'txt round trip author');
ok(roundTrip[0].text.indexOf('[副歌]') >= 0, 'txt round trip section marker');
eq(C.parseSongTxt('just lyrics', '檔名歌')[0].title, '檔名歌', 'single song uses filename');
ok(C.exportServiceTxt({ name: '主日', items: [{ title: '詩歌', note: 'n', chords: 'G' }] }).indexOf('和弦: G') >= 0, 'service txt export');

/* verse import (line format) */
const vi = C.parseVerseImport('約翰福音 3:16 神愛世人\nJHN 3:17 text\nbad line');
eq(vi.count, 2, 'verse line import count');
eq(vi.skipped, 1, 'verse line import skipped counted');

/* verse templates */
const tplDir = path.join(__dirname, '..', 'docs', 'templates');
let res = C.parseVerseTemplates(fs.readFileSync(path.join(tplDir, '01-經文快速貼上範本.txt'), 'utf8'));
eq(res.format, 'quick', 'template 01 format');
eq(res.entries.length, 2, 'template 01 entries (placeholder skipped)');
eq(res.entries[0].refLabel, '約翰福音 3:16', 'template 01 ref label');
ok(res.entries[0].translation.indexOf('1919') >= 0, 'template 01 translation');
res = C.parseVerseTemplates(fs.readFileSync(path.join(tplDir, '02-經文逐節範本.txt'), 'utf8'));
eq(res.entries[0].verses.length, 3, 'template 02 verse-by-verse');
eq(C.paginateVerses(res.entries[0].verses, 2).length, 2, 'verse-by-verse pagination');
res = C.parseVerseTemplates(fs.readFileSync(path.join(tplDir, '03-經文批量匯入範本.csv'), 'utf8'));
eq(res.format, 'csv', 'template 03 csv format');
eq(res.entries.length, 2, 'template 03 entries');
eq(res.entries[0].tags, '救恩', 'template 03 tags');
res = C.parseVerseTemplates(fs.readFileSync(path.join(tplDir, '04-講道經文清單範本.txt'), 'utf8'));
eq(res.format, 'sermon', 'template 04 sermon format');
eq(res.entries.length, 2, 'template 04 entries');
eq(res.entries[0].purpose, '講道經文', 'template 04 purpose');
/* CSV BOM + quotes */
res = C.parseVerseTemplates('﻿出處,譯本,內容,備註,標籤\n"約3:16","和合本","a,b ""q""",note,tag');
eq(res.entries[0].text, 'a,b "q"', 'CSV BOM + quoted field');
/* errors are reported, not swallowed */
res = C.parseVerseTemplates('# 亂寫一通\n內容\n\n---\n\n# 約3:16 | 和合本\n');
ok(res.errors.length >= 2, 'import report lists errors (' + res.errors.length + ')');
ok(res.errors.some(e => e.reason === 'missing-text'), 'missing text reported');
/* duplicates */
const dupEntries = C.parseVerseTemplates('# 約3:16 | 和合本\nx\n\n---\n\n# 約翰福音3:16 | 和合本\ny').entries;
ok(C.findDuplicates(dupEntries, []).length === 1, 'duplicate reference detected');
eq(C.detectReferenceInText('今日經文約3:16 好重要').labelZh, '約翰福音 3:16', 'detect reference in pasted text');

/* slides */
const slide = C.makeSlide('lowerThird');
ok(slide.elements.length === 3, 'lower third template elements');
const copy = C.duplicateSlide(slide);
ok(copy.id !== slide.id && copy.elements[0].id !== slide.elements[0].id, 'duplicate slide new ids');
eq(C.moveItem([1,2,3], 0, 2), [2,3,1], 'move item reorder');
const verseSlides = C.slidesFromVerses([{ n: 16, text: 'x' }, { n: 17, text: 'y' }], '約翰福音 3', 'CUV');
eq(verseSlides.length, 2, 'slides from verses');
ok(verseSlides[0].elements[1].text.indexOf('16') >= 0, 'verse slide reference label');
const lyricSlides = C.slidesFromLyrics(C.paginateLyrics('a\nb', '', 4), '歌', '© X');
ok(lyricSlides[0].elements.some(e => e.text === '© X'), 'lyrics slide copyright line');
const history = C.makeHistory(10);
history.init({ n: 1 }); history.push({ n: 2 }); history.push({ n: 3 });
eq(history.undo().n, 2, 'undo');
eq(history.redo().n, 3, 'redo');
const deckJson = JSON.parse(JSON.stringify(C.stripSecrets({ slides: [slide], apiKey: 'secret' })));
ok(!('apiKey' in deckJson) && deckJson.slides[0].elements.length === 3, 'deck JSON round trip strips key');
const pos = JSON.parse(JSON.stringify(slide.elements[0]));
ok(pos.x === slide.elements[0].x && pos.w === slide.elements[0].w, 'element position/size save-restore');

/* media */
eq(C.mediaKind('a.MP4'), 'video', 'media kind mp4');
eq(C.mediaKind('b.mov'), 'video', 'media kind mov');
eq(C.mediaKind('c.pdf'), 'pdf', 'media kind pdf');
eq(C.mediaKind('d.heic'), 'image', 'media kind heic');
eq(C.mediaKind('e.xyz'), 'unknown', 'media kind unknown');
eq(C.parsePageRange('1-3,5', 6), [1,2,3,5], 'pdf page range');
eq(C.parsePageRange('9-12', 6), [], 'pdf page range out of bounds');
const cues = C.parseSubtitles('1\n00:00:01,000 --> 00:00:03,500\nHello\n\n2\n00:00:04,000 --> 00:00:05,000\nWorld');
eq(cues.length, 2, 'srt cues');
eq(C.subtitleAt(cues, 2), 'Hello', 'subtitle at time');
const vtt = C.parseSubtitles('WEBVTT\n\n00:01.000 --> 00:02.000\nHi');
eq(vtt[0].text, 'Hi', 'vtt cue');
eq(C.clampTrim(5, 3, 60), { start: 5, end: 60 }, 'video trim clamp');
eq(C.clampTrim(0, 999, 60), { start: 0, end: 60 }, 'video trim end clamp');
/* mixed service ordering uses moveItem (tested above) */

/* bible demo data sanity */
ok(BIBLE.DEMO.CUV['PSA 23'][1].indexOf('耶和華是我的牧者') === 0, 'CUV Psalm 23:1 demo');
ok(BIBLE.DEMO.WEB['JHN 3'][16].indexOf('For God so loved') === 0, 'WEB John 3:16 demo');
eq(C.compareVersion('1.0.1', '1.0.0'), 1, 'version compare');
eq(C.formatClock(65), '1:05', 'format clock');

eq(C.outputRect(1920, 1080, '16:9', 'contain'), { w: 1920, h: 1080, x: 0, y: 0, ratio: 16/9 }, 'output 16:9 in 1080p');
eq(C.outputRect(1920, 1080, '4:3', 'contain').w, 1440, 'output 4:3 pillarbox width');
eq(C.outputRect(1024, 768, '16:9', 'contain').h, 576, 'output 16:9 letterbox height');
ok(C.outputRect(1024, 768, '16:9', 'cover').h >= 768, 'output cover fills');
eq(C.outputRect(1180, 820, 'follow', 'contain').w, 1180, 'output follow screen');
eq(C.safeScale(0), 1, 'safe margin 0');
eq(C.safeScale(8), 0.84, 'safe margin 8%');
eq(C.safeScale(99), 0.84, 'safe margin clamped');

/* Canva link parsing (strict) */
let cv = C.parseCanvaUrl('https://www.canva.com/design/DAGabc123XYZ/AbCdEfGh/view?utm_content=DAGabc123XYZ');
ok(cv && cv.embedUrl === 'https://www.canva.com/design/DAGabc123XYZ/AbCdEfGh/view?embed', 'canva view link to embed');
cv = C.parseCanvaUrl('https://www.canva.com/design/DAGabc123XYZ/view?embed');
ok(cv && cv.embedUrl === 'https://www.canva.com/design/DAGabc123XYZ/view?embed', 'canva embed link kept');
ok(C.parseCanvaUrl('https://evil.example.com/design/DAGabc123XYZ/view') === null, 'canva reject other host');
ok(C.parseCanvaUrl('http://www.canva.com/design/DAGabc123XYZ/view') === null, 'canva reject http');
ok(C.parseCanvaUrl('https://www.canva.com.evil.com/design/DAGabc123XYZ/view') === null, 'canva reject lookalike host');
ok(C.parseCanvaUrl('javascript:alert(1)') === null, 'canva reject javascript scheme');
ok(C.parseCanvaUrl('https://www.canva.com/design/DAGabc123XYZ') === null, 'canva reject missing view segment');
ok(C.parseCanvaUrl('') === null, 'canva reject empty');


/* usage history + snapshots (v1.1.0) */
let hist = [];
for (let i = 0; i < 35; i++) hist = C.addHistory(hist, { id: 'h' + i, type: 'scripture', title: '經文' + i, ref: 'r' + i, time: i }, 30);
ok(hist.length === 30 && hist[0].title === '經文34' && hist[29].title === '經文5', 'history capped at 30, newest first');
hist = C.addHistory(hist, { id: 'h-new', type: 'scripture', title: '經文10', ref: 'r10', time: 999 }, 30);
ok(hist.length === 30 && hist[0].id === 'h-new' && hist.filter(e => e.ref === 'r10').length === 1, 'history dedupe moves repeat to top');
hist = C.removeHistory(hist, 'h-new');
ok(hist.length === 29 && !hist.some(e => e.id === 'h-new'), 'history delete one item');
ok([].length === 0 && C.removeHistory(hist, 'nope').length === 29, 'history clear/remove unknown safe');
const sanitized = C.sanitizeForStorage({ slides: [{ elements: [{ type: 'image', mediaId: 'm1', src: 'data:image/png;base64,' + 'A'.repeat(5000) }] }] });
ok(!('src' in sanitized.slides[0].elements[0]) && sanitized.slides[0].elements[0].mediaId === 'm1', 'snapshot strips bulky data URL, keeps media reference');
let snaps = [];
for (let i = 0; i < 12; i++) snaps = C.pushSnapshot(snaps, { id: 's' + i, time: i, title: 'v' + i, count: i, data: { name: 'svc', items: [{ title: 'item' + i }] } }, 10);
ok(snaps.length === 10 && snaps[0].id === 's11', 'snapshots capped at 10');
snaps = C.pushSnapshot(snaps, { id: 's-dup', time: 99, title: 'v11 again', count: 11, data: { name: 'svc', items: [{ title: 'item11' }] } }, 10);
ok(snaps.length === 10 && snaps[0].id === 's-dup' && snaps.filter(x => x.data.items[0].title === 'item11').length === 1, 'snapshot dedupe identical data');
const current = { name: 'svc', items: [{ title: 'current-work' }] };
const restored = C.restoreSnapshot(snaps, 's5', current, data => ({ id: 'backup', time: 100, title: data.name, count: data.items.length, data }));
ok(restored && restored.data.items[0].title === 'item5', 'snapshot restore returns chosen version');
ok(restored.list[0].id === 'backup' && restored.list[0].data.items[0].title === 'current-work', 'restore backs up current version first');
ok(restored.list.length === 10, 'snapshot list still capped after backup');
ok(C.restoreSnapshot(snaps, 'missing', current, d => ({ id: 'x', data: d })) === null, 'restore unknown snapshot returns null');
const backAgain = C.restoreSnapshot(restored.list, 'backup', restored.data, data => ({ id: 'backup2', time: 101, title: data.name, count: 1, data }));
ok(backAgain && backAgain.data.items[0].title === 'current-work', 'can restore back to pre-restore backup');


/* v1.2.0: full Bible integrity (66 books / 1189 chapters / spot checks) */
function loadBibleDir(tr) {
const dir = path.join(__dirname, '..', 'bible', tr);
const books = {};
global.window = { __BIBLE_BOOK__: (t, b, data) => { books[b] = data; } };
fs.readdirSync(dir).filter(f => f.endsWith('.js')).forEach(f => {
eval(fs.readFileSync(path.join(dir, f), 'utf8'));
});
return books;
}
for (const tr of ['CUV', 'WEB']) {
const books = loadBibleDir(tr);
eq(Object.keys(books).length, 66, tr + ' 66 books');
eq(Object.values(books).reduce((a, b) => a + b.length, 0), 1189, tr + ' 1189 chapters');
eq(books.GEN[0].length, 31, tr + ' Genesis 1 has 31 verses');
eq(books.PSA[22].length, 6, tr + ' Psalm 23 has 6 verses');
eq(books.JHN[2].length, 36, tr + ' John 3 has 36 verses');
eq(books.REV.length, 22, tr + ' Revelation 22 chapters');
eq(books.REV[21].length, 21, tr + ' Revelation 22 last verse is 21');
ok(C.BOOKS.every(b => books[b.id] && books[b.id].length === b.chapters), tr + ' chapter counts match BOOKS table');
const total = Object.values(books).flat().flat().filter(v => v && v.trim()).length;
ok(total > 31000, tr + ' verses with text ' + total);
}
const cuv = loadBibleDir('CUV');
ok(cuv.JHN[2][15].indexOf('神愛世人') >= 0, 'CUV John 3:16 full text');
ok(cuv.PSA[22][0].indexOf('耶和華是我的牧者') >= 0, 'CUV Psalm 23:1 full text');
const web = loadBibleDir('WEB');
ok(/God so loved/.test(web.JHN[2][15]), 'WEB John 3:16 full text');
eq(C.versesFromBook(cuv.JHN, C.parseReference('約3:16-18')).length, 3, 'versesFromBook range');
eq(C.versesFromBook(cuv.PSA, C.parseReference('詩23')).length, 6, 'versesFromBook whole chapter');
ok(!fs.existsSync(path.join(__dirname, '..', 'bible', 'ASV')), 'no ASV/KJV/CUVS bundled');

/* v1.2.0: song library fields / transpose / capo */
eq(C.transposeChord('Bb', 2), 'C', 'transpose Bb +2');
eq(C.transposeChord('F#m7', -1), 'Fm7', 'transpose F#m7 -1');
eq(C.transposeChord('G/B', 2), 'A/C#', 'transpose slash chord');
eq(C.transposeChord('Am', 3), 'Cm', 'transpose minor');
eq(C.transposeChords('[C]hello [G/B]world', 2), '[D]hello [A/C#]world', 'transpose inline chords only');
eq(C.transposeChords('[副歌] sing', 2), '[副歌] sing', 'section marker not transposed');
eq(C.transposeChords('G C D Em', 2), 'A D E F#m', 'transpose chord line');
eq(C.extractChords('[C]x[G]y[C]'), ['C', 'G'], 'extract inline chords');
eq(C.capoKey('G', 2), 'F', 'capo 2 sounding G play F');
eq(C.soundingKey('F', 2), 'G', 'capo sounding key');
eq(C.transposeKey('Bb', 2), 'C', 'transpose key');
eq(C.parseTags('敬拜, 聖誕、回應'), ['敬拜', '聖誕', '回應'], 'parse tags');
ok(C.songMatches({ title: 'A', tags: '敬拜,聖誕', key: 'G', text: '' }, '', '聖誕', 'g'), 'song filter tag+key');
ok(!C.songMatches({ title: 'A', tags: '敬拜', key: 'G', text: '' }, '', '聖誕', ''), 'song filter excludes');
const songRt = C.parseSongTxt(C.exportSongsTxt([{ title: '歌', author: 'Au', ccli: '9', tags: '敬拜', key: 'Bb', bpm: '72', chords: 'Bb Eb', text: 'line', secondText: '' }]));
eq([songRt[0].tags, songRt[0].key, songRt[0].bpm, songRt[0].chords], ['敬拜', 'Bb', '72', 'Bb Eb'], 'song txt new fields round trip');
eq(C.sectionFirstPages(C.paginateLyrics('[主歌]\na\nb\nc\nd\ne\n\n[副歌]\nf', '', 4)),
[{ section: '主歌', page: 0 }, { section: '副歌', page: 2 }], 'section first pages');
eq(C.copyrightLine({ author: 'Au', ccli: '123' }), 'Au · CCLI 123', 'copyright line author + CCLI');

/* v1.2.0: CCLI log + CSV */
let log = C.addCcliLog([], { date: '2026-12-20', title: 'Amazing Grace', author: 'Newton', ccli: '22025' });
log = C.addCcliLog(log, { date: '2026-12-20', title: 'amazing grace', author: 'Newton', ccli: '22025' });
eq(log.length, 1, 'ccli same day same song dedupe');
log = C.addCcliLog(log, { date: '2026-12-21', title: 'Amazing Grace', author: 'Newton', ccli: '22025' });
eq(log.length, 2, 'ccli different day kept');
const csv = C.ccliCsv(log);
ok(csv.indexOf('日期,歌名,作者,CCLI編號') >= 0 && csv.indexOf('2026-12-20,Amazing Grace,Newton,22025') >= 0, 'ccli csv header + row');
ok(C.ccliCsv([{ date: '2026-12-20', title: 'A, "B"', author: '', ccli: '' }]).indexOf('"A, ""B"""') >= 0, 'ccli csv escaping');

/* v1.2.0: carousel + countdown */
eq(C.nextCarouselIndex(0, 3, true), 1, 'carousel next');
eq(C.nextCarouselIndex(2, 3, true), 0, 'carousel loop wrap');
eq(C.nextCarouselIndex(2, 3, false), 2, 'carousel no loop stays');
const target = C.countdownTarget('10:30', new Date(2026, 11, 20, 9, 0));
eq(new Date(target).getHours() * 60 + new Date(target).getMinutes(), 630, 'countdown target today');
ok(C.countdownTarget('10:30', new Date(2026, 11, 20, 11, 0)) > new Date(2026, 11, 21, 0, 0).getTime(), 'countdown past time rolls to tomorrow');
eq(C.countdownTarget('bad'), 0, 'countdown invalid time');
eq(C.formatHMS(3661), '1:01:01', 'format HMS');
eq(C.formatHMS(65), '1:05', 'format HMS under hour');


/* v1.3.0: remote pairing codec (compact SDP, LAN host candidates only) */
const QR = require('../vendor/qrcode.js');
const offerSdp = ['v=0', 'o=- 1 2 IN IP4 127.0.0.1', 's=-', 't=0 0', 'a=group:BUNDLE 0',
'm=application 9 UDP/DTLS/SCTP webrtc-datachannel', 'c=IN IP4 0.0.0.0',
'a=ice-ufrag:AbC1', 'a=ice-pwd:abcdefghijklmnopqrstuv',
'a=fingerprint:sha-256 ' + Array.from({ length: 32 }, (_, i) => i.toString(16).padStart(2, '0').toUpperCase()).join(':'),
'a=setup:actpass', 'a=mid:0', 'a=sctp-port:5000',
'a=candidate:1 1 udp 2113937151 abc123.local 54321 typ host generation 0 network-id 1',
'a=candidate:2 1 udp 2113937151 192.168.1.5 54322 typ host generation 0',
'a=end-of-candidates'].join('\r\n');
const pairCode = C.encodePairingCode(offerSdp, 'offer');
ok(pairCode.indexOf('WS1.') === 0 && pairCode.length < 260, 'pairing code compact (' + pairCode.length + ' chars)');
const pairDec = C.decodePairingCode(pairCode);
ok(pairDec && pairDec.type === 'offer', 'pairing decode offer type');
ok(pairDec.sdp.indexOf('a=ice-ufrag:AbC1') >= 0 && pairDec.sdp.indexOf('a=ice-pwd:abcdefghijklmnopqrstuv') >= 0,
'pairing keeps ice credentials');
ok(pairDec.sdp.indexOf('a=fingerprint:sha-256 00:01:02:03') >= 0 &&
pairDec.sdp.indexOf(':1E:1F') >= 0, 'pairing fingerprint round trip');
ok(pairDec.sdp.indexOf('abc123.local 54321 typ host') >= 0 &&
pairDec.sdp.indexOf('192.168.1.5 54322 typ host') >= 0, 'pairing keeps host candidates');
const pairUrl = C.decodePairingCode('https://example.github.io/worshipstage-hk/?remote=' + encodeURIComponent(pairCode));
ok(pairUrl && pairUrl.type === 'offer', 'pairing code accepted inside URL');
eq(C.decodePairingCode('not-a-code'), null, 'pairing rejects garbage');
eq(C.decodePairingCode('WS1.@@@'), null, 'pairing rejects corrupt payload');
const answerDec = C.decodePairingCode(C.encodePairingCode(offerSdp.replace('actpass', 'active'), 'answer'));
ok(answerDec.type === 'answer' && answerDec.sdp.indexOf('a=setup:active') >= 0, 'pairing answer setup preserved');
const qr = QR.makeQr('https://example.github.io/worshipstage-hk/?remote=' + pairCode);
ok(qr.getModuleCount() >= 41 && qr.getModuleCount() <= 97, 'local QR encoder modules ' + qr.getModuleCount());
let qrDark = 0;
for (let r2 = 0; r2 < qr.getModuleCount(); r2++) for (let c2 = 0; c2 < qr.getModuleCount(); c2++) if (qr.isDark(r2, c2)) qrDark++;
ok(qrDark > 400, 'QR matrix has dark modules (' + qrDark + ')');
ok(qr.isDark(0, 0) && qr.isDark(0, 6) && !qr.isDark(0, 7), 'QR finder pattern corners');
const remoteState = C.buildRemoteState('歌', ['第一頁', '第二頁'], [{ section: '副歌', page: 1 }], 0, '', 'black');
eq([remoteState.current, remoteState.next, remoteState.sections[0].page, remoteState.blackout],
['第一頁', '第二頁', 1, 'black'], 'remote state payload');

/* v1.3.0: lower third + stage layout + countdown alert */
eq(C.lowerThirdLines('第一行\n第二行\n第三行', 2), ['第一行', '第二行'], 'lower third line cap');
eq(C.lowerThirdLines('black', 2), [], 'lower third hides special slides');
const layout = C.normalizeStageLayout({ order: ['next', 'next', 'bogus', 'current'], show: { chords: false }, yellowSec: 60, redSec: 90 });
eq(layout.order.slice(0, 2), ['next', 'current'], 'stage layout order dedupe');
ok(layout.order.length === C.STAGE_BLOCKS.length && layout.show.chords === false, 'stage layout fills missing blocks');
eq(layout.redSec, 60, 'stage layout red clamped to yellow');
eq(C.normalizeStageLayout(null).yellowSec, 120, 'stage layout defaults');
eq([C.countdownAlertLevel(200, 120, 30), C.countdownAlertLevel(60, 120, 30),
C.countdownAlertLevel(10, 120, 30), C.countdownAlertLevel(0, 120, 30)],
['normal', 'yellow', 'red', 'over'], 'countdown alert levels');

/* v1.3.0: OpenLyrics import */
const openlyrics = '<?xml version="1.0"?><song xmlns="http://openlyrics.info/namespace/2009/song" version="0.8">' +
'<properties><titles><title>Amazing Grace</title></titles><authors><author>John Newton</author></authors>' +
'<ccliNo>22025</ccliNo><copyright>Public Domain</copyright><key>G</key><tempo type="bpm">72</tempo>' +
'<themes><theme>敬拜</theme></themes><verseOrder>v1 c v2</verseOrder></properties>' +
'<lyrics><verse name="v1"><lines><chord name="G"/>Amazing grace<br/>how sweet &amp; kind</lines></verse>' +
'<verse name="c"><lines>Chorus line</lines></verse>' +
'<verse name="v2"><lines>Second verse</lines></verse></lyrics></song>';
const olResult = C.parseOpenLyrics(openlyrics);
eq(olResult.report.ok, 1, 'openlyrics one song');
eq([olResult.songs[0].title, olResult.songs[0].author, olResult.songs[0].ccli, olResult.songs[0].key, olResult.songs[0].bpm],
['Amazing Grace', 'John Newton', '22025', 'G', '72'], 'openlyrics metadata');
ok(olResult.songs[0].text.indexOf('[主歌 1]\n[G]Amazing grace\nhow sweet & kind') === 0,
'openlyrics verse + inline chord + entity');
ok(olResult.songs[0].text.indexOf('[副歌]\nChorus line') > 0 &&
olResult.songs[0].text.indexOf('[主歌 2]') > olResult.songs[0].text.indexOf('[副歌]'),
'openlyrics verseOrder honoured');
eq(olResult.songs[0].chords, 'G', 'openlyrics chords collected');
eq(C.openLyricsSectionLabel('b2'), '橋段 2', 'openlyrics section label bridge');
eq(C.parseOpenLyrics('<html></html>').report.ok, 0, 'openlyrics rejects non-song xml');

/* v1.3.0: ProPresenter .pro6 XML + .pro protobuf best effort */
const rtfFixture = '{\\rtf1\\ansi{\\fonttbl{\\f0 Helvetica;}}\\f0\\fs48 Amazing grace\\par how sweet}';
eq(C.rtfToText(rtfFixture), 'Amazing grace\nhow sweet', 'rtf to text strips font table');
const pro6Fixture = '<RVPresentationDocument CCLISongTitle="Test Song" CCLISongNumber="123" CCLIArtistCredits="Au">' +
'<slides><RVDisplaySlide label="Verse 1"><cues><RVTextElement>' +
'<NSString rvXMLIvarName="RTFData">' + Buffer.from(rtfFixture).toString('base64') + '</NSString>' +
'</RVTextElement></cues></RVDisplaySlide>' +
'<RVDisplaySlide label="Media only"><cues></cues></RVDisplaySlide></slides></RVPresentationDocument>';
const pro6 = C.parseProPresenter(pro6Fixture, 'fallback');
eq([pro6.title, pro6.ccli, pro6.author, pro6.slides.length], ['Test Song', '123', 'Au', 1], 'pro6 metadata + slides');
eq(pro6.slides[0].text, 'Amazing grace\nhow sweet', 'pro6 RTF text extracted');
eq(pro6.report.skipped, ['Media only'], 'pro6 empty slide reported skipped');
function protoField(num, str) {
const b = Buffer.from(str, 'utf8');
return Buffer.concat([Buffer.from([(num << 3) | 2, b.length]), b]);
}
const protoInner = Buffer.concat([
protoField(2, 'Amazing grace how sweet the sound'),
protoField(2, 'Second lyric line here'),
protoField(3, '550e8400-e29b-41d4-a716-446655440000'),
protoField(4, 'Helvetica-Bold')]);
const protoOuter = Buffer.concat([Buffer.from([(1 << 3) | 2, protoInner.length]), protoInner]);
const proBin = C.parseProPresenter(new Uint8Array(protoOuter), 'My Song');
eq(proBin.report.format, 'pro-protobuf', 'pro protobuf format detected');
ok(proBin.slides.length === 1 && proBin.slides[0].text.indexOf('Amazing grace') === 0,
'pro protobuf lyric text extracted');
ok(proBin.slides[0].text.indexOf('550e8400') < 0 && proBin.slides[0].text.indexOf('Helvetica') < 0,
'pro protobuf junk filtered (uuid/font)');
ok(proBin.report.warnings.indexOf('protobuf-best-effort') >= 0, 'pro protobuf fidelity warning');

/* v1.3.0: EasyWorship XML + OpenLP service + format detection */
const ew = C.parseEasyWorshipXml('<Song><Title>EW Song</Title><Author>Au</Author><Verses>' +
'<Verse name="Verse 1"><Text>line one\nline two</Text></Verse>' +
'<Verse name="Chorus"><Text>chorus here</Text></Verse></Verses></Song>');
eq(ew.report.ok, 1, 'easyworship xml one song');
ok(ew.songs[0].text.indexOf('[Verse 1]\nline one') === 0 && ew.songs[0].text.indexOf('[Chorus]') > 0,
'easyworship sections preserved');
const osj = C.parseOpenLpServiceJson(JSON.stringify([
{ header: { title: 'OS Song', authors: ['Au'], ccli_number: '42' },
data: [{ text: 'first slide' }, { text: 'second slide' }] },
{ header: { title: 'Bible' }, data: [] }]));
eq([osj.report.ok, osj.songs[0].ccli, osj.report.skipped.length], [1, '42', 1], 'openlp service json import + skip');
eq(C.detectSongImport('song.xml', openlyrics).format, 'openlyrics', 'detect openlyrics');
eq(C.detectSongImport('deck.pro', '').format, 'pro-protobuf', 'detect pro');
eq(C.detectSongImport('schedule.ewsx', '').supported, true, 'detect ewsx supported');
eq(C.detectSongImport('Songs.db', '').supported, false, 'detect song database unsupported');
eq(C.detectSongImport('mystery.xyz', '').reason, 'unknown-format', 'detect unknown format');
eq(C.mediaKind('song.xml'), 'song-xml', 'media kind xml');
eq(C.mediaKind('deck.pro6'), 'propresenter', 'media kind pro6');
eq(C.mediaKind('Songs.sqlite'), 'song-database', 'media kind sqlite');

/* v1.3.0: macros + annotation model */
const macro = C.normalizeMacro([
{ type: 'playVideo' }, { type: 'countdown', minutes: 999 }, { type: 'overlay', text: '歡迎' },
{ type: 'bogus' }, { type: 'overlay', text: '' }, { type: 'gotoPage', page: 0 }, { type: 'wait', seconds: 2 }]);
eq(macro.actions.map(a => a.type), ['playVideo', 'countdown', 'overlay', 'gotoPage', 'wait'],
'macro keeps valid actions in order');
eq([macro.actions[1].minutes, macro.actions[3].page, macro.skipped], [180, 1, 2], 'macro clamps + counts skipped');
const stroke = C.makeStroke('#f5c542', 99);
C.strokeAddPoint(stroke, 0.1, 0.1);
C.strokeAddPoint(stroke, 0.1005, 0.1005);
C.strokeAddPoint(stroke, 1.4, -0.2);
eq([stroke.width, stroke.points.length, stroke.points[1]], [24, 2, [1, 0]], 'annotation stroke clamp + dedupe');
eq(C.undoLastStroke([stroke, stroke]).length, 1, 'annotation undo one stroke');

/* PowerPoint / Keynote parsing with bundled JSZip + fixtures */
const JSZip = require('../vendor/jszip.min.js');
(async function () {
try {
const zip = await JSZip.loadAsync(fs.readFileSync(path.join(__dirname, 'fixtures', 'test.pptx')));
const pres = C.parsePptxPresentation(
await zip.file('ppt/presentation.xml').async('string'),
C.parseRels(await zip.file('ppt/_rels/presentation.xml.rels').async('string')));
eq(pres.slides, ['ppt/slides/slide2.xml', 'ppt/slides/slide1.xml'], 'pptx slide order from presentation.xml');
ok(pres.width === 12192000 && pres.height === 6858000, 'pptx slide size 16:9');
const rels1 = C.parseRels(await zip.file('ppt/slides/_rels/slide1.xml.rels').async('string'));
const s1 = C.parsePptxSlide(await zip.file('ppt/slides/slide1.xml').async('string'), rels1, pres.width, pres.height);
const texts1 = s1.elements.filter(e => e.type === 'text');
ok(texts1.length === 2 && texts1[0].text === '第一頁標題' && texts1[0].bold, 'pptx title text box bold');
ok(texts1[0].color === '#0F766E' && texts1[0].align === 'center', 'pptx title colour + align');
ok(Math.abs(texts1[0].x - 7.5) < 0.2 && texts1[0].fontSize > 6, 'pptx title position + font size');
const imgs1 = s1.elements.filter(e => e.type === 'image');
ok(imgs1.length === 1 && imgs1[0].mediaPath === 'ppt/media/image1.png', 'pptx image via rels');
ok(!!zip.file(imgs1[0].mediaPath), 'pptx image part exists in zip');
const notes = C.parsePptxNotes(await zip.file('ppt/notesSlides/notesSlide1.xml').async('string'));
eq(notes, '講者備註：提醒會眾', 'pptx speaker notes (page number dropped)');
const s2 = C.parsePptxSlide(await zip.file('ppt/slides/slide2.xml').async('string'), {}, pres.width, pres.height);
ok(s2.elements.some(e => e.type === 'text' && e.text === '第二頁標題'), 'pptx second slide text');
ok(s2.warnings.indexOf('table') >= 0, 'pptx table warning reported');
eq(C.mediaKind('deck.pptx'), 'pptx', 'media kind pptx');
eq(C.mediaKind('deck.key'), 'keynote', 'media kind keynote');
eq(C.mediaKind('deck.ppt'), 'ppt-old', 'media kind old ppt');
const keyPdf = await JSZip.loadAsync(fs.readFileSync(path.join(__dirname, 'fixtures', 'test-preview.key')));
eq(C.keynoteClassify(Object.keys(keyPdf.files)).type, 'preview-pdf', 'keynote preview pdf branch');
const keyCover = await JSZip.loadAsync(fs.readFileSync(path.join(__dirname, 'fixtures', 'test-cover.key')));
eq(C.keynoteClassify(Object.keys(keyCover.files)).type, 'cover-only', 'keynote cover-only branch');
eq(C.keynoteClassify(['Index/Document.iwa']).type, 'none', 'keynote no preview branch');
ok(Object.keys(I18N['zh-Hant']).length === 486, 'i18n 486 keys after v1.3.0');
} catch (e) {
fail++; console.log('  FAIL - pptx/keynote async tests: ' + e.message);
}
console.log('\n' + pass + '/' + (pass + fail) + ' tests passed');
process.exit(fail ? 1 : 0);
})();

