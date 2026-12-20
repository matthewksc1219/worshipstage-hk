/* WorshipStage HK core logic — pure functions, usable in browser and Node tests. */
(function (root, factory) {
if (typeof module === 'object' && module.exports) module.exports = factory();
else root.WLCore = factory();
})(typeof self!== 'undefined'? self: this, function () {
'use strict';
// [id, 繁體書名, 簡稱(逗號分隔), English, chapters]
var BOOKS = [
['GEN','創世記','創,创','Genesis',50],['EXO','出埃及記','出','Exodus',40],['LEV','利未記','利','Leviticus',27],
['NUM','民數記','民','Numbers',36],['DEU','申命記','申','Deuteronomy',34],['JOS','約書亞記','書,书','Joshua',24],
['JDG','士師記','士','Judges',21],['RUT','路得記','得','Ruth',4],['1SA','撒母耳記上','撒上','1 Samuel',31],
['2SA','撒母耳記下','撒下','2 Samuel',24],['1KI','列王紀上','王上','1 Kings',22],['2KI','列王紀下','王下','2 Kings',25],
['1CH','歷代志上','代上','1 Chronicles',29],['2CH','歷代志下','代下','2 Chronicles',36],['EZR','以斯拉記','拉','Ezra',10],
['NEH','尼希米記','尼','Nehemiah',13],['EST','以斯帖記','斯','Esther',10],['JOB','約伯記','伯','Job',42],
['PSA','詩篇','詩,诗','Psalms',150],['PRO','箴言','箴','Proverbs',31],['ECC','傳道書','傳,传','Ecclesiastes',12],
['SNG','雅歌','歌','Song of Songs',8],['ISA','以賽亞書','賽,赛','Isaiah',66],['JER','耶利米書','耶','Jeremiah',52],
['LAM','耶利米哀歌','哀','Lamentations',5],['EZK','以西結書','結,结','Ezekiel',48],['DAN','但以理書','但','Daniel',12],
['HOS','何西阿書','何','Hosea',14],['JOL','約珥書','珥','Joel',3],['AMO','阿摩司書','摩','Amos',9],
['OBA','俄巴底亞書','俄','Obadiah',1],['JON','約拿書','拿','Jonah',4],['MIC','彌迦書','彌,弥','Micah',7],
['NAM','那鴻書','鴻,鸿','Nahum',3],['HAB','哈巴谷書','哈','Habakkuk',3],['ZEP','西番雅書','番','Zephaniah',3],
['HAG','哈該書','該,该','Haggai',2],['ZEC','撒迦利亞書','亞,亚','Zechariah',14],['MAL','瑪拉基書','瑪,玛','Malachi',4],
['MAT','馬太福音','太','Matthew',28],['MRK','馬可福音','可','Mark',16],['LUK','路加福音','路','Luke',24],
['JHN','約翰福音','約,约','John',21],['ACT','使徒行傳','徒','Acts',28],['ROM','羅馬書','羅,罗','Romans',16],
['1CO','哥林多前書','林前','1 Corinthians',16],['2CO','哥林多後書','林後,林后','2 Corinthians',13],
['GAL','加拉太書','加','Galatians',6],['EPH','以弗所書','弗','Ephesians',6],['PHP','腓立比書','腓','Philippians',4],
['COL','歌羅西書','西','Colossians',4],['1TH','帖撒羅尼迦前書','帖前','1 Thessalonians',5],
['2TH','帖撒羅尼迦後書','帖後,帖后','2 Thessalonians',3],['1TI','提摩太前書','提前','1 Timothy',6],
['2TI','提摩太後書','提後,提后','2 Timothy',4],['TIT','提多書','多','Titus',3],['PHM','腓利門書','門,门','Philemon',1],
['HEB','希伯來書','來,来','Hebrews',13],['JAS','雅各書','雅','James',5],['1PE','彼得前書','彼前','1 Peter',5],
['2PE','彼得後書','彼後,彼后','2 Peter',3],['1JN','約翰一書','約一,约一','1 John',5],['2JN','約翰二書','約二,约二','2 John',1],
['3JN','約翰三書','約三,约三','3 John',1],['JUD','猶大書','猶,犹','Jude',1],['REV','啟示錄','啟,启','Revelation',22]
].map(function (b) {
return { id: b[0], zh: b[1], abbr: b[2].split(','), en: b[3], chapters: b[4]};
});

function findBook(name) {
if (!name) return null;
var n = String(name).trim().replace(/\s+/g, ' ');
var lower = n.toLowerCase();
for (var i = 0; i < BOOKS.length; i++) {
var b = BOOKS[i];
if (b.zh === n || b.id === n.toUpperCase() || b.en.toLowerCase() === lower) return b;
if (b.abbr.indexOf(n) >= 0) return b;
// English short forms: Ps, Jn, Gen, Matt...
var enShort = b.en.replace(/[^A-Za-z]/g, '').slice(0, 3).toLowerCase();
if (/^[a-z]{2,4}$/.test(lower) && (enShort === lower || b.en.toLowerCase().indexOf(lower) === 0)) return b;
}
// Longest zh prefix match (e.g. 約翰福音 / 詩篇)
var best = null;
BOOKS.forEach(function (b) {
[b.zh].concat(b.abbr).forEach(function (alias) {
if (n.indexOf(alias) === 0 && (!best || alias.length > best.alias.length)) best = { book: b, alias: alias};
});
});
return best? best.book: null;
}

/* Parse: 約翰福音3:16 / 約3:16-18 / 詩23 / 詩篇23:1-6 / 約翰福音三章十六節(阿拉伯數字) / John 3:16 / JHN 3:16-18 */
function parseReference(input) {
if (!input) return null;
var s = String(input).trim().replace(/[：]/g, ':').replace(/[－—–]/g, '-').replace(/\s+/g, ' ');
var m = s.match(/^(.+?)\s*(\d+)\s*(?:章)?\s*(?:[:]\s*(\d+)\s*(?:節)?\s*(?:-\s*(?:(\d+)\s*[:]\s*)?(\d+)\s*(?:節)?)?|(?:-\s*(\d+))?)?$/);
if (!m) return null;
var book = findBook(m[1].trim());
if (!book) return null;
var chapter = parseInt(m[2], 10);
if (chapter < 1 || chapter > book.chapters) return null;
var verseStart = m[3]? parseInt(m[3], 10): null;
var endChapter = m[4]? parseInt(m[4], 10): chapter;
var verseEnd = m[5]? parseInt(m[5], 10): (verseStart || null);
if (!m[3] && m[6]) { // chapter range e.g. 詩23-24 -> first chapter only, note range
endChapter = parseInt(m[6], 10);
}
if (verseStart!== null && (verseStart < 1 || verseEnd < verseStart && endChapter === chapter)) return null;
return {
bookId: book.id, bookZh: book.zh, bookEn: book.en,
chapter: chapter, endChapter: endChapter,
verseStart: verseStart, verseEnd: verseEnd,
wholeChapter: verseStart === null,
labelZh: book.zh + ' ' + chapter + (verseStart? ':' + verseStart + (verseEnd && verseEnd!== verseStart? '-' + (endChapter!== chapter? endChapter + ':': '') + verseEnd: ''): ''),
labelEn: book.en + ' ' + chapter + (verseStart? ':' + verseStart + (verseEnd && verseEnd!== verseStart? '-' + verseEnd: ''): '')
};
}

function paginateVerses(verses, perPage) {
perPage = Math.max(1, perPage || 1);
var pages = [];
for (var i = 0; i < verses.length; i += perPage) pages.push(verses.slice(i, i + perPage));
return pages;
}

var SECTION_RE = /^\s*[\[【]?\s*(副歌|主歌|橋段|桥段|前奏|尾聲|尾声|Chorus|Verse|Bridge|Pre-?Chorus|Intro|Outro|Refrain)\s*(\d*)\s*[\]】]?\s*[:：]?\s*$/i;
function isSectionLine(line) { return SECTION_RE.test(String(line || ''));}
function sectionName(line) {
var m = String(line).match(SECTION_RE);
return m? (m[1] + (m[2]? ' ' + m[2]: '')): '';
}

/* Lyrics: blank line or --- separates blocks; section markers label following block.
secondText: parallel lines for bilingual display (aligned by line index within whole text). */
function paginateLyrics(text, secondText, perPage) {
perPage = [2, 3, 4, 6].indexOf(perPage) >= 0? perPage: 4;
var lines = String(text || '').replace(/\r\n/g, '\n').split('\n');
var second = String(secondText || '').replace(/\r\n/g, '\n').split('\n');
var blocks = [], cur = null, pendingSection = '';
lines.forEach(function (raw, idx) {
var line = raw.trim();
if (line === '---' || line === '') { if (cur && cur.lines.length) { blocks.push(cur); cur = null;} return;}
if (isSectionLine(line)) {
if (cur && cur.lines.length) { blocks.push(cur); cur = null;}
pendingSection = sectionName(line);
return;
}
if (!cur) { cur = { section: pendingSection, lines: [], second: []}; pendingSection = '';}
cur.lines.push(line);
cur.second.push((second[idx] || '').trim());
});
if (cur && cur.lines.length) blocks.push(cur);
var slides = [];
blocks.forEach(function (block) {
for (var i = 0; i < block.lines.length; i += perPage) {
slides.push({
section: block.section,
lines: block.lines.slice(i, i + perPage),
second: block.second.slice(i, i + perPage)
});
}
});
return slides;
}

/* Import verse text: each line "約翰福音 3:16 經文..." or "JHN 3:16 text..." or "約3:16 經文" */
function parseVerseImport(text) {
var out = {}, count = 0, skipped = 0;
String(text || '').replace(/\r\n/g, '\n').split('\n').forEach(function (raw) {
var line = raw.trim();
if (!line) return;
var m = line.match(/^(.+?\d+\s*[:：]\s*\d+)\s+(.+)$/);
if (!m) { skipped++; return;}
var ref = parseReference(m[1]);
if (!ref ||!ref.verseStart) { skipped++; return;}
var key = ref.bookId + ' ' + ref.chapter;
if (!out[key]) out[key] = {};
out[key][ref.verseStart] = m[2].trim();
count++;
});
return { verses: out, count: count, skipped: skipped};
}

function stripSecrets(obj) {
if (Array.isArray(obj)) return obj.map(stripSecrets);
if (obj && typeof obj === 'object') {
var out = {};
Object.keys(obj).forEach(function (k) {
if (/^(apiKey|key|token|secret|password|clientId|accessToken|refreshToken|oauth.*)$/i.test(k)) return;
out[k] = stripSecrets(obj[k]);
});
return out;
}
return obj;
}

function compareVersion(a, b) {
var pa = String(a).split('.').map(Number), pb = String(b).split('.').map(Number);
for (var i = 0; i < 3; i++) {
if ((pa[i] || 0)!== (pb[i] || 0)) return (pa[i] || 0) > (pb[i] || 0)? 1: -1;
}
return 0;
}

function formatClock(totalSeconds) {
totalSeconds = Math.max(0, Math.round(totalSeconds));
var m = Math.floor(totalSeconds / 60), s = totalSeconds % 60;
return m + ':' + (s < 10? '0': '') + s;
}

function parseSongTxt(text, fallbackTitle) {
var songs = [], cur = null;
function start(title) {
cur = { title: title || fallbackTitle || '未命名', author: '', ccli: '', copyright: '', tags: '', key: '', bpm: '', chords: '', lines: [], second: [] };
songs.push(cur);
}
String(text || '').replace(/\r\n/g, '\n').split('\n').forEach(function (raw) {
var line = raw.replace(/\s+$/, '');
var m;
if ((m = line.match(/^#\s+(.+)$/))) { start(m[1].trim()); return; }
if (!cur) start(fallbackTitle);
if ((m = line.match(/^@(作者|author)\s*[:：]\s*(.*)$/i))) { cur.author = m[2].trim(); return; }
if ((m = line.match(/^@CCLI\s*[:：]\s*(.*)$/i))) { cur.ccli = m[1].trim(); return; }
if ((m = line.match(/^@(版權|版权|copyright)\s*[:：]\s*(.*)$/i))) { cur.copyright = m[2].trim(); return; }
if ((m = line.match(/^@(第二語言|第二语言|second)\s*[:：]\s*(.*)$/i))) { cur.second.push(m[2]); return; }
if ((m = line.match(/^@(標籤|标签|tags?)\s*[:：]\s*(.*)$/i))) { cur.tags = m[2].trim(); return; }
if ((m = line.match(/^@(調性|调性|key)\s*[:：]\s*(.*)$/i))) { cur.key = m[2].trim(); return; }
if ((m = line.match(/^@BPM\s*[:：]\s*(.*)$/i))) { cur.bpm = m[1].trim(); return; }
if ((m = line.match(/^@(和弦|chords?)\s*[:：]\s*(.*)$/i))) { cur.chords = m[2].trim(); return; }
cur.lines.push(line);
});
return songs.map(function (s) {
while (s.lines.length && !s.lines[0].trim()) s.lines.shift();
while (s.lines.length && !s.lines[s.lines.length - 1].trim()) s.lines.pop();
return { title: s.title, author: s.author, ccli: s.ccli, copyright: s.copyright,
tags: s.tags, key: s.key, bpm: s.bpm, chords: s.chords,
text: s.lines.join('\n'), secondText: s.second.join('\n') };
}).filter(function (s) { return s.text.trim() || s.title; });
}
function exportSongsTxt(songs) {
return (songs || []).map(function (s) {
var out = ['# ' + (s.title || '未命名')];
if (s.author) out.push('@作者: ' + s.author);
if (s.ccli) out.push('@CCLI: ' + s.ccli);
if (s.copyright) out.push('@版權: ' + s.copyright);
if (s.tags) out.push('@標籤: ' + s.tags);
if (s.key) out.push('@調性: ' + s.key);
if (s.bpm) out.push('@BPM: ' + s.bpm);
if (s.chords) out.push('@和弦: ' + s.chords);
out.push(s.text || '');
String(s.secondText || '').split('\n').forEach(function (l) { if (l.trim()) out.push('@第二語言: ' + l); });
return out.join('\n');
}).join('\n\n');
}
function exportServiceTxt(service) {
var out = ['# ' + ((service && service.name) || '聚會程序')];
((service && service.items) || []).forEach(function (item, i) {
out.push((i + 1) + '. ' + (item.title || item.type || ''));
if (item.note) out.push('   備註: ' + item.note);
if (item.chords) out.push('   和弦: ' + item.chords);
});
return out.join('\n');
}

var _uid = 0;
function uid(prefix) { _uid++; return (prefix || 'id') + '-' + Date.now().toString(36) + '-' + _uid; }
function makeElement(type, props) {
var base = { id: uid('el'), type: type, x: 10, y: 10, w: 80, h: 20, locked: false, hidden: false, opacity: 1 };
if (type === 'text') Object.assign(base, { text: '', fontSize: 6, bold: true, color: '#ffffff', align: 'center', lineHeight: 1.25, shadow: true, outline: false, autoFit: true, fontFamily: 'sans' });
if (type === 'image') Object.assign(base, { mediaId: '', src: '', fit: 'cover', radius: 2 });
if (type === 'shape') Object.assign(base, { shape: 'roundRect', fill: '#0f766e' });
return Object.assign(base, props || {});
}
var TEMPLATES = {
title: function () { return { bg: { kind: 'gradient', value: 'teal' }, elements: [
makeElement('text', { text: '主日崇拜', x: 10, y: 34, w: 80, h: 18, fontSize: 9 }),
makeElement('text', { text: '歡迎你', x: 20, y: 56, w: 60, h: 10, fontSize: 4.5, bold: false }) ] }; },
verse: function () { return { bg: { kind: 'gradient', value: 'night' }, elements: [
makeElement('text', { text: '經文內容', x: 8, y: 22, w: 84, h: 44, fontSize: 6.5 }),
makeElement('text', { text: '出處', x: 30, y: 76, w: 40, h: 8, fontSize: 3.5, bold: false }) ] }; },
lyrics: function () { return { bg: { kind: 'gradient', value: 'warm' }, elements: [
makeElement('text', { text: '歌詞第一行\n歌詞第二行', x: 8, y: 26, w: 84, h: 40, fontSize: 7 }) ] }; },
announce: function () { return { bg: { kind: 'color', value: '#164e63' }, elements: [
makeElement('text', { text: '宣佈', x: 10, y: 14, w: 80, h: 12, fontSize: 7 }),
makeElement('text', { text: '內容', x: 10, y: 34, w: 80, h: 36, fontSize: 5.5, bold: false }) ] }; },
lowerThird: function () { return { bg: { kind: 'gradient', value: 'night' }, elements: [
makeElement('shape', { shape: 'roundRect', x: 6, y: 70, w: 62, h: 20, fill: '#0f766e', opacity: 0.92 }),
makeElement('text', { text: '姓名', x: 9, y: 73, w: 56, h: 8, fontSize: 5, align: 'left' }),
makeElement('text', { text: '職銜／說明', x: 9, y: 82, w: 56, h: 6, fontSize: 3.2, bold: false, align: 'left' }) ] }; },
outline: function () { return { bg: { kind: 'color', value: '#1c1917' }, elements: [
makeElement('text', { text: '講道大綱', x: 8, y: 10, w: 84, h: 12, fontSize: 7, align: 'left' }),
makeElement('text', { text: '一、\n二、\n三、', x: 10, y: 30, w: 80, h: 52, fontSize: 5, bold: false, align: 'left', lineHeight: 1.6 }) ] }; },
image: function () { return { bg: { kind: 'color', value: '#000000' }, elements: [
makeElement('image', { x: 0, y: 0, w: 100, h: 100, fit: 'contain', radius: 0 }) ] }; },
blank: function () { return { bg: { kind: 'gradient', value: 'teal' }, elements: [] }; }
};
function makeSlide(template, props) {
var t = (TEMPLATES[template] || TEMPLATES.blank)();
return Object.assign({ id: uid('slide'), template: template || 'blank', note: '', transition: 'fade', autoAdvance: 0, chords: '' }, t, props || {});
}
function duplicateSlide(slide) {
var copy = JSON.parse(JSON.stringify(slide));
copy.id = uid('slide');
copy.elements.forEach(function (el) { el.id = uid('el'); });
return copy;
}
function moveItem(arr, from, to) {
var out = arr.slice();
if (from < 0 || from >= out.length || to < 0 || to >= out.length) return out;
var item = out.splice(from, 1)[0];
out.splice(to, 0, item);
return out;
}
function slidesFromVerses(verses, referenceLabel, translationLabel) {
return (verses || []).map(function (v) {
var slide = makeSlide('verse');
slide.elements[0].text = v.text;
slide.elements[1].text = referenceLabel + ' ' + v.n + (translationLabel ? ' · ' + translationLabel : '');
slide.note = referenceLabel + ':' + v.n;
return slide;
});
}
function slidesFromLyrics(lyricSlides, title, copyright) {
return (lyricSlides || []).map(function (ls) {
var slide = makeSlide('lyrics');
var text = ls.lines.join('\n');
if (ls.second && ls.second.some(function (x) { return x; })) {
text = ls.lines.map(function (l, i) { return ls.second[i] ? l + '\n' + ls.second[i] : l; }).join('\n');
}
slide.elements[0].text = text;
if (copyright) slide.elements.push(makeElement('text', { text: copyright, x: 20, y: 90, w: 60, h: 6, fontSize: 2.4, bold: false }));
slide.note = (title || '') + (ls.section ? ' [' + ls.section + ']' : '');
return slide;
});
}
function slideDeckToTxt(deck) {
return ((deck && deck.slides) || []).map(function (slide, i) {
var texts = slide.elements.filter(function (e) { return e.type === 'text' && e.text; }).map(function (e) { return e.text; });
return '--- Slide ' + (i + 1) + ' ---\n' + texts.join('\n');
}).join('\n\n');
}
function makeHistory(limit) {
var past = [], future = [], present = null;
return {
init: function (state) { present = JSON.stringify(state); past = []; future = []; },
push: function (state) {
if (present !== null && present !== JSON.stringify(state)) { past.push(present); if (past.length > (limit || 50)) past.shift(); }
present = JSON.stringify(state); future = [];
},
undo: function () { if (!past.length) return null; future.push(present); present = past.pop(); return JSON.parse(present); },
redo: function () { if (!future.length) return null; past.push(present); present = future.pop(); return JSON.parse(present); },
canUndo: function () { return past.length > 0; },
canRedo: function () { return future.length > 0; }
};
}

function mediaKind(name, mime) {
var ext = String(name || '').toLowerCase().split('.').pop();
mime = String(mime || '').toLowerCase();
if (/^(mp4|mov|webm|m4v)$/.test(ext) || mime.indexOf('video/') === 0) return 'video';
if (/^(jpg|jpeg|png|webp|gif|svg|heic|heif|bmp)$/.test(ext) || mime.indexOf('image/') === 0) return 'image';
if (ext === 'pdf' || mime === 'application/pdf') return 'pdf';
if (ext === 'pptx') return 'pptx';
if (ext === 'key') return 'keynote';
if (ext === 'ppt') return 'ppt-old';
if (/^(mp3|m4a|aac|wav|ogg)$/.test(ext) || mime.indexOf('audio/') === 0) return 'audio';
if (ext === 'txt' || mime === 'text/plain') return 'txt';
if (/^(srt|vtt)$/.test(ext)) return 'subtitle';
if (ext === 'xml') return 'song-xml';
if (ext === 'pro' || ext === 'pro6') return 'propresenter';
if (ext === 'ewsx') return 'ewsx';
if (ext === 'oszl' || ext === 'osj') return 'openlp-service';
if (ext === 'db' || ext === 'sqlite' || ext === 'sqlite3') return 'song-database';
return 'unknown';
}
function parseTimecode(tc) {
var m = String(tc).trim().replace(',', '.').match(/(?:(\d+):)?(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?/);
if (!m) return 0;
return (parseInt(m[1] || 0, 10) * 3600) + (parseInt(m[2], 10) * 60) + parseInt(m[3], 10) + (parseInt(m[4] || 0, 10) / 1000);
}
function parseSubtitles(text) {
var cues = [];
String(text || '').replace(/\r\n/g, '\n').split(/\n\s*\n/).forEach(function (block) {
var lines = block.split('\n').filter(function (l) { return l.trim() && !/^WEBVTT/i.test(l.trim()); });
var timeLine = lines.filter(function (l) { return l.indexOf('-->') >= 0; })[0];
if (!timeLine) return;
var parts = timeLine.split('-->');
var textLines = lines.filter(function (l) { return l !== timeLine && !/^\d+$/.test(l.trim()); });
cues.push({ start: parseTimecode(parts[0]), end: parseTimecode(parts[1]), text: textLines.join('\n').replace(/<[^>]+>/g, '') });
});
return cues.sort(function (a, b) { return a.start - b.start; });
}
function subtitleAt(cues, time) {
for (var i = 0; i < (cues || []).length; i++) if (time >= cues[i].start && time <= cues[i].end) return cues[i].text;
return '';
}
function parsePageRange(input, total) {
var out = {};
String(input || '').split(/[,，]/).forEach(function (part) {
part = part.trim();
var m = part.match(/^(\d+)\s*-\s*(\d+)$/);
if (m) { for (var i = +m[1]; i <= +m[2]; i++) if (i >= 1 && i <= total) out[i] = true; }
else if (/^\d+$/.test(part)) { var n = +part; if (n >= 1 && n <= total) out[n] = true; }
});
return Object.keys(out).map(Number).sort(function (a, b) { return a - b; });
}
function clampTrim(start, end, duration) {
start = Math.max(0, Math.min(start || 0, duration || 0));
end = (!end || end > duration) ? (duration || 0) : end;
if (end <= start) end = duration || start;
return { start: start, end: end };
}

function parseCsvRows(text) {
var rows = [], row = [], field = '', inQuotes = false;
var s = String(text || '').replace(/^\uFEFF/, '');
for (var i = 0; i < s.length; i++) {
var c = s[i];
if (inQuotes) {
if (c === '"') {
if (s[i + 1] === '"') { field += '"'; i++; }
else inQuotes = false;
} else field += c;
} else if (c === '"') inQuotes = true;
else if (c === ',') { row.push(field); field = ''; }
else if (c === '\n') { row.push(field); rows.push(row); row = []; field = ''; }
else if (c !== '\r') field += c;
}
if (field !== '' || row.length) { row.push(field); rows.push(row); }
return rows.filter(function (r) { return r.some(function (c) { return c.trim(); }); });
}
function isPlaceholder(s) { return /[（(].*[）)]/.test(String(s || '')) && String(s).length < 40; }
function makeEntry(refText, translation, bodyLines, extra) {
extra = extra || {};
var ref = parseReference(refText);
var verses = [];
var plain = [];
(bodyLines || []).forEach(function (line) {
var m = String(line).match(/^\s*(\d{1,3})[\s.、:：]\s*(.+)$/);
if (m && ref) verses.push({ n: parseInt(m[1], 10), text: m[2].trim() });
else if (String(line).trim()) plain.push(String(line).trim());
});
if (!verses.length && plain.length && ref && ref.verseStart && ref.verseStart === ref.verseEnd) {
verses = [{ n: ref.verseStart, text: plain.join('\n') }];
}
return {
ref: ref, refText: String(refText || '').trim(),
refLabel: ref ? ref.labelZh : String(refText || '').trim(),
translation: (translation || '').trim(),
text: verses.length ? verses.map(function (v) { return v.text; }).join('\n') : plain.join('\n'),
verses: verses, note: extra.note || '', tags: extra.tags || '', purpose: extra.purpose || ''
};
}
function parseVerseTemplates(text) {
var raw = String(text || '').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
var entries = [], errors = [], meta = {};
var trimmed = raw.trim();
if (!trimmed) return { entries: entries, errors: [{ group: 0, reason: 'empty' }], meta: meta, format: 'empty' };
var firstLine = trimmed.split('\n')[0];
/* CSV */
if (/出[處处]/.test(firstLine) && firstLine.indexOf(',') >= 0 && /譯本|译本/.test(firstLine)) {
var rows = parseCsvRows(raw);
rows.slice(1).forEach(function (row, i) {
var refText = (row[0] || '').trim();
if (!refText || isPlaceholder(refText)) return;
var entry = makeEntry(refText, row[1] || '', [row[2] || ''], { note: (row[3] || '').trim(), tags: (row[4] || '').trim() });
if (!entry.ref) errors.push({ group: i + 2, reason: 'bad-reference', detail: refText });
else if (!entry.text) errors.push({ group: i + 2, reason: 'missing-text', detail: refText });
else entries.push(entry);
});
return { entries: entries, errors: errors, meta: meta, format: 'csv' };
}
/* Sermon list */
if (/(^|\n)\s*(標題|标题|講員|讲员|出[處处])\s*[:：]/.test(raw) && raw.indexOf('#') < 0) {
var groups = raw.split(/^\s*---\s*$/m);
groups.forEach(function (group, gi) {
var fields = {};
var currentKey = null;
group.split('\n').forEach(function (line) {
var m = line.match(/^\s*(標題|标题|講員|讲员|日期|譯本|译本|出[處处]|用途|內容|内容|備註|备注|標籤|标签)\s*[:：]\s*(.*)$/);
if (m) { currentKey = m[1]; fields[currentKey] = m[2].trim(); }
else if (currentKey && line.trim()) fields[currentKey] += '\n' + line.trim();
});
if (gi === 0 && !fields['出處'] && !fields['出处']) {
meta = { title: fields['標題'] || fields['标题'] || '', speaker: fields['講員'] || fields['讲员'] || '',
date: fields['日期'] || '', translation: fields['譯本'] || fields['译本'] || '' };
return;
}
var refText = fields['出處'] || fields['出处'] || '';
if (!refText || isPlaceholder(refText)) return;
var body = fields['內容'] || fields['内容'] || '';
if (isPlaceholder(body)) body = '';
var entry = makeEntry(refText, fields['譯本'] || fields['译本'] || meta.translation || '',
body ? body.split('\n') : [],
{ note: fields['備註'] || fields['备注'] || '', tags: fields['標籤'] || fields['标签'] || '', purpose: fields['用途'] || '' });
if (!entry.ref) errors.push({ group: gi, reason: 'bad-reference', detail: refText });
else entries.push(entry); /* missing text allowed: app fills from built-in or marks 待補 */
});
return { entries: entries, errors: errors, meta: meta, format: 'sermon' };
}
/* Quick paste / verse-by-verse: # ref | translation ... --- */
var groups2 = raw.split(/^\s*---\s*$/m);
groups2.forEach(function (group, gi) {
var lines = group.split('\n');
var headerIdx = -1;
for (var i = 0; i < lines.length; i++) {
if (/^\s*#\s+/.test(lines[i])) { headerIdx = i; break; }
}
if (headerIdx < 0) {
if (group.trim() && gi > 0) errors.push({ group: gi + 1, reason: 'missing-header', detail: group.trim().split('\n')[0].slice(0, 40) });
return;
}
var header = lines[headerIdx].replace(/^\s*#\s+/, '').trim();
var parts = header.split('|');
var refText = (parts[0] || '').trim();
var translation = (parts[1] || '').trim();
if (!refText || isPlaceholder(refText)) return;
var body = lines.slice(headerIdx + 1).filter(function (l) { return l.trim(); });
var entry = makeEntry(refText, translation, body, {});
if (!entry.ref) errors.push({ group: gi + 1, reason: 'bad-reference', detail: refText });
else if (!entry.text) errors.push({ group: gi + 1, reason: 'missing-text', detail: refText });
else entries.push(entry);
});
return { entries: entries, errors: errors, meta: meta, format: 'quick' };
}
function findDuplicates(entries, existingLabels) {
var seen = {}, dups = [];
(existingLabels || []).forEach(function (l) { seen[l] = true; });
(entries || []).forEach(function (e) {
var key = e.refLabel + '|' + (e.translation || '');
if (seen[key] || seen[e.refLabel]) dups.push(e.refLabel);
seen[key] = true;
});
return dups;
}
function detectReferenceInText(text) {
var s = String(text || '');
var m = s.match(/([一-鿿]{1,8}\s*\d+\s*[:：]\s*\d+(?:\s*-\s*\d+)?)/);
if (m) {
for (var i = 0; i < m[1].length; i++) {
var cand = m[1].slice(i);
var parsed = parseReference(cand);
if (parsed) return parsed;
}
}
m = s.match(/\b([A-Za-z]{2,}\s+\d+:\d+(?:-\d+)?)\b/);
if (m && parseReference(m[1])) return parseReference(m[1]);
return null;
}

function aspectRatio(aspect, viewW, viewH) {
if (aspect === '4:3') return 4 / 3;
if (aspect === '16:10') return 16 / 10;
if (aspect === 'follow') return viewW / viewH;
return 16 / 9;
}
function outputRect(viewW, viewH, aspect, fill) {
var ratio = aspectRatio(aspect, viewW, viewH);
var viewRatio = viewW / viewH;
var w, h;
if (fill === 'cover') {
if (viewRatio > ratio) { w = viewW; h = viewW / ratio; }
else { h = viewH; w = viewH * ratio; }
} else {
if (viewRatio > ratio) { h = viewH; w = viewH * ratio; }
else { w = viewW; h = viewW / ratio; }
}
return { w: Math.round(w), h: Math.round(h), x: Math.round((viewW - w) / 2), y: Math.round((viewH - h) / 2), ratio: ratio };
}
function safeScale(marginPercent) {
var m = Math.max(0, Math.min(8, marginPercent || 0));
return 1 - (m * 2) / 100;
}

function xmlUnescape(s) {
return String(s || '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
.replace(/&apos;/g, "'").replace(/&#(\d+);/g, function (m, n) { return String.fromCharCode(+n); })
.replace(/&amp;/g, '&');
}
function parseRels(xml) {
var rels = {}, m, re = /<Relationship\b[^>]*>/g;
while ((m = re.exec(String(xml || '')))) {
var tag = m[0];
var id = (tag.match(/\bId="([^"]+)"/) || [])[1];
var target = (tag.match(/\bTarget="([^"]+)"/) || [])[1];
var type = (tag.match(/\bType="([^"]+)"/) || [])[1] || '';
if (id && target) rels[id] = { target: xmlUnescape(target), type: type };
}
return rels;
}
function resolvePart(baseDir, target) {
if (!target) return '';
if (target.charAt(0) === '/') return target.slice(1);
var parts = (baseDir ? baseDir.split('/') : []).concat(target.split('/'));
var out = [];
parts.forEach(function (p) {
if (p === '..') out.pop();
else if (p && p !== '.') out.push(p);
});
return out.join('/');
}
function parsePptxPresentation(xml, rels) {
xml = String(xml || '');
var sz = xml.match(/<p:sldSz[^>]*\bcx="(\d+)"[^>]*\bcy="(\d+)"/) ||
xml.match(/<p:sldSz[^>]*\bcy="(\d+)"[^>]*\bcx="(\d+)"/);
var width = 12192000, height = 6858000;
if (sz) {
if (xml.indexOf('cx="' + sz[1] + '"') < xml.indexOf('cy="' + sz[2] + '"')) { width = +sz[1]; height = +sz[2]; }
else { height = +sz[1]; width = +sz[2]; }
}
var slides = [], m, re = /<p:sldId\b[^>]*>/g;
while ((m = re.exec(xml))) {
var rid = (m[0].match(/r:id="([^"]+)"/) || [])[1];
if (rid && rels[rid]) slides.push(resolvePart('ppt', rels[rid].target));
}
return { width: width, height: height, slides: slides };
}
function pptxXfrm(block, slideW, slideH, fallback) {
var off = block.match(/<a:off[^>]*\bx="(-?\d+)"[^>]*\by="(-?\d+)"/);
var ext = block.match(/<a:ext[^>]*\bcx="(\d+)"[^>]*\bcy="(\d+)"/);
if (!off || !ext) return fallback;
return {
x: Math.max(0, Math.min(100, +off[1] / slideW * 100)),
y: Math.max(0, Math.min(100, +off[2] / slideH * 100)),
w: Math.max(2, Math.min(100, +ext[1] / slideW * 100)),
h: Math.max(2, Math.min(100, +ext[2] / slideH * 100))
};
}
function parsePptxSlide(xml, rels, slideW, slideH) {
xml = String(xml || ''); rels = rels || {};
slideW = slideW || 12192000; slideH = slideH || 6858000;
var warnings = [];
if (/<p:timing[\s>]/.test(xml)) warnings.push('animation');
if (/<a:tbl[\s>]/.test(xml)) warnings.push('table');
if (/charts\/chart|graphicFrame[^>]*>[\s\S]{0,400}chart/.test(xml)) warnings.push('chart');
if (/diagrams\/|dgm:/.test(xml)) warnings.push('smartart');
if (/<p:grpSp[\s>]/.test(xml)) warnings.push('group');
Object.keys(rels).forEach(function (id) {
if (/\/media\//.test(rels[id].target) && !/\.(png|jpe?g|gif|bmp|svg|webp)$/i.test(rels[id].target)) warnings.push('media');
});
var bg = { kind: 'color', value: '#ffffff' };
var bgm = xml.match(/<p:bg>[\s\S]*?<a:srgbClr val="([0-9A-Fa-f]{6})"/);
if (bgm) bg = { kind: 'color', value: '#' + bgm[1] };
var elements = [];
var re = /<p:sp>[\s\S]*?<\/p:sp>|<p:pic>[\s\S]*?<\/p:pic>/g, m;
while ((m = re.exec(xml))) {
var block = m[0];
if (block.indexOf('<p:pic>') === 0) {
var embed = (block.match(/r:embed="([^"]+)"/) || [])[1];
var rel = embed && rels[embed];
if (!rel) { warnings.push('image-missing'); continue; }
var ipos = pptxXfrm(block, slideW, slideH, { x: 10, y: 10, w: 80, h: 80 });
elements.push(Object.assign({ type: 'image', mediaPath: resolvePart('ppt/slides', rel.target), fit: 'contain', radius: 0 }, ipos));
continue;
}
var ph = (block.match(/<p:ph[^>]*\btype="([^"]+)"/) || [])[1] || '';
var isTitle = ph === 'title' || ph === 'ctrTitle';
var paras = [], pm, pre = /<a:p>[\s\S]*?<\/a:p>/g;
var firstStyle = null;
while ((pm = pre.exec(block))) {
var p = pm[0];
var algn = (p.match(/<a:pPr[^>]*\balgn="([^"]+)"/) || [])[1] || '';
var runs = [], rm, rre = /<a:r>([\s\S]*?)<\/a:r>|<a:fld[^>]*>([\s\S]*?)<\/a:fld>/g;
while ((rm = rre.exec(p))) {
var run = rm[1] || rm[2] || '';
var text = xmlUnescape((run.match(/<a:t>([\s\S]*?)<\/a:t>/) || [])[1] || '');
if (!text) continue;
runs.push(text);
if (!firstStyle) {
var rPr = (run.match(/<a:rPr\b([^>]*)>/) || [])[1] || '';
var szm = rPr.match(/\bsz="(\d+)"/);
var clr = (run.match(/<a:solidFill>[\s\S]*?<a:srgbClr val="([0-9A-Fa-f]{6})"/) || [])[1];
firstStyle = {
sizePt: szm ? +szm[1] / 100 : null,
bold: /\bb="1"/.test(rPr),
color: clr ? '#' + clr : null,
align: algn === 'ctr' ? 'center' : algn === 'r' ? 'right' : 'left'
};
}
}
if (runs.length) paras.push(runs.join(''));
}
if (!paras.length) continue;
var pos = pptxXfrm(block, slideW, slideH,
isTitle ? { x: 8, y: 8, w: 84, h: 16 } : { x: 8, y: 28, w: 84, h: 60 });
var sizePt = (firstStyle && firstStyle.sizePt) || (isTitle ? 40 : 24);
var fontSize = Math.max(2, Math.min(16, sizePt / (slideH / 914400 * 72) * 100));
elements.push(Object.assign({
type: 'text', text: paras.join('\n'), fontSize: Math.round(fontSize * 10) / 10,
bold: firstStyle ? (firstStyle.bold || isTitle) : isTitle,
color: (firstStyle && firstStyle.color) || '#14201d',
align: (firstStyle && firstStyle.align) || (isTitle ? 'center' : 'left'),
lineHeight: 1.25, shadow: false, outline: false, autoFit: true, fontFamily: 'sans'
}, pos));
}
return { bg: bg, elements: elements, warnings: warnings.filter(function (w, i) { return warnings.indexOf(w) === i; }) };
}
function parsePptxNotes(xml) {
var texts = [], m, re = /<a:t>([\s\S]*?)<\/a:t>/g;
while ((m = re.exec(String(xml || '')))) {
var t = xmlUnescape(m[1]).trim();
if (t && !/^\d+$/.test(t)) texts.push(t);
}
return texts.join('\n');
}
function keynoteClassify(names) {
var list = (names || []).map(function (n) { return String(n); });
var pdf = list.filter(function (n) { return /(^|\/)QuickLook\/Preview\.pdf$/i.test(n); })[0];
if (pdf) return { type: 'preview-pdf', path: pdf };
var jpg = list.filter(function (n) { return /(^|\/)QuickLook\/Preview\.jpe?g$/i.test(n); })[0];
if (jpg) return { type: 'cover-only', path: jpg };
var anyPdf = list.filter(function (n) { return /\.pdf$/i.test(n); })[0];
if (anyPdf) return { type: 'preview-pdf', path: anyPdf };
return { type: 'none', path: '' };
}
function parseCanvaUrl(input) {
if (!input || typeof input !== 'string') return null;
var u;
try { u = new URL(input.trim()); } catch (e) { return null; }
if (u.protocol !== 'https:' || u.hostname !== 'www.canva.com' || u.username || u.password || u.port) return null;
var m = u.pathname.match(/^\/design\/([A-Za-z0-9_-]{6,})(?:\/([A-Za-z0-9_-]+))?\/(view|edit|watch)\/?$/);
if (!m) return null;
var embed = 'https://www.canva.com/design/' + m[1] + (m[2] ? '/' + m[2] : '') + '/view?embed';
return { id: m[1], token: m[2] || '', mode: m[3], embedUrl: embed };
}
/* ---------- usage history + auto snapshots (v1.1.0) ---------- */
function historyKey(entry) {
if (!entry) return '';
if (entry.key) return String(entry.key);
return [entry.type || '', entry.title || '', entry.ref || '', entry.canvaUrl || '', entry.mediaId || ''].join('|');
}
function addHistory(list, entry, cap) {
cap = cap || 30;
var key = historyKey(entry);
var out = (list || []).filter(function (e) { return historyKey(e) !== key; });
out.unshift(entry);
return out.slice(0, cap);
}
function removeHistory(list, id) {
return (list || []).filter(function (e) { return e.id !== id; });
}
/* Strip bulky inline data (e.g. data: image URLs) before storing a deck in
history/snapshots; media files stay in IndexedDB, only references are kept. */
function sanitizeForStorage(value) {
if (Array.isArray(value)) return value.map(sanitizeForStorage);
if (value && typeof value === 'object') {
var out = {};
Object.keys(value).forEach(function (k) {
var v = value[k];
if (typeof v === 'string' && v.indexOf('data:') === 0 && v.length > 2048) return;
out[k] = sanitizeForStorage(v);
});
return out;
}
return value;
}
function snapshotSignature(data) {
try { return JSON.stringify(data); } catch (e) { return ''; }
}
function pushSnapshot(list, snap, cap) {
cap = cap || 10;
var sig = snapshotSignature(snap && snap.data);
var out = (list || []).filter(function (s) { return snapshotSignature(s.data) !== sig; });
out.unshift(snap);
return out.slice(0, cap);
}
/* Restore snapshot `id`: current data is first pushed as a backup snapshot
(so nothing is lost), then the chosen snapshot's data is returned. */
function restoreSnapshot(list, id, currentData, makeBackup) {
var target = (list || []).filter(function (s) { return s.id === id; })[0];
if (!target) return null;
var next = list.slice();
if (currentData && snapshotSignature(currentData) !== snapshotSignature(target.data)) {
next = pushSnapshot(next, makeBackup(currentData), 10);
}
return { data: JSON.parse(JSON.stringify(target.data)), list: next, restored: target };
}

/* ---------- v1.2.0: bible full text / song library / chords / CCLI / carousel ---------- */
/* chapters: array per chapter of verse strings (index 0 = verse 1).
ref: parseReference result. Returns [{n, chapter, text}], empty verses skipped
but original verse numbers preserved. */
function versesFromBook(chapters, ref) {
var out = [];
if (!chapters || !ref) return out;
for (var ch = ref.chapter; ch <= ref.endChapter; ch++) {
var data = chapters[ch - 1] || [];
for (var i = 0; i < data.length; i++) {
var n = i + 1;
var include = ref.wholeChapter ||
(ch === ref.chapter && ch === ref.endChapter && n >= ref.verseStart && n <= ref.verseEnd) ||
(ch === ref.chapter && ch !== ref.endChapter && n >= ref.verseStart) ||
(ch === ref.endChapter && ch !== ref.chapter && n <= ref.verseEnd) ||
(ch > ref.chapter && ch < ref.endChapter);
if (include && data[i] && String(data[i]).trim()) out.push({ n: n, chapter: ch, text: data[i] });
}
}
return out;
}
function parseTags(tags) {
if (Array.isArray(tags)) return tags.map(function (x) { return String(x).trim(); }).filter(Boolean);
return String(tags || '').split(/[,，、;；]/).map(function (x) { return x.trim(); }).filter(Boolean);
}
function songMatches(song, query, tag, key) {
song = song || {};
var q = String(query || '').trim().toLowerCase();
if (q) {
var hay = [song.title, song.author, song.text, song.tags, song.key, song.ccli].join(' ').toLowerCase();
if (hay.indexOf(q) < 0) return false;
}
if (tag && parseTags(song.tags).indexOf(tag) < 0) return false;
if (key && String(song.key || '').trim().toLowerCase() !== String(key).trim().toLowerCase()) return false;
return true;
}
var NOTE_SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
var NOTE_FLAT = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
var NOTE_INDEX = { C: 0, 'B#': 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, Fb: 4, 'E#': 5, F: 5,
'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11, Cb: 11 };
var CHORD_RE = /^([A-G](?:#|b)?)(m(?!aj)|maj|min|dim|aug|sus[24]?|add\d+|\d+|M)?([0-9]*(?:sus[24]?|add\d+)?(?:[#b]\d+)?)?(\/([A-G](?:#|b)?))?$/;
function transposeNote(note, semitones, preferFlat) {
var idx = NOTE_INDEX[note];
if (idx === undefined) return note;
var next = ((idx + semitones) % 12 + 12) % 12;
var flat = preferFlat !== undefined ? preferFlat : /b/.test(note);
return (flat ? NOTE_FLAT : NOTE_SHARP)[next];
}
function transposeChord(chord, semitones, preferFlat) {
var c = String(chord || '').trim();
var m = c.match(CHORD_RE);
if (!m || NOTE_INDEX[m[1]] === undefined) return c;
var flat = preferFlat !== undefined ? preferFlat : /b/.test(m[1]);
var out = transposeNote(m[1], semitones, flat) + (m[2] || '') + (m[3] || '');
if (m[5]) out += '/' + transposeNote(m[5], semitones, flat);
return out;
}
/* Bracketed inline chords [C] in lyrics, or a plain chord line "G C D Em".
Lyrics without brackets are never touched word-by-word. */
function transposeChords(text, semitones, preferFlat) {
var s = String(text || '');
if (s.indexOf('[') >= 0) {
return s.replace(/\[([^\]]+)\]/g, function (whole, inner) {
var parts = inner.trim().split(/\s+/);
if (!parts.every(function (p) { return CHORD_RE.test(p); })) return whole;
return '[' + parts.map(function (p) { return transposeChord(p, semitones, preferFlat); }).join(' ') + ']';
});
}
return s.split(/(\s+)/).map(function (tok) {
return CHORD_RE.test(tok) ? transposeChord(tok, semitones, preferFlat) : tok;
}).join('');
}
function extractChords(text) {
var out = [];
String(text || '').replace(/\[([^\]]+)\]/g, function (whole, inner) {
inner.trim().split(/\s+/).forEach(function (p) { if (CHORD_RE.test(p) && out.indexOf(p) < 0) out.push(p); });
return whole;
});
return out;
}
/* Capo: to sound in `key` with capo on fret n, play in capoKey(key, n). */
function capoKey(key, capoFret) {
var k = String(key || '').trim();
if (!k) return '';
var m = k.match(/^([A-G](?:#|b)?)(m)?$/);
if (!m) return transposeChord(k, -(capoFret || 0));
return transposeNote(m[1], -(capoFret || 0)) + (m[2] || '');
}
function soundingKey(playKey, capoFret) { return capoKey(playKey, -(capoFret || 0)); }
function transposeKey(key, semitones) { return capoKey(key, -(semitones || 0)); }
/* First slide index of each named section in a lyric deck's slides. */
function sectionFirstPages(slides) {
var seen = {}, out = [];
(slides || []).forEach(function (s, i) {
var name = s.section || ((s.note || '').match(/\[(.+)\]/) || [])[1] || '';
if (name && !(name in seen)) { seen[name] = i; out.push({ section: name, page: i }); }
});
return out;
}
function copyrightLine(song) {
song = song || {};
var parts = [];
if (song.copyright) parts.push(song.copyright);
if (song.author) parts.push(song.author);
if (song.ccli) parts.push('CCLI ' + song.ccli);
return parts.join(' · ');
}
/* CCLI usage log: one entry per song per day (dedupe by date + title). */
function addCcliLog(list, entry) {
var out = (list || []).slice();
if (!entry || !entry.title || !entry.date) return out;
var exists = out.some(function (e) {
return e.date === entry.date && String(e.title).trim().toLowerCase() === String(entry.title).trim().toLowerCase();
});
if (!exists) out.push({ date: entry.date, title: entry.title, author: entry.author || '', ccli: entry.ccli || '' });
return out;
}
function csvCell(v) {
var s = String(v == null ? '' : v);
return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}
function ccliCsv(list) {
var rows = [['日期', '歌名', '作者', 'CCLI編號']];
(list || []).slice().sort(function (a, b) { return String(a.date).localeCompare(String(b.date)); })
.forEach(function (e) { rows.push([e.date, e.title, e.author || '', e.ccli || '']); });
return '﻿' + rows.map(function (r) { return r.map(csvCell).join(','); }).join('\r\n') + '\r\n';
}
/* Countdown to a clock time "HH:MM" (next occurrence; past time = tomorrow). */
function countdownTarget(timeStr, now) {
var m = String(timeStr || '').match(/^(\d{1,2}):(\d{2})$/);
if (!m) return 0;
var base = now ? new Date(now.getTime()) : new Date();
var target = new Date(base.getFullYear(), base.getMonth(), base.getDate(), +m[1], +m[2], 0, 0);
if (target.getTime() <= base.getTime()) target.setDate(target.getDate() + 1);
return target.getTime();
}
function nextCarouselIndex(idx, total, loop) {
if (!total || total < 1) return 0;
if (idx + 1 < total) return idx + 1;
return loop ? 0 : total - 1;
}
function formatHMS(totalSeconds) {
totalSeconds = Math.max(0, Math.round(totalSeconds));
var h = Math.floor(totalSeconds / 3600), m = Math.floor(totalSeconds % 3600 / 60), s = totalSeconds % 60;
var pad = function (n) { return (n < 10 ? '0' : '') + n; };
return h > 0 ? h + ':' + pad(m) + ':' + pad(s) : m + ':' + pad(s);
}


/* ================= v1.3.0: remote pairing, lower third, stage layout,
   platform song import, macros, annotation model (pure functions) ================= */

/* ---- UTF-8 + base64url (no Buffer / btoa dependency, Node + browser) ---- */
function utf8Bytes(str) {
var bytes = [], s = String(str == null ? '' : str);
for (var i = 0; i < s.length; i++) {
var c = s.charCodeAt(i);
if (c < 0x80) bytes.push(c);
else if (c < 0x800) { bytes.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f)); }
else if (c >= 0xd800 && c <= 0xdbff && i + 1 < s.length) {
var cp = 0x10000 + ((c - 0xd800) << 10) + (s.charCodeAt(++i) - 0xdc00);
bytes.push(0xf0 | (cp >> 18), 0x80 | ((cp >> 12) & 0x3f), 0x80 | ((cp >> 6) & 0x3f), 0x80 | (cp & 0x3f));
} else bytes.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
}
return bytes;
}
function bytesToUtf8(bytes) {
var out = '', i = 0;
while (i < bytes.length) {
var b = bytes[i];
if (b < 0x80) { out += String.fromCharCode(b); i++; }
else if ((b & 0xe0) === 0xc0 && i + 1 < bytes.length) {
out += String.fromCharCode(((b & 0x1f) << 6) | (bytes[i + 1] & 0x3f)); i += 2;
} else if ((b & 0xf0) === 0xe0 && i + 2 < bytes.length) {
out += String.fromCharCode(((b & 0x0f) << 12) | ((bytes[i + 1] & 0x3f) << 6) | (bytes[i + 2] & 0x3f)); i += 3;
} else if ((b & 0xf8) === 0xf0 && i + 3 < bytes.length) {
var cp = ((b & 0x07) << 18) | ((bytes[i + 1] & 0x3f) << 12) | ((bytes[i + 2] & 0x3f) << 6) | (bytes[i + 3] & 0x3f);
cp -= 0x10000;
out += String.fromCharCode(0xd800 + (cp >> 10), 0xdc00 + (cp & 0x3ff)); i += 4;
} else { out += '�'; i++; }
}
return out;
}
var B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
function b64urlEncode(str) {
var bytes = utf8Bytes(str), out = '';
for (var i = 0; i < bytes.length; i += 3) {
var a = bytes[i], b = bytes[i + 1], c = bytes[i + 2];
out += B64[a >> 2] + B64[((a & 3) << 4) | ((b || 0) >> 4)];
if (b !== undefined) out += B64[((b & 15) << 2) | ((c || 0) >> 6)];
if (c !== undefined) out += B64[c & 63];
}
return out;
}
function b64urlDecode(str) {
var s = String(str || '').replace(/[^A-Za-z0-9\-_]/g, ''), bytes = [], acc = 0, bits = 0;
for (var i = 0; i < s.length; i++) {
var v = B64.indexOf(s[i]);
if (v < 0) continue;
acc = (acc << 6) | v; bits += 6;
if (bits >= 8) { bits -= 8; bytes.push((acc >> bits) & 0xff); }
}
return bytesToUtf8(bytes);
}

/* ---- WebRTC pairing code: compact SDP (host candidates only, no server).
   The code carries only ICE ufrag/pwd, DTLS fingerprint and LAN candidates —
   no account, no personal data. It is useless after the session ends. ---- */
function hexToB64url(hex) {
var bytes = [];
for (var i = 0; i + 1 < hex.length; i += 2) bytes.push(parseInt(hex.substr(i, 2), 16));
var out = '';
for (var j = 0; j < bytes.length; j += 3) {
var a = bytes[j], b = bytes[j + 1], c = bytes[j + 2];
out += B64[a >> 2] + B64[((a & 3) << 4) | ((b || 0) >> 4)];
if (b !== undefined) out += B64[((b & 15) << 2) | ((c || 0) >> 6)];
if (c !== undefined) out += B64[c & 63];
}
return out;
}
function b64urlToHex(str) {
var acc = 0, bits = 0, out = '';
String(str || '').split('').forEach(function (ch) {
var v = B64.indexOf(ch);
if (v < 0) return;
acc = (acc << 6) | v; bits += 6;
if (bits >= 8) { bits -= 8; var byte = (acc >> bits) & 0xff; out += (byte < 16 ? '0' : '') + byte.toString(16); }
});
return out;
}
/* Compact form is a positional array to keep the QR code small:
   [type, ufrag, pwd, fingerprint(b64), setup, mid, ["addr|port|type|proto", ...]] */
function compactSdp(sdp, type) {
var lines = String(sdp || '').split(/\r?\n/);
var out = [type === 'answer' ? 'a' : 'o', '', '', '', '', '0', []];
lines.forEach(function (line) {
var m;
if ((m = line.match(/^a=ice-ufrag:(.+)$/))) out[1] = m[1].trim();
else if ((m = line.match(/^a=ice-pwd:(.+)$/))) out[2] = m[1].trim();
else if ((m = line.match(/^a=fingerprint:sha-256\s+([0-9A-Fa-f:]+)$/))) out[3] = hexToB64url(m[1].replace(/:/g, '').toLowerCase());
else if ((m = line.match(/^a=setup:(\w+)$/))) out[4] = m[1];
else if ((m = line.match(/^a=mid:(.+)$/))) out[5] = m[1].trim();
else if (line.indexOf('a=candidate:') === 0) {
var tok = line.slice(2).trim().split(/\s+/);
if (tok.length >= 8 && tok[6] === 'typ') out[6].push([tok[4], tok[5], tok[7], tok[2]].join('|'));
}
});
out[6].sort(function (a, b) {
var rank = function (x) { return /\|host\|/.test(x) ? 0 : /\|srflx\|/.test(x) ? 1 : 2; };
return rank(a) - rank(b);
});
out[6] = out[6].slice(0, 6);
return out;
}
function expandSdp(compact) {
if (compact && !Array.isArray(compact) && compact.u) {
compact = [compact.t, compact.u, compact.p, hexToB64url(compact.f || ''), compact.s, compact.m,
(compact.c || []).map(function (cand) {
var tok = String(cand).split(/\s+/);
return [tok[4], tok[5], tok[7], tok[2]].join('|');
})];
}
if (!Array.isArray(compact) || !compact[1] || !compact[2] || !compact[3]) return null;
var fp = b64urlToHex(compact[3]).toUpperCase().replace(/(.{2})(?=.)/g, '$1:');
var setup = compact[4] || (compact[0] === 'a' ? 'active' : 'actpass');
var sid = 0;
String(compact[1]).split('').forEach(function (ch) { sid = (sid * 31 + ch.charCodeAt(0)) % 9007199254740991; });
var lines = [
'v=0',
'o=- ' + (sid || 1) + ' 2 IN IP4 127.0.0.1',
's=-',
't=0 0',
'a=group:BUNDLE ' + (compact[5] || '0'),
'a=msid-semantic: WMS',
'm=application 9 UDP/DTLS/SCTP webrtc-datachannel',
'c=IN IP4 0.0.0.0',
'a=ice-ufrag:' + compact[1],
'a=ice-pwd:' + compact[2],
'a=ice-options:trickle',
'a=fingerprint:sha-256 ' + fp,
'a=setup:' + setup,
'a=mid:' + (compact[5] || '0'),
'a=sctp-port:5000',
'a=max-message-size:262144'
];
(compact[6] || []).forEach(function (cand, i) {
var parts = String(cand).split('|');
if (parts.length < 3) return;
lines.push('a=candidate:' + (i + 1) + ' 1 ' + (parts[3] || 'udp') + ' 2113937151 ' +
parts[0] + ' ' + parts[1] + ' typ ' + parts[2]);
});
lines.push('a=end-of-candidates');
return { type: compact[0] === 'a' ? 'answer' : 'offer', sdp: lines.join('\r\n') + '\r\n' };
}
function encodePairingCode(sdp, type) {
return 'WS1.' + b64urlEncode(JSON.stringify(compactSdp(sdp, type)));
}
function decodePairingCode(code) {
var s = String(code || '').trim();
var m = s.match(/[?&#](?:remote|code)=([^&\s]+)/);
if (m) { try { s = decodeURIComponent(m[1]); } catch (e) { s = m[1]; } }
s = s.replace(/\s+/g, '');
if (s.indexOf('WS1.') !== 0) return null;
try {
var compact = JSON.parse(b64urlDecode(s.slice(4)));
var expanded = expandSdp(compact);
if (!expanded) return null;
expanded.compact = compact;
return expanded;
} catch (e) { return null; }
}
/* State pushed host -> remote over the data channel. */
function buildRemoteState(title, slideTexts, sections, idx, overlay, blackout) {
var texts = slideTexts || [];
return {
kind: 'state', title: title || '', idx: idx || 0, total: texts.length,
current: texts[idx] || '', next: texts[(idx || 0) + 1] || '',
sections: (sections || []).map(function (x) { return { section: x.section, page: x.page }; }),
overlay: overlay || '', blackout: blackout || ''
};
}

/* ---- lower-third (livestream) text ---- */
function lowerThirdLines(text, maxLines) {
var max = Math.max(1, Math.min(4, maxLines || 2));
return String(text || '').split('\n').map(function (l) { return l.trim(); })
.filter(function (l) { return l && !/^(black|white|logo|clock|countdown|test|canva)$/.test(l); })
.slice(0, max);
}

/* ---- stage screen layout + countdown alert ---- */
var STAGE_BLOCKS = ['message', 'current', 'chords', 'note', 'next', 'clock', 'countdown'];
function defaultStageLayout() {
return {
order: STAGE_BLOCKS.slice(),
show: { message: true, current: true, chords: true, note: true, next: true, clock: true, countdown: true },
yellowSec: 120, redSec: 30
};
}
function normalizeStageLayout(input) {
var out = defaultStageLayout();
if (!input || typeof input !== 'object') return out;
if (Array.isArray(input.order)) {
var seen = {}, order = [];
input.order.forEach(function (b) {
if (STAGE_BLOCKS.indexOf(b) >= 0 && !seen[b]) { seen[b] = 1; order.push(b); }
});
STAGE_BLOCKS.forEach(function (b) { if (!seen[b]) order.push(b); });
out.order = order;
}
if (input.show && typeof input.show === 'object') {
STAGE_BLOCKS.forEach(function (b) {
if (typeof input.show[b] === 'boolean') out.show[b] = input.show[b];
});
}
var y = +input.yellowSec, r = +input.redSec;
if (y > 0 && y <= 3600) out.yellowSec = Math.round(y);
if (r >= 0 && r <= 3600) out.redSec = Math.round(r);
if (out.redSec > out.yellowSec) out.redSec = out.yellowSec;
return out;
}
function countdownAlertLevel(remainSec, yellowSec, redSec) {
if (remainSec == null || isNaN(remainSec)) return 'none';
if (remainSec <= 0) return 'over';
if (remainSec <= (redSec == null ? 30 : redSec)) return 'red';
if (remainSec <= (yellowSec == null ? 120 : yellowSec)) return 'yellow';
return 'normal';
}

/* ---- XML helpers (regex-based: same code in browser and Node tests) ---- */
function decodeXmlEntities(s) {
return String(s == null ? '' : s)
.replace(/&#x([0-9a-fA-F]+);/g, function (_, h) { return String.fromCharCode(parseInt(h, 16)); })
.replace(/&#(\d+);/g, function (_, d) { return String.fromCharCode(+d); })
.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
.replace(/&apos;/g, "'").replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');
}
function xmlInnerText(xml, keepChords) {
var s = String(xml || '');
s = s.replace(/<!--[\s\S]*?-->/g, '');
s = s.replace(/<chord[^>]*\bname=["']([^"']*)["'][^>]*\/>/gi, keepChords ? '[$1]' : '');
s = s.replace(/<chord[^>]*\bname=["']([^"']*)["'][^>]*>[\s\S]*?<\/chord>/gi, keepChords ? '[$1]' : '');
s = s.replace(/<br\s*\/?>/gi, '\n');
s = s.replace(/<\/(p|div|line)>/gi, '\n');
s = s.replace(/<[^>]+>/g, '');
return decodeXmlEntities(s);
}
function xmlTagTexts(xml, tag) {
var out = [], re = new RegExp('<' + tag + '(?:\\s[^>]*)?>([\\s\\S]*?)</' + tag + '>', 'gi'), m;
while ((m = re.exec(String(xml || '')))) out.push(xmlInnerText(m[1]).trim());
return out;
}
function xmlAttr(tagText, attr) {
var m = String(tagText || '').match(new RegExp('\\b' + attr + '=["\']([^"\']*)["\']'));
return m ? decodeXmlEntities(m[1]) : '';
}

/* ---- OpenLyrics (OpenLP / Quelea / FreeShow export) ---- */
var OPENLYRICS_SECTIONS = { v: '主歌', c: '副歌', b: '橋段', p: '前副歌', i: '前奏', e: '尾聲', o: '其他', s: '獨唱' };
function openLyricsSectionLabel(name) {
var m = String(name || '').trim().match(/^([a-z])(\d*)$/i);
if (!m) return String(name || '').trim();
var base = OPENLYRICS_SECTIONS[m[1].toLowerCase()];
if (!base) return String(name).trim();
return base + (m[2] ? ' ' + m[2] : '');
}
function parseOpenLyrics(xml, fallbackTitle) {
var report = { format: 'openlyrics', ok: 0, skipped: [], warnings: [] };
var songs = [];
var chunks = String(xml || '').split(/<song[\s>]/i).slice(1);
if (!chunks.length) { report.warnings.push('no-song-element'); return { songs: songs, report: report }; }
chunks.forEach(function (chunk) {
var titles = xmlTagTexts(chunk, 'title');
var authors = xmlTagTexts(chunk, 'author').filter(Boolean);
var verseOrder = (xmlTagTexts(chunk, 'verseOrder')[0] || '').split(/\s+/).filter(Boolean);
var verses = {}, verseNames = [];
var vre = /<verse\b([^>]*)>([\s\S]*?)<\/verse>/gi, vm;
while ((vm = vre.exec(chunk))) {
var name = xmlAttr(vm[1], 'name') || ('v' + (verseNames.length + 1));
var linesBlocks = [];
var lre = /<lines\b[^>]*>([\s\S]*?)<\/lines>/gi, lm;
while ((lm = lre.exec(vm[2]))) linesBlocks.push(xmlInnerText(lm[1], true));
if (!linesBlocks.length) linesBlocks.push(xmlInnerText(vm[2], true));
var text = linesBlocks.join('\n').split('\n').map(function (l) { return l.replace(/\s+$/, ''); })
.filter(function (l, i, arr) { return l.trim() || (i > 0 && i < arr.length - 1); }).join('\n').trim();
if (text) { verses[name] = text; verseNames.push(name); }
}
var ordered = [];
verseOrder.forEach(function (n) { if (verses[n]) ordered.push(n); });
verseNames.forEach(function (n) { if (ordered.indexOf(n) < 0) ordered.push(n); });
if (!ordered.length) { report.skipped.push(titles[0] || fallbackTitle || 'untitled'); return; }
var body = ordered.map(function (n) {
return '[' + openLyricsSectionLabel(n) + ']\n' + verses[n];
}).join('\n\n');
var chordSet = [];
body.replace(/\[([A-G][^\]]*)\]/g, function (_, inner) {
inner.trim().split(/\s+/).forEach(function (ch) {
if (/^[A-G][#b]?(m|maj|min|dim|aug|sus|add)?\d*(\/[A-G][#b]?)?$/.test(ch) && chordSet.indexOf(ch) < 0) chordSet.push(ch);
});
return _;
});
var tempo = xmlTagTexts(chunk, 'tempo')[0] || '';
songs.push({
title: titles[0] || fallbackTitle || '未命名',
author: authors.join(', '),
ccli: xmlTagTexts(chunk, 'ccliNo')[0] || '',
copyright: xmlTagTexts(chunk, 'copyright')[0] || '',
tags: xmlTagTexts(chunk, 'theme').join(', '),
key: xmlTagTexts(chunk, 'key')[0] || '',
bpm: /^\d+$/.test(tempo) ? tempo : '',
chords: chordSet.join(' '),
text: body, secondText: '', fav: false
});
report.ok++;
if (!titles[0]) report.warnings.push('no-title');
if (/<instrumental/i.test(chunk)) report.warnings.push('instrumental-verse-skipped');
});
return { songs: songs, report: report };
}

/* ---- RTF -> plain text (ProPresenter 6 stores RTF, often base64) ---- */
function rtfToText(rtf) {
var s = String(rtf || '');
if (s.indexOf('{\\rtf') < 0) return s.trim();
var SKIP = { fonttbl: 1, colortbl: 1, stylesheet: 1, info: 1, pict: 1, object: 1,
themedata: 1, colorschememapping: 1, latentstyles: 1, datastore: 1, generator: 1,
filetbl: 1, listtable: 1, listoverridetable: 1, rsidtbl: 1, mmathPr: 1, wgrffmtfilter: 1 };
var out = '', i = 0, stack = [], skipDepth = -1, ucSkip = 1, pendingSkip = 0;
while (i < s.length) {
var ch = s[i];
if (ch === '{') { stack.push(skipDepth); i++; continue; }
if (ch === '}') { skipDepth = stack.pop(); if (skipDepth === undefined) skipDepth = -1; i++; continue; }
if (ch === '\\') {
var rest = s.slice(i + 1);
var m = rest.match(/^([a-zA-Z]+)(-?\d+)? ?/);
if (rest[0] === '*') { if (skipDepth < 0) skipDepth = stack.length; i += 2; continue; }
if (rest[0] === "'" && /^[0-9a-fA-F]{2}/.test(rest.slice(1, 3))) {
if (skipDepth < 0 && pendingSkip === 0) out += String.fromCharCode(parseInt(rest.slice(1, 3), 16));
else if (pendingSkip > 0) pendingSkip--;
i += 4; continue;
}
if (!m) { /* escaped \{ \} \\ or symbol */
if (skipDepth < 0 && (rest[0] === '{' || rest[0] === '}' || rest[0] === '\\')) out += rest[0];
i += 2; continue;
}
var word = m[1], arg = m[2] !== undefined ? +m[2] : null;
i += 1 + m[0].length;
if (SKIP[word] && skipDepth < 0) { skipDepth = stack.length; continue; }
if (skipDepth >= 0) continue;
if (word === 'par' || word === 'line' || word === 'row') out += '\n';
else if (word === 'tab') out += ' ';
else if (word === 'uc') ucSkip = arg || 0;
else if (word === 'u' && arg !== null) {
var code = arg < 0 ? arg + 65536 : arg;
out += String.fromCharCode(code);
pendingSkip = ucSkip;
}
continue;
}
if (skipDepth < 0 && ch !== '\r' && ch !== '\n') {
if (pendingSkip > 0) pendingSkip--;
else out += ch;
}
i++;
}
return out.split('\n').map(function (l) { return l.replace(/\s+/g, ' ').trim(); })
.filter(function (l, idx, arr) { return l || (idx > 0 && arr[idx - 1]); }).join('\n').trim();
}
function base64ToLatin1(b64) {
var s = String(b64 || '').replace(/[^A-Za-z0-9+/=]/g, ''), out = '', acc = 0, bits = 0;
var alpha = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
for (var i = 0; i < s.length; i++) {
if (s[i] === '=') break;
var v = alpha.indexOf(s[i]);
if (v < 0) continue;
acc = (acc << 6) | v; bits += 6;
if (bits >= 8) { bits -= 8; out += String.fromCharCode((acc >> bits) & 0xff); }
}
return out;
}

/* ---- ProPresenter .pro6 (XML + base64 RTF) and .pro (v7 protobuf) ---- */
function parsePro6(xml, fallbackTitle) {
var report = { format: 'pro6-xml', ok: 0, skipped: [], warnings: [] };
var rootTag = (String(xml).match(/<RVPresentationDocument[^>]*>/) || [''])[0];
var title = xmlAttr(rootTag, 'CCLISongTitle') || fallbackTitle || '未命名';
var slides = [];
var chunks = String(xml).split(/<RVDisplaySlide\b/).slice(1);
chunks.forEach(function (chunk) {
var label = xmlAttr(chunk.slice(0, 400), 'label');
var texts = [];
var re = /<NSString[^>]*rvXMLIvarName=["']RTFData["'][^>]*>([\s\S]*?)<\/NSString>/gi, m;
while ((m = re.exec(chunk))) {
var raw = base64ToLatin1(m[1]);
var text = rtfToText(raw);
if (text) texts.push(text);
}
if (texts.length) slides.push({ label: label || '', text: texts.join('\n') });
else report.skipped.push(label || 'slide-' + (slides.length + report.skipped.length + 1));
});
report.ok = slides.length;
if (!slides.length) report.warnings.push('no-text-slides');
report.warnings.push('layout-media-not-imported');
return {
title: title,
author: xmlAttr(rootTag, 'CCLIArtistCredits') || '',
ccli: xmlAttr(rootTag, 'CCLISongNumber') || '',
slides: slides, report: report
};
}
function readVarint(bytes, pos) {
var result = 0, shift = 0;
while (pos < bytes.length && shift < 56) {
var b = bytes[pos++];
result += (b & 0x7f) * Math.pow(2, shift);
if (!(b & 0x80)) return { value: result, pos: pos };
shift += 7;
}
return null;
}
function printableRatio(bytes) {
if (!bytes.length) return 0;
var good = 0;
for (var i = 0; i < bytes.length; i++) {
var b = bytes[i];
if (b === 9 || b === 10 || b === 13 || (b >= 32 && b !== 127)) good++;
}
return good / bytes.length;
}
function extractProtobufStrings(bytes, depth, out, budget) {
depth = depth || 0; out = out || []; budget = budget || { n: 4000 };
if (depth > 6 || budget.n <= 0) return out;
var pos = 0;
while (pos < bytes.length && budget.n > 0) {
var tag = readVarint(bytes, pos);
if (!tag || tag.value === 0) break;
pos = tag.pos;
var wire = tag.value % 8;
if (wire === 0) {
var v = readVarint(bytes, pos);
if (!v) break;
pos = v.pos;
} else if (wire === 2) {
var len = readVarint(bytes, pos);
if (!len || len.pos + len.value > bytes.length) break;
pos = len.pos;
var field = bytes.slice(pos, pos + len.value);
pos += len.value;
budget.n--;
if (field.length >= 2 && printableRatio(field) > 0.92) {
var text = bytesToUtf8(field);
if (text.indexOf('�') < 0 && !/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(text)) out.push(text);
}
if (field.length >= 4) extractProtobufStrings(field, depth + 1, out, budget);
} else if (wire === 1) pos += 8;
else if (wire === 5) pos += 4;
else break;
}
return out;
}
var PRO_JUNK_RE = /^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|https?:\/\/\S+|[A-Za-z0-9+/=]{40,}|[0-9a-f]{24,}|(Helvetica|Arial|Times|PingFang|Microsoft|Verdana|Georgia|Courier|Symbol|Zapf)[\w -]*|.*\.(png|jpg|jpeg|mov|mp4|mp3|wav|ttf|otf))$/i;
function parseProPresenter(input, fallbackTitle) {
if (typeof input === 'string') {
if (/<RVPresentationDocument/i.test(input)) return parsePro6(input, fallbackTitle);
input = utf8Bytes(input);
}
var bytes = [];
if (input && typeof input.length === 'number') {
for (var i = 0; i < input.length; i++) bytes.push(input[i] & 0xff);
}
var head = bytesToUtf8(bytes.slice(0, 4096));
if (/<RVPresentationDocument/i.test(head)) return parsePro6(bytesToUtf8(bytes), fallbackTitle);
var report = { format: 'pro-protobuf', ok: 0, skipped: [], warnings: ['protobuf-best-effort', 'layout-media-not-imported'] };
var strings = extractProtobufStrings(bytes);
var seen = {}, blocks = [];
strings.forEach(function (raw) {
var text = raw.indexOf('{\\rtf') >= 0 ? rtfToText(raw) : raw.replace(/\r\n/g, '\n').trim();
if (!text || text.length < 2) return;
if (PRO_JUNK_RE.test(text)) return;
if (!/[\s一-鿿]/.test(text) && text.length < 12) return; /* ids / enum names */
if (seen[text]) return;
seen[text] = 1;
blocks.push(text);
});
/* Merge consecutive short lines into slide-sized blocks (heuristic only). */
var slides = [], cur = [];
blocks.forEach(function (block) {
if (block.indexOf('\n') >= 0 || block.length > 60) {
if (cur.length) { slides.push({ label: '', text: cur.join('\n') }); cur = []; }
slides.push({ label: '', text: block });
} else {
cur.push(block);
if (cur.length >= 4) { slides.push({ label: '', text: cur.join('\n') }); cur = []; }
}
});
if (cur.length) slides.push({ label: '', text: cur.join('\n') });
report.ok = slides.length;
report.stringsFound = strings.length;
if (!slides.length) report.warnings.push('no-readable-text');
return { title: fallbackTitle || '未命名', author: '', ccli: '', slides: slides, report: report };
}

/* ---- EasyWorship .ewsx XML entries / generic song XML ---- */
function parseEasyWorshipXml(xml, fallbackTitle) {
var report = { format: 'easyworship-xml', ok: 0, skipped: [], warnings: [] };
var songs = [];
var s = String(xml || '');
var songChunks = s.split(/<song\b/i).slice(1);
if (!songChunks.length) songChunks = [s];
songChunks.forEach(function (chunk) {
var title = xmlTagTexts(chunk, 'title')[0] || xmlAttr(chunk.slice(0, 300), 'title') || fallbackTitle || '未命名';
var author = xmlTagTexts(chunk, 'author')[0] || xmlTagTexts(chunk, 'artist')[0] || '';
var sections = [];
var vre = /<(verse|slide|section)\b([^>]*)>([\s\S]*?)<\/\1>/gi, vm, found = false;
while ((vm = vre.exec(chunk))) {
found = true;
var label = xmlAttr(vm[2], 'name') || xmlAttr(vm[2], 'label') || xmlAttr(vm[2], 'title');
var inner = xmlTagTexts(vm[3], 'text')[0] || xmlTagTexts(vm[3], 'lyrics')[0] || xmlInnerText(vm[3], true);
inner = inner.split('\n').map(function (l) { return l.trim(); }).filter(Boolean).join('\n');
if (inner) sections.push((label ? '[' + label + ']\n' : '') + inner);
}
if (!found) {
var body = xmlTagTexts(chunk, 'lyrics')[0] || xmlTagTexts(chunk, 'text')[0] || '';
if (body.trim()) sections.push(body.trim());
}
if (!sections.length) { report.skipped.push(title); return; }
songs.push({
title: title, author: author, ccli: xmlTagTexts(chunk, 'ccli')[0] || '',
copyright: xmlTagTexts(chunk, 'copyright')[0] || '', tags: '', key: '', bpm: '', chords: '',
text: sections.join('\n\n'), secondText: '', fav: false
});
report.ok++;
});
if (!songs.length) report.warnings.push('no-song-text');
return { songs: songs, report: report };
}
/* OpenLP service file (.oszl zip contains .osj JSON) */
function parseOpenLpServiceJson(jsonText, fallbackTitle) {
var report = { format: 'openlp-service', ok: 0, skipped: [], warnings: [] };
var songs = [];
var data;
try { data = JSON.parse(jsonText); } catch (e) {
report.warnings.push('invalid-json');
return { songs: songs, report: report };
}
var items = Array.isArray(data) ? data : (data.items || []);
items.forEach(function (item) {
var header = item.header || {};
var title = header.title || item.title || fallbackTitle || '未命名';
var slidesData = item.data || item.slides || [];
var texts = [];
if (Array.isArray(slidesData)) {
slidesData.forEach(function (sl) {
var text = typeof sl === 'string' ? sl : (sl.text || sl.raw_slide || '');
text = String(text).replace(/<[^>]+>/g, '').trim();
if (text) texts.push(text);
});
}
if (!texts.length) { report.skipped.push(title); return; }
songs.push({
title: title, author: (header.authors || []).join(', ') || header.author || '',
ccli: header.ccli_number || '', copyright: header.copyright || '', tags: '', key: '', bpm: '', chords: '',
text: texts.join('\n\n'), secondText: '', fav: false
});
report.ok++;
});
return { songs: songs, report: report };
}
function detectSongImport(name, headText) {
var ext = String(name || '').toLowerCase().split('.').pop();
var head = String(headText || '').slice(0, 2000);
if (ext === 'xml' || /<song[\s>]/i.test(head)) {
if (/openlyrics/i.test(head) || /<verse\s+name=/i.test(head) || /<ccliNo>/i.test(head)) {
return { format: 'openlyrics', supported: true };
}
return { format: 'easyworship-xml', supported: true };
}
if (ext === 'pro6' || /<RVPresentationDocument/i.test(head)) return { format: 'pro6-xml', supported: true };
if (ext === 'pro') return { format: 'pro-protobuf', supported: true };
if (ext === 'ewsx') return { format: 'ewsx-zip', supported: true };
if (ext === 'oszl' || ext === 'osj') return { format: 'openlp-service', supported: true };
if (ext === 'db' || ext === 'sqlite' || ext === 'sqlite3') {
return { format: 'song-database', supported: false, reason: 'database-export-first' };
}
if (ext === 'txt') return { format: 'song-txt', supported: true };
return { format: 'unknown', supported: false, reason: 'unknown-format' };
}

/* ---- macros: one tap runs a validated action list ---- */
var MACRO_ACTION_TYPES = ['next', 'prev', 'black', 'white', 'logo', 'overlay', 'clearOverlay',
'countdown', 'gotoSection', 'gotoPage', 'playVideo', 'stageMessage', 'clearStageMessage', 'wait'];
function normalizeMacro(actions) {
var out = [], skipped = 0;
(actions || []).forEach(function (a) {
if (!a || MACRO_ACTION_TYPES.indexOf(a.type) < 0) { skipped++; return; }
var step = { type: a.type };
if (a.type === 'overlay' || a.type === 'stageMessage') {
step.text = String(a.text || '').slice(0, 200);
if (!step.text) { skipped++; return; }
}
if (a.type === 'countdown') step.minutes = Math.max(0.1, Math.min(180, +a.minutes || 5));
if (a.type === 'gotoSection') {
step.section = String(a.section || '').slice(0, 60);
if (!step.section) { skipped++; return; }
}
if (a.type === 'gotoPage') step.page = Math.max(1, Math.min(999, Math.round(+a.page || 1)));
if (a.type === 'wait') step.seconds = Math.max(0, Math.min(60, +a.seconds || 0));
out.push(step);
});
return { actions: out, skipped: skipped };
}

/* ---- annotation strokes (normalized 0..1 coordinates, never saved) ---- */
function makeStroke(color, width) {
return { color: color || '#f5c542', width: Math.max(1, Math.min(24, +width || 5)), points: [] };
}
function strokeAddPoint(stroke, x, y) {
var px = Math.max(0, Math.min(1, +x || 0)), py = Math.max(0, Math.min(1, +y || 0));
var last = stroke.points[stroke.points.length - 1];
if (last && Math.abs(last[0] - px) < 0.0015 && Math.abs(last[1] - py) < 0.0015) return stroke;
stroke.points.push([px, py]);
return stroke;
}
function undoLastStroke(strokes) {
return (strokes || []).slice(0, -1);
}

return {
BOOKS: BOOKS, findBook: findBook, parseReference: parseReference,
paginateVerses: paginateVerses, paginateLyrics: paginateLyrics,
isSectionLine: isSectionLine, sectionName: sectionName,
parseVerseImport: parseVerseImport, stripSecrets: stripSecrets,
compareVersion: compareVersion, formatClock: formatClock,
parseSongTxt: parseSongTxt, exportSongsTxt: exportSongsTxt, exportServiceTxt: exportServiceTxt,
uid: uid, makeElement: makeElement, makeSlide: makeSlide, duplicateSlide: duplicateSlide,
moveItem: moveItem, slidesFromVerses: slidesFromVerses, slidesFromLyrics: slidesFromLyrics,
slideDeckToTxt: slideDeckToTxt, makeHistory: makeHistory, TEMPLATES: Object.keys(TEMPLATES),
mediaKind: mediaKind, parseSubtitles: parseSubtitles, subtitleAt: subtitleAt,
parsePageRange: parsePageRange, clampTrim: clampTrim,
parseVerseTemplates: parseVerseTemplates, parseCsvRows: parseCsvRows,
findDuplicates: findDuplicates, detectReferenceInText: detectReferenceInText,
aspectRatio: aspectRatio, outputRect: outputRect, safeScale: safeScale, parseCanvaUrl: parseCanvaUrl, parseRels: parseRels, resolvePart: resolvePart, parsePptxPresentation: parsePptxPresentation, parsePptxSlide: parsePptxSlide, parsePptxNotes: parsePptxNotes, keynoteClassify: keynoteClassify,
historyKey: historyKey, addHistory: addHistory, removeHistory: removeHistory,
sanitizeForStorage: sanitizeForStorage, pushSnapshot: pushSnapshot, restoreSnapshot: restoreSnapshot,
versesFromBook: versesFromBook, parseTags: parseTags, songMatches: songMatches,
transposeChord: transposeChord, transposeChords: transposeChords, extractChords: extractChords,
capoKey: capoKey, soundingKey: soundingKey, transposeKey: transposeKey,
sectionFirstPages: sectionFirstPages, copyrightLine: copyrightLine,
addCcliLog: addCcliLog, ccliCsv: ccliCsv, countdownTarget: countdownTarget,
nextCarouselIndex: nextCarouselIndex, formatHMS: formatHMS,
b64urlEncode: b64urlEncode, b64urlDecode: b64urlDecode,
compactSdp: compactSdp, expandSdp: expandSdp,
encodePairingCode: encodePairingCode, decodePairingCode: decodePairingCode,
buildRemoteState: buildRemoteState, lowerThirdLines: lowerThirdLines,
STAGE_BLOCKS: STAGE_BLOCKS, defaultStageLayout: defaultStageLayout,
normalizeStageLayout: normalizeStageLayout, countdownAlertLevel: countdownAlertLevel,
decodeXmlEntities: decodeXmlEntities, openLyricsSectionLabel: openLyricsSectionLabel,
parseOpenLyrics: parseOpenLyrics, rtfToText: rtfToText, base64ToLatin1: base64ToLatin1,
parseProPresenter: parseProPresenter, parseEasyWorshipXml: parseEasyWorshipXml,
parseOpenLpServiceJson: parseOpenLpServiceJson, detectSongImport: detectSongImport,
MACRO_ACTION_TYPES: MACRO_ACTION_TYPES, normalizeMacro: normalizeMacro,
makeStroke: makeStroke, strokeAddPoint: strokeAddPoint, undoLastStroke: undoLastStroke
};
});
