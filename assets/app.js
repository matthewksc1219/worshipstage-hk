/* WorshipStage HK v1.3.0 — iPad-first church projection. Local-first, no ads, no tracking. */
(function () {
'use strict';
var C = window.WLCore, I18N = window.WLI18n, BIBLE = window.WLBible;
var VERSION = '1.3.0';
var $ = function (s, r) { return (r || document).querySelector(s); };
var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }

/* ---------- state ---------- */
var DEFAULTS = {
mode: 'simple', lang: 'zh-Hant', fontScale: 1, highContrast: false, reduceMotion: false, wakeLock: true,
theme: 'dark', bg: { kind: 'gradient', value: 'teal', mediaId: '' }, bgDim: 0.25,
layout: 'full', transition: 'fade',
layers: { bg: true, text: true, overlay: true, logo: false },
songs: [], favVerses: [], recentVerses: [], importedVerses: {}, importedLabel: '',
services: [], currentServiceId: '', media: [], themes: [], history: [], snapshots: { service: [], editor: [] },
ccliLog: [], carousel: { items: [], seconds: 8, loop: true, musicId: '' }, countdownTo: { time: '', autoNext: true },
editorDeck: null, aiSlots: [
{ provider: 'ollama', endpoint: 'http://localhost:11434/v1', model: '', key: '' },
{ provider: 'lmstudio', endpoint: 'http://localhost:1234/v1', model: '', key: '' },
{ provider: 'custom', endpoint: '', model: '', key: '' },
{ provider: 'custom', endpoint: '', model: '', key: '' },
{ provider: 'custom', endpoint: '', model: '', key: '' }],
cloud: { googleClientId: '', msClientId: '' },
skipVersion: '', updateLaterUntil: 0, stageLayout: null,
lowerThird: { bg: 'green', fontScale: 1, bottom: 6, lines: 2, showTitle: true },
output: { aspect: '16:9', fill: 'contain', safeMargin: 0, fontScale: 1 }
};
var state;
try { state = Object.assign(JSON.parse(JSON.stringify(DEFAULTS)), JSON.parse(localStorage.getItem('wlhk.v1') || '{}')); }
catch (e) { state = JSON.parse(JSON.stringify(DEFAULTS)); }
function save() { try { localStorage.setItem('wlhk.v1', JSON.stringify(state)); } catch (e) { toast(t('error') + ': storage full'); } }
function t(key) { return (I18N[state.lang] && I18N[state.lang][key]) || I18N['zh-Hant'][key] || key; }
function toast(msg) { var el = $('#toast'); el.textContent = msg; el.style.display = 'block'; clearTimeout(toast._h); toast._h = setTimeout(function () { el.style.display = 'none'; }, 2600); }


/* ---------- usage history + auto snapshots (v1.1.0, device-only) ---------- */
var suppressHistory = false;
function ensureHistoryState() {
if (!Array.isArray(state.history)) state.history = [];
if (!state.snapshots || typeof state.snapshots !== 'object') state.snapshots = { service: [], editor: [] };
if (!Array.isArray(state.snapshots.service)) state.snapshots.service = [];
if (!Array.isArray(state.snapshots.editor)) state.snapshots.editor = [];
/* migrate pre-v1.1 recent verses into the history centre, nothing lost */
if (!state.history.length && state.recentVerses && state.recentVerses.length) {
var now = Date.now();
state.history = state.recentVerses.slice(0, 12).map(function (r, i) {
return { id: C.uid('hist'), type: 'scripture', title: r, ref: r, time: now - i * 60000, deck: null };
});
}
}
function fmtTime(ts) {
if (!ts) return '';
try {
return new Date(ts).toLocaleString(state.lang === 'en' ? 'en-GB' : state.lang === 'zh-Hans' ? 'zh-CN' : 'zh-HK',
{ month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });
} catch (e) { return new Date(ts).toISOString().slice(0, 16).replace('T', ' '); }
}
function recordHistory(type, title, deck, extra) {
if (suppressHistory || !title) return;
ensureHistoryState();
extra = extra || {};
var storedDeck = null;
if (deck && deck.slides && deck.slides.length) {
storedDeck = C.sanitizeForStorage(JSON.parse(JSON.stringify(deck)));
if (JSON.stringify(storedDeck).length > 400000) storedDeck = null; /* keep entry, drop bulky deck */
}
var firstText = '';
if (deck && deck.slides && deck.slides[0]) {
var sl = deck.slides[0];
firstText = sl.special === 'canva' ? (sl.canvaUrl || '') :
(sl.elements || []).filter(function (e) { return e.type === 'text'; }).map(function (e) { return e.text; }).join(' ').slice(0, 60);
}
var entry = {
id: C.uid('hist'), type: type, title: String(title).slice(0, 80), time: Date.now(),
ref: extra.ref || '', mediaId: extra.mediaId || '', serviceId: extra.serviceId || '',
service: extra.service ? C.sanitizeForStorage(JSON.parse(JSON.stringify(extra.service))) : null,
deck: storedDeck,
key: [type, title, extra.ref || '', extra.mediaId || '', extra.serviceId || '', firstText].join('|')
};
state.history = C.addHistory(state.history, entry, 30);
save();
}
function snapshotService() {
ensureHistoryState();
var svc = state.services.filter(function (x) { return x.id === state.currentServiceId; })[0];
if (!svc || !svc.items.length) return;
state.snapshots.service = C.pushSnapshot(state.snapshots.service, {
id: C.uid('snap'), time: Date.now(), title: svc.name, count: svc.items.length,
data: C.sanitizeForStorage(JSON.parse(JSON.stringify(svc)))
}, 10);
save();
}
function snapshotEditor() {
ensureHistoryState();
var deck = state.editorDeck;
if (!deck || !deck.slides || !deck.slides.length) return;
state.snapshots.editor = C.pushSnapshot(state.snapshots.editor, {
id: C.uid('snap'), time: Date.now(), title: deck.title || 'Slides', count: deck.slides.length,
data: C.sanitizeForStorage(JSON.parse(JSON.stringify(deck)))
}, 10);
save();
}
ensureHistoryState();
function ensureV12State() {
if (!Array.isArray(state.ccliLog)) state.ccliLog = [];
if (!state.carousel || typeof state.carousel !== 'object') state.carousel = { items: [], seconds: 8, loop: true, musicId: '' };
if (!Array.isArray(state.carousel.items)) state.carousel.items = [];
if (!state.countdownTo || typeof state.countdownTo !== 'object') state.countdownTo = { time: '', autoNext: true };
}
ensureV12State();

/* ---------- IndexedDB media ---------- */
var mediaUrls = {};
function idb() {
return new Promise(function (resolve, reject) {
var req = indexedDB.open('wlhk-media', 1);
req.onupgradeneeded = function () { req.result.createObjectStore('files'); };
req.onsuccess = function () { resolve(req.result); };
req.onerror = function () { reject(req.error); };
});
}
async function mediaPut(id, blob) {
var db = await idb();
return new Promise(function (res, rej) {
var tx = db.transaction('files', 'readwrite');
tx.objectStore('files').put(blob, id);
tx.oncomplete = res; tx.onerror = function () { rej(tx.error); };
});
}
async function mediaGetUrl(id) {
if (!id) return '';
if (mediaUrls[id]) return mediaUrls[id];
try {
var db = await idb();
var blob = await new Promise(function (res, rej) {
var rq = db.transaction('files').objectStore('files').get(id);
rq.onsuccess = function () { res(rq.result); }; rq.onerror = function () { rej(rq.error); };
});
if (!blob) return '';
mediaUrls[id] = URL.createObjectURL(blob);
return mediaUrls[id];
} catch (e) { return ''; }
}
async function mediaDelete(id) {
try { var db = await idb(); db.transaction('files', 'readwrite').objectStore('files').delete(id); } catch (e) {}
if (mediaUrls[id]) { URL.revokeObjectURL(mediaUrls[id]); delete mediaUrls[id]; }
}

/* ---------- decks: preview vs live ---------- */
function emptyDeck(title) { return { title: title || '', kind: 'slides', aspect: '16:9', slides: [] }; }
var previewDeck = emptyDeck(''), previewIdx = 0;
var liveDeck = emptyDeck(''), liveIdx = 0;
var overlayMsg = '';
var stageMessage = '';
var blackout = '';
var countdownEnd = 0;
var channel = ('BroadcastChannel' in window) ? new BroadcastChannel('wlhk-stage') : null;

function setPreview(deck, idx) {
previewDeck = deck; previewIdx = idx || 0;
if (deck && deck.slides && deck.slides.length && deck.title) {
var kindMap = { scripture: 'scripture', lyrics: 'lyrics', slides: 'slides', media: 'media', canva: 'canva', pptx: 'pptx' };
recordHistory(kindMap[deck.kind] || 'slides', deck.title, deck,
deck.kind === 'scripture' ? { ref: deck.title } : {});
}
if (state.mode === 'simple') takeLive();
renderPreviewLive();
}
function takeLive() {
liveDeck = JSON.parse(JSON.stringify(previewDeck));
liveIdx = previewIdx;
var s = liveDeck.slides[liveIdx];
if (s && s.special === 'countdown') { countdownEnd = s.targetTime || (Date.now() + (s.seconds || 300) * 1000); if (s.targetTime && Date.now() < s.targetTime) countdownAutoDone = false; }
broadcastStage();
renderPreviewLive();
if ($('#projector').classList.contains('on')) renderProjector();
}
function slideText(slide) {
if (!slide) return '';
if (slide.special === 'canva') return slide.note || 'Canva';
if (slide.special) return slide.special;
return slide.elements.filter(function (e) { return e.type === 'text'; }).map(function (e) { return e.text; }).join('\n');
}
function todayStr() {
var d = new Date();
var pad = function (n) { return (n < 10 ? '0' : '') + n; };
return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
}
function logCcliIfLyrics() {
ensureV12State();
var song = liveDeck && liveDeck.song;
if (!liveDeck || liveDeck.kind !== 'lyrics' || !song || !song.title) return;
var next = C.addCcliLog(state.ccliLog, { date: todayStr(), title: song.title, author: song.author || '', ccli: song.ccli || '' });
if (next.length !== state.ccliLog.length) { state.ccliLog = next; save(); }
}
function broadcastStage() {
logCcliIfLyrics();
var cur = liveDeck.slides[liveIdx], nxt = liveDeck.slides[liveIdx + 1];
if (channel) {
ensureV13State();
channel.postMessage({
title: liveDeck.title, current: slideText(cur), next: slideText(nxt),
chords: (cur && cur.chords) || liveDeck.chords || '', note: (cur && cur.note) || '',
overlay: overlayMsg, message: stageMessage, countdownEnd: countdownEnd,
idx: liveIdx, total: liveDeck.slides.length, blackout: blackout,
layout: state.stageLayout,
lower: {
title: state.lowerThird.showTitle ? liveDeck.title : '',
lines: C.lowerThirdLines(slideText(cur), state.lowerThird.lines),
settings: state.lowerThird
}
});
}
if (typeof sendRemoteState === 'function') sendRemoteState();
}
if (channel) {
channel.onmessage = function (e) {
if (e.data && e.data.kind === 'request-state') broadcastStage();
};
}

/* ---------- slide rendering ---------- */
var GRADIENTS = {
teal: 'linear-gradient(135deg,#0b3b36,#0f766e 55%,#134e4a)',
night: 'linear-gradient(160deg,#0b1226,#1e3a5f 60%,#0f172a)',
warm: 'linear-gradient(140deg,#451a03,#92400e 55%,#78350f)',
dawn: 'linear-gradient(150deg,#312e81,#9d4edd 55%,#f59e0b)',
forest: 'linear-gradient(150deg,#052e16,#166534 60%,#14532d)',
plain: 'linear-gradient(180deg,#111827,#1f2937)'
};
var THEMES = {
dark: { bg: { kind: 'gradient', value: 'night' }, text: '#ffffff' },
light: { bg: { kind: 'color', value: '#f8fafc' }, text: '#14201d' },
warm: { bg: { kind: 'gradient', value: 'warm' }, text: '#fff7ed' },
contrast: { bg: { kind: 'color', value: '#000000' }, text: '#ffff00' }
};
function bgStyle(bg) {
bg = (bg && bg.kind !== 'inherit') ? bg : state.bg;
if (!state.layers.bg) return 'background:#000';
if (bg.kind === 'color') return 'background:' + bg.value;
if (bg.kind === 'gradient') return 'background:' + (GRADIENTS[bg.value] || GRADIENTS.teal);
return 'background:#0b2e2a';
}
function renderSlideHTML(slide, opts) {
opts = opts || {};
if (!slide) return '<div class="slide-inner" style="background:#000"></div>';
if (slide.special === 'black') return '<div class="slide-inner" style="background:#000"></div>';
if (slide.special === 'white') return '<div class="slide-inner" style="background:#fff"></div>';
if (slide.special === 'logo') return '<div class="slide-inner" style="' + bgStyle(slide.bg) + ';display:flex;align-items:center;justify-content:center"><img src="icon-512.png" alt="" style="width:34%;border-radius:12%"></div>';
if (slide.special === 'countdown') return '<div class="slide-inner" style="' + bgStyle(slide.bg) + '"><div class="big-center" data-countdown>--:--</div>' +
(slide.targetLabel ? '<div style="position:absolute;left:0;right:0;bottom:8%;text-align:center;font-size:4.5cqh;font-weight:700;color:#fff;text-shadow:0 2px 10px #000">' + esc(slide.targetLabel) + '</div>' : '') + '</div>';
if (slide.special === 'test') return testPatternHTML();
if (slide.special === 'canva') {
var cp = C.parseCanvaUrl(slide.canvaUrl || '');
if (!cp) return '<div class="slide-inner" style="background:#000;color:#fff;display:flex;align-items:center;justify-content:center">Canva</div>';
return '<div class="slide-inner" style="background:#000"><iframe src="' + esc(cp.embedUrl) + '" title="Canva" loading="lazy" allowfullscreen allow="fullscreen" sandbox="allow-scripts allow-same-origin allow-presentation" referrerpolicy="no-referrer" style="position:absolute;inset:0;width:100%;height:100%;border:0"></iframe></div>';
}
if (slide.special === 'clock') return '<div class="slide-inner" style="' + bgStyle(slide.bg) + '"><div class="big-center" data-clock>--:--</div></div>';
var bg = (slide.bg && slide.bg.kind !== 'inherit') ? slide.bg : state.bg;
var html = '<div class="slide-inner" style="' + bgStyle(slide.bg) + '">';
if (state.layers.bg && bg.kind === 'media' && bg.mediaId) {
var meta = state.media.filter(function (m) { return m.id === bg.mediaId; })[0];
if (meta && meta.kind === 'video') html += '<video data-media="' + esc(bg.mediaId) + '" autoplay muted loop playsinline style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover"></video>';
else html += '<img data-media="' + esc(bg.mediaId) + '" alt="" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover">';
}
if (state.bgDim > 0 && state.layers.bg) html += '<div style="position:absolute;inset:0;background:rgba(0,0,0,' + state.bgDim + ')"></div>';
(slide.elements || []).forEach(function (el) {
if (el.hidden) return;
if (!state.layers.text && el.type === 'text') return;
var pos = 'left:' + el.x + '%;top:' + el.y + '%;width:' + el.w + '%;height:' + el.h + '%;opacity:' + (el.opacity == null ? 1 : el.opacity) + ';z-index:' + (opts.zBase || 10);
if (el.type === 'text') {
var ff = el.fontFamily === 'serif' ? 'Georgia,"Songti TC","PMingLiU",serif' : el.fontFamily === 'rounded' ? '"PingFang HK",sans-serif' : 'inherit';
var shadow = el.shadow ? 'text-shadow:0 2px 14px rgba(0,0,0,.65);' : '';
var outline = el.outline ? '-webkit-text-stroke:2px rgba(0,0,0,.8);' : '';
html += '<div class="el el-text" data-el="' + el.id + '" data-autofit="' + (el.autoFit ? 1 : 0) + '" style="' + pos +
';--fs:' + (el.fontSize || 6) + ';color:' + esc(el.color || '#fff') + ';font-weight:' + (el.bold ? 800 : 500) +
';text-align:' + (el.align || 'center') + ';justify-content:' + (el.align === 'left' ? 'flex-start' : el.align === 'right' ? 'flex-end' : 'center') +
';line-height:' + (el.lineHeight || 1.25) + ';font-family:' + ff + ';' + shadow + outline + '">' + esc(el.text) + '</div>';
} else if (el.type === 'image') {
html += '<div class="el" data-el="' + el.id + '" style="' + pos + ';border-radius:' + (el.radius || 0) + 'cqh;overflow:hidden">' +
(el.mediaId ? '<img data-media="' + esc(el.mediaId) + '" alt="" style="object-fit:' + (el.fit === 'contain' ? 'contain' : 'cover') + '">' :
el.src ? '<img src="' + esc(el.src) + '" alt="" style="object-fit:' + (el.fit === 'contain' ? 'contain' : 'cover') + '">' :
'<div style="color:#fff;opacity:.7;font-size:4cqh">🖼</div>') + '</div>';
} else if (el.type === 'video') {
html += '<div class="el" data-el="' + el.id + '" style="' + pos + ';background:#000">' +
'<video data-video="1" data-media="' + esc(el.mediaId) + '" playsinline ' + (el.mute !== false ? 'muted ' : '') + (el.loop ? 'loop ' : '') +
'style="width:100%;height:100%;object-fit:contain"></video>' +
'<div class="subtitle-line" style="position:absolute;left:4%;right:4%;bottom:6%;text-align:center;font-size:4.6cqh;font-weight:800;color:#fff;text-shadow:0 2px 10px #000;white-space:pre-wrap"></div></div>';
} else if (el.type === 'shape') {
var radius = el.shape === 'circle' ? '50%' : el.shape === 'rect' ? '0' : '3cqh';
if (el.shape === 'line') html += '<div class="el" data-el="' + el.id + '" style="' + pos + ';height:0.8%;background:' + esc(el.fill || '#0f766e') + '"></div>';
else html += '<div class="el" data-el="' + el.id + '" style="' + pos + ';background:' + esc(el.fill || '#0f766e') + ';border-radius:' + radius + '"></div>';
}
});
if (state.layers.logo) html += '<img class="logo-layer" src="icon-192.png" alt="">';
if (state.layers.overlay && overlayMsg && opts.overlay) html += '<div class="overlay-msg" style="font-size:5.2cqh">' + esc(overlayMsg) + '</div>';
html += '</div>';
return html;
}
async function hydrateMedia(root) {
var nodes = $$('[data-media]', root || document);
for (var i = 0; i < nodes.length; i++) {
var url = await mediaGetUrl(nodes[i].getAttribute('data-media'));
if (url) nodes[i].src = url;
}
}
function autoFit(root) {
$$('.el-text[data-autofit="1"]', root || document).forEach(function (el) {
var fs = parseFloat(getComputedStyle(el).getPropertyValue('--fs')) || 6;
var guard = 0;
while (guard++ < 24 && (el.scrollHeight > el.clientHeight + 2 || el.scrollWidth > el.clientWidth + 2) && fs > 1.6) {
fs *= 0.92; el.style.setProperty('--fs', fs);
}
});
}
function paintScreen(el, slide, opts) {
if (!el) return;
el.innerHTML = renderSlideHTML(slide, opts);
if (state.transition === 'fade' && !state.reduceMotion && !(slide && slide.special === 'test')) { el.classList.remove('fade-in'); void el.offsetWidth; el.classList.add('fade-in'); }
hydrateMedia(el).then(function () { autoFit(el); });
requestAnimationFrame(function () { autoFit(el); tickClocks(); });
}
var VERSE_TEMPLATES = {"00-說明.txt": "敬拜投影台 WorshipStage HK — 經文手動加入範本包\n\n四種方法，按方便程度排：\n\n1. 01-經文快速貼上範本.txt（最推薦）\n   WhatsApp/電郵收到經文，照格式貼上程式「貼上匯入」，或存做 .txt 由\n   Google Drive / OneDrive / iPad 檔案 App 匯入。\n\n2. 02-經文逐節範本.txt\n   一段多節經文逐節一行，程式自動分頁出 Slide。\n\n3. 03-經文批量匯入範本.csv\n   用 Excel / Google 試算表填，一次過匯入好多段經文。\n   存檔時揀 CSV UTF-8，避免中文亂碼。\n\n4. 04-講道經文清單範本.txt\n   講員預先俾清單，義工照單匯入成一場聚會程序。\n\n程式入面亦會有「下載範本」掣同表格填寫模式：\n出處／譯本／內容／備註四格，填完撳儲存即入經文庫，\n唔識改檔案嘅義工都可以手動加入。\n\n版權提醒：請只加入教會已獲授權或公有領域嘅譯本文字，\n投影時程式會自動顯示譯本出處。\n", "01-經文快速貼上範本.txt": "\n每一組經文：第一行寫出處，第二行起貼經文內容。\n組與組之間用一行 --- 分隔。\n譯本寫喺出處後面，用 | 分隔（可省略，程式會用預設譯本）。\n唔使改格式，照住下面例子換內容就得。\n請只貼教會已獲授權或公有領域嘅譯本文字。\n\n# 約翰福音 3:16 | 和合本（1919）\n神愛世人，甚至將他的獨生子賜給他們，叫一切信他的，不至滅亡，反得永生。\n\n---\n\n# 詩篇 23:1 | 和合本（1919）\n耶和華是我的牧者，我必不致缺乏。\n\n---\n\n# （出處） | （譯本）\n（喺呢度貼經文內容，可以多行）\n", "02-經文逐節範本.txt": "\n適合一段多節經文，想逐節或每兩節出一張 Slide。\n第一行：# 出處範圍 | 譯本\n之後每一節一行，行首寫節數。\n程式會自動按節數分頁，你可以揀每頁 1 節、2 節或 3 節。\n請只貼教會已獲授權或公有領域嘅譯本文字。\n\n# 詩篇 23:1-3 | 和合本（1919）\n1 耶和華是我的牧者，我必不致缺乏。\n2 他使我躺臥在青草地上，領我在可安歇的水邊。\n3 他使我的靈魂甦醒，為自己的名引導我走義路。\n", "03-經文批量匯入範本.csv": "出處,譯本,內容,備註,標籤\n約翰福音 3:16,和合本（1919）,神愛世人，甚至將他的獨生子賜給他們，叫一切信他的，不至滅亡，反得永生。,講道經文,救恩\n詩篇 23:1,和合本（1919）,耶和華是我的牧者，我必不致缺乏。,敬拜回應,安慰\n（出處）,（譯本）,（經文內容）,（備註，可省略）,（標籤，可省略）\n", "04-講道經文清單範本.txt": "\n適合牧者/講員預先俾經文清單，義工照單匯入。\n填好標題資料，每段經文一組，--- 分隔。\n如果程式已有該譯本文字，只寫出處程式會自動帶出內容；\n冇嘅話喺「內容」貼上已獲授權文字。\n\n標題：（講道題目）\n講員：（姓名）\n日期：（年-月-日）\n譯本：（預設譯本）\n\n---\n\n出處：約翰福音 3:16\n用途：講道經文\n內容：神愛世人，甚至將他的獨生子賜給他們，叫一切信他的，不至滅亡，反得永生。\n\n---\n\n出處：詩篇 23:1\n用途：回應經文\n內容：耶和華是我的牧者，我必不致缺乏。\n\n---\n\n出處：（出處）\n用途：（講道經文／回應經文／金句）\n內容：（貼經文，或留空由程式帶出）\n"};

VERSE_TEMPLATES["00-README-English.txt"] = "WorshipStage HK — Adding Scripture Manually: Template Pack (English guide)\n\nFour methods, easiest first:\n\n1. 01-經文快速貼上範本.txt (recommended)\n   Paste verses received by WhatsApp/email into \"Paste import\" in the\n   app, or save as .txt and import from Google Drive / OneDrive /\n   the iPad Files app. Format: \"# Reference | Translation\", then the\n   text, groups separated by a line with ---.\n\n2. 02-經文逐節範本.txt\n   One verse per line starting with the verse number; the app paginates\n   automatically (1-3 verses per slide).\n\n3. 03-經文批量匯入範本.csv\n   Fill in Excel / Google Sheets (Reference, Translation, Text, Note,\n   Tags) to import many passages at once. Save as CSV UTF-8.\n\n4. 04-講道經文清單範本.txt\n   The preacher provides the list in advance; import it as a service\n   running order.\n\nThe app also has template download buttons and a table-entry form\n(Reference / Translation / Text / Note) for volunteers who prefer\nnot to edit files.\n\nNote: the template files' examples are written in Traditional Chinese;\nyou can fill in English verse text and the app will still parse the\nreference and paginate.\n\nCopyright: only add translations your church is licensed to use or\nthat are in the public domain. The app shows the translation credit\non screen automatically.\n";

VERSE_TEMPLATES["00-说明-简体.txt"] = "敬拜投影台 WorshipStage HK — 经文手动加入范本包（简体说明）\n\n四种方法，按方便程度排：\n\n1. 01-经文快速贴上范本.txt（最推荐）\n   WhatsApp/电邮收到经文，照格式贴上程式「贴上汇入」，或存做 .txt 由\n   Google Drive / OneDrive / iPad 档案 App 汇入。\n\n2. 02-经文逐节范本.txt\n   一段多节经文逐节一行，程式自动分页出 Slide。\n\n3. 03-经文批量汇入范本.csv\n   用 Excel / Google 试算表填，一次过汇入好多段经文。\n   存档时选 CSV UTF-8，避免中文乱码。\n\n4. 04-讲道经文清单范本.txt\n   讲员预先给清单，义工照单汇入成一场聚会程序。\n\n程式入面亦会有「下载范本」钮同表格填写模式：\n出处／译本／内容／备注四格，填完按储存即入经文库，\n不懂改档案的义工都可以手动加入。\n\n注意：范本档案本身的格式例子以繁体写成，内容可填简体经文，\n程式照样辨认出处同分页。\n\n版权提醒：请只加入教会已获授权或公有领域的译本文字，\n投影时程式会自动显示译本出处。\n";

/* ---------- navigation ---------- */
var VIEWS = [
{id:'home', key:'navHome', simple:true}, {id:'scripture', key:'navScripture', simple:true},
{id:'lyrics', key:'navLyrics', simple:true}, {id:'slides', key:'navSlides', simple:true},
{id:'import', key:'navImport', simple:true}, {id:'instant', key:'navInstant', simple:true},
{id:'project', key:'navProject', simple:true}, {id:'history', key:'navHistory', simple:true},
{id:'media', key:'navMedia'}, {id:'service', key:'navService'}, {id:'stage', key:'navStage'},
{id:'data', key:'navData'}, {id:'ai', key:'navAi'}, {id:'help', key:'navHelp', simple:true},
{id:'settings', key:'navSettings', simple:true}
];
var currentView = 'home';
function renderTabs() {
$('#tabs').innerHTML = VIEWS.filter(function (v) { return state.mode === 'advanced' || v.simple; })
.map(function (v) { return '<button data-view="' + v.id + '" aria-current="' + (currentView === v.id ? 'page' : 'false') + '">' + esc(t(v.key)) + '</button>'; }).join('');
$$('#tabs button').forEach(function (b) { b.onclick = function () { showView(b.getAttribute('data-view')); }; });
}
function showView(id) {
currentView = id;
renderTabs();
var main = $('#main');
main.innerHTML = '';
var fn = {home:viewHome, scripture:viewScripture, lyrics:viewLyrics, slides:viewSlides, import:viewImport,
instant:viewInstant, project:viewProject, history:viewHistory, media:viewMedia, service:viewService, stage:viewStage,
data:viewData, ai:viewAi, help:viewHelp, settings:viewSettings}[id] || viewHome;
fn(main);
window.scrollTo(0, 0);
}
function el(html) { var d = document.createElement('div'); d.innerHTML = html; return d; }
function previewLiveHTML() {
return '<div class="pv-grid">' +
'<div class="pv-box"><div class="pv-label"><span><span class="dot"></span> ' + esc(t('previewZone')) + '</span><span class="muted small" id="pvTitle"></span></div>' +
'<div class="screen" id="pvScreen"></div></div>' +
'<div class="pv-box live"><div class="pv-label"><span><span class="dot"></span> ' + esc(t('live')) + '</span><span class="muted small" id="liveTitle"></span></div>' +
'<div class="screen" id="liveScreen"></div></div></div>' +
'<div class="row" style="margin-top:12px">' +
'<button class="btn" id="pvPrev">◀ ' + esc(t('prev')) + '</button>' +
'<span id="pvProgress" class="muted" aria-live="polite"></span>' +
'<button class="btn" id="pvNext">' + esc(t('next')) + ' ▶</button>' +
(state.mode === 'advanced' ? '<button class="btn accent" id="takeBtn" style="font-size:1.15em">' + esc(t('takeLive')) + '</button>' : '') +
'<button class="btn primary" id="projectBtn">⛶ ' + esc(t('startProject')) + '</button></div>' +
'<h3>' + esc(t('slideGrid')) + '</h3><div class="slide-grid" id="deckGrid"></div>';
}
function bindPreviewLive(root) {
var prev = $('#pvPrev', root), next = $('#pvNext', root);
if (prev) prev.onclick = function () { stepPreview(-1); };
if (next) next.onclick = function () { stepPreview(1); };
var take = $('#takeBtn', root); if (take) take.onclick = function () { takeLive(); toast(t('live')); };
var proj = $('#projectBtn', root); if (proj) proj.onclick = openProjector;
renderPreviewLive();
}
function stepPreview(d) {
if (!previewDeck.slides.length) return;
previewIdx = Math.max(0, Math.min(previewDeck.slides.length - 1, previewIdx + d));
if (state.mode === 'simple') { liveDeck = JSON.parse(JSON.stringify(previewDeck)); liveIdx = previewIdx; broadcastStage(); }
renderPreviewLive();
}
function renderPreviewLive() {
var pv = $('#pvScreen'), lv = $('#liveScreen');
if (pv) paintScreen(pv, previewDeck.slides[previewIdx], { overlay: true });
if (lv) paintScreen(lv, liveDeck.slides[liveIdx], { overlay: true });
var pt = $('#pvTitle'); if (pt) pt.textContent = previewDeck.title || '';
var lt = $('#liveTitle'); if (lt) lt.textContent = liveDeck.title || '';
var pp = $('#pvProgress');
if (pp) pp.textContent = previewDeck.slides.length ? (previewIdx + 1) + ' / ' + previewDeck.slides.length : t('emptyDeck');
var grid = $('#deckGrid');
if (grid) {
grid.innerHTML = previewDeck.slides.map(function (s, i) {
return '<button class="thumb" data-i="' + i + '" aria-current="' + (i === previewIdx) + '"><span class="screen" style="aspect-ratio:16/9">' +
renderSlideHTML(s, {}) + '</span><span class="n">' + (i + 1) + '. ' + esc((slideText(s) || s.special || '').split('\n')[0].slice(0, 18)) + '</span></button>';
}).join('');
$$('.thumb', grid).forEach(function (b) {
b.onclick = function () {
previewIdx = +b.getAttribute('data-i');
if (state.mode === 'simple') { liveDeck = JSON.parse(JSON.stringify(previewDeck)); liveIdx = previewIdx; broadcastStage(); }
renderPreviewLive();
};
});
hydrateMedia(grid).then(function () { autoFit(grid); });
}
}

/* ---------- home ---------- */
function viewHome(main) {
main.appendChild(el(
'<h1>' + esc(t('homeTitle')) + '</h1>' +
'<div class="steps"><span>' + esc(t('homeStep1')) + '</span><span>' + esc(t('homeStep2')) + '</span><span>' + esc(t('homeStep3')) + '</span></div>' +
'<p class="muted">' + esc(t('modeHint')) + ' ' + esc(state.mode === 'simple' ? t('directLive') : t('previewTake')) + '</p>' +
'<div class="entries">' +
'<button class="entry" data-go="scripture">📖 ' + esc(t('homeScripture')) + '<span class="sub">約3:16 · 詩23</span></button>' +
'<button class="entry" data-go="lyrics">🎵 ' + esc(t('homeLyrics')) + '<span class="sub">.txt · Drive / OneDrive</span></button>' +
'<button class="entry" data-go="slides">🖼 ' + esc(t('homeSlides')) + '<span class="sub">16:9 · 4:3</span></button>' +
'<button class="entry" data-go="import">🎬 ' + esc(t('navImport')) + '<span class="sub">MP4 · JPG · PDF</span></button>' +
'<button class="entry" data-go="instant">💬 ' + esc(t('homeInstant')) + '</button>' +
'<button class="entry" data-go="instant">📣 ' + esc(t('homeAnnounce')) + '<span class="sub">' + esc(t('navAnnounce')) + '</span></button>' +
'<button class="entry" data-go="history">🕘 ' + esc(t('homeHistory')) + '<span class="sub">30 · 10</span></button>' +
'<button class="entry gold" data-go="project">⛶ ' + esc(t('homeProject')) + '</button>' +
'</div>' +
'<label for="globalSearch">' + esc(t('searchAll')) + '</label>' +
'<input id="globalSearch" type="search" autocomplete="off" placeholder="' + esc(t('searchAll')) + '"><div id="searchResults"></div>' +
'<div class="card">' + previewLiveHTML() + '</div>'));
$$('[data-go]', main).forEach(function (b) { b.onclick = function () { showView(b.getAttribute('data-go')); }; });
bindPreviewLive(main);
$('#globalSearch', main).addEventListener('input', function (e) {
var q = e.target.value.trim().toLowerCase();
var box = $('#searchResults', main);
if (!q) { box.innerHTML = ''; return; }
var hits = [];
state.songs.forEach(function (s, i) { if (C.songMatches(s, q, '', '')) hits.push({ label: '🎵 ' + s.title, go: function () { loadSong(i); showView('lyrics'); } }); });
state.favVerses.concat(state.recentVerses).forEach(function (r) { if (r.toLowerCase().indexOf(q) >= 0) hits.push({ label: '📖 ' + r, go: function () { showView('scripture'); setTimeout(function () { var i = $('#refInput'); if (i) { i.value = r; lookupScripture(); } }, 30); } }); });
if (state.editorDeck) state.editorDeck.slides.forEach(function (s, i) { if (slideText(s).toLowerCase().indexOf(q) >= 0) hits.push({ label: '🖼 Slide ' + (i + 1) + ' ' + slideText(s).split('\n')[0].slice(0, 24), go: function () { showView('slides'); } }); });
state.media.forEach(function (m) { if (m.name.toLowerCase().indexOf(q) >= 0) hits.push({ label: '🎬 ' + m.name, go: function () { if (state.mode === 'simple') { state.mode = 'advanced'; applyMode(); } showView('media'); } }); });
box.innerHTML = hits.length ? hits.slice(0, 20).map(function (h, i) { return '<button class="chip" data-hit="' + i + '">' + esc(h.label) + '</button>'; }).join('') : '<p class="muted">' + esc(t('noResult')) + '</p>';
$$('[data-hit]', box).forEach(function (b) { b.onclick = function () { hits[+b.getAttribute('data-hit')].go(); }; });
});
}

/* ---------- scripture (full Bible, lazy per-book load) ---------- */
var curVerses = [], curRef = null, curTranslation = 'CUV';
var bibleBooks = { CUV: {}, WEB: {} }, bibleLoading = {};
window.__BIBLE_BOOK__ = function (tr, book, data) {
if (!bibleBooks[tr]) bibleBooks[tr] = {};
bibleBooks[tr][book] = data;
};
function loadBibleBook(tr, bookId) {
if (bibleBooks[tr] && bibleBooks[tr][bookId]) return Promise.resolve(bibleBooks[tr][bookId]);
var key = tr + '/' + bookId;
if (bibleLoading[key]) return bibleLoading[key];
bibleLoading[key] = new Promise(function (resolve) {
var script = document.createElement('script');
script.src = 'bible/' + tr + '/' + bookId + '.js';
script.onload = function () { resolve((bibleBooks[tr] || {})[bookId] || null); };
script.onerror = function () { delete bibleLoading[key]; resolve(null); };
document.head.appendChild(script);
});
return bibleLoading[key];
}
function demoVerses(tr, ref) {
var src = BIBLE.DEMO[tr] || {};
var out = [];
for (var ch = ref.chapter; ch <= ref.endChapter; ch++) {
var chapterData = src[ref.bookId + ' ' + ch] || {};
Object.keys(chapterData).map(Number).sort(function (a, b) { return a - b; }).forEach(function (n) {
if (ref.wholeChapter || (n >= ref.verseStart && n <= ref.verseEnd)) out.push({ n: n, chapter: ch, text: chapterData[n] });
});
}
return out;
}
async function lookupScripture() {
var input = $('#refInput'); if (!input) return;
var ref = C.parseReference(input.value);
var msg = $('#refMsg');
if (!ref) { if (msg) msg.innerHTML = '<div class="notice error-box">' + esc(t('refInvalid')) + '</div>'; return; }
curRef = ref; curTranslation = $('#transSelect') ? $('#transSelect').value : 'CUV';
var verses = [], loadFailed = false;
if (curTranslation === 'IMPORTED') {
var src = state.importedVerses;
for (var ch = ref.chapter; ch <= ref.endChapter; ch++) {
var chapterData = src[ref.bookId + ' ' + ch] || {};
Object.keys(chapterData).map(Number).sort(function (a, b) { return a - b; }).forEach(function (n) {
if (ref.wholeChapter || (ch === ref.chapter && ch === ref.endChapter && n >= ref.verseStart && n <= ref.verseEnd) ||
(ch === ref.chapter && ch !== ref.endChapter && n >= ref.verseStart) ||
(ch === ref.endChapter && ch !== ref.chapter && n <= ref.verseEnd) ||
(ch > ref.chapter && ch < ref.endChapter)) verses.push({ n: n, chapter: ch, text: chapterData[n] });
});
}
} else {
if (msg) msg.innerHTML = '<div class="notice">' + esc(t('loadingBible')) + '</div>';
var chapters = await loadBibleBook(curTranslation, ref.bookId);
if (chapters) verses = C.versesFromBook(chapters, ref);
else { loadFailed = true; verses = demoVerses(curTranslation, ref); }
}
curVerses = verses;
if (!verses.length) {
if (msg) msg.innerHTML = '<div class="notice error-box">' + esc(t(loadFailed ? 'bibleLoadFail' : 'refNotFound')) + '</div>';
return;
}
if (msg) msg.innerHTML = '';
state.recentVerses = [ref.labelZh].concat(state.recentVerses.filter(function (r) { return r !== ref.labelZh; })).slice(0, 12);
save();
buildVerseDeck();
}
function translationLabel() {
var tr = BIBLE.TRANSLATIONS.filter(function (x) { return x.id === curTranslation; })[0];
if (curTranslation === 'IMPORTED') return state.importedLabel || t('translation');
return state.lang === 'en' ? tr.labelEn : tr.labelZh;
}
function buildVerseDeck() {
if (!curRef || !curVerses.length) return;
var perPage = +($('#versesPerPage') ? $('#versesPerPage').value : 1);
var pages = C.paginateVerses(curVerses, perPage);
var deck = emptyDeck(curRef.labelZh);
deck.kind = 'scripture';
deck.slides = pages.map(function (page) {
var slide = C.makeSlide('verse');
slide.bg = { kind: 'inherit' };
slide.elements[0].text = page.map(function (v) { return v.n + ' ' + v.text; }).join('\n');
slide.elements[0].fontSize = perPage === 1 ? 6.8 : perPage === 2 ? 5.6 : 4.8;
slide.elements[1].text = curRef.labelZh + ' · ' + translationLabel();
slide.note = curRef.labelZh;
return slide;
});
setPreview(deck, 0);
}
function viewScripture(main) {
main.appendChild(el(
'<h1>' + esc(t('scriptureTitle')) + '</h1>' +
'<div class="notice">' + esc(t('demoNote')) + '</div>' +
'<label for="refInput">' + esc(t('scriptureRef')) + '</label>' +
'<div class="row"><input id="refInput" class="grow" value="約翰福音3:16" autocomplete="off">' +
'<button class="btn primary" id="lookupBtn">' + esc(t('lookup')) + '</button></div>' +
'<div class="row"><div class="grow"><label for="transSelect">' + esc(t('translation')) + '</label><select id="transSelect">' +
BIBLE.TRANSLATIONS.map(function (tr) { return '<option value="' + tr.id + '">' + esc(state.lang === 'en' ? tr.labelEn : tr.labelZh) + '</option>'; }).join('') +
'</select></div><div class="grow"><label for="versesPerPage">' + esc(t('versesPerPage')) + '</label>' +
'<select id="versesPerPage"><option>1</option><option>2</option><option>3</option></select></div></div>' +
'<div class="row"><div class="grow"><label for="bookSelect">' + esc(t('book')) + '</label><select id="bookSelect">' +
C.BOOKS.map(function (b) { return '<option value="' + b.id + '"' + (b.id === 'JHN' ? ' selected' : '') + '>' + esc(state.lang === 'en' ? b.en : b.zh) + '</option>'; }).join('') +
'</select></div><div class="grow"><label for="chapterSelect">' + esc(t('chapter')) + '</label><select id="chapterSelect"></select></div>' +
'<div class="grow"><label for="verseFromSelect">' + esc(t('verseFrom')) + '</label><select id="verseFromSelect"></select></div>' +
'<div class="grow"><label for="verseToSelect">' + esc(t('verseTo')) + '</label><select id="verseToSelect"></select></div>' +
'<label class="check"><input type="checkbox" id="wholeChapterCheck"> ' + esc(t('wholeChapterOpt')) + '</label></div>' +
'<div id="refMsg"></div>' +
'<div class="row" style="margin-top:12px">' +
'<button class="btn" id="favBtn">★ ' + esc(t('favourite')) + '</button>' +
'<button class="btn" id="readBtn">🔊 ' + esc(t('readAloud')) + '</button>' +
'<button class="btn" id="verseSlidesBtn">' + esc(t('makeSlides')) + '</button>' +
'<button class="btn" id="verseServiceBtn">' + esc(t('addToService')) + '</button>' +
'<button class="btn" id="importVersesBtn">' + esc(t('importVerses')) + '</button></div>' +
'<p class="muted small">' + esc(t('importVersesHint')) + '</p>' +
'<h3>' + esc(t('favourite')) + '</h3><div id="favList"></div>' +
 '<h3>' + esc(t('recent')) + '</h3><div id="recentList"></div>' +
'<div id="verseTools"></div>' +
'<div class="card">' + previewLiveHTML() + '</div>'));
function chips(list, boxId) {
var box = $(boxId, main);
box.innerHTML = list.length ? list.map(function (r) { return '<button class="chip" data-ref="' + esc(r) + '">' + esc(r) + '</button>'; }).join('') : '<span class="muted">—</span>';
$$('[data-ref]', box).forEach(function (b) { b.onclick = function () { $('#refInput', main).value = b.getAttribute('data-ref'); lookupScripture(); }; });
}
chips(state.favVerses, '#favList'); chips(state.recentVerses, '#recentList');
$('#lookupBtn', main).onclick = lookupScripture;
$('#refInput', main).addEventListener('keydown', function (e) { if (e.key === 'Enter') lookupScripture(); });
$('#versesPerPage', main).onchange = buildVerseDeck;
$('#transSelect', main).onchange = lookupScripture;
$('#favBtn', main).onclick = function () {
if (!curRef) return;
if (state.favVerses.indexOf(curRef.labelZh) < 0) state.favVerses.unshift(curRef.labelZh);
save(); chips(state.favVerses, '#favList'); toast(t('saved'));
};
$('#readBtn', main).onclick = function () {
if (!('speechSynthesis' in window)) { toast(t('error') + ': TTS'); return; }
if (speechSynthesis.speaking) { speechSynthesis.cancel(); return; }
var text = curVerses.map(function (v) { return v.text; }).join('');
var u = new SpeechSynthesisUtterance(text);
u.lang = curTranslation === 'WEB' ? 'en-US' : 'zh-HK';
var voice = speechSynthesis.getVoices().filter(function (v) { return v.lang === u.lang; })[0];
if (voice) u.voice = voice;
u.rate = 0.92;
speechSynthesis.speak(u);
};
$('#verseSlidesBtn', main).onclick = function () {
if (!curVerses.length) return;
state.editorDeck = { title: curRef.labelZh, aspect: '16:9', slides: C.slidesFromVerses(curVerses, curRef.labelZh, translationLabel()) };
save(); showView('slides');
};
$('#verseServiceBtn', main).onclick = function () { addDeckToService(previewDeck); };
$('#importVersesBtn', main).onclick = function () {
pickFile('.txt,text/plain', false, async function (files) {
var text = await files[0].text();
var result = C.parseVerseImport(text);
Object.keys(result.verses).forEach(function (k) {
state.importedVerses[k] = Object.assign(state.importedVerses[k] || {}, result.verses[k]);
});
state.importedLabel = files[0].name.replace(/\.txt$/i, '');
save();
toast(t('done') + ': ' + result.count + ' (' + result.skipped + ' skipped)');
$('#transSelect', main).value = 'IMPORTED';
lookupScripture();
});
};
function pickerBook() { return C.BOOKS.filter(function (b) { return b.id === $('#bookSelect', main).value; })[0]; }
function fillChapters(keep) {
var book = pickerBook(), sel = $('#chapterSelect', main), cur = keep || sel.value || 3;
sel.innerHTML = '';
for (var i = 1; i <= book.chapters; i++) sel.innerHTML += '<option' + (i === +cur ? ' selected' : '') + '>' + i + '</option>';
}
async function fillVerses(keepFrom, keepTo) {
var tr = $('#transSelect', main).value;
var fromSel = $('#verseFromSelect', main), toSel = $('#verseToSelect', main);
var count = 50;
if (tr !== 'IMPORTED') {
var chapters = await loadBibleBook(tr, $('#bookSelect', main).value);
if (chapters && chapters[+$('#chapterSelect', main).value - 1]) count = chapters[+$('#chapterSelect', main).value - 1].length;
}
fromSel.innerHTML = ''; toSel.innerHTML = '';
for (var i = 1; i <= count; i++) {
fromSel.innerHTML += '<option' + (i === +(keepFrom || fromSel.value || 16) ? ' selected' : '') + '>' + i + '</option>';
toSel.innerHTML += '<option' + (i === +(keepTo || toSel.value || keepFrom || 16) ? ' selected' : '') + '>' + i + '</option>';
}
}
function pickerLookup() {
var book = pickerBook();
var ref = book.zh + $('#chapterSelect', main).value;
if (!$('#wholeChapterCheck', main).checked) {
var from = +$('#verseFromSelect', main).value, to = +$('#verseToSelect', main).value;
ref += ':' + from + (to > from ? '-' + to : '');
}
$('#refInput', main).value = ref;
lookupScripture();
}
$('#bookSelect', main).onchange = async function () { fillChapters(1); await fillVerses(1, 1); pickerLookup(); };
$('#chapterSelect', main).onchange = async function () { await fillVerses(1, 1); pickerLookup(); };
$('#verseFromSelect', main).onchange = function () {
if (+$('#verseToSelect', main).value < +$('#verseFromSelect', main).value) $('#verseToSelect', main).value = $('#verseFromSelect', main).value;
pickerLookup();
};
$('#verseToSelect', main).onchange = pickerLookup;
$('#wholeChapterCheck', main).onchange = pickerLookup;
fillChapters(3);
fillVerses(16, 16);
bindPreviewLive(main);
bindVerseTools(main);
lookupScripture();
}

/* ---------- file helpers ---------- */
function pickFile(accept, multiple, cb) {
var input = $('#filePicker');
input.accept = accept || '';
input.multiple = !!multiple;
input.value = '';
input.onchange = function () { if (input.files.length) cb(Array.prototype.slice.call(input.files)); };
input.click();
}
async function shareOrDownload(name, blob) {
var file = new File([blob], name, { type: blob.type || 'text/plain' });
if (navigator.canShare && navigator.canShare({ files: [file] })) {
try { await navigator.share({ files: [file], title: name }); return; } catch (e) { if (e.name === 'AbortError') return; }
}
var a = document.createElement('a');
a.href = URL.createObjectURL(blob); a.download = name; a.click();
setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
}
function downloadText(name, text) { return shareOrDownload(name, new Blob([text], { type: 'text/plain;charset=utf-8' })); }

/* ---------- lyrics ---------- */
var curSongIdx = -1;
var curTranspose = 0, curCapo = 0;
function songFromForm(root) {
return {
title: $('#songTitle', root).value.trim() || '未命名',
author: $('#songAuthor', root).value.trim(), ccli: $('#songCcli', root).value.trim(),
copyright: $('#songCopyright', root).value.trim(),
tags: $('#songTags', root) ? $('#songTags', root).value.trim() : '',
key: $('#songKey', root) ? $('#songKey', root).value.trim() : '',
bpm: $('#songBpm', root) ? $('#songBpm', root).value.trim() : '',
text: $('#songText', root).value, secondText: $('#songSecond', root).value,
chords: $('#songChords', root).value, fav: false
};
}
function stripInlineChords(line) {
return String(line || '').replace(/\[([A-G][^\]]*)\]/g, function (whole, inner) {
return inner.trim().split(/\s+/).every(function (x) { return C.transposeChord(x, 0) === x; }) ? '' : whole;
}).replace(/\s{2,}/g, ' ').trim();
}
function buildLyricDeck(song, perPage, transpose) {
transpose = transpose || 0;
var lyricSlides = C.paginateLyrics(song.text, song.secondText, perPage);
var deck = emptyDeck(song.title);
deck.kind = 'lyrics';
deck.song = { title: song.title, author: song.author || '', ccli: song.ccli || '' };
var chordSource = song.chords || C.extractChords(song.text).join(' ');
deck.chords = chordSource ? C.transposeChords(chordSource, transpose) : '';
var footer = C.copyrightLine(song);
deck.slides = lyricSlides.map(function (ls) {
var slide = C.makeSlide('lyrics');
slide.bg = { kind: 'inherit' };
slide.chords = deck.chords;
slide.note = song.title + (ls.section ? ' [' + ls.section + ']' : '');
var lines = [];
ls.lines.forEach(function (l, i) { lines.push(stripInlineChords(l)); if (ls.second[i]) lines.push(ls.second[i]); });
slide.elements[0].text = lines.join('\n');
slide.elements[0].fontSize = perPage <= 2 ? 8 : perPage === 3 ? 7 : perPage === 4 ? 6.2 : 4.8;
if (footer) slide.elements.push(C.makeElement('text', { text: footer, x: 15, y: 91, w: 70, h: 6, fontSize: 2.4, bold: false }));
if (ls.section) slide.elements.push(C.makeElement('text', { text: ls.section, x: 4, y: 3, w: 24, h: 6, fontSize: 2.8, bold: false, align: 'left' }));
return slide;
});
return deck;
}
function loadSong(i) {
curSongIdx = i;
var s = state.songs[i];
if (!s) return;
setPreview(buildLyricDeck(s, 4), 0);
}
function viewLyrics(main) {
main.appendChild(el(
'<h1>' + esc(t('lyricsTitle')) + '</h1>' +
'<div class="row"><button class="btn primary" id="importSongBtn">' + esc(t('importTxt')) + '</button>' +
'<button class="btn" id="demoSongBtn">' + esc(t('demoSong')) + '</button>' +
'<button class="btn" id="exportAllSongsBtn">' + esc(t('exportTxt')) + ' (all)</button></div>' +
'<p class="muted small">' + esc(t('cloudEasyHint')) + '</p>' +
'<label for="songTitle">' + esc(t('songTitle')) + '</label><input id="songTitle">' +
'<div class="row"><div class="grow"><label for="songAuthor">' + esc(t('author')) + '</label><input id="songAuthor"></div>' +
'<div class="grow"><label for="songCcli">' + esc(t('ccli')) + '</label><input id="songCcli"></div></div>' +
'<label for="songCopyright">' + esc(t('copyright')) + '</label><input id="songCopyright">' +
'<div class="row"><div class="grow"><label for="songTags">' + esc(t('songTags')) + '</label><input id="songTags" placeholder="敬拜, 聖誕"></div>' +
'<div class="grow"><label for="songKey">' + esc(t('songKey')) + '</label><input id="songKey" placeholder="G"></div>' +
'<div class="grow"><label for="songBpm">' + esc(t('songBpm')) + '</label><input id="songBpm" type="number" min="0" placeholder="72"></div></div>' +
'<label for="songText">' + esc(t('lyricsText')) + '</label><textarea id="songText" rows="9"></textarea>' +
'<label for="songSecond">' + esc(t('secondLang')) + '</label><textarea id="songSecond" rows="4"></textarea>' +
'<label for="songChords">' + esc(t('chords')) + '</label><input id="songChords" placeholder="G  C  D  Em">' +
'<div class="row" style="margin-top:10px"><strong>' + esc(t('transpose')) + '</strong>' +
'<button class="btn small" id="transposeDown" aria-label="-1">−1</button>' +
'<span id="transposeVal" aria-live="polite">0 ' + esc(t('semitones')) + '</span>' +
'<button class="btn small" id="transposeUp" aria-label="+1">+1</button>' +
'<label>' + esc(t('capo')) + ' <select id="capoSelect" style="width:auto">' +
[0,1,2,3,4,5,6,7].map(function (n) { return '<option>' + n + '</option>'; }).join('') + '</select></label>' +
'<span id="keyDisplay" class="muted" aria-live="polite"></span></div>' +
'<div class="row"><div class="grow"><label for="linesPerPage">' + esc(t('linesPerPage')) + '</label>' +
'<select id="linesPerPage"><option>2</option><option>3</option><option selected>4</option><option>6</option></select></div></div>' +
'<div class="row" style="margin-top:12px">' +
'<button class="btn primary" id="songPreviewBtn">' + esc(t('preview')) + '</button>' +
'<button class="btn" id="saveSongBtn">' + esc(t('saveSong')) + '</button>' +
'<button class="btn" id="exportSongBtn">' + esc(t('exportTxt')) + '</button>' +
'<button class="btn" id="songSlidesBtn">' + esc(t('makeSlides')) + '</button>' +
'<button class="btn" id="songServiceBtn">' + esc(t('addToService')) + '</button></div>' +
'<h3>' + esc(t('jumpSection')) + '</h3><div id="sectionChips"></div>' +
'<h3>' + esc(t('songLibrary')) + '</h3>' +
'<input id="songSearch" type="search" placeholder="' + esc(t('search')) + '">' +
'<div class="row"><div class="grow"><label for="songTagFilter">' + esc(t('filterTag')) + '</label><select id="songTagFilter"></select></div>' +
'<div class="grow"><label for="songKeyFilter">' + esc(t('filterKey')) + '</label><select id="songKeyFilter"></select></div></div>' +
'<div id="songList"></div>' +
'<div class="card"><h2>' + esc(t('ccliLog')) + '</h2><p class="muted small">' + esc(t('ccliLogHint')) + '</p>' +
'<div id="ccliList"></div>' +
'<div class="row" style="margin-top:10px"><button class="btn primary" id="exportCcliBtn">' + esc(t('exportCcliCsv')) + '</button>' +
'<button class="btn danger" id="clearCcliBtn">' + esc(t('clearCcliLog')) + '</button></div>' +
'<div class="notice">' + esc(t('streamingNote')) + '</div></div>' +
'<div class="card">' + previewLiveHTML() + '</div>'));
function refreshPreview() {
var song = songFromForm(main);
var deck = buildLyricDeck(song, +$('#linesPerPage', main).value, curTranspose);
setPreview(deck, 0);
$('#transposeVal', main).textContent = (curTranspose > 0 ? '+' : '') + curTranspose + ' ' + t('semitones');
var baseKey = song.key || (C.extractChords(song.text)[0] || (song.chords || '').trim().split(/\s+/)[0] || '');
var sounding = baseKey ? C.transposeKey(baseKey, curTranspose) : '';
$('#keyDisplay', main).textContent = sounding ?
t('originalKey') + ': ' + sounding + ' · ' + t('playKey') + ': ' + C.capoKey(sounding, curCapo) +
(deck.chords ? ' · ' + deck.chords : '') : (deck.chords || '');
$('#sectionChips', main).innerHTML = C.sectionFirstPages(deck.slides).map(function (x) {
return '<button class="chip" data-sec="' + x.page + '">' + esc(x.section) + '</button>';
}).join('') || '<span class="muted">—</span>';
$$('[data-sec]', main).forEach(function (b) { b.onclick = function () { previewIdx = +b.getAttribute('data-sec'); if (state.mode === 'simple') takeLive(); renderPreviewLive(); }; });
}
function fillSongFilters() {
var tags = [], keys = [];
state.songs.forEach(function (s) {
C.parseTags(s.tags).forEach(function (tg) { if (tags.indexOf(tg) < 0) tags.push(tg); });
if (s.key && keys.indexOf(s.key) < 0) keys.push(s.key);
});
[['#songTagFilter', tags], ['#songKeyFilter', keys]].forEach(function (cfg) {
var sel = $(cfg[0], main), cur = sel.value;
sel.innerHTML = '<option value="">' + esc(t('allFilter')) + '</option>' +
cfg[1].sort().map(function (v) { return '<option' + (v === cur ? ' selected' : '') + '>' + esc(v) + '</option>'; }).join('');
});
}
function renderSongList() {
fillSongFilters();
var q = $('#songSearch', main).value || '';
var list = state.songs.map(function (s, i) { return { s: s, i: i }; })
.filter(function (x) { return C.songMatches(x.s, q, $('#songTagFilter', main).value, $('#songKeyFilter', main).value); });
$('#songList', main).innerHTML = list.length ? list.map(function (x) {
var meta = [x.s.key ? t('songKey') + ' ' + x.s.key : '', x.s.bpm ? x.s.bpm + ' BPM' : '',
C.parseTags(x.s.tags).join(', '), x.s.author || '', x.s.ccli ? 'CCLI ' + x.s.ccli : ''].filter(Boolean).join(' · ');
return '<div class="list-item"><span class="title">' + (x.s.fav ? '★ ' : '') + esc(x.s.title) +
(meta ? '<br><span class="muted small">' + esc(meta) + '</span>' : '') + '</span>' +
'<button class="btn small" data-load="' + x.i + '">' + esc(t('loadItem')) + '</button>' +
'<button class="btn small" data-fav="' + x.i + '">★</button>' +
'<button class="btn small danger" data-del="' + x.i + '">' + esc(t('delete')) + '</button></div>';
}).join('') : '<p class="muted">—</p>';
$$('[data-load]', main).forEach(function (b) { b.onclick = function () {
var s = state.songs[+b.getAttribute('data-load')]; curSongIdx = +b.getAttribute('data-load');
$('#songTitle', main).value = s.title; $('#songAuthor', main).value = s.author || '';
$('#songCcli', main).value = s.ccli || ''; $('#songCopyright', main).value = s.copyright || '';
$('#songText', main).value = s.text; $('#songSecond', main).value = s.secondText || '';
$('#songChords', main).value = s.chords || '';
$('#songTags', main).value = s.tags || ''; $('#songKey', main).value = s.key || ''; $('#songBpm', main).value = s.bpm || '';
curTranspose = 0; refreshPreview();
}; });
$$('[data-fav]', main).forEach(function (b) { b.onclick = function () { var s = state.songs[+b.getAttribute('data-fav')]; s.fav = !s.fav; save(); renderSongList(); }; });
$$('[data-del]', main).forEach(function (b) { b.onclick = function () { state.songs.splice(+b.getAttribute('data-del'), 1); save(); renderSongList(); }; });
}
$('#songPreviewBtn', main).onclick = refreshPreview;
$('#linesPerPage', main).onchange = refreshPreview;
$('#saveSongBtn', main).onclick = function () {
var song = songFromForm(main);
var existing = state.songs.findIndex(function (s) { return s.title === song.title; });
if (existing >= 0) state.songs[existing] = Object.assign(state.songs[existing], song);
else state.songs.push(song);
save(); renderSongList(); toast(t('saved'));
};
$('#exportSongBtn', main).onclick = function () {
var song = songFromForm(main);
downloadText(song.title + '.txt', C.exportSongsTxt([song]));
};
$('#exportAllSongsBtn', main).onclick = function () { downloadText('songs.txt', C.exportSongsTxt(state.songs)); };
$('#songSlidesBtn', main).onclick = function () {
var song = songFromForm(main);
var ls = C.paginateLyrics(song.text, song.secondText, +$('#linesPerPage', main).value);
state.editorDeck = { title: song.title, kind: 'lyrics', aspect: '16:9',
song: { title: song.title, author: song.author || '', ccli: song.ccli || '' },
slides: C.slidesFromLyrics(ls, song.title, C.copyrightLine(song)) };
save(); showView('slides');
};
$('#songServiceBtn', main).onclick = function () { refreshPreview(); addDeckToService(previewDeck); };
$('#demoSongBtn', main).onclick = function () {
$('#songTitle', main).value = 'Amazing Grace (public domain demo)';
$('#songAuthor', main).value = 'John Newton, 1779';
$('#songCopyright', main).value = 'Public domain';
$('#songTags', main).value = 'hymn, demo'; $('#songKey', main).value = 'G'; $('#songBpm', main).value = '72';
$('#songChords', main).value = 'G C G D';
$('#songText', main).value = '[Verse 1]\nAmazing grace! how sweet the sound\nThat saved a wretch like me!\nI once was lost, but now am found;\nWas blind, but now I see.\n\n[Chorus]\n（示範副歌位置 — 請換上教會已授權歌詞）';
refreshPreview();
};
$('#importSongBtn', main).onclick = function () {
pickFile('.txt,.xml,.pro,.pro6,.ewsx,.oszl,.osj,text/plain', true, async function (files) {
var added = 0;
for (var i = 0; i < files.length; i++) {
if (C.mediaKind(files[i].name, files[i].type) !== 'txt') {
await importPlatformFiles([files[i]], main);
continue;
}
var text = await files[i].text();
var songs = C.parseSongTxt(text, files[i].name.replace(/\.txt$/i, ''));
songs.forEach(function (s) { state.songs.push(Object.assign({ chords: '', fav: false }, s)); added++; });
}
save(); renderSongList(); toast(t('done') + ': ' + added);
});
};
$('#songSearch', main).addEventListener('input', renderSongList);
$('#songTagFilter', main).onchange = renderSongList;
$('#songKeyFilter', main).onchange = renderSongList;
$('#transposeDown', main).onclick = function () { curTranspose = Math.max(-11, curTranspose - 1); refreshPreview(); };
$('#transposeUp', main).onclick = function () { curTranspose = Math.min(11, curTranspose + 1); refreshPreview(); };
$('#capoSelect', main).onchange = function (e) { curCapo = +e.target.value || 0; refreshPreview(); };
function renderCcli() {
ensureV12State();
$('#ccliList', main).innerHTML = state.ccliLog.length ? state.ccliLog.slice().reverse().map(function (e) {
return '<div class="list-item"><span class="title">' + esc(e.date) + ' · ' + esc(e.title) +
'<br><span class="muted small">' + esc([e.author, e.ccli ? 'CCLI ' + e.ccli : ''].filter(Boolean).join(' · ')) + '</span></span></div>';
}).join('') : '<p class="muted">' + esc(t('ccliEmpty')) + '</p>';
}
$('#exportCcliBtn', main).onclick = function () {
shareOrDownload('ccli-report.csv', new Blob([C.ccliCsv(state.ccliLog)], { type: 'text/csv;charset=utf-8' }));
};
$('#clearCcliBtn', main).onclick = function () {
if (!confirm(t('confirmClearCcli'))) return;
state.ccliLog = []; save(); renderCcli();
};
bindPreviewLive(main);
renderSongList();
renderCcli();
if (state.songs.length) { /* keep form empty until user picks */ }
else $('#demoSongBtn', main).click();
}


/* ---------- recent history + auto-saved versions (v1.1.0) ---------- */
function historyIcon(type) {
return { scripture: '📖', lyrics: '🎵', slides: '🖼', media: '🎬', canva: '🎨', import: '📁', service: '📋', pptx: '📊' }[type] || '🕘';
}
function historyTypeLabel(type) {
var map = { scripture: 'typeScripture', lyrics: 'typeLyrics', slides: 'typeSlides', media: 'typeMedia',
canva: 'typeCanva', import: 'typeImport', service: 'typeService', pptx: 'typePptx' };
return t(map[type] || 'typeSlides');
}
function openHistoryEntry(entry, mode) {
if (entry.type === 'service' && entry.service) {
var svc = JSON.parse(JSON.stringify(entry.service));
var existing = state.services.filter(function (x) { return x.id === svc.id; })[0];
if (existing) { existing.name = svc.name; existing.items = svc.items; }
else state.services.push(svc);
state.currentServiceId = svc.id; save();
if (mode === 'project' && svc.items.length && svc.items[0].deck) {
setPreview(JSON.parse(JSON.stringify(svc.items[0].deck)), 0); takeLive(); openProjector(); return;
}
showView(state.mode === 'advanced' ? 'service' : 'history');
if (state.mode !== 'advanced') toast(t('restored') + ': ' + svc.name);
return;
}
if (entry.type === 'scripture' && !entry.deck && entry.ref) {
showView('scripture');
setTimeout(function () { var i = $('#refInput'); if (i) { i.value = entry.ref; lookupScripture(); if (mode === 'project') { takeLive(); openProjector(); } } }, 40);
return;
}
var deck = entry.deck ? JSON.parse(JSON.stringify(entry.deck)) : null;
if (!deck && entry.mediaId) {
var meta = state.media.filter(function (m) { return m.id === entry.mediaId; })[0];
if (meta && meta.kind !== 'pdf' && meta.kind !== 'audio') deck = deckFromMedia([meta], meta.name);
}
if (!deck) { showView('import'); return; }
if (mode === 'service') { addDeckToService(deck); return; }
if (entry.type === 'slides' || entry.type === 'pptx') {
state.editorDeck = JSON.parse(JSON.stringify(deck)); save();
if (mode === 'open') { showView('slides'); return; }
}
setPreview(deck, 0);
if (mode === 'project') { takeLive(); openProjector(); }
else showView(entry.type === 'scripture' ? 'scripture' : entry.type === 'lyrics' ? 'lyrics' : 'project');
}
function snapshotTitles(snap, kind) {
if (kind === 'service') return (snap.data.items || []).map(function (it, i) { return (i + 1) + '. ' + it.title; }).join('\n');
return (snap.data.slides || []).map(function (sl, i) {
var txt = (sl.elements || []).filter(function (e) { return e.type === 'text'; }).map(function (e) { return e.text; }).join(' ');
return (i + 1) + '. ' + (txt.split('\n')[0] || sl.special || '').slice(0, 40);
}).join('\n');
}
function viewHistory(main) {
ensureHistoryState();
var histBytes = JSON.stringify(state.history).length + JSON.stringify(state.snapshots).length;
main.appendChild(el(
'<h1>🕘 ' + esc(t('historyTitle')) + '</h1>' +
'<p class="muted">' + esc(t('historyHint')) + '</p>' +
'<p class="muted small">' + esc(t('storageHistory')) + ' ' + (histBytes / 1024).toFixed(0) + ' KB</p>' +
'<div class="row"><button class="btn danger" id="clearHistoryBtn">' + esc(t('clearHistory')) + '</button></div>' +
'<div id="historyList" style="margin-top:14px"></div>' +
'<div class="card"><h2>' + esc(t('snapshotsTitle')) + '</h2><p class="muted small">' + esc(t('snapshotsHint')) + '</p>' +
'<h3>' + esc(t('serviceSnapshots')) + '</h3><div id="svcSnaps"></div>' +
'<h3>' + esc(t('editorSnapshots')) + '</h3><div id="edSnaps"></div>' +
'<div id="snapPreview"></div></div>' +
'<div class="card">' + previewLiveHTML() + '</div>'));
function renderHistory() {
var box = $('#historyList', main);
box.innerHTML = state.history.length ? state.history.map(function (e) {
return '<div class="list-item"><span class="title" style="font-size:1.1em">' + historyIcon(e.type) + ' ' + esc(e.title) +
' <span class="muted small">' + esc(historyTypeLabel(e.type)) + ' · ' + esc(fmtTime(e.time)) + '</span></span>' +
'<button class="btn primary" data-hopen="' + e.id + '">' + esc(t('reopen')) + '</button>' +
(e.type !== 'service' ? '<button class="btn" data-hsvc="' + e.id + '">' + esc(t('addToService')) + '</button>' : '') +
'<button class="btn accent" data-hproj="' + e.id + '">⛶ ' + esc(t('projectNow')) + '</button>' +
'<button class="btn danger" data-hdel="' + e.id + '" aria-label="' + esc(t('delete')) + '">✕</button></div>';
}).join('') : '<p class="muted">' + esc(t('historyEmpty')) + '</p>';
function byId(id) { return state.history.filter(function (x) { return x.id === id; })[0]; }
$$('[data-hopen]', box).forEach(function (b) { b.onclick = function () { openHistoryEntry(byId(b.getAttribute('data-hopen')), 'open'); }; });
$$('[data-hsvc]', box).forEach(function (b) { b.onclick = function () { openHistoryEntry(byId(b.getAttribute('data-hsvc')), 'service'); }; });
$$('[data-hproj]', box).forEach(function (b) { b.onclick = function () { openHistoryEntry(byId(b.getAttribute('data-hproj')), 'project'); }; });
$$('[data-hdel]', box).forEach(function (b) { b.onclick = function () {
state.history = C.removeHistory(state.history, b.getAttribute('data-hdel')); save(); renderHistory();
}; });
}
function renderSnaps() {
[['service', '#svcSnaps', t('itemsCount')], ['editor', '#edSnaps', t('slidesCount')]].forEach(function (cfg) {
var kind = cfg[0], box = $(cfg[1], main);
var list = state.snapshots[kind];
box.innerHTML = list.length ? list.map(function (snap) {
return '<div class="list-item"><span class="title">' + esc(snap.title || '') +
' <span class="muted small">' + esc(fmtTime(snap.time)) + ' · ' + snap.count + ' ' + esc(cfg[2]) + '</span></span>' +
'<button class="btn" data-sprev="' + kind + ':' + snap.id + '">' + esc(t('snapshotPreview')) + '</button>' +
'<button class="btn primary" data-srestore="' + kind + ':' + snap.id + '">' + esc(t('restore')) + '</button></div>';
}).join('') : '<p class="muted">—</p>';
});
$$('[data-sprev]', main).forEach(function (b) { b.onclick = function () {
var parts = b.getAttribute('data-sprev').split(':');
var snap = state.snapshots[parts[0]].filter(function (x) { return x.id === parts[1]; })[0];
$('#snapPreview', main).innerHTML = '<div class="notice" style="white-space:pre-wrap">' +
esc(snap.title || '') + ' · ' + esc(fmtTime(snap.time)) + '\n' + esc(snapshotTitles(snap, parts[0])) + '</div>';
}; });
$$('[data-srestore]', main).forEach(function (b) { b.onclick = function () {
if (!confirm(t('confirmRestore'))) return;
var parts = b.getAttribute('data-srestore').split(':');
var kind = parts[0];
var current = kind === 'service'
? state.services.filter(function (x) { return x.id === state.currentServiceId; })[0]
: state.editorDeck;
var result = C.restoreSnapshot(state.snapshots[kind], parts[1],
current ? C.sanitizeForStorage(JSON.parse(JSON.stringify(current))) : null,
function (data) {
return { id: C.uid('snap'), time: Date.now(), title: data.name || data.title || '',
count: kind === 'service' ? (data.items || []).length : (data.slides || []).length, data: data };
});
if (!result) return;
state.snapshots[kind] = result.list;
if (kind === 'service') {
var svc = result.data;
var existing = state.services.filter(function (x) { return x.id === svc.id; })[0];
if (existing) { existing.name = svc.name; existing.items = svc.items; } else state.services.push(svc);
state.currentServiceId = svc.id;
} else {
state.editorDeck = result.data;
}
save(); renderSnaps(); toast(t('restored'));
}; });
}
$('#clearHistoryBtn', main).onclick = function () {
if (!confirm(t('confirmClearHistory'))) return;
state.history = []; save(); renderHistory();
};
bindPreviewLive(main);
renderHistory();
renderSnaps();
}

/* ---------- instant ---------- */
function viewInstant(main) {
main.appendChild(el(
'<h1>' + esc(t('instantTitle')) + '</h1>' +
'<label for="instantText">' + esc(t('instantText')) + '</label>' +
'<textarea id="instantText" rows="3" style="font-size:1.3em"></textarea>' +
'<div class="row" style="margin-top:10px">' +
'<button class="chip" data-preset="preset1">' + esc(t('preset1')) + '</button>' +
'<button class="chip" data-preset="preset2">' + esc(t('preset2')) + '</button>' +
'<button class="chip" data-preset="preset3">' + esc(t('preset3')) + '</button></div>' +
'<div class="row" style="margin-top:14px">' +
'<button class="btn accent" id="instantShow" style="font-size:1.2em">' + esc(t('showNow')) + '</button>' +
'<button class="btn" id="instantClear">' + esc(t('clear')) + '</button>' +
'<button class="btn primary" id="instantProject">⛶ ' + esc(t('startProject')) + '</button></div>' +
'<div class="card"><h2>' + esc(t('carouselTitle')) + '</h2><p class="muted small">' + esc(t('carouselHint')) + '</p>' +
'<label for="announceText">' + esc(t('announceText')) + '</label><textarea id="announceText" rows="3"></textarea>' +
'<div class="row" style="margin-top:10px"><button class="btn primary" id="addAnnounceBtn">' + esc(t('addAnnounce')) + '</button>' +
'<button class="btn" id="addDeckBtn">' + esc(t('addSlideGroup')) + '</button></div>' +
'<div class="row"><div class="grow"><label for="carouselImage">' + esc(t('addImageItem')) + '</label><select id="carouselImage"></select></div>' +
'<button class="btn" id="addImageBtn">' + esc(t('addImageItem')) + '</button></div>' +
'<div id="carouselList" style="margin-top:10px"></div>' +
'<div class="row"><label>' + esc(t('carouselSeconds')) + ' <input id="carouselSeconds" type="number" min="2" style="width:90px"></label>' +
'<label class="check"><input type="checkbox" id="carouselLoop"> ' + esc(t('carouselLoop')) + '</label>' +
'<div class="grow"><label for="carouselMusic">' + esc(t('carouselMusic')) + '</label><select id="carouselMusic"></select></div></div>' +
'<div class="row" style="margin-top:12px"><button class="btn accent" id="startCarouselBtn" style="font-size:1.15em">⛶ ' + esc(t('startCarousel')) + '</button>' +
'<button class="btn" id="stopCarouselBtn">' + esc(t('stopCarousel')) + '</button></div></div>' +
'<div class="card"><h2>' + esc(t('countdownToTitle')) + '</h2>' +
'<div class="row"><div class="grow"><label for="countdownTime">' + esc(t('countdownTargetTime')) + '</label>' +
'<input id="countdownTime" type="time"></div>' +
'<label class="check"><input type="checkbox" id="countdownAutoNext"> ' + esc(t('countdownAutoNext')) + '</label></div>' +
'<div class="row" style="margin-top:12px"><button class="btn accent" id="startCountdownToBtn" style="font-size:1.15em">⛶ ' + esc(t('startCountdownTo')) + '</button></div></div>' +
'<div class="card">' + previewLiveHTML() + '</div>'));
$$('[data-preset]', main).forEach(function (b) { b.onclick = function () { $('#instantText', main).value = t(b.getAttribute('data-preset')); }; });
$('#instantShow', main).onclick = function () {
overlayMsg = $('#instantText', main).value.trim();
broadcastStage(); renderPreviewLive();
if ($('#projector').classList.contains('on')) renderProjector();
};
$('#instantClear', main).onclick = function () {
overlayMsg = ''; $('#instantText', main).value = '';
broadcastStage(); renderPreviewLive();
if ($('#projector').classList.contains('on')) renderProjector();
};
$('#instantProject', main).onclick = openProjector;
bindPreviewLive(main);
bindAnnounce(main);
}

/* ---------- media import centre ---------- */
async function importMediaFiles(files, main) {
var added = [];
for (var i = 0; i < files.length; i++) {
var f = files[i];
var kind = C.mediaKind(f.name, f.type);
if (kind === 'ppt-old') { toast(t('pptOld')); var rp = $('#pptxReport', main); if (rp) rp.innerHTML = '<div class="notice error-box">' + esc(t('pptOld')) + '</div>'; continue; }
if (kind === 'pptx') { await importPptxFile(f, main); continue; }
if (kind === 'keynote') { await importKeynoteFile(f, main); continue; }
if (['song-xml', 'propresenter', 'ewsx', 'openlp-service', 'song-database'].indexOf(kind) >= 0) {
await importPlatformFiles([f], main); continue;
}
if (kind === 'unknown') { toast(t('unsupported') + ': ' + f.name); continue; }
if (f.size > 200 * 1024 * 1024 && !confirm(t('largeFile') + '\n' + f.name)) continue;
if (kind === 'txt') {
var songs = C.parseSongTxt(await f.text(), f.name.replace(/\.txt$/i, ''));
songs.forEach(function (s) { state.songs.push(Object.assign({ chords: '', fav: false }, s)); recordHistory('import', f.name, buildLyricDeck(Object.assign({ chords: '' }, s), 4)); });
toast(t('done') + ': ' + f.name);
continue;
}
var id = C.uid('media');
await mediaPut(id, f);
var meta = { id: id, name: f.name, kind: kind, size: f.size, fav: false, created: Date.now() };
state.media.unshift(meta);
added.push(meta);
recordHistory('import', f.name, kind === 'pdf' || kind === 'audio' ? null : deckFromMedia([meta], f.name), { mediaId: id });
if (kind === 'pdf') await openPdfPicker(meta, main);
}
save();
return added;
}
function mediaSlide(meta, opts) {
opts = opts || {};
var slide = C.makeSlide('image');
slide.bg = { kind: 'color', value: '#000000' };
slide.note = meta.name;
if (meta.kind === 'video') {
slide.elements = [{ id: C.uid('el'), type: 'video', mediaId: meta.id, x: 0, y: 0, w: 100, h: 100,
locked: false, hidden: false, opacity: 1, trimStart: opts.trimStart || 0, trimEnd: opts.trimEnd || 0,
loop: !!opts.loop, mute: opts.mute !== false, autoNext: !!opts.autoNext, subtitles: opts.subtitles || [] }];
} else {
slide.elements = [C.makeElement('image', { mediaId: meta.id, x: 0, y: 0, w: 100, h: 100, fit: opts.fit || 'contain', radius: 0 })];
if (opts.rotate) slide.elements[0].rotate = opts.rotate;
}
if (opts.autoAdvance) slide.autoAdvance = opts.autoAdvance;
return slide;
}
function deckFromMedia(metas, title, opts) {
var deck = emptyDeck(title || (metas[0] && metas[0].name) || '');
deck.kind = 'media';
deck.slides = metas.map(function (m) { return mediaSlide(m, opts); });
return deck;
}
/* ---------- Canva / PowerPoint / Keynote import ---------- */
function canvaDeck(parsed, title) {
var deck = emptyDeck(title || 'Canva');
deck.kind = 'canva';
var slide = C.makeSlide('blank');
slide.special = 'canva';
slide.canvaUrl = parsed.embedUrl;
slide.note = title || 'Canva';
slide.elements = [];
deck.slides = [slide];
return deck;
}
async function importPptxFile(file, main) {
var report = $('#pptxReport', main);
try {
if (typeof JSZip === 'undefined') throw new Error('JSZip missing');
var zip = await JSZip.loadAsync(file);
var presFile = zip.file('ppt/presentation.xml');
var presRelsFile = zip.file('ppt/_rels/presentation.xml.rels');
if (!presFile || !presRelsFile) throw new Error('not pptx');
var pres = C.parsePptxPresentation(await presFile.async('string'),
C.parseRels(await presRelsFile.async('string')));
if (!pres.slides.length) throw new Error('no slides');
var deck = emptyDeck(file.name.replace(/\.pptx$/i, ''));
deck.kind = 'pptx';
deck.aspect = Math.abs(pres.width / pres.height - 4 / 3) < 0.05 ? '4:3' : '16:9';
var allWarnings = [], imgCount = 0, textCount = 0;
for (var i = 0; i < pres.slides.length; i++) {
var path = pres.slides[i];
var slideFile = zip.file(path);
if (!slideFile) continue;
var relsPath = path.replace(/([^/]+)$/, '_rels/$1.rels');
var relsFile = zip.file(relsPath);
var rels = relsFile ? C.parseRels(await relsFile.async('string')) : {};
var parsed = C.parsePptxSlide(await slideFile.async('string'), rels, pres.width, pres.height);
parsed.warnings.forEach(function (w) { if (allWarnings.indexOf(w) < 0) allWarnings.push(w); });
var slide = C.makeSlide('blank');
slide.bg = parsed.bg;
slide.elements = [];
for (var j = 0; j < parsed.elements.length; j++) {
var elx = parsed.elements[j];
if (elx.type === 'image') {
var imgFile = zip.file(elx.mediaPath);
if (!imgFile) { if (allWarnings.indexOf('image-missing') < 0) allWarnings.push('image-missing'); continue; }
var blob = await imgFile.async('blob');
var mid = C.uid('media');
await mediaPut(mid, blob);
state.media.unshift({ id: mid, name: elx.mediaPath.split('/').pop(), kind: 'image', size: blob.size, fav: false, created: Date.now() });
imgCount++;
slide.elements.push(C.makeElement('image', { mediaId: mid, x: elx.x, y: elx.y, w: elx.w, h: elx.h, fit: 'contain', radius: 0 }));
} else {
textCount++;
slide.elements.push(C.makeElement('text', elx));
}
}
var notesRel = Object.keys(rels).map(function (k) { return rels[k]; })
.filter(function (r) { return /notesSlide/.test(r.type); })[0];
if (notesRel) {
var notesFile = zip.file(C.resolvePart('ppt/slides', notesRel.target));
if (notesFile) slide.note = C.parsePptxNotes(await notesFile.async('string'));
}
deck.slides.push(slide);
}
if (!deck.slides.length) throw new Error('no slides');
state.editorDeck = JSON.parse(JSON.stringify(deck));
save();
setPreview(deck, 0);
if (report) {
report.innerHTML = '<div class="notice"><strong>' + esc(t('pptxReport')) + '</strong>: ' +
deck.slides.length + ' slides · ' + textCount + ' text · ' + imgCount + ' images' +
(allWarnings.length ? '<br>' + esc(t('pptxWarn')) + ' [' + esc(allWarnings.join(', ')) + ']' : '') +
'<div class="row" style="margin-top:10px"><button class="btn small" id="pptxServiceBtn">' + esc(t('addToService')) + '</button></div></div>';
var b = $('#pptxServiceBtn', main);
if (b) b.onclick = function () { addDeckToService(deck); };
}
toast(t('done') + ': ' + file.name);
return deck;
} catch (e) {
if (report) report.innerHTML = '<div class="notice error-box">' + esc(t('pptxError')) + '</div>';
toast(t('pptxError'));
return null;
}
}
async function importKeynoteFile(file, main) {
var report = $('#pptxReport', main);
try {
if (typeof JSZip === 'undefined') throw new Error('JSZip missing');
var zip = await JSZip.loadAsync(file);
var names = Object.keys(zip.files);
var cls = C.keynoteClassify(names);
if (cls.type === 'preview-pdf') {
var pdfBlob = await zip.file(cls.path).async('blob');
var pdfFile = new File([pdfBlob], file.name.replace(/\.key$/i, '') + '.pdf', { type: 'application/pdf' });
if (report) report.innerHTML = '<div class="notice">' + esc(t('keynotePdf')) + '</div>';
await importMediaFiles([pdfFile], main);
renderMediaTools(main);
} else if (cls.type === 'cover-only') {
var jpgBlob = await zip.file(cls.path).async('blob');
var jpgFile = new File([jpgBlob], file.name.replace(/\.key$/i, '') + '-cover.jpg', { type: 'image/jpeg' });
var added = await importMediaFiles([jpgFile], main);
if (added.length) setPreview(deckFromMedia(added, added[0].name), 0);
renderMediaTools(main);
if (report) report.innerHTML = '<div class="notice">' + esc(t('keynoteCover')) + '</div>';
toast(t('keynoteCover'));
} else {
if (report) report.innerHTML = '<div class="notice error-box">' + esc(t('keynoteNone')) + '</div>';
toast(t('keynoteNone'));
}
} catch (e) {
if (report) report.innerHTML = '<div class="notice error-box">' + esc(t('pptxError')) + '</div>';
toast(t('pptxError'));
}
}
function viewImport(main) {
main.appendChild(el(
'<h1>' + esc(t('importTitle')) + '</h1>' +
'<p class="muted">' + esc(t('importHint')) + '</p>' +
'<div class="entries">' +
'<button class="entry primary" id="impVideo">🎬 ' + esc(t('importVideo')) + '<span class="sub">MP4 · MOV · WebM</span></button>' +
'<button class="entry primary" id="impImage">🖼 ' + esc(t('importImage')) + '<span class="sub">JPG · PNG · WebP</span></button>' +
'<button class="entry primary" id="impPdf">📄 ' + esc(t('importPdf')) + '<span class="sub">PDF</span></button>' +
'<button class="entry" id="impAudio">🎵 ' + esc(t('importMedia')) + '<span class="sub">' + esc(t('audioHint')) + '</span></button>' +
'<button class="entry" id="impPptx">📊 ' + esc(t('pptxTitle')) + '<span class="sub">.pptx · .key</span></button>' +
'<button class="entry" id="impCanva">🎨 ' + esc(t('canvaTitle')) + '<span class="sub">canva.com/design/…</span></button>' +
'</div>' +
'<div class="notice" id="dropZone">' + esc(t('dragDrop')) + '<br><span class="small muted" id="storageInfo"></span></div>' +
'<div class="card" id="canvaCard"><h2>🎨 ' + esc(t('canvaTitle')) + '</h2><p class="muted small">' + esc(t('canvaHint')) + '</p>' +
'<label for="canvaUrl">' + esc(t('canvaUrl')) + '</label><input id="canvaUrl" type="url" inputmode="url" placeholder="https://www.canva.com/design/…/view">' +
'<div class="row" style="margin-top:10px"><button class="btn primary" id="canvaPreviewBtn">' + esc(t('preview')) + '</button>' +
'<button class="btn" id="canvaServiceBtn">' + esc(t('addToService')) + '</button></div><div id="canvaMsg"></div></div>' +
'<div class="card" id="pptxCard"><h2>📊 ' + esc(t('pptxTitle')) + '</h2><p class="muted small">' + esc(t('pptxHint')) + '</p>' +
'<button class="btn primary" id="impPptx2">.pptx / .key</button><div id="pptxReport"></div></div>' +
'<div class="card"><h2>' + esc(t('importVideo')) + '</h2><p class="muted small">' + esc(t('videoHint')) + '</p>' +
'<div id="videoTools"></div></div>' +
'<div class="card"><h2>' + esc(t('importImage')) + '</h2><p class="muted small">' + esc(t('imageHint')) + ' ' + esc(t('cropNote')) + '</p>' +
'<label for="albumSeconds">' + esc(t('albumSeconds')) + '</label><input id="albumSeconds" type="number" min="0" value="5" style="max-width:160px">' +
'<div id="imageTools"></div></div>' +
'<div class="card"><h2>PDF</h2><p class="muted small">' + esc(t('pdfHint')) + '</p><div id="pdfTools"></div></div>' +
'<div class="card"><h2>🎼 ' + esc(t('importPlatformTitle')) + '</h2>' +
'<p class="muted small">' + esc(t('importPlatformHint')) + '</p>' +
'<button class="btn primary" id="impPlatformBtn">' + esc(t('importPlatformBtn')) + '</button>' +
'<div id="platformReport"></div></div>' +
'<div class="card">' + previewLiveHTML() + '</div>'));
async function afterImport(added) {
renderMediaTools(main);
if (added.length) {
var playable = added.filter(function (m) { return m.kind === 'image' || m.kind === 'video'; });
if (playable.length) setPreview(deckFromMedia(playable, playable[0].name), 0);
}
updateStorageInfo(main);
}
$('#impVideo', main).onclick = function () { pickFile('video/*,.mp4,.mov,.webm,.m4v', true, async function (f) { afterImport(await importMediaFiles(f, main)); }); };
$('#impImage', main).onclick = function () { pickFile('image/*,.heic,.heif', true, async function (f) { afterImport(await importMediaFiles(f, main)); }); };
$('#impPdf', main).onclick = function () { pickFile('application/pdf,.pdf', true, async function (f) { afterImport(await importMediaFiles(f, main)); }); };
$('#impAudio', main).onclick = function () { pickFile('audio/*', true, async function (f) { afterImport(await importMediaFiles(f, main)); }); };
function pickPptx() { pickFile('.pptx,.key,.ppt', true, async function (f) { afterImport(await importMediaFiles(f, main)); }); }
$('#impPptx', main).onclick = pickPptx;
$('#impPptx2', main).onclick = pickPptx;
$('#impCanva', main).onclick = function () { var n = $('#canvaUrl', main); if (n) { n.scrollIntoView({ behavior: 'smooth', block: 'center' }); n.focus(); } };
$('#impPlatformBtn', main).onclick = function () {
pickFile('.xml,.pro,.pro6,.ewsx,.oszl,.osj,.db,.sqlite,.txt', true, async function (files) {
await importPlatformFiles(files, main);
});
};
function canvaFromInput() {
var parsed = C.parseCanvaUrl(($('#canvaUrl', main).value || '').trim());
if (!parsed) { $('#canvaMsg', main).innerHTML = '<div class="notice error-box">' + esc(t('canvaInvalid')) + '</div>'; toast(t('canvaInvalid')); return null; }
$('#canvaMsg', main).innerHTML = '';
return canvaDeck(parsed, 'Canva');
}
$('#canvaPreviewBtn', main).onclick = function () { var d = canvaFromInput(); if (d) setPreview(d, 0); };
$('#canvaServiceBtn', main).onclick = function () { var d = canvaFromInput(); if (d) { setPreview(d, 0); addDeckToService(d); } };
var dz = $('#dropZone', main);
['dragover', 'dragenter'].forEach(function (ev) { dz.addEventListener(ev, function (e) { e.preventDefault(); dz.style.borderColor = 'var(--accent)'; }); });
dz.addEventListener('drop', async function (e) {
e.preventDefault();
afterImport(await importMediaFiles(Array.prototype.slice.call(e.dataTransfer.files), main));
});
bindPreviewLive(main);
renderMediaTools(main);
updateStorageInfo(main);
}
async function updateStorageInfo(root) {
var info = $('#storageInfo', root || document);
if (!info) return;
var used = state.media.reduce(function (a, m) { return a + (m.size || 0); }, 0);
var text = t('storageUse') + ': ' + (used / 1048576).toFixed(1) + ' MB';
if (navigator.storage && navigator.storage.estimate) {
try {
var est = await navigator.storage.estimate();
if (est.quota) text += ' · ' + t('storageLeft') + ' ' + Math.max(0, (est.quota - (est.usage || 0)) / 1048576).toFixed(0) + ' MB';
} catch (e) {}
}
info.textContent = text;
}
function renderMediaTools(main) {
var videos = state.media.filter(function (m) { return m.kind === 'video'; });
var images = state.media.filter(function (m) { return m.kind === 'image'; });
var pdfs = state.media.filter(function (m) { return m.kind === 'pdf'; });
var vt = $('#videoTools', main);
if (vt) {
vt.innerHTML = videos.length ? videos.map(function (m) {
return '<div class="list-item"><span class="title">🎬 ' + esc(m.name) + ' <span class="muted small">' + (m.size / 1048576).toFixed(1) + ' MB</span></span>' +
'<button class="btn small primary" data-vplay="' + m.id + '">' + esc(t('preview')) + '</button>' +
'<button class="btn small" data-vbg="' + m.id + '">' + esc(t('applyBg')) + '</button>' +
'<button class="btn small" data-vservice="' + m.id + '">' + esc(t('addToService')) + '</button>' +
(state.mode === 'advanced' ?
'<span class="row"><label>' + esc(t('trimStart')) + ' <input type="number" min="0" value="0" data-trim-start="' + m.id + '" style="width:90px"></label>' +
'<label>' + esc(t('trimEnd')) + ' <input type="number" min="0" value="0" data-trim-end="' + m.id + '" style="width:90px"></label>' +
'<label class="check"><input type="checkbox" data-vloop="' + m.id + '"> ' + esc(t('loop')) + '</label>' +
'<label class="check"><input type="checkbox" data-vmute="' + m.id + '" checked> ' + esc(t('mute')) + '</label>' +
'<label class="check"><input type="checkbox" data-vnext="' + m.id + '"> ' + esc(t('autoNext')) + '</label>' +
'<button class="btn small" data-vsub="' + m.id + '">' + esc(t('subtitles')) + '</button></span>' : '') +
'<button class="btn small danger" data-mdel="' + m.id + '">' + esc(t('remove')) + '</button></div>';
}).join('') : '<p class="muted">—</p>';
$$('[data-vplay]', vt).forEach(function (b) { b.onclick = function () {
var m = state.media.filter(function (x) { return x.id === b.getAttribute('data-vplay'); })[0];
var opts = videoOpts(main, m.id);
setPreview(deckFromMedia([m], m.name, opts), 0);
}; });
$$('[data-vbg]', vt).forEach(function (b) { b.onclick = function () {
state.bg = { kind: 'media', value: '', mediaId: b.getAttribute('data-vbg') }; save(); renderPreviewLive(); toast(t('done'));
}; });
$$('[data-vservice]', vt).forEach(function (b) { b.onclick = function () {
var m = state.media.filter(function (x) { return x.id === b.getAttribute('data-vservice'); })[0];
addDeckToService(deckFromMedia([m], m.name, videoOpts(main, m.id)));
}; });
$$('[data-vsub]', vt).forEach(function (b) { b.onclick = function () {
pickFile('.srt,.vtt', false, async function (files) {
var cues = C.parseSubtitles(await files[0].text());
var m = state.media.filter(function (x) { return x.id === b.getAttribute('data-vsub'); })[0];
m.subtitles = cues; save(); toast(t('done') + ': ' + cues.length);
});
}; });
}
var it = $('#imageTools', main);
if (it) {
it.innerHTML = (images.length ?
'<div class="row"><button class="btn primary" id="albumBtn">' + esc(t('makeAlbum')) + ' (' + images.length + ')</button>' +
'<button class="btn" id="imagesServiceBtn">' + esc(t('addToService')) + '</button></div>' +
'<div class="media-grid" style="margin-top:12px">' + images.map(function (m) {
return '<div class="media-card"><img data-media="' + m.id + '" alt="">' +
'<div class="small" style="overflow-wrap:anywhere">' + esc(m.name) + '</div>' +
'<div class="row"><button class="btn small primary" data-iplay="' + m.id + '">' + esc(t('preview')) + '</button>' +
'<button class="btn small" data-ibg="' + m.id + '">' + esc(t('applyBg')) + '</button>' +
'<button class="btn small" data-islide="' + m.id + '">' + esc(t('applyToSlide')) + '</button>' +
'<button class="btn small danger" data-mdel="' + m.id + '">' + esc(t('remove')) + '</button></div></div>';
}).join('') + '</div>' : '<p class="muted">—</p>');
hydrateMedia(it);
$$('[data-iplay]', it).forEach(function (b) { b.onclick = function () {
var m = state.media.filter(function (x) { return x.id === b.getAttribute('data-iplay'); })[0];
setPreview(deckFromMedia([m], m.name), 0);
}; });
$$('[data-ibg]', it).forEach(function (b) { b.onclick = function () {
state.bg = { kind: 'media', value: '', mediaId: b.getAttribute('data-ibg') }; save(); renderPreviewLive(); toast(t('done'));
}; });
$$('[data-islide]', it).forEach(function (b) { b.onclick = function () {
ensureEditorDeck();
var slide = C.makeSlide('image');
slide.elements[0].mediaId = b.getAttribute('data-islide');
state.editorDeck.slides.push(slide); save(); showView('slides');
}; });
var albumBtn = $('#albumBtn', it);
if (albumBtn) albumBtn.onclick = function () {
var secs = +($('#albumSeconds', main).value || 0);
setPreview(deckFromMedia(images, t('makeAlbum'), { autoAdvance: secs }), 0);
};
var isb = $('#imagesServiceBtn', it);
if (isb) isb.onclick = function () { addDeckToService(deckFromMedia(images, t('makeAlbum'), { autoAdvance: +($('#albumSeconds', main).value || 0) })); };
}
var pt = $('#pdfTools', main);
if (pt) {
pt.innerHTML = pdfs.length ? pdfs.map(function (m) {
return '<div class="list-item"><span class="title">📄 ' + esc(m.name) + '</span>' +
'<button class="btn small primary" data-pdfopen="' + m.id + '">' + esc(t('pdfPages')) + '</button>' +
'<button class="btn small danger" data-mdel="' + m.id + '">' + esc(t('remove')) + '</button></div>';
}).join('') : '<p class="muted">—</p>';
$$('[data-pdfopen]', pt).forEach(function (b) { b.onclick = function () {
var m = state.media.filter(function (x) { return x.id === b.getAttribute('data-pdfopen'); })[0];
openPdfPicker(m, main);
}; });
}
$$('[data-mdel]', main).forEach(function (b) { b.onclick = async function () {
var id = b.getAttribute('data-mdel');
state.media = state.media.filter(function (m) { return m.id !== id; });
await mediaDelete(id); save(); renderMediaTools(main); updateStorageInfo(main);
}; });
}
function videoOpts(main, id) {
function val(sel) { var n = $(sel + '="' + id + '"]', main); return n; }
var m = state.media.filter(function (x) { return x.id === id; })[0] || {};
return {
trimStart: val('[data-trim-start') ? +val('[data-trim-start').value || 0 : 0,
trimEnd: val('[data-trim-end') ? +val('[data-trim-end').value || 0 : 0,
loop: val('[data-vloop') ? val('[data-vloop').checked : false,
mute: val('[data-vmute') ? val('[data-vmute').checked : true,
autoNext: val('[data-vnext') ? val('[data-vnext').checked : false,
subtitles: m.subtitles || []
};
}

/* ---------- PDF (PDF.js, bundled, Apache-2.0) ---------- */
var pdfJsLoading = null;
function loadPdfJs() {
if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
if (pdfJsLoading) return pdfJsLoading;
pdfJsLoading = new Promise(function (resolve, reject) {
var s = document.createElement('script');
s.src = 'vendor/pdf.min.js';
s.onload = function () {
try { window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'vendor/pdf.worker.min.js'; } catch (e) {}
resolve(window.pdfjsLib);
};
s.onerror = function () { reject(new Error('PDF.js load failed')); };
document.head.appendChild(s);
});
return pdfJsLoading;
}
async function openPdfPicker(meta, main) {
var host = $('#pdfTools', main) || main;
host.innerHTML = '<p class="muted">PDF…</p>';
try {
var pdfjsLib = await loadPdfJs();
var db = await idb();
var blob = await new Promise(function (res, rej) {
var rq = db.transaction('files').objectStore('files').get(meta.id);
rq.onsuccess = function () { res(rq.result); }; rq.onerror = function () { rej(rq.error); };
});
var data = await blob.arrayBuffer();
var pdf;
try {
pdf = await Promise.race([
pdfjsLib.getDocument({ data: data.slice(0) }).promise,
new Promise(function (_, reject) { setTimeout(function () { reject(new Error('worker timeout')); }, 20000); })
]);
} catch (workerErr) {
window.Worker = undefined; /* fake-worker fallback (e.g. restricted webviews) */
pdf = await pdfjsLib.getDocument({ data: data }).promise;
}
var total = pdf.numPages;
var rotations = {};
host.innerHTML =
'<h3>' + esc(meta.name) + ' · ' + total + ' ' + esc(t('pdfPages')) + '</h3>' +
'<div class="row"><button class="btn small" id="pdfAll">' + esc(t('selectAll')) + '</button>' +
'<input id="pdfRange" class="grow" placeholder="' + esc(t('pageRange')) + '">' +
'<button class="btn small" id="pdfRangeBtn">' + esc(t('search')) + '</button>' +
'<label>' + esc(t('zoom')) + ' <input id="pdfZoom" type="range" min="1" max="4" step="0.25" value="2" style="width:140px"></label></div>' +
'<div class="media-grid" id="pdfGrid" style="margin-top:12px"></div>' +
'<div class="row" style="margin-top:12px">' +
'<button class="btn primary" id="pdfMakeSlides">' + esc(t('makePdfSlides')) + '</button>' +
'<button class="btn" id="pdfToService">' + esc(t('addToService')) + '</button>' +
'<button class="btn" id="pdfExportPng">' + esc(t('exportPagePng')) + '</button></div>';
var grid = $('#pdfGrid', host);
var thumbs = {};
for (var p = 1; p <= total; p++) {
var card = document.createElement('div');
card.className = 'media-card';
card.innerHTML = '<label class="check"><input type="checkbox" data-pdfpage="' + p + '" checked> ' + p + ' / ' + total + '</label>' +
'<canvas style="width:100%;background:#fff;border-radius:8px"></canvas>' +
'<div class="row"><button class="btn small" data-pdfrot="' + p + '">↻ ' + esc(t('rotate')) + '</button></div>';
grid.appendChild(card);
thumbs[p] = card.querySelector('canvas');
}
async function renderPage(p, scale, canvas) {
var page = await pdf.getPage(p);
var viewport = page.getViewport({ scale: scale, rotation: rotations[p] || 0 });
canvas.width = viewport.width; canvas.height = viewport.height;
await page.render({ canvasContext: canvas.getContext('2d'), viewport: viewport }).promise;
}
for (var q = 1; q <= total; q++) { try { await renderPage(q, 0.6, thumbs[q]); } catch (e) {} }
$$('[data-pdfrot]', host).forEach(function (b) { b.onclick = async function () {
var p = +b.getAttribute('data-pdfrot');
rotations[p] = ((rotations[p] || 0) + 90) % 360;
await renderPage(p, 0.6, thumbs[p]);
}; });
$('#pdfAll', host).onclick = function () { $$('[data-pdfpage]', host).forEach(function (c) { c.checked = true; }); };
$('#pdfRangeBtn', host).onclick = function () {
var pages = C.parsePageRange($('#pdfRange', host).value, total);
$$('[data-pdfpage]', host).forEach(function (c) { c.checked = pages.indexOf(+c.getAttribute('data-pdfpage')) >= 0; });
};
async function selectedPageImages() {
var zoom = +($('#pdfZoom', host).value || 2);
var pages = $$('[data-pdfpage]', host).filter(function (c) { return c.checked; }).map(function (c) { return +c.getAttribute('data-pdfpage'); });
var out = [];
for (var i = 0; i < pages.length; i++) {
var canvas = document.createElement('canvas');
await renderPage(pages[i], zoom, canvas);
var blob2 = await new Promise(function (res) { canvas.toBlob(res, 'image/png'); });
var id = C.uid('media');
await mediaPut(id, blob2);
var m = { id: id, name: meta.name.replace(/\.pdf$/i, '') + ' p' + pages[i] + '.png', kind: 'image', size: blob2.size, fav: false, created: Date.now() };
state.media.unshift(m);
out.push(m);
}
save();
return out;
}
$('#pdfMakeSlides', host).onclick = async function () {
var imgs = await selectedPageImages();
if (!imgs.length) return;
setPreview(deckFromMedia(imgs, meta.name), 0);
toast(t('done') + ': ' + imgs.length);
};
$('#pdfToService', host).onclick = async function () {
var imgs = await selectedPageImages();
if (imgs.length) addDeckToService(deckFromMedia(imgs, meta.name));
};
$('#pdfExportPng', host).onclick = async function () {
var imgs = await selectedPageImages();
for (var i = 0; i < imgs.length; i++) {
var url = await mediaGetUrl(imgs[i].id);
var blob3 = await (await fetch(url)).blob();
await shareOrDownload(imgs[i].name, blob3);
}
};
} catch (e) {
var msg = (e && (e.name === 'PasswordException' || /password/i.test(e.message || ''))) ? t('pdfEncrypted') : (t('error') + ': ' + (e.message || e));
host.innerHTML = '<div class="notice error-box">' + esc(msg) + '</div>';
}
}

/* ---------- media library (advanced) ---------- */
function viewMedia(main) {
main.appendChild(el(
'<h1>' + esc(t('mediaTitle')) + '</h1><p class="muted">' + esc(t('mediaHint')) + '</p>' +
'<div class="row"><button class="btn primary" id="mediaImportBtn">' + esc(t('importMedia')) + '</button>' +
'<input id="mediaSearch" class="grow" type="search" placeholder="' + esc(t('search')) + '"></div>' +
'<p class="muted small" id="storageInfo"></p><div id="mediaList" style="margin-top:12px"></div>' +
'<div class="card">' + previewLiveHTML() + '</div>'));
function render() {
var q = ($('#mediaSearch', main).value || '').toLowerCase();
var list = state.media.filter(function (m) { return !q || m.name.toLowerCase().indexOf(q) >= 0; });
$('#mediaList', main).innerHTML = list.length ? '<div class="media-grid">' + list.map(function (m) {
var thumb = m.kind === 'image' ? '<img data-media="' + m.id + '" alt="">' :
m.kind === 'video' ? '<video data-media="' + m.id + '" muted playsinline preload="metadata"></video>' :
'<div style="aspect-ratio:16/9;display:flex;align-items:center;justify-content:center;font-size:3em;background:#000;color:#fff;border-radius:10px">' +
(m.kind === 'pdf' ? '📄' : m.kind === 'audio' ? '🎵' : '📁') + '</div>';
var audioCtl = m.kind === 'audio' ? '<audio data-media="' + m.id + '" controls style="width:100%"></audio>' : '';
return '<div class="media-card">' + thumb + audioCtl +
'<div class="small" style="overflow-wrap:anywhere">' + (m.fav ? '★ ' : '') + esc(m.name) + ' · ' + (m.size / 1048576).toFixed(1) + ' MB</div>' +
'<div class="row"><button class="btn small primary" data-mplay="' + m.id + '">' + esc(t('preview')) + '</button>' +
'<button class="btn small" data-mfav="' + m.id + '">★</button>' +
'<button class="btn small" data-mbg="' + m.id + '">' + esc(t('applyBg')) + '</button>' +
'<button class="btn small danger" data-mdel2="' + m.id + '">' + esc(t('remove')) + '</button></div></div>';
}).join('') + '</div>' : '<p class="muted">—</p>';
hydrateMedia($('#mediaList', main));
$$('[data-mplay]', main).forEach(function (b) { b.onclick = function () {
var m = state.media.filter(function (x) { return x.id === b.getAttribute('data-mplay'); })[0];
if (m.kind === 'pdf') { showView('import'); return; }
setPreview(deckFromMedia([m], m.name), 0);
}; });
$$('[data-mfav]', main).forEach(function (b) { b.onclick = function () {
var m = state.media.filter(function (x) { return x.id === b.getAttribute('data-mfav'); })[0];
m.fav = !m.fav; save(); render();
}; });
$$('[data-mbg]', main).forEach(function (b) { b.onclick = function () {
state.bg = { kind: 'media', value: '', mediaId: b.getAttribute('data-mbg') }; save(); renderPreviewLive(); toast(t('done'));
}; });
$$('[data-mdel2]', main).forEach(function (b) { b.onclick = async function () {
var id = b.getAttribute('data-mdel2');
state.media = state.media.filter(function (m) { return m.id !== id; });
await mediaDelete(id); save(); render(); updateStorageInfo(main);
}; });
}
$('#mediaImportBtn', main).onclick = function () {
pickFile('image/*,video/*,audio/*,application/pdf,.txt', true, async function (f) {
await importMediaFiles(f, main); render(); updateStorageInfo(main);
});
};
$('#mediaSearch', main).addEventListener('input', render);
bindPreviewLive(main);
render();
updateStorageInfo(main);
}

/* ---------- slide editor ---------- */
var edIdx = 0, edSel = null, edHistory = C.makeHistory(60);
function ensureEditorDeck() {
if (!state.editorDeck || !state.editorDeck.slides) {
state.editorDeck = { title: 'Slides', aspect: '16:9', slides: [C.makeSlide('title'), C.makeSlide('verse'), C.makeSlide('lowerThird')] };
}
return state.editorDeck;
}
function edSlide() { return ensureEditorDeck().slides[edIdx]; }
function edPush() { edHistory.push(ensureEditorDeck()); save(); snapshotEditor(); }
function viewSlides(main) {
var deck = ensureEditorDeck();
if (edIdx >= deck.slides.length) edIdx = Math.max(0, deck.slides.length - 1);
var templates = [['title','tplTitle'],['verse','tplVerse'],['lyrics','tplLyrics'],['announce','tplAnnounce'],
['lowerThird','tplLowerThird'],['outline','tplOutline'],['image','tplImage'],['blank','tplBlank']];
main.appendChild(el(
'<h1>' + esc(t('slidesTitle')) + '</h1>' +
'<div class="row"><input id="deckTitle" class="grow" value="' + esc(deck.title) + '" aria-label="deck title">' +
'<label>' + esc(t('aspect')) + ' <select id="deckAspect" style="width:auto">' +
['16:9','4:3','1:1'].map(function (a) { return '<option' + (deck.aspect === a ? ' selected' : '') + '>' + a + '</option>'; }).join('') +
'</select></label></div>' +
'<div class="row" style="margin-top:10px">' +
templates.map(function (tp) { return '<button class="chip" data-tpl="' + tp[0] + '">＋ ' + esc(t(tp[1])) + '</button>'; }).join('') +
'</div>' +
'<div class="row" style="margin-top:8px">' +
'<button class="btn small" id="edDup">' + esc(t('duplicate')) + '</button>' +
'<button class="btn small danger" id="edDel">' + esc(t('delete')) + '</button>' +
'<button class="btn small" id="edUp">' + esc(t('moveUp')) + '</button>' +
'<button class="btn small" id="edDown">' + esc(t('moveDown')) + '</button>' +
'<button class="btn small" id="edUndo">↩ ' + esc(t('undo')) + '</button>' +
'<button class="btn small" id="edRedo">↪ ' + esc(t('redo')) + '</button>' +
(state.mode === 'advanced' ?
'<button class="btn small" id="edAddText">' + esc(t('addText')) + '</button>' +
'<button class="btn small" id="edAddImage">' + esc(t('addImage')) + '</button>' +
'<button class="btn small" id="edAddShape">' + esc(t('addShape')) + '</button>' : '') +
'<button class="btn small primary" id="edPreview">' + esc(t('preview')) + '</button>' +
'<button class="btn small" id="edService">' + esc(t('addToService')) + '</button></div>' +
'<p class="muted small">' + esc(t('editTextHint')) + '</p>' +
'<div class="editor">' +
'<div class="thumbs" id="edThumbs"></div>' +
'<div class="canvas-wrap"><div class="canvas" id="edCanvas"></div>' +
'<div class="row" style="margin-top:10px">' +
'<button class="btn small" id="edPng">' + esc(t('exportPng')) + '</button>' +
'<button class="btn small" id="edAllPng">' + esc(t('exportAllPng')) + '</button>' +
'<button class="btn small" id="edPrint">' + esc(t('printPdf')) + '</button>' +
'<button class="btn small" id="edExportJson">' + esc(t('exportDeckJson')) + '</button>' +
'<button class="btn small" id="edImportJson">' + esc(t('importDeckJson')) + '</button>' +
'<button class="btn small" id="edExportTxt">' + esc(t('exportTxt')) + '</button>' +
'<button class="btn small" id="edImportTxt">' + esc(t('importTxt')) + '</button></div></div>' +
'<div class="props" id="edProps"></div></div>' +
'<div class="card">' + previewLiveHTML() + '</div>'));
edHistory.init(deck);
function aspectCss() {
var a = deck.aspect || '16:9';
return a === '4:3' ? '4/3' : a === '1:1' ? '1/1' : '16/9';
}
function renderThumbs() {
var box = $('#edThumbs', main);
box.innerHTML = deck.slides.map(function (s, i) {
return '<button class="thumb" data-edthumb="' + i + '" aria-current="' + (i === edIdx) + '">' +
'<span class="screen" style="aspect-ratio:' + aspectCss() + '">' + renderSlideHTML(s, {}) + '</span>' +
'<span class="n">' + (i + 1) + '. ' + esc((slideText(s) || '').split('\n')[0].slice(0, 16)) + '</span></button>';
}).join('');
$$('[data-edthumb]', box).forEach(function (b) { b.onclick = function () { edIdx = +b.getAttribute('data-edthumb'); edSel = null; renderEditor(); }; });
hydrateMedia(box).then(function () { autoFit(box); });
}
function renderCanvas() {
var canvas = $('#edCanvas', main);
var slide = edSlide();
canvas.style.aspectRatio = aspectCss();
canvas.innerHTML = renderSlideHTML(slide, {});
hydrateMedia(canvas).then(function () { autoFit(canvas); });
requestAnimationFrame(function () { autoFit(canvas); });
(slide.elements || []).forEach(function (elm) {
var node = canvas.querySelector('[data-el="' + elm.id + '"]');
if (!node) return;
if (elm.id === edSel) {
node.classList.add('selected');
var handle = document.createElement('div');
handle.className = 'handle';
handle.setAttribute('aria-label', 'resize');
node.appendChild(handle);
attachDrag(handle, elm, true, canvas);
}
if (elm.locked) node.classList.add('locked');
attachDrag(node, elm, false, canvas);
node.addEventListener('dblclick', function () { editElementText(elm, node); });
});
}
function editElementText(elm, node) {
if (elm.type !== 'text' || elm.locked) return;
node.contentEditable = 'true';
node.focus();
document.execCommand && document.execCommand('selectAll', false, null);
node.onblur = function () {
node.contentEditable = 'false';
elm.text = node.innerText.replace(/\n{3,}/g, '\n\n');
edPush(); renderEditor();
};
}
function attachDrag(node, elm, isHandle, canvas) {
node.addEventListener('pointerdown', function (e) {
if (node.contentEditable === 'true') return;
e.preventDefault(); e.stopPropagation();
edSel = elm.id;
if (elm.locked) { renderProps(); return; }
var rect = canvas.getBoundingClientRect();
var startX = e.clientX, startY = e.clientY;
var orig = { x: elm.x, y: elm.y, w: elm.w, h: elm.h };
var moved = false;
function move(ev) {
var dx = (ev.clientX - startX) / rect.width * 100;
var dy = (ev.clientY - startY) / rect.height * 100;
if (Math.abs(dx) + Math.abs(dy) > 0.4) moved = true;
if (isHandle) {
elm.w = Math.max(6, Math.min(100 - elm.x, orig.w + dx));
elm.h = Math.max(4, Math.min(100 - elm.y, orig.h + dy));
} else {
elm.x = Math.max(0, Math.min(100 - elm.w, orig.x + dx));
elm.y = Math.max(0, Math.min(100 - elm.h, orig.y + dy));
}
var target = canvas.querySelector('[data-el="' + elm.id + '"]');
if (target) { target.style.left = elm.x + '%'; target.style.top = elm.y + '%'; target.style.width = elm.w + '%'; target.style.height = elm.h + '%'; autoFit(canvas); }
}
function up() {
window.removeEventListener('pointermove', move);
window.removeEventListener('pointerup', up);
if (moved) edPush();
renderEditor();
}
window.addEventListener('pointermove', move);
window.addEventListener('pointerup', up);
});
}
function renderProps() {
var box = $('#edProps', main);
var slide = edSlide();
var elm = (slide.elements || []).filter(function (e) { return e.id === edSel; })[0];
var bgKinds = Object.keys(GRADIENTS).map(function (g) {
return '<button class="swatch" data-bggrad="' + g + '" style="background:' + GRADIENTS[g] + '" aria-label="' + g + '" aria-pressed="' + (slide.bg && slide.bg.value === g) + '"></button>';
}).join('');
var html = '<h3>' + esc(t('background')) + '</h3><div class="swatches">' + bgKinds + '</div>' +
'<div class="row" style="margin-top:8px"><input type="color" id="slideBgColor" value="#0f766e" style="width:72px">' +
'<button class="btn small" id="slideBgImage">' + esc(t('applyBg')) + ' 🖼</button></div>' +
'<label for="slideNote">' + esc(t('slideNote')) + '</label><input id="slideNote" value="' + esc(slide.note || '') + '">' +
'<label for="slideChords">' + esc(t('chords')) + '</label><input id="slideChords" value="' + esc(slide.chords || '') + '">' +
'<label for="slideTransition">' + esc(t('transition')) + '</label><select id="slideTransition">' +
'<option value="fade"' + (slide.transition !== 'none' ? ' selected' : '') + '>' + esc(t('transFade')) + '</option>' +
'<option value="none"' + (slide.transition === 'none' ? ' selected' : '') + '>' + esc(t('transNone')) + '</option></select>' +
'<label for="slideAuto">' + esc(t('autoAdvance')) + '</label><input id="slideAuto" type="number" min="0" value="' + (slide.autoAdvance || 0) + '">';
if (elm) {
html += '<h3>' + esc(elm.type) + '</h3>';
if (elm.type === 'text') {
html += '<label for="propText">' + esc(t('lyricsText')) + '</label><textarea id="propText" rows="3">' + esc(elm.text) + '</textarea>' +
'<label for="propFont">' + esc(t('propFont')) + '</label><select id="propFont">' +
[['sans','Sans'],['serif','Serif'],['rounded','Rounded']].map(function (f) { return '<option value="' + f[0] + '"' + (elm.fontFamily === f[0] ? ' selected' : '') + '>' + f[1] + '</option>'; }).join('') + '</select>' +
'<label for="propSize">' + esc(t('propSize')) + '</label><input id="propSize" type="range" min="2" max="14" step="0.2" value="' + elm.fontSize + '">' +
'<label for="propColor">' + esc(t('propColor')) + '</label><input id="propColor" type="color" value="' + esc(elm.color || '#ffffff') + '">' +
'<label for="propAlign">' + esc(t('propAlign')) + '</label><select id="propAlign">' +
['left','center','right'].map(function (a) { return '<option' + (elm.align === a ? ' selected' : '') + '>' + a + '</option>'; }).join('') + '</select>' +
'<label for="propLine">' + esc(t('propLineHeight')) + '</label><input id="propLine" type="range" min="1" max="2" step="0.05" value="' + elm.lineHeight + '">' +
'<label class="check"><input type="checkbox" id="propBold"' + (elm.bold ? ' checked' : '') + '> ' + esc(t('propBold')) + '</label>' +
'<label class="check"><input type="checkbox" id="propShadow"' + (elm.shadow ? ' checked' : '') + '> ' + esc(t('propShadow')) + '</label>' +
'<label class="check"><input type="checkbox" id="propOutline"' + (elm.outline ? ' checked' : '') + '> ' + esc(t('propOutline')) + '</label>' +
'<label class="check"><input type="checkbox" id="propAutoFit"' + (elm.autoFit ? ' checked' : '') + '> ' + esc(t('propAutoFit')) + '</label>';
}
if (elm.type === 'image') {
html += '<label for="propFit">' + esc(t('propFit')) + '</label><select id="propFit">' +
'<option value="cover"' + (elm.fit !== 'contain' ? ' selected' : '') + '>' + esc(t('fitCover')) + '</option>' +
'<option value="contain"' + (elm.fit === 'contain' ? ' selected' : '') + '>' + esc(t('fitContain')) + '</option></select>' +
'<label for="propRadius">' + esc(t('propRadius')) + '</label><input id="propRadius" type="range" min="0" max="10" step="0.5" value="' + (elm.radius || 0) + '">' +
'<button class="btn small" id="propPickImage">' + esc(t('addImage')) + '</button>';
}
if (elm.type === 'shape') {
html += '<label for="propFill">' + esc(t('propFill')) + '</label><input id="propFill" type="color" value="' + esc(elm.fill || '#0f766e') + '">' +
'<label for="propShape">Shape</label><select id="propShape">' +
['roundRect','rect','circle','line'].map(function (s) { return '<option' + (elm.shape === s ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</select>';
}
html += '<label for="propOpacity">' + esc(t('propOpacity')) + '</label><input id="propOpacity" type="range" min="0.1" max="1" step="0.05" value="' + (elm.opacity == null ? 1 : elm.opacity) + '">' +
'<div class="row">' +
'<button class="btn small" id="layerUp">' + esc(t('layerUp')) + '</button>' +
'<button class="btn small" id="layerDown">' + esc(t('layerDown')) + '</button>' +
'<button class="btn small" id="layerTop">' + esc(t('layerTop')) + '</button>' +
'<button class="btn small" id="layerBottom">' + esc(t('layerBottom')) + '</button>' +
'<button class="btn small" id="elLock" aria-pressed="' + !!elm.locked + '">' + esc(t('lock')) + '</button>' +
'<button class="btn small" id="elHide" aria-pressed="' + !!elm.hidden + '">' + esc(t('hide')) + '</button>' +
'<button class="btn small danger" id="elDelete">' + esc(t('delete')) + '</button></div>';
}
box.innerHTML = html;
function bind(id, ev, fn) { var n = $(id, box); if (n) n.addEventListener(ev, fn); }
$$('[data-bggrad]', box).forEach(function (b) { b.onclick = function () { slide.bg = { kind: 'gradient', value: b.getAttribute('data-bggrad') }; edPush(); renderEditor(); }; });
bind('#slideBgColor', 'input', function (e) { slide.bg = { kind: 'color', value: e.target.value }; edPush(); renderCanvas(); renderThumbs(); });
bind('#slideBgImage', 'click', function () {
pickFile('image/*,video/*', false, async function (files) {
var added = await importMediaFiles(files, main);
if (added.length) { slide.bg = { kind: 'media', value: '', mediaId: added[0].id }; edPush(); renderEditor(); }
});
});
bind('#slideNote', 'change', function (e) { slide.note = e.target.value; edPush(); });
bind('#slideChords', 'change', function (e) { slide.chords = e.target.value; edPush(); });
bind('#slideTransition', 'change', function (e) { slide.transition = e.target.value; edPush(); });
bind('#slideAuto', 'change', function (e) { slide.autoAdvance = +e.target.value || 0; edPush(); });
if (elm) {
bind('#propText', 'input', function (e) { elm.text = e.target.value; save(); renderCanvas(); });
bind('#propText', 'change', function () { edPush(); renderThumbs(); });
bind('#propFont', 'change', function (e) { elm.fontFamily = e.target.value; edPush(); renderCanvas(); });
bind('#propSize', 'input', function (e) { elm.fontSize = +e.target.value; save(); renderCanvas(); });
bind('#propColor', 'input', function (e) { elm.color = e.target.value; save(); renderCanvas(); });
bind('#propAlign', 'change', function (e) { elm.align = e.target.value; edPush(); renderCanvas(); });
bind('#propLine', 'input', function (e) { elm.lineHeight = +e.target.value; save(); renderCanvas(); });
bind('#propBold', 'change', function (e) { elm.bold = e.target.checked; edPush(); renderCanvas(); });
bind('#propShadow', 'change', function (e) { elm.shadow = e.target.checked; edPush(); renderCanvas(); });
bind('#propOutline', 'change', function (e) { elm.outline = e.target.checked; edPush(); renderCanvas(); });
bind('#propAutoFit', 'change', function (e) { elm.autoFit = e.target.checked; edPush(); renderCanvas(); });
bind('#propFit', 'change', function (e) { elm.fit = e.target.value; edPush(); renderCanvas(); });
bind('#propRadius', 'input', function (e) { elm.radius = +e.target.value; save(); renderCanvas(); });
bind('#propFill', 'input', function (e) { elm.fill = e.target.value; save(); renderCanvas(); });
bind('#propShape', 'change', function (e) { elm.shape = e.target.value; edPush(); renderCanvas(); });
bind('#propOpacity', 'input', function (e) { elm.opacity = +e.target.value; save(); renderCanvas(); });
bind('#propPickImage', 'click', function () {
pickFile('image/*', false, async function (files) {
var added = await importMediaFiles(files, main);
if (added.length) { elm.mediaId = added[0].id; edPush(); renderEditor(); }
});
});
function layerMove(dir) {
var arr = slide.elements;
var i = arr.indexOf(elm);
var j = dir === 'top' ? arr.length - 1 : dir === 'bottom' ? 0 : i + dir;
slide.elements = C.moveItem(arr, i, Math.max(0, Math.min(arr.length - 1, j)));
edPush(); renderEditor();
}
bind('#layerUp', 'click', function () { layerMove(1); });
bind('#layerDown', 'click', function () { layerMove(-1); });
bind('#layerTop', 'click', function () { layerMove('top'); });
bind('#layerBottom', 'click', function () { layerMove('bottom'); });
bind('#elLock', 'click', function () { elm.locked = !elm.locked; edPush(); renderEditor(); });
bind('#elHide', 'click', function () { elm.hidden = !elm.hidden; edPush(); renderEditor(); });
bind('#elDelete', 'click', function () {
slide.elements = slide.elements.filter(function (e) { return e.id !== elm.id; });
edSel = null; edPush(); renderEditor();
});
}
}
function renderEditor() { renderThumbs(); renderCanvas(); renderProps(); }
$$('[data-tpl]', main).forEach(function (b) { b.onclick = function () {
deck.slides.splice(edIdx + 1, 0, C.makeSlide(b.getAttribute('data-tpl')));
edIdx++; edSel = null; edPush(); renderEditor();
}; });
$('#deckTitle', main).addEventListener('change', function (e) { deck.title = e.target.value; save(); snapshotEditor(); });
$('#deckAspect', main).onchange = function (e) { deck.aspect = e.target.value; save(); snapshotEditor(); renderEditor(); };
$('#edDup', main).onclick = function () { deck.slides.splice(edIdx + 1, 0, C.duplicateSlide(edSlide())); edIdx++; edPush(); renderEditor(); };
$('#edDel', main).onclick = function () {
if (deck.slides.length <= 1) return;
deck.slides.splice(edIdx, 1); edIdx = Math.max(0, edIdx - 1); edSel = null; edPush(); renderEditor();
};
$('#edUp', main).onclick = function () { if (edIdx > 0) { deck.slides = C.moveItem(deck.slides, edIdx, edIdx - 1); edIdx--; edPush(); renderEditor(); } };
$('#edDown', main).onclick = function () { if (edIdx < deck.slides.length - 1) { deck.slides = C.moveItem(deck.slides, edIdx, edIdx + 1); edIdx++; edPush(); renderEditor(); } };
$('#edUndo', main).onclick = function () { var s = edHistory.undo(); if (s) { state.editorDeck = s; deck = s; save(); renderEditor(); } };
$('#edRedo', main).onclick = function () { var s = edHistory.redo(); if (s) { state.editorDeck = s; deck = s; save(); renderEditor(); } };
var addText = $('#edAddText', main);
if (addText) addText.onclick = function () {
var elm = C.makeElement('text', { text: '文字', x: 20, y: 40, w: 60, h: 16, fontSize: 6 });
edSlide().elements.push(elm); edSel = elm.id; edPush(); renderEditor();
};
var addImage = $('#edAddImage', main);
if (addImage) addImage.onclick = function () {
pickFile('image/*', false, async function (files) {
var added = await importMediaFiles(files, main);
if (!added.length) return;
var elm = C.makeElement('image', { mediaId: added[0].id, x: 15, y: 15, w: 70, h: 70 });
edSlide().elements.push(elm); edSel = elm.id; edPush(); renderEditor();
});
};
var addShape = $('#edAddShape', main);
if (addShape) addShape.onclick = function () {
var elm = C.makeElement('shape', { x: 10, y: 78, w: 80, h: 12 });
edSlide().elements.push(elm); edSel = elm.id; edPush(); renderEditor();
};
$('#edPreview', main).onclick = function () {
setPreview({ title: deck.title, kind: 'slides', aspect: deck.aspect, slides: JSON.parse(JSON.stringify(deck.slides)) }, edIdx);
};
$('#edService', main).onclick = function () {
addDeckToService({ title: deck.title, kind: 'slides', aspect: deck.aspect, slides: JSON.parse(JSON.stringify(deck.slides)) });
};
$('#edPng', main).onclick = async function () { await exportSlidePng(edSlide(), deck.title + '-' + (edIdx + 1) + '.png'); };
$('#edAllPng', main).onclick = async function () {
for (var i = 0; i < deck.slides.length; i++) await exportSlidePng(deck.slides[i], deck.title + '-' + (i + 1) + '.png');
};
$('#edPrint', main).onclick = function () {
$('#printArea').innerHTML = deck.slides.map(function (s, i) {
return '<div class="p-slide"><strong>' + (i + 1) + '</strong><br>' + esc(slideText(s)).replace(/\n/g, '<br>') + '</div>';
}).join('');
window.print();
};
$('#edExportJson', main).onclick = function () {
downloadText(deck.title + '.slides.json', JSON.stringify(C.stripSecrets(deck), null, 2));
};
$('#edImportJson', main).onclick = function () {
pickFile('.json,application/json', false, async function (files) {
try {
var parsed = JSON.parse(await files[0].text());
if (!parsed.slides) throw new Error('no slides');
state.editorDeck = parsed; deck = parsed; edIdx = 0; edSel = null; save(); showView('slides');
} catch (e) { toast(t('error') + ': ' + e.message); }
});
};
$('#edExportTxt', main).onclick = function () { downloadText(deck.title + '.txt', C.slideDeckToTxt(deck)); };
$('#edImportTxt', main).onclick = function () {
pickFile('.txt,text/plain', false, async function (files) {
var songs = C.parseSongTxt(await files[0].text(), files[0].name.replace(/\.txt$/i, ''));
var slides = [];
songs.forEach(function (s) {
slides = slides.concat(C.slidesFromLyrics(C.paginateLyrics(s.text, s.secondText, 4), s.title, s.copyright));
});
state.editorDeck = { title: songs[0] ? songs[0].title : 'Slides', aspect: '16:9', slides: slides };
save(); showView('slides');
});
};
bindPreviewLive(main);
renderEditor();
}
async function exportSlidePng(slide, name) {
var W = 1920, H = 1080;
var canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H;
var ctx = canvas.getContext('2d');
var bg = (slide.bg && slide.bg.kind !== 'inherit') ? slide.bg : state.bg;
if (bg.kind === 'color') { ctx.fillStyle = bg.value; ctx.fillRect(0, 0, W, H); }
else if (bg.kind === 'media' && bg.mediaId) {
var url = await mediaGetUrl(bg.mediaId);
if (url) { var img = await loadImage(url); drawCover(ctx, img, 0, 0, W, H); }
else { ctx.fillStyle = '#0b2e2a'; ctx.fillRect(0, 0, W, H); }
} else {
var grad = ctx.createLinearGradient(0, 0, W, H);
grad.addColorStop(0, '#0b3b36'); grad.addColorStop(1, '#0f766e');
ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
}
if (state.bgDim > 0) { ctx.fillStyle = 'rgba(0,0,0,' + state.bgDim + ')'; ctx.fillRect(0, 0, W, H); }
for (var i = 0; i < (slide.elements || []).length; i++) {
var elm = slide.elements[i];
if (elm.hidden) continue;
var x = elm.x / 100 * W, y = elm.y / 100 * H, w = elm.w / 100 * W, h = elm.h / 100 * H;
ctx.globalAlpha = elm.opacity == null ? 1 : elm.opacity;
if (elm.type === 'shape') {
ctx.fillStyle = elm.fill || '#0f766e';
if (elm.shape === 'circle') { ctx.beginPath(); ctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2); ctx.fill(); }
else if (elm.shape === 'line') ctx.fillRect(x, y, w, Math.max(4, h * 0.08));
else { roundRect(ctx, x, y, w, h, elm.shape === 'rect' ? 0 : 28); ctx.fill(); }
} else if (elm.type === 'image' && (elm.mediaId || elm.src)) {
var src = elm.mediaId ? await mediaGetUrl(elm.mediaId) : elm.src;
if (src) { var im = await loadImage(src); if (elm.fit === 'contain') drawContain(ctx, im, x, y, w, h); else drawCover(ctx, im, x, y, w, h); }
} else if (elm.type === 'text') {
var size = (elm.fontSize || 6) / 100 * H;
ctx.fillStyle = elm.color || '#fff';
ctx.textAlign = elm.align || 'center';
ctx.textBaseline = 'middle';
if (elm.shadow) { ctx.shadowColor = 'rgba(0,0,0,.65)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 4; }
var lines = wrapText(ctx, elm, w, size);
var lh = size * (elm.lineHeight || 1.25);
var startY = y + h / 2 - (lines.length - 1) * lh / 2;
var tx = elm.align === 'left' ? x + 16 : elm.align === 'right' ? x + w - 16 : x + w / 2;
lines.forEach(function (line, li) { ctx.fillText(line, tx, startY + li * lh); });
ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
}
ctx.globalAlpha = 1;
}
var blob = await new Promise(function (res) { canvas.toBlob(res, 'image/png'); });
await shareOrDownload(name, blob);
}
function loadImage(src) {
return new Promise(function (resolve, reject) {
var img = new Image();
img.onload = function () { resolve(img); };
img.onerror = reject;
img.src = src;
});
}
function drawCover(ctx, img, x, y, w, h) {
var scale = Math.max(w / img.width, h / img.height);
var dw = img.width * scale, dh = img.height * scale;
ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
}
function drawContain(ctx, img, x, y, w, h) {
var scale = Math.min(w / img.width, h / img.height);
var dw = img.width * scale, dh = img.height * scale;
ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
}
function roundRect(ctx, x, y, w, h, r) {
ctx.beginPath();
ctx.moveTo(x + r, y);
ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
ctx.closePath();
}
function wrapText(ctx, elm, maxW, size) {
var lines = [];
String(elm.text || '').split('\n').forEach(function (para) {
var current = '';
var tokens = para.match(/[\u4e00-\u9fff]|[^\s\u4e00-\u9fff]+|\s+/g) || [''];
tokens.forEach(function (tok) {
ctx.font = (elm.bold ? '800 ' : '500 ') + size + 'px sans-serif';
if (ctx.measureText(current + tok).width > maxW - 24 && current) { lines.push(current.trim()); current = tok.trim() ? tok : ''; }
else current += tok;
});
lines.push(current.trim());
});
return lines;
}

/* ---------- project / themes / layers ---------- */
function viewProject(main) {
main.appendChild(el(
'<h1>' + esc(t('projectTitle')) + '</h1>' +
'<div class="card">' + previewLiveHTML() + '</div>' +
'<div class="card"><h2>' + esc(t('theme')) + ' / ' + esc(t('background')) + ' / ' + esc(t('layout')) + '</h2>' +
'<div class="row" id="themeRow">' +
[['dark','themeDark'],['light','themeLight'],['warm','themeWarm'],['contrast','themeContrast']].map(function (th) {
return '<button class="btn" data-theme="' + th[0] + '" aria-pressed="' + (state.theme === th[0]) + '">' + esc(t(th[1])) + '</button>';
}).join('') + '</div>' +
'<h3>' + esc(t('background')) + '</h3><div class="swatches" id="bgSwatches">' +
Object.keys(GRADIENTS).map(function (g) {
return '<button class="swatch" data-grad="' + g + '" style="background:' + GRADIENTS[g] + '" aria-label="' + g + '"></button>';
}).join('') +
'<input type="color" id="bgColor" value="#0f766e" style="width:72px;height:52px">' +
'<button class="btn" id="bgImageBtn">🖼 ' + esc(t('applyBg')) + '</button></div>' +
'<label for="bgDim">' + esc(t('bgDim')) + '</label><input id="bgDim" type="range" min="0" max="0.85" step="0.05" value="' + state.bgDim + '">' +
'<h3>' + esc(t('layout')) + '</h3><div class="row" id="layoutRow">' +
[['full','layoutFull'],['lower','layoutLower'],['titleBody','layoutTitleBody']].map(function (l) {
return '<button class="btn" data-layout="' + l[0] + '" aria-pressed="' + (state.layout === l[0]) + '">' + esc(t(l[1])) + '</button>';
}).join('') + '</div>' +
'<div class="row" style="margin-top:12px"><input id="themeName" class="grow" placeholder="' + esc(t('theme')) + '">' +
'<button class="btn" id="saveThemeBtn">' + esc(t('saveTheme')) + '</button></div><div id="savedThemes"></div>' +
'<h3>' + esc(t('layerBg')) + ' / ' + esc(t('layerText')) + ' / ' + esc(t('layerOverlay')) + ' / ' + esc(t('layerLogo')) + '</h3>' +
'<div class="row" id="layerRow">' +
[['bg','layerBg'],['text','layerText'],['overlay','layerOverlay'],['logo','layerLogo']].map(function (l) {
return '<button class="btn" data-layer="' + l[0] + '" aria-pressed="' + !!state.layers[l[0]] + '">' + esc(t(l[1])) + '</button>';
}).join('') + '</div>' +
'<label for="transSelect2">' + esc(t('transition')) + '</label><select id="transSelect2">' +
'<option value="fade"' + (state.transition === 'fade' ? ' selected' : '') + '>' + esc(t('transFade')) + '</option>' +
'<option value="none"' + (state.transition === 'none' ? ' selected' : '') + '>' + esc(t('transNone')) + '</option></select>' +
'<div class="row" style="margin-top:14px">' +
'<button class="btn" id="blackBtn">' + esc(t('black')) + '</button>' +
'<button class="btn" id="whiteBtn">' + esc(t('white')) + '</button>' +
'<button class="btn" id="logoBtn">' + esc(t('logo')) + '</button></div>' +
'<p class="muted small">←/→/Space · B · W · L · Esc</p></div>' +
'<div class="card"><h2>' + esc(t('outputSettings')) + '</h2>' +
'<p class="muted" id="outputInfo"></p>' +
'<label for="outAspect">' + esc(t('outputAspect')) + '</label><select id="outAspect">' +
'<option value="16:9">16:9</option><option value="4:3">4:3</option><option value="16:10">16:10</option>' +
'<option value="follow">' + esc(t('followScreen')) + '</option></select>' +
'<label for="outFill">' + esc(t('fillMode')) + '</label><select id="outFill">' +
'<option value="contain">' + esc(t('fillContain')) + '</option>' +
'<option value="cover">' + esc(t('fillCover')) + '</option>' +
'<option value="blur">' + esc(t('fillBlur')) + '</option></select>' +
'<label for="outSafe">' + esc(t('safeMargin')) + ' <span id="outSafeVal"></span></label>' +
'<input id="outSafe" type="range" min="0" max="8" step="0.5">' +
'<label for="outFont">' + esc(t('outputFontScale')) + '</label>' +
'<input id="outFont" type="range" min="0.8" max="1.3" step="0.05">' +
'<div class="row" style="margin-top:12px"><button class="btn accent" id="testPatternBtn">' + esc(t('testPattern')) + '</button></div>' +
'<p class="muted small">' + esc(t('troubleshoot')) + '</p></div>'));
bindPreviewLive(main);
function refreshButtons() { showView('project'); }
$$('[data-theme]', main).forEach(function (b) { b.onclick = function () {
state.theme = b.getAttribute('data-theme');
state.bg = JSON.parse(JSON.stringify(THEMES[state.theme].bg));
recolorDeck(THEMES[state.theme].text);
save(); refreshButtons();
}; });
$$('[data-grad]', main).forEach(function (b) { b.onclick = function () {
state.bg = { kind: 'gradient', value: b.getAttribute('data-grad'), mediaId: '' }; save(); renderPreviewLive();
}; });
$('#bgColor', main).addEventListener('input', function (e) {
state.bg = { kind: 'color', value: e.target.value, mediaId: '' }; save(); renderPreviewLive();
});
$('#bgImageBtn', main).onclick = function () {
pickFile('image/*,video/*', false, async function (files) {
var added = await importMediaFiles(files, main);
if (added.length) { state.bg = { kind: 'media', value: '', mediaId: added[0].id }; save(); renderPreviewLive(); }
});
};
$('#bgDim', main).addEventListener('input', function (e) { state.bgDim = +e.target.value; save(); renderPreviewLive(); });
$$('[data-layout]', main).forEach(function (b) { b.onclick = function () {
state.layout = b.getAttribute('data-layout');
applyLayout(state.layout); save(); refreshButtons();
}; });
function renderSavedThemes() {
$('#savedThemes', main).innerHTML = state.themes.map(function (th, i) {
return '<button class="chip" data-saved-theme="' + i + '">' + esc(th.name) + ' · ' + esc(t('applyTheme')) + '</button>';
}).join('');
$$('[data-saved-theme]', main).forEach(function (b) { b.onclick = function () {
var th = state.themes[+b.getAttribute('data-saved-theme')];
state.bg = JSON.parse(JSON.stringify(th.bg)); state.bgDim = th.bgDim; state.layout = th.layout;
applyLayout(th.layout); save(); refreshButtons();
}; });
}
$('#saveThemeBtn', main).onclick = function () {
var name = $('#themeName', main).value.trim() || ('Theme ' + (state.themes.length + 1));
state.themes.push({ name: name, bg: JSON.parse(JSON.stringify(state.bg)), bgDim: state.bgDim, layout: state.layout });
save(); renderSavedThemes(); toast(t('saved'));
};
renderSavedThemes();
$$('[data-layer]', main).forEach(function (b) { b.onclick = function () {
var k = b.getAttribute('data-layer');
state.layers[k] = !state.layers[k]; save(); refreshButtons();
}; });
$('#transSelect2', main).onchange = function (e) { state.transition = e.target.value; save(); };
$('#blackBtn', main).onclick = function () { showSpecial('black'); };
$('#whiteBtn', main).onclick = function () { showSpecial('white'); };
$('#logoBtn', main).onclick = function () { showSpecial('logo'); };
if (!state.output) state.output = { aspect: '16:9', fill: 'contain', safeMargin: 0, fontScale: 1 };
$('#outputInfo', main).textContent = t('outputInfo') + ' · ' + outputInfoText();
$('#outAspect', main).value = state.output.aspect;
$('#outFill', main).value = state.output.fill;
$('#outSafe', main).value = state.output.safeMargin;
$('#outSafeVal', main).textContent = state.output.safeMargin + '%';
$('#outFont', main).value = state.output.fontScale;
$('#outAspect', main).onchange = function (e) { state.output.aspect = e.target.value; save(); $('#outputInfo', main).textContent = t('outputInfo') + ' · ' + outputInfoText(); };
$('#outFill', main).onchange = function (e) { state.output.fill = e.target.value; save(); };
$('#outSafe', main).addEventListener('input', function (e) { state.output.safeMargin = +e.target.value; $('#outSafeVal', main).textContent = e.target.value + '%'; save(); });
$('#outFont', main).addEventListener('input', function (e) { state.output.fontScale = +e.target.value; save(); });
$('#testPatternBtn', main).onclick = function () { showSpecial('test'); openProjector(); };
}
function recolorDeck(color) {
[previewDeck, liveDeck].forEach(function (deck) {
deck.slides.forEach(function (s) {
(s.elements || []).forEach(function (e) { if (e.type === 'text') e.color = color; });
});
});
}
function applyLayout(layout) {
previewDeck.slides.forEach(function (slide) {
var texts = (slide.elements || []).filter(function (e) { return e.type === 'text'; });
if (!texts.length) return;
if (layout === 'lower') {
texts[0].x = 6; texts[0].y = 68; texts[0].w = 72; texts[0].h = 22; texts[0].align = 'left';
if (!slide.elements.some(function (e) { return e.type === 'shape' && e._lower; })) {
var shape = C.makeElement('shape', { x: 4, y: 66, w: 76, h: 26, fill: '#0f766e', opacity: 0.92 });
shape._lower = true;
slide.elements.unshift(shape);
}
} else if (layout === 'titleBody') {
var lines = texts[0].text.split('\n');
if (lines.length > 1 && texts.length === 1) {
var title = C.makeElement('text', { text: lines[0], x: 8, y: 10, w: 84, h: 14, fontSize: 7.5, align: 'left', color: texts[0].color });
texts[0].text = lines.slice(1).join('\n');
texts[0].x = 8; texts[0].y = 30; texts[0].w = 84; texts[0].h = 52; texts[0].align = 'left';
slide.elements.push(title);
}
} else {
texts[0].x = 8; texts[0].y = 22; texts[0].w = 84; texts[0].h = 48; texts[0].align = 'center';
slide.elements = slide.elements.filter(function (e) { return !e._lower; });
}
});
if (state.mode === 'simple') takeLive(); else renderPreviewLive();
}
function showSpecial(kind) {
var deck = emptyDeck(kind);
deck.slides = [{ id: C.uid('slide'), special: kind, bg: { kind: 'inherit' }, elements: [], note: '', transition: 'fade', autoAdvance: 0 }];
setPreview(deck, 0);
}


function testPatternHTML() {
var info = window.innerWidth + '×' + window.innerHeight + ' · DPR ' + (window.devicePixelRatio || 1) +
' · ' + (window.innerWidth >= window.innerHeight ? 'landscape' : 'portrait');
var colors = ['#ffffff','#ffff00','#00ffff','#00ff00','#ff00ff','#ff0000','#0000ff','#000000'];
return '<div class="slide-inner" style="background:#111;color:#fff">' +
'<div style="position:absolute;inset:0;background:' +
'repeating-linear-gradient(0deg,transparent,transparent 9.8%,rgba(255,255,255,.35) 10%),' +
'repeating-linear-gradient(90deg,transparent,transparent 9.8%,rgba(255,255,255,.35) 10%)"></div>' +
'<div style="position:absolute;left:50%;top:50%;width:44cqh;height:44cqh;transform:translate(-50%,-50%);border:0.8cqh solid #f5c542;border-radius:50%"></div>' +
'<div style="position:absolute;inset:5%;border:0.5cqh dashed #22d3ee"></div>' +
'<div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:5cqh;font-weight:800;text-shadow:0 2px 10px #000">' + esc(info) + '</div>' +
'<div style="position:absolute;left:0;right:0;bottom:0;height:9%;display:flex">' +
colors.map(function (c) { return '<div style="flex:1;background:' + c + '"></div>'; }).join('') + '</div></div>';
}
function outputInfoText() {
return t('viewportSize') + ': ' + window.innerWidth + '×' + window.innerHeight +
' · DPR ' + (window.devicePixelRatio || 1) +
' · ' + (window.innerWidth >= window.innerHeight ? 'landscape' : 'portrait') +
' · ' + (state.output ? state.output.aspect : '16:9');
}
function layoutProjector() {
var screen = $('#projectorScreen');
if (!screen) return;
var out = state.output || { aspect: '16:9', fill: 'contain', safeMargin: 0, fontScale: 1 };
var rect = C.outputRect(window.innerWidth, window.innerHeight, out.aspect, out.fill);
screen.style.position = 'absolute';
screen.style.left = rect.x + 'px'; screen.style.top = rect.y + 'px';
screen.style.width = rect.w + 'px'; screen.style.height = rect.h + 'px';
screen.style.setProperty('--out-scale', out.fontScale || 1);
var inner = screen.querySelector('.slide-inner');
if (inner) {
var sc = C.safeScale(out.safeMargin || 0);
inner.style.transform = 'scale(' + sc + ')';
}
drawAnnotation();
var blur = $('#projectorBlur');
if (out.fill === 'blur') {
if (!blur) {
blur = document.createElement('div');
blur.id = 'projectorBlur';
blur.style.cssText = 'position:absolute;inset:0;filter:blur(40px) brightness(.6);transform:scale(1.2);overflow:hidden';
$('#projector').insertBefore(blur, screen);
}
blur.innerHTML = renderSlideHTML(liveDeck.slides[liveIdx], {});
blur.style.display = 'block';
hydrateMedia(blur);
} else if (blur) blur.style.display = 'none';
}

/* ---------- projector ---------- */
var wakeLockObj = null, autoTimer = null;
async function openProjector() {
if (!liveDeck.slides.length) { toast(t('emptyDeck')); return; }
bindAnnotation();
refreshAnnotBar();
$('#projector').classList.add('on');
renderProjector();
var el = $('#projector');
if (el.requestFullscreen) { try { await el.requestFullscreen(); } catch (e) {} }
if (state.wakeLock && 'wakeLock' in navigator) {
try { wakeLockObj = await navigator.wakeLock.request('screen'); } catch (e) {}
}
}
function closeProjector() {
setAnnotMode(false);
clearAnnotation(true);
blackout = '';
$('#projector').classList.remove('on');
clearTimeout(autoTimer);
stopCarouselMusic();
if (document.fullscreenElement) document.exitFullscreen().catch(function () {});
if (wakeLockObj) { wakeLockObj.release().catch(function () {}); wakeLockObj = null; }
}
function renderProjector() {
var slide = liveDeck.slides[liveIdx];
paintScreen($('#projectorScreen'), slide, { overlay: true });
var isCanva = slide && slide.special === 'canva';
$$('#projector .zone').forEach(function (z) { z.style.display = isCanva ? 'none' : ''; });
layoutProjector();
var total = liveDeck.slides.length;
$('#projectorProgress').style.width = total ? ((liveIdx + 1) / total * 100) + '%' : '0';
clearTimeout(autoTimer);
if (slide && slide.autoAdvance > 0) {
autoTimer = setTimeout(function () { stepLive(1); }, slide.autoAdvance * 1000);
}
setupProjectorVideo(slide);
renderBlackout();
drawAnnotation();
broadcastStage();
}
function stepLive(d) {
if (!liveDeck.slides.length) return;
if (d > 0 && liveIdx >= liveDeck.slides.length - 1 && liveDeck.loop) {
blackout = '';
liveIdx = 0;
if ($('#projector').classList.contains('on')) renderProjector();
renderPreviewLive();
broadcastStage();
return;
}
var next = Math.max(0, Math.min(liveDeck.slides.length - 1, liveIdx + d));
if (next === liveIdx && d > 0 && !blackout) return;
blackout = '';
liveIdx = next;
var s = liveDeck.slides[liveIdx];
if (s && s.special === 'countdown') countdownEnd = s.targetTime || countdownEnd || (Date.now() + (s.seconds || 300) * 1000);
if ($('#projector').classList.contains('on')) renderProjector();
renderPreviewLive();
}
function setupProjectorVideo(slide) {
var video = $('#projectorScreen video[data-video]');
if (!video || !slide) return;
var elm = (slide.elements || []).filter(function (e) { return e.type === 'video'; })[0];
if (!elm) return;
mediaGetUrl(elm.mediaId).then(function (url) {
if (!url) return;
video.src = url;
video.muted = elm.mute !== false;
video.loop = !!elm.loop;
video.controls = true;
video.addEventListener('loadedmetadata', function () {
var trim = C.clampTrim(elm.trimStart || 0, elm.trimEnd || 0, video.duration || 0);
video.currentTime = trim.start;
video.play().catch(function () { toast(t('unsupportedVideo')); });
video.ontimeupdate = function () {
var sub = C.subtitleAt(elm.subtitles || [], video.currentTime);
var subEl = $('#projectorScreen .subtitle-line');
if (subEl) subEl.textContent = sub;
if (trim.end && video.currentTime >= trim.end) {
if (elm.loop) video.currentTime = trim.start;
else { video.pause(); if (elm.autoNext) stepLive(1); }
}
};
video.onended = function () { if (elm.autoNext && !elm.loop) stepLive(1); };
});
video.addEventListener('error', function () { toast(t('unsupportedVideo')); });
});
}

/* ---------- service list ---------- */
function currentService() {
var svc = state.services.filter(function (s) { return s.id === state.currentServiceId; })[0];
if (!svc) {
svc = { id: C.uid('svc'), name: '主日崇拜', items: [] };
state.services.push(svc); state.currentServiceId = svc.id; save();
}
return svc;
}
function addDeckToService(deck) {
if (!deck.slides.length) { toast(t('emptyDeck')); return; }
var svc = currentService();
svc.items.push({
id: C.uid('item'), type: deck.kind || 'slides', title: deck.title || 'Item',
deck: JSON.parse(JSON.stringify(deck)), note: '', chords: deck.chords || '', autoAdvance: 0
});
save(); snapshotService();
recordHistory('service', svc.name, null, { serviceId: svc.id, service: svc });
toast(t('done') + ' → ' + svc.name);
}
function viewService(main) {
var svc = currentService();
main.appendChild(el(
'<h1>' + esc(t('serviceTitle')) + '</h1>' +
'<div class="row"><select id="svcSelect" class="grow">' +
state.services.map(function (s) { return '<option value="' + s.id + '"' + (s.id === svc.id ? ' selected' : '') + '>' + esc(s.name) + '</option>'; }).join('') +
'</select><button class="btn" id="newSvcBtn">' + esc(t('newService')) + '</button></div>' +
'<label for="svcName">' + esc(t('serviceName')) + '</label><input id="svcName" value="' + esc(svc.name) + '">' +
'<div class="row" style="margin-top:12px">' +
'<button class="btn primary" id="addCurrentBtn">' + esc(t('addCurrent')) + '</button>' +
'<button class="btn" id="addBlackBtn">' + esc(t('addBlack')) + '</button>' +
'<span class="row"><input id="cdMin" type="number" min="1" value="5" style="width:90px" aria-label="' + esc(t('countdownMin')) + '">' +
'<button class="btn" id="addCdBtn">' + esc(t('addCountdown')) + '</button></span>' +
'<button class="btn" id="addClockBtn">' + esc(t('addClock')) + '</button>' +
'<button class="btn" id="printSvcBtn">' + esc(t('printService')) + '</button>' +
'<button class="btn" id="exportSvcBtn">' + esc(t('exportServiceTxt')) + '</button></div>' +
'<div id="svcItems" style="margin-top:14px"></div><div id="macroEditor"></div>' +
'<div class="card">' + previewLiveHTML() + '</div>'));
function renderItems() {
$('#svcItems', main).innerHTML = svc.items.length ? svc.items.map(function (item, i) {
return '<div class="list-item"><span class="title">' + (i + 1) + '. ' + esc(item.title) +
' <span class="muted small">(' + esc(item.type) + ' · ' + (item.deck ? item.deck.slides.length : 0) + ')</span></span>' +
'<button class="btn small primary" data-sload="' + i + '">' + esc(t('loadItem')) + '</button>' +
'<button class="btn small" data-sup="' + i + '">▲</button><button class="btn small" data-sdown="' + i + '">▼</button>' +
'<button class="btn small" data-sdup="' + i + '">' + esc(t('duplicate')) + '</button>' +
'<button class="btn small danger" data-sdel="' + i + '">' + esc(t('delete')) + '</button>' +
'<button class="btn small" data-smacro="' + i + '">⚡ ' +
esc(item.macro && item.macro.actions && item.macro.actions.length ? t('macroBound') + ' (' + item.macro.actions.length + ')' : t('macroTitle')) + '</button>' +
(item.macro && item.macro.actions && item.macro.actions.length ?
'<button class="btn small accent" data-smacrorun="' + i + '">▶ ' + esc(t('macroRun')) + '</button>' : '') +
'<span class="row" style="flex-basis:100%"><input class="grow" data-snote="' + i + '" placeholder="' + esc(t('slideNote')) + '" value="' + esc(item.note || '') + '">' +
'<input class="grow" data-schords="' + i + '" placeholder="' + esc(t('chords')) + '" value="' + esc(item.chords || '') + '">' +
'<label>' + esc(t('autoAdvance')) + ' <input type="number" min="0" data-sauto="' + i + '" value="' + (item.autoAdvance || 0) + '" style="width:90px"></label></span></div>';
}).join('') : '<p class="muted">' + esc(t('emptyDeck')) + '</p>';
$$('[data-sload]', main).forEach(function (b) { b.onclick = function () {
var item = svc.items[+b.getAttribute('data-sload')];
var deck = JSON.parse(JSON.stringify(item.deck));
deck.chords = item.chords || deck.chords || '';
if (item.autoAdvance) deck.slides.forEach(function (s) { s.autoAdvance = item.autoAdvance; });
setPreview(deck, 0);
recordHistory('service', svc.name, null, { serviceId: svc.id, service: svc });
if (item.macro && item.macro.autoRun && item.macro.actions && item.macro.actions.length) {
runMacro(item.macro.actions);
}
}; });
$$('[data-sup]', main).forEach(function (b) { b.onclick = function () { var i = +b.getAttribute('data-sup'); if (i > 0) { svc.items = C.moveItem(svc.items, i, i - 1); save(); snapshotService(); renderItems(); } }; });
$$('[data-sdown]', main).forEach(function (b) { b.onclick = function () { var i = +b.getAttribute('data-sdown'); if (i < svc.items.length - 1) { svc.items = C.moveItem(svc.items, i, i + 1); save(); snapshotService(); renderItems(); } }; });
$$('[data-sdup]', main).forEach(function (b) { b.onclick = function () {
var copy = JSON.parse(JSON.stringify(svc.items[+b.getAttribute('data-sdup')]));
copy.id = C.uid('item'); svc.items.push(copy); save(); snapshotService(); renderItems();
}; });
$$('[data-sdel]', main).forEach(function (b) { b.onclick = function () { svc.items.splice(+b.getAttribute('data-sdel'), 1); save(); snapshotService(); renderItems(); }; });
$$('[data-smacro]', main).forEach(function (b) {
b.onclick = function () {
var i = +b.getAttribute('data-smacro');
macroEditorIdx = macroEditorIdx === i ? -1 : i;
renderMacroEditor(main, svc);
var ed = $('#macroEditor', main);
if (ed && macroEditorIdx >= 0) ed.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
};
});
$$('[data-smacrorun]', main).forEach(function (b) {
b.onclick = function () {
var item = svc.items[+b.getAttribute('data-smacrorun')];
if (item.macro) runMacro(item.macro.actions);
};
});
$$('[data-snote]', main).forEach(function (n) { n.addEventListener('change', function () { svc.items[+n.getAttribute('data-snote')].note = n.value; save(); }); });
$$('[data-schords]', main).forEach(function (n) { n.addEventListener('change', function () { svc.items[+n.getAttribute('data-schords')].chords = n.value; save(); }); });
$$('[data-sauto]', main).forEach(function (n) { n.addEventListener('change', function () { svc.items[+n.getAttribute('data-sauto')].autoAdvance = +n.value || 0; save(); }); });
}
$('#svcSelect', main).onchange = function (e) { state.currentServiceId = e.target.value; save(); showView('service'); };
$('#newSvcBtn', main).onclick = function () {
var s = { id: C.uid('svc'), name: t('newService') + ' ' + (state.services.length + 1), items: [] };
state.services.push(s); state.currentServiceId = s.id; save(); showView('service');
};
$('#svcName', main).addEventListener('change', function (e) { svc.name = e.target.value; save(); snapshotService(); });
$('#addCurrentBtn', main).onclick = function () { addDeckToService(previewDeck); renderItems(); };
function addSpecial(kind, seconds) {
var deck = emptyDeck(kind);
deck.slides = [{ id: C.uid('slide'), special: kind, seconds: seconds || 0, bg: { kind: 'inherit' }, elements: [], note: '', transition: 'fade', autoAdvance: 0 }];
addDeckToService(deck); renderItems();
}
$('#addBlackBtn', main).onclick = function () { addSpecial('black'); };
$('#addCdBtn', main).onclick = function () { addSpecial('countdown', (+$('#cdMin', main).value || 5) * 60); };
$('#addClockBtn', main).onclick = function () { addSpecial('clock'); };
$('#printSvcBtn', main).onclick = function () {
$('#printArea').innerHTML = '<h1>' + esc(svc.name) + '</h1>' + svc.items.map(function (item, i) {
return '<div class="p-slide">' + (i + 1) + '. ' + esc(item.title) +
(item.note ? '<br><small>' + esc(item.note) + '</small>' : '') +
(item.chords ? '<br><small>' + esc(item.chords) + '</small>' : '') + '</div>';
}).join('');
window.print();
};
$('#exportSvcBtn', main).onclick = function () { downloadText(svc.name + '.txt', C.exportServiceTxt(svc)); };
bindPreviewLive(main);
renderItems();
}

/* ---------- stage ---------- */
function viewStage(main) {
main.appendChild(el(
'<h1>' + esc(t('stageTitle')) + '</h1><p class="muted">' + esc(t('stageHint')) + '</p>' +
'<div class="row"><button class="btn primary" id="openStageBtn">' + esc(t('openStage')) + '</button>' +
'<span class="row"><input id="stageCdMin" type="number" min="1" value="5" style="width:90px">' +
'<button class="btn" id="stageCdBtn">' + esc(t('startCountdown')) + '</button></span>' +
'<button class="btn" id="stageClockBtn">' + esc(t('clockSlide')) + '</button></div>' +
'<div class="card" id="stagePreview"></div>' +
'<div class="card">' + previewLiveHTML() + '</div>'));
$('#openStageBtn', main).onclick = function () {
window.open('stage.html', 'wlhk-stage', 'width=1000,height=700');
setTimeout(broadcastStage, 600);
};
$('#stageCdBtn', main).onclick = function () {
countdownEnd = Date.now() + (+$('#stageCdMin', main).value || 5) * 60000;
var deck = emptyDeck(t('addCountdown'));
deck.slides = [{ id: C.uid('slide'), special: 'countdown', seconds: (+$('#stageCdMin', main).value || 5) * 60, bg: { kind: 'inherit' }, elements: [], note: '', transition: 'fade', autoAdvance: 0 }];
setPreview(deck, 0); broadcastStage();
};
$('#stageClockBtn', main).onclick = function () { showSpecial('clock'); };
bindPreviewLive(main);
function renderStagePreview() {
var box = $('#stagePreview', main);
if (!box) return;
var cur = liveDeck.slides[liveIdx], nxt = liveDeck.slides[liveIdx + 1];
box.innerHTML = '<h3>' + esc(t('live')) + '</h3><div style="font-size:1.4em;white-space:pre-wrap">' + esc(slideText(cur)) + '</div>' +
'<p class="muted">' + esc(t('chords')) + ': ' + esc((cur && cur.chords) || liveDeck.chords || '—') + '</p>' +
'<p class="muted">' + esc(t('slideNote')) + ': ' + esc((cur && cur.note) || '—') + '</p>' +
'<h3>' + esc(t('next')) + '</h3><div style="white-space:pre-wrap">' + esc(slideText(nxt)) + '</div>' +
'<p data-clock style="font-size:1.6em;font-weight:800"></p>';
tickClocks();
}
bindStageV13(main);
renderStagePreview();
var iv = setInterval(function () {
if (currentView !== 'stage') { clearInterval(iv); return; }
renderStagePreview();
}, 3000);
}

/* ---------- verse templates / library ---------- */
function verseEntryDeck(entry, perPage) {
var deck = emptyDeck(entry.refLabel);
deck.kind = 'scripture';
var verses = entry.verses && entry.verses.length ? entry.verses :
[{ n: entry.ref && entry.ref.verseStart ? entry.ref.verseStart : '', text: entry.text || t('pendingText') }];
var pages = C.paginateVerses(verses, perPage || 1);
deck.slides = pages.map(function (page) {
var slide = C.makeSlide('verse');
slide.bg = { kind: 'inherit' };
slide.elements[0].text = page.map(function (v) { return (v.n ? v.n + ' ' : '') + v.text; }).join('\n');
slide.elements[1].text = entry.refLabel + (entry.translation ? ' · ' + entry.translation : '');
slide.note = (entry.purpose ? entry.purpose + ' · ' : '') + entry.refLabel + (entry.note ? ' · ' + entry.note : '');
return slide;
});
return deck;
}
function fillEntryFromBuiltIn(entry) {
if (entry.text || !entry.ref) return entry;
['CUV', 'WEB'].forEach(function (tr) {
if (entry.text) return;
var loaded = bibleBooks[tr] && bibleBooks[tr][entry.ref.bookId];
if (loaded) {
var full = C.versesFromBook(loaded, entry.ref);
if (full.length) {
entry.verses = full;
entry.text = full.map(function (v) { return v.text; }).join('\n');
if (!entry.translation) entry.translation = tr === 'CUV' ? '和合本（1919）' : 'World English Bible';
return;
}
}
var src = BIBLE.DEMO[tr][entry.ref.bookId + ' ' + entry.ref.chapter] || {};
var verses = [];
Object.keys(src).map(Number).sort(function (a, b) { return a - b; }).forEach(function (n) {
if (entry.ref.wholeChapter || (n >= entry.ref.verseStart && n <= entry.ref.verseEnd)) verses.push({ n: n, text: src[n] });
});
if (verses.length) {
entry.verses = verses;
entry.text = verses.map(function (v) { return v.text; }).join('\n');
if (!entry.translation) entry.translation = tr === 'CUV' ? '和合本（1919）' : 'World English Bible';
}
});
return entry;
}
async function fillEntryFromBible(entry) {
if (!entry.text && entry.ref) await loadBibleBook('CUV', entry.ref.bookId);
return fillEntryFromBuiltIn(entry);
}
function bindVerseTools(main) {
var host = $('#verseTools', main);
if (!host) return;
if (!state.verseLibrary) state.verseLibrary = [];
host.innerHTML =
'<div class="card"><h2>' + esc(t('verseLibrary')) + ' / ' + esc(t('pasteImport')) + '</h2>' +
'<p class="muted small">' + esc(t('pasteHint')) + ' ' + esc(t('demoNote')) + '</p>' +
'<div class="row">' + Object.keys(VERSE_TEMPLATES).map(function (name) {
return '<button class="chip" data-template="' + esc(name) + '">⬇ ' + esc(name) + '</button>';
}).join('') + '</div>' +
'<label for="pasteVerses">' + esc(t('pasteImport')) + '</label>' +
'<textarea id="pasteVerses" rows="7" placeholder="# 約翰福音 3:16 | 和合本（1919）"></textarea>' +
'<div class="row" style="margin-top:10px">' +
'<button class="btn primary" id="pasteImportBtn">' + esc(t('pasteImport')) + '</button>' +
'<button class="btn" id="fileImportVersesBtn">' + esc(t('importTxt')) + ' / CSV</button>' +
'<button class="btn" id="sermonServiceBtn">' + esc(t('sermonToService')) + '</button></div>' +
'<div id="verseReport"></div>' +
'<h3>' + esc(t('tableEntry')) + '</h3>' +
'<div class="row"><div class="grow"><label for="tblRef">' + esc(t('scriptureRef')) + '</label><input id="tblRef" placeholder="約3:16"></div>' +
'<div class="grow"><label for="tblTrans">' + esc(t('translation')) + '</label><input id="tblTrans" placeholder="和合本（1919）"></div></div>' +
'<label for="tblText">' + esc(t('lyricsText')) + '</label><textarea id="tblText" rows="3"></textarea>' +
'<div class="row"><div class="grow"><label for="tblNote">' + esc(t('noteField')) + '</label><input id="tblNote"></div>' +
'<div class="grow"><label for="tblTags">' + esc(t('tagsField')) + '</label><input id="tblTags"></div></div>' +
'<div class="row" style="margin-top:10px">' +
'<button class="btn primary" id="tblSave">' + esc(t('saveToLibrary')) + '</button>' +
'<button class="btn" id="tblCopyPrev">' + esc(t('copyPrev')) + '</button></div>' +
'<h3>' + esc(t('verseLibrary')) + ' (<span id="verseLibCount">0</span>)</h3>' +
'<input id="verseLibSearch" type="search" placeholder="' + esc(t('search')) + '"><div id="verseLibList"></div></div>';
$$('[data-template]', host).forEach(function (b) { b.onclick = function () {
var name = b.getAttribute('data-template');
downloadText(name, VERSE_TEMPLATES[name]);
}; });
function renderLibrary() {
var q = ($('#verseLibSearch', host).value || '').toLowerCase();
$('#verseLibCount', host).textContent = state.verseLibrary.length;
var list = state.verseLibrary.map(function (e, i) { return { e: e, i: i }; })
.filter(function (x) { return !q || (x.e.refLabel + x.e.text + x.e.tags).toLowerCase().indexOf(q) >= 0; });
$('#verseLibList', host).innerHTML = list.length ? list.map(function (x) {
return '<div class="list-item"><span class="title">' + esc(x.e.refLabel) +
' <span class="muted small">' + esc(x.e.translation || '') + (x.e.text ? '' : ' · ' + esc(t('pendingText'))) + '</span>' +
'<br><span class="small muted">' + esc((x.e.text || '').slice(0, 60)) + '</span></span>' +
'<button class="btn small primary" data-vshow="' + x.i + '">' + esc(t('preview')) + '</button>' +
'<button class="btn small" data-vservice="' + x.i + '">' + esc(t('addToService')) + '</button>' +
'<button class="btn small danger" data-vdel="' + x.i + '">' + esc(t('delete')) + '</button></div>';
}).join('') : '<p class="muted">—</p>';
$$('[data-vshow]', host).forEach(function (b) { b.onclick = async function () {
var e = await fillEntryFromBible(JSON.parse(JSON.stringify(state.verseLibrary[+b.getAttribute('data-vshow')])));
setPreview(verseEntryDeck(e, +($('#versesPerPage', main) ? $('#versesPerPage', main).value : 1)), 0);
}; });
$$('[data-vservice]', host).forEach(function (b) { b.onclick = async function () {
var e = await fillEntryFromBible(JSON.parse(JSON.stringify(state.verseLibrary[+b.getAttribute('data-vservice')])));
addDeckToService(verseEntryDeck(e, 1));
}; });
$$('[data-vdel]', host).forEach(function (b) { b.onclick = function () {
state.verseLibrary.splice(+b.getAttribute('data-vdel'), 1); save(); renderLibrary();
}; });
}
async function doImport(text, toService) {
var pre = C.parseVerseTemplates(text);
for (var pi = 0; pi < pre.entries.length; pi++) {
if (!pre.entries[pi].text && pre.entries[pi].ref) await loadBibleBook('CUV', pre.entries[pi].ref.bookId);
}
var result = C.parseVerseTemplates(text);
var existing = state.verseLibrary.map(function (e) { return e.refLabel; });
var dups = C.findDuplicates(result.entries, existing);
var report = '<div class="notice"><strong>' + esc(t('importReport')) + '</strong> (' + esc(result.format) + ')<br>' +
esc(t('importOk')) + ': ' + result.entries.length;
if (result.meta && result.meta.title) report += '<br>' + esc(result.meta.title) + ' ' + esc(result.meta.speaker || '') + ' ' + esc(result.meta.date || '');
if (result.errors.length) {
report += '<br>' + esc(t('importErrors')) + ':<ul>' + result.errors.map(function (e) {
return '<li>#' + e.group + ' ' + esc(e.reason) + ' ' + esc(e.detail || '') + '</li>';
}).join('') + '</ul>';
}
var pending = result.entries.filter(function (e) { return !fillEntryFromBuiltIn(JSON.parse(JSON.stringify(e))).text; });
if (pending.length) report += '<br>' + esc(t('pendingText')) + ': ' + pending.map(function (e) { return esc(e.refLabel); }).join(', ');
if (dups.length) {
report += '<br>' + esc(t('duplicateRef')) + ': ' + dups.map(esc).join(', ') +
'<div class="row" style="margin-top:8px"><button class="btn small" id="dupMerge">' + esc(t('mergeDup')) + '</button>' +
'<button class="btn small" id="dupKeep">' + esc(t('keepBoth')) + '</button></div>';
}
report += '</div>';
$('#verseReport', host).innerHTML = report;
function commit(mode) {
result.entries.forEach(function (entry) {
var filled = fillEntryFromBuiltIn(entry);
if (mode === 'merge') {
var idx = state.verseLibrary.findIndex(function (e) { return e.refLabel === filled.refLabel && e.translation === filled.translation; });
if (idx >= 0) { state.verseLibrary[idx] = filled; return; }
}
state.verseLibrary.push(filled);
});
save(); renderLibrary();
if (toService && result.entries.length) {
var svc = { id: C.uid('svc'), name: (result.meta && result.meta.title) || t('sermonToService'), items: [] };
state.services.push(svc); state.currentServiceId = svc.id;
result.entries.forEach(function (entry) {
var deck = verseEntryDeck(fillEntryFromBuiltIn(entry), 1);
svc.items.push({ id: C.uid('item'), type: 'scripture', title: (entry.purpose ? entry.purpose + ' · ' : '') + entry.refLabel,
deck: deck, note: entry.note || '', chords: '', autoAdvance: 0 });
});
save(); toast(t('done') + ' → ' + svc.name);
} else if (result.entries.length) {
setPreview(verseEntryDeck(fillEntryFromBuiltIn(result.entries[0]),
+($('#versesPerPage', main) ? $('#versesPerPage', main).value : 1)), 0);
}
}
if (dups.length) {
$('#dupMerge', host).onclick = function () { commit('merge'); };
$('#dupKeep', host).onclick = function () { commit('keep'); };
} else commit('merge');
return result;
}
$('#pasteImportBtn', host).onclick = function () { doImport($('#pasteVerses', host).value, false); };
$('#sermonServiceBtn', host).onclick = function () { doImport($('#pasteVerses', host).value, true); };
$('#fileImportVersesBtn', host).onclick = function () {
pickFile('.txt,.csv,text/plain,text/csv', true, async function (files) {
for (var i = 0; i < files.length; i++) doImport(await files[i].text(), false);
});
};
$('#tblText', host).addEventListener('paste', function () {
setTimeout(function () {
var detected = C.detectReferenceInText($('#tblText', host).value);
if (detected && !$('#tblRef', host).value) $('#tblRef', host).value = detected.labelZh;
}, 30);
});
$('#tblSave', host).onclick = function () {
var refText = $('#tblRef', host).value.trim();
var result = C.parseVerseTemplates('# ' + refText + ' | ' + $('#tblTrans', host).value.trim() + '\n' + $('#tblText', host).value);
if (!result.entries.length) {
$('#verseReport', host).innerHTML = '<div class="notice error-box">' + esc(t('refInvalid')) + '</div>';
return;
}
var entry = result.entries[0];
entry.note = $('#tblNote', host).value.trim();
entry.tags = $('#tblTags', host).value.trim();
state.verseLibrary.push(fillEntryFromBuiltIn(entry));
save(); renderLibrary(); toast(t('saved'));
setPreview(verseEntryDeck(entry, 1), 0);
};
$('#tblCopyPrev', host).onclick = function () {
var last = state.verseLibrary[state.verseLibrary.length - 1];
if (!last) return;
$('#tblRef', host).value = last.refLabel;
$('#tblTrans', host).value = last.translation || '';
$('#tblText', host).value = last.text || '';
$('#tblNote', host).value = last.note || '';
$('#tblTags', host).value = last.tags || '';
$('#tblRef', host).focus(); $('#tblRef', host).select();
};
$('#verseLibSearch', host).addEventListener('input', renderLibrary);
renderLibrary();
}

/* ---------- data / cloud ---------- */
function backupObject() {
return C.stripSecrets({
app: 'WorshipStageHK', version: VERSION, exportedAt: new Date().toISOString(),
state: C.stripSecrets(state)
});
}
function applyBackup(parsed, mode) {
var incoming = parsed.state || parsed;
if (mode === 'merge') {
['songs', 'services', 'verseLibrary', 'themes'].forEach(function (k) {
state[k] = (state[k] || []).concat(incoming[k] || []);
});
Object.assign(state.importedVerses, incoming.importedVerses || {});
} else {
var keepAi = state.aiSlots, keepCloud = state.cloud;
state = Object.assign(JSON.parse(JSON.stringify(DEFAULTS)), incoming);
state.aiSlots = keepAi; state.cloud = keepCloud;
}
ensureHistoryState(); save(); applySettings(); showView(currentView);
}
function viewData(main) {
main.appendChild(el(
'<h1>' + esc(t('dataTitle')) + '</h1>' +
'<div class="card"><p class="muted">' + esc(t('backupNote')) + '</p>' +
'<p id="storageInfo" class="muted"></p>' +
'<div class="row"><button class="btn primary" id="exportBackupBtn">' + esc(t('exportBackup')) + '</button>' +
'<button class="btn" id="importBackupBtn">' + esc(t('importBackup')) + '</button>' +
'<button class="btn danger" id="clearAllBtn">' + esc(t('clearAll')) + '</button></div>' +
'<div id="conflictBox"></div></div>' +
'<div class="card"><h2>' + esc(t('cloudTitle')) + '</h2>' +
'<h3>' + esc(t('cloudEasy')) + '</h3><p class="muted">' + esc(t('cloudEasyHint')) + '</p>' +
'<div class="row"><button class="btn" id="cloudImportTxt">' + esc(t('importTxt')) + '</button>' +
'<button class="btn" id="cloudExportSongs">' + esc(t('exportTxt')) + '</button>' +
'<button class="btn" id="cloudExportService">' + esc(t('exportServiceTxt')) + '</button></div>' +
'<h3>' + esc(t('cloudAdv')) + '</h3>' +
'<p class="muted small">Google: GIS + drive.file · OneDrive: MSAL + Files.ReadWrite.AppFolder. ' + esc(t('notConnected')) + ' = ' + esc(t('notConnected')) + '.</p>' +
'<label for="gClientId">Google ' + esc(t('clientId')) + '</label>' +
'<div class="row"><input id="gClientId" class="grow" value="' + esc(state.cloud.googleClientId || '') + '">' +
'<button class="btn" id="gConnect">' + esc(window.WLCloud.googleConnected() ? t('connected') : t('connect')) + '</button>' +
'<button class="btn" id="gList">' + esc(t('listCloud')) + '</button>' +
'<button class="btn" id="gUpload">' + esc(t('uploadBackup')) + '</button></div>' +
'<label for="mClientId">OneDrive ' + esc(t('clientId')) + '</label>' +
'<div class="row"><input id="mClientId" class="grow" value="' + esc(state.cloud.msClientId || '') + '">' +
'<button class="btn" id="mConnect">' + esc(window.WLCloud.msConnected() ? t('connected') : t('connect')) + '</button>' +
'<button class="btn" id="mList">' + esc(t('listCloud')) + '</button>' +
'<button class="btn" id="mUpload">' + esc(t('uploadBackup')) + '</button></div>' +
'<div class="row" style="margin-top:10px"><button class="btn" id="cloudDisconnect">' + esc(t('disconnect')) + '</button></div>' +
'<details style="margin-top:14px"><summary style="min-height:52px;font-weight:700">' + esc(t('cloudGuide')) + '</summary>' +
'<ol><li>Google Cloud Console → APIs &amp; Services → Enable Google Drive API → OAuth consent screen → Credentials → OAuth Client ID (Web application) → Authorized JavaScript origins 加呢個網站網址 → 貼 Client ID 入上面。</li>' +
'<li>Microsoft Entra / Azure Portal → App registrations → New registration → Redirect URI (SPA) 加呢個網站網址 → API permissions: Microsoft Graph Files.ReadWrite.AppFolder → 貼 Application (client) ID 入上面。</li>' +
'<li>Client ID／token 只存呢部裝置，備份匯出會剔除。真帳號連線未驗證前，請先用即用層。</li></ol></details>' +
'<div id="cloudFiles"></div></div>'));
updateStorageInfo(main);
$('#exportBackupBtn', main).onclick = function () {
downloadText('worshipstage-backup.json', JSON.stringify(backupObject(), null, 2));
};
$('#importBackupBtn', main).onclick = function () {
pickFile('.json,application/json', false, async function (files) {
try {
var parsed = JSON.parse(await files[0].text());
showConflict(main, parsed);
} catch (e) { toast(t('error') + ': ' + e.message); }
});
};
$('#clearAllBtn', main).onclick = async function () {
if (!confirm(t('confirmClear'))) return;
for (var i = 0; i < state.media.length; i++) await mediaDelete(state.media[i].id);
localStorage.removeItem('wlhk.v1');
state = JSON.parse(JSON.stringify(DEFAULTS));
save(); applySettings(); showView('home'); toast(t('done'));
};
$('#cloudImportTxt', main).onclick = function () {
pickFile('.txt,.csv,text/plain,text/csv', true, async function (files) {
for (var i = 0; i < files.length; i++) {
var text = await files[i].text();
var verseResult = C.parseVerseTemplates(text);
if (verseResult.entries.length) {
if (!state.verseLibrary) state.verseLibrary = [];
verseResult.entries.forEach(function (e) { state.verseLibrary.push(fillEntryFromBuiltIn(e)); });
} else {
C.parseSongTxt(text, files[i].name.replace(/\.txt$/i, '')).forEach(function (s) {
state.songs.push(Object.assign({ chords: '', fav: false }, s));
});
}
}
save(); toast(t('done'));
});
};
$('#cloudExportSongs', main).onclick = function () { downloadText('songs.txt', C.exportSongsTxt(state.songs)); };
$('#cloudExportService', main).onclick = function () { downloadText('service.txt', C.exportServiceTxt(currentService())); };
function cloudError(e) { toast(t('error') + ': ' + (e.message || e)); }
$('#gConnect', main).onclick = async function () {
state.cloud.googleClientId = $('#gClientId', main).value.trim(); save();
if (!state.cloud.googleClientId) { toast(t('notConnected')); return; }
try { await window.WLCloud.googleConnect(state.cloud.googleClientId); toast(t('connected')); showView('data'); }
catch (e) { cloudError(e); }
};
$('#mConnect', main).onclick = async function () {
state.cloud.msClientId = $('#mClientId', main).value.trim(); save();
if (!state.cloud.msClientId) { toast(t('notConnected')); return; }
try { await window.WLCloud.msConnect(state.cloud.msClientId); toast(t('connected')); showView('data'); }
catch (e) { cloudError(e); }
};
function renderCloudFiles(files, downloadFn) {
$('#cloudFiles', main).innerHTML = files.length ? files.map(function (f, i) {
return '<div class="list-item"><span class="title">' + esc(f.name) + '</span>' +
'<button class="btn small" data-cloud-dl="' + i + '">' + esc(t('downloadImport')) + '</button></div>';
}).join('') : '<p class="muted">—</p>';
$$('[data-cloud-dl]', main).forEach(function (b) { b.onclick = async function () {
try {
var text = await downloadFn(files[+b.getAttribute('data-cloud-dl')].id);
if (/\.json$/i.test(files[+b.getAttribute('data-cloud-dl')].name)) showConflict(main, JSON.parse(text));
else {
var vr = C.parseVerseTemplates(text);
if (vr.entries.length) {
if (!state.verseLibrary) state.verseLibrary = [];
vr.entries.forEach(function (e) { state.verseLibrary.push(fillEntryFromBuiltIn(e)); });
} else C.parseSongTxt(text, 'cloud').forEach(function (s) { state.songs.push(Object.assign({ chords: '', fav: false }, s)); });
save(); toast(t('done'));
}
} catch (e) { cloudError(e); }
}; });
}
$('#gList', main).onclick = async function () {
if (!window.WLCloud.googleConnected()) { toast(t('notConnected')); return; }
try { renderCloudFiles(await window.WLCloud.googleList(), window.WLCloud.googleDownload); } catch (e) { cloudError(e); }
};
$('#mList', main).onclick = async function () {
if (!window.WLCloud.msConnected()) { toast(t('notConnected')); return; }
try { renderCloudFiles(await window.WLCloud.msList(), window.WLCloud.msDownload); } catch (e) { cloudError(e); }
};
$('#gUpload', main).onclick = async function () {
if (!window.WLCloud.googleConnected()) { toast(t('notConnected')); return; }
try { await window.WLCloud.googleUpload('worshipstage-backup.json', JSON.stringify(backupObject()), 'application/json'); toast(t('done')); }
catch (e) { cloudError(e); }
};
$('#mUpload', main).onclick = async function () {
if (!window.WLCloud.msConnected()) { toast(t('notConnected')); return; }
try { await window.WLCloud.msUpload('worshipstage-backup.json', JSON.stringify(backupObject())); toast(t('done')); }
catch (e) { cloudError(e); }
};
$('#cloudDisconnect', main).onclick = function () { window.WLCloud.disconnect(); showView('data'); };
}
function showConflict(main, parsed) {
var box = $('#conflictBox', main) || main;
box.innerHTML = '<div class="notice"><strong>' + esc(t('conflictTitle')) + '</strong>' +
'<div class="row" style="margin-top:10px">' +
'<button class="btn" id="confLocal">' + esc(t('conflictLocal')) + '</button>' +
'<button class="btn" id="confCloud">' + esc(t('conflictCloud')) + '</button>' +
'<button class="btn primary" id="confMerge">' + esc(t('conflictMerge')) + '</button></div></div>';
$('#confLocal', box).onclick = function () { box.innerHTML = ''; toast(t('done')); };
$('#confCloud', box).onclick = function () { applyBackup(parsed, 'replace'); };
$('#confMerge', box).onclick = function () { applyBackup(parsed, 'merge'); };
}

/* ---------- AI ---------- */
function viewAi(main) {
main.appendChild(el(
'<h1>' + esc(t('aiTitle')) + '</h1><div class="notice">' + esc(t('aiNote')) + '</div>' +
state.aiSlots.map(function (slot, i) {
return '<div class="card"><h3>' + esc(t('aiSlot')) + ' ' + (i + 1) + '</h3>' +
'<label>' + esc(t('aiProvider')) + '</label><select data-ai-provider="' + i + '">' +
[['ollama','Ollama (local)'],['lmstudio','LM Studio (local)'],['custom','OpenAI-compatible / custom']].map(function (p) {
return '<option value="' + p[0] + '"' + (slot.provider === p[0] ? ' selected' : '') + '>' + p[1] + '</option>';
}).join('') + '</select>' +
'<label>' + esc(t('aiEndpoint')) + '</label><input data-ai-endpoint="' + i + '" value="' + esc(slot.endpoint) + '">' +
'<label>' + esc(t('aiModel')) + '</label><input data-ai-model="' + i + '" value="' + esc(slot.model) + '">' +
'<label>' + esc(t('aiKey')) + '</label><input data-ai-key="' + i + '" type="password" value="' + esc(slot.key) + '" autocomplete="off"></div>';
}).join('') +
'<div class="card"><label for="aiTask">' + esc(t('aiTask')) + '</label><select id="aiTask">' +
'<option value="tidy">' + esc(t('aiTidy')) + '</option><option value="proof">' + esc(t('aiProof')) + '</option>' +
'<option value="suggest">' + esc(t('aiSuggest')) + '</option></select>' +
'<label for="aiSlotUse">' + esc(t('aiSlot')) + '</label><select id="aiSlotUse">' +
state.aiSlots.map(function (_, i) { return '<option value="' + i + '">' + (i + 1) + '</option>'; }).join('') + '</select>' +
'<label for="aiInput">' + esc(t('instantText')) + '</label><textarea id="aiInput" rows="5"></textarea>' +
'<div class="row" style="margin-top:10px"><button class="btn primary" id="aiRunBtn">' + esc(t('aiRun')) + '</button></div>' +
'<label for="aiOutput">' + esc(t('aiDraft')) + '</label><textarea id="aiOutput" rows="6" readonly></textarea></div>'));
function bindAi(attr, field) {
$$('[' + attr + ']', main).forEach(function (n) {
n.addEventListener('change', function () {
state.aiSlots[+n.getAttribute(attr)][field] = n.value; save();
});
});
}
bindAi('data-ai-provider', 'provider'); bindAi('data-ai-endpoint', 'endpoint');
bindAi('data-ai-model', 'model'); bindAi('data-ai-key', 'key');
$('#aiRunBtn', main).onclick = async function () {
var slot = state.aiSlots[+$('#aiSlotUse', main).value];
var task = $('#aiTask', main).value;
var input = $('#aiInput', main).value.trim();
if (!input || !slot.endpoint || !slot.model) { toast(t('error') + ': endpoint/model/text'); return; }
var prompts = {
tidy: '整理以下教會宣佈，簡潔清楚，唔好加新資料：\n',
proof: '校對以下文字錯別字同標點，唔好改意思：\n',
suggest: '按以下主題建議聖經經文出處（只俾出處同簡短理由，唔好寫經文原文）：\n'
};
$('#aiOutput', main).value = '…';
try {
var resp = await fetch(slot.endpoint.replace(/\/$/, '') + '/chat/completions', {
method: 'POST',
headers: Object.assign({ 'Content-Type': 'application/json' },
slot.key ? { Authorization: 'Bearer ' + slot.key } : {}),
body: JSON.stringify({ model: slot.model, messages: [{ role: 'user', content: prompts[task] + input }] })
});
if (!resp.ok) throw new Error('HTTP ' + resp.status);
var data = await resp.json();
$('#aiOutput', main).value = (data.choices && data.choices[0] && data.choices[0].message.content) || JSON.stringify(data);
} catch (e) {
$('#aiOutput', main).value = t('error') + ': ' + e.message;
}
};
}

/* ---------- help / settings ---------- */
/* ================= v1.3.0: remote / lower third / stage layout /
   platform import / macros / annotation ================= */
function ensureV13State() {
state.stageLayout = C.normalizeStageLayout(state.stageLayout);
if (!state.lowerThird || typeof state.lowerThird !== 'object') {
state.lowerThird = { bg: 'green', fontScale: 1, bottom: 6, lines: 2, showTitle: true };
}
}
ensureV13State();

function setBlackout(kind) {
blackout = kind || '';
if ($('#projector').classList.contains('on')) renderProjector();
broadcastStage();
}
function renderBlackout() {
var ov = $('#blackoutOverlay');
if (!ov) return;
if (!blackout) { ov.style.display = 'none'; ov.innerHTML = ''; return; }
ov.style.display = 'flex';
ov.style.background = blackout === 'white' ? '#fff' : blackout === 'logo' ? '#0b2e2a' : '#000';
ov.innerHTML = blackout === 'logo' ? '<img src="icon-512.png" alt="" style="width:30%;border-radius:12%">' : '';
}

/* ---------- annotation overlay (Pencil / finger, never saved) ---------- */
var annotMode = false, annotColor = '#f5c542', annotWidth = 5;
var annotStrokes = {}, annotCurrent = null;
function annotList() {
if (!annotStrokes[liveIdx]) annotStrokes[liveIdx] = [];
return annotStrokes[liveIdx];
}
function drawAnnotation() {
var canvas = $('#annotCanvas');
if (!canvas || !$('#projector').classList.contains('on')) return;
var screen = $('#projectorScreen');
var rect = screen.getBoundingClientRect();
var dpr = window.devicePixelRatio || 1;
canvas.style.left = rect.left + 'px'; canvas.style.top = rect.top + 'px';
canvas.style.width = rect.width + 'px'; canvas.style.height = rect.height + 'px';
var w = Math.max(2, Math.round(rect.width * dpr)), h = Math.max(2, Math.round(rect.height * dpr));
if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
var ctx = canvas.getContext('2d');
ctx.clearRect(0, 0, w, h);
ctx.lineCap = 'round'; ctx.lineJoin = 'round';
annotList().concat(annotCurrent ? [annotCurrent] : []).forEach(function (stroke) {
if (!stroke.points.length) return;
ctx.strokeStyle = stroke.color;
ctx.lineWidth = stroke.width * h / 540;
ctx.beginPath();
stroke.points.forEach(function (pt, i) {
var x = pt[0] * w, y = pt[1] * h;
if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
});
if (stroke.points.length === 1) ctx.lineTo(stroke.points[0][0] * w + 0.1, stroke.points[0][1] * h + 0.1);
ctx.stroke();
});
}
function setAnnotMode(on) {
annotMode = !!on;
var canvas = $('#annotCanvas');
if (canvas) canvas.style.pointerEvents = annotMode ? 'auto' : 'none';
var btn = $('#annotToggle');
if (btn) { btn.setAttribute('aria-pressed', annotMode); btn.textContent = '✏️ ' + t(annotMode ? 'annotOff' : 'annotOn'); }
var bar = $('#annotBar');
if (bar) bar.style.opacity = annotMode ? '1' : '';
}
function clearAnnotation(all) {
if (all) annotStrokes = {};
else annotStrokes[liveIdx] = [];
annotCurrent = null;
drawAnnotation();
}
function bindAnnotation() {
var canvas = $('#annotCanvas');
if (!canvas || canvas._bound) return;
canvas._bound = true;
function pos(e) {
var rect = $('#projectorScreen').getBoundingClientRect();
return [(e.clientX - rect.left) / rect.width, (e.clientY - rect.top) / rect.height];
}
canvas.addEventListener('pointerdown', function (e) {
if (!annotMode) return;
e.preventDefault();
try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
annotCurrent = C.makeStroke(annotColor, annotWidth);
var p = pos(e);
C.strokeAddPoint(annotCurrent, p[0], p[1]);
drawAnnotation();
});
canvas.addEventListener('pointermove', function (e) {
if (!annotMode || !annotCurrent) return;
e.preventDefault();
var p = pos(e);
C.strokeAddPoint(annotCurrent, p[0], p[1]);
drawAnnotation();
});
function endStroke() {
if (!annotCurrent) return;
if (annotCurrent.points.length) annotList().push(annotCurrent);
annotCurrent = null;
drawAnnotation();
}
canvas.addEventListener('pointerup', endStroke);
canvas.addEventListener('pointercancel', endStroke);
$('#annotToggle').onclick = function () { setAnnotMode(!annotMode); };
$('#annotUndo').onclick = function () { annotStrokes[liveIdx] = C.undoLastStroke(annotList()); drawAnnotation(); };
$('#annotClear').onclick = function () { clearAnnotation(false); };
$('#annotExit').onclick = function () { closeProjector(); };
$$('#annotBar [data-annot-color]').forEach(function (b) {
b.onclick = function () {
annotColor = b.getAttribute('data-annot-color');
$$('#annotBar [data-annot-color]').forEach(function (x) { x.setAttribute('aria-pressed', x === b); });
if (!annotMode) setAnnotMode(true);
};
});
$('#annotWidth').onchange = function (e) { annotWidth = +e.target.value || 5; };
}
function refreshAnnotBar() {
var undo = $('#annotUndo'), clear = $('#annotClear');
if (undo) undo.textContent = '↩ ' + t('annotUndo');
if (clear) clear.textContent = '🧹 ' + t('annotClear');
var w = $('#annotWidth');
if (w) w.setAttribute('aria-label', t('annotWidth'));
setAnnotMode(annotMode);
}

/* ---------- macros ---------- */
function macroDelay(seconds) {
return new Promise(function (res) { setTimeout(res, Math.max(0, seconds) * 1000); });
}
async function runMacro(actions) {
var plan = C.normalizeMacro(actions).actions;
for (var i = 0; i < plan.length; i++) {
var step = plan[i];
if (step.type === 'next') stepLive(1);
else if (step.type === 'prev') stepLive(-1);
else if (step.type === 'black' || step.type === 'white' || step.type === 'logo') setBlackout(step.type);
else if (step.type === 'overlay') {
overlayMsg = step.text; broadcastStage(); renderPreviewLive();
if ($('#projector').classList.contains('on')) renderProjector();
} else if (step.type === 'clearOverlay') {
overlayMsg = ''; broadcastStage(); renderPreviewLive();
if ($('#projector').classList.contains('on')) renderProjector();
} else if (step.type === 'countdown') {
countdownEnd = Date.now() + step.minutes * 60000;
if (!liveDeck.slides.length) {
var deck = emptyDeck(t('addCountdown'));
deck.slides = [{ id: C.uid('slide'), special: 'countdown', seconds: step.minutes * 60,
bg: { kind: 'inherit' }, elements: [], note: '', transition: 'fade', autoAdvance: 0 }];
setPreview(deck, 0);
}
broadcastStage(); tickClocks();
} else if (step.type === 'gotoSection') {
var found = C.sectionFirstPages(liveDeck.slides).filter(function (x) {
return x.section === step.section || x.section.indexOf(step.section) >= 0;
})[0];
if (found) { liveIdx = found.page; blackout = ''; if ($('#projector').classList.contains('on')) renderProjector(); renderPreviewLive(); broadcastStage(); }
} else if (step.type === 'gotoPage') {
if (liveDeck.slides.length) {
liveIdx = Math.max(0, Math.min(liveDeck.slides.length - 1, step.page - 1));
blackout = '';
if ($('#projector').classList.contains('on')) renderProjector();
renderPreviewLive(); broadcastStage();
}
} else if (step.type === 'playVideo') {
var vi = liveDeck.slides.findIndex(function (s) {
return (s.elements || []).some(function (e) { return e.type === 'video'; });
});
if (vi >= 0) {
liveIdx = vi; blackout = '';
if ($('#projector').classList.contains('on')) renderProjector();
renderPreviewLive(); broadcastStage();
var video = $('#projectorScreen video[data-video]');
if (video) video.play().catch(function () {});
}
} else if (step.type === 'stageMessage') {
stageMessage = step.text; broadcastStage();
} else if (step.type === 'clearStageMessage') {
stageMessage = ''; broadcastStage();
} else if (step.type === 'wait') {
await macroDelay(step.seconds);
}
}
return plan.length;
}

/* ---------- platform song import (OpenLyrics / ProPresenter / EasyWorship / OpenLP) ---------- */
function importWarningText(code) {
if (code === 'protobuf-best-effort') return t('importProWarn');
if (code === 'layout-media-not-imported') return t('importLayoutWarn');
if (/no-(readable-text|song-text|text-slides|song-element)/.test(code)) return t('importNoText');
if (code === 'database-export-first') return t('importUnsupportedDb');
if (code === 'unknown-format') return t('importUnsupportedUnknown');
return code;
}
function addImportedSongs(songs) {
var added = 0;
(songs || []).forEach(function (s) {
state.songs.push(Object.assign({ chords: '', fav: false, secondText: '' }, s));
added++;
});
return added;
}
async function importPlatformFiles(files, main) {
var reports = [];
for (var i = 0; i < files.length; i++) {
var f = files[i];
var kind = C.mediaKind(f.name, f.type);
var base = f.name.replace(/\.[^.]+$/, '');
var entry = { file: f.name, format: kind, okText: '', skipped: [], warnings: [] };
try {
if (kind === 'song-database') {
entry.format = 'song-database';
entry.skipped.push(f.name);
entry.warnings.push('database-export-first');
} else if (kind === 'song-xml' || kind === 'txt') {
var text = await f.text();
var detected = C.detectSongImport(f.name, text);
entry.format = detected.format;
if (!detected.supported) { entry.skipped.push(f.name); entry.warnings.push(detected.reason); }
else if (detected.format === 'openlyrics') {
var r1 = C.parseOpenLyrics(text, base);
entry.okText = addImportedSongs(r1.songs) + ' ' + t('importSongsAdded');
entry.skipped = r1.report.skipped; entry.warnings = r1.report.warnings;
} else if (detected.format === 'easyworship-xml') {
var r2 = C.parseEasyWorshipXml(text, base);
entry.okText = addImportedSongs(r2.songs) + ' ' + t('importSongsAdded');
entry.skipped = r2.report.skipped; entry.warnings = r2.report.warnings;
} else {
var songs = C.parseSongTxt(text, base);
entry.okText = addImportedSongs(songs) + ' ' + t('importSongsAdded');
}
} else if (kind === 'propresenter') {
var buf = await f.arrayBuffer();
var pro = C.parseProPresenter(new Uint8Array(buf), base);
entry.format = pro.report.format;
entry.skipped = pro.report.skipped; entry.warnings = pro.report.warnings;
if (pro.slides.length) {
var deck = emptyDeck(pro.title || base);
deck.kind = 'slides';
deck.slides = pro.slides.map(function (sl) {
var slide = C.makeSlide('lyrics');
slide.bg = { kind: 'inherit' };
slide.note = sl.label || '';
slide.elements[0].text = sl.text;
if (sl.label) slide.elements.push(C.makeElement('text',
{ text: sl.label, x: 4, y: 3, w: 30, h: 6, fontSize: 2.8, bold: false, align: 'left' }));
return slide;
});
if (pro.author || pro.ccli) {
deck.slides[0].elements.push(C.makeElement('text',
{ text: C.copyrightLine(pro), x: 15, y: 91, w: 70, h: 6, fontSize: 2.4, bold: false }));
}
state.editorDeck = JSON.parse(JSON.stringify(deck));
setPreview(deck, 0);
recordHistory('import', f.name, deck);
entry.okText = pro.slides.length + ' ' + t('importSlidesAdded');
} else entry.skipped.push(f.name);
} else if (kind === 'ewsx' || kind === 'openlp-service') {
if (typeof JSZip === 'undefined') throw new Error('JSZip missing');
var zip = await JSZip.loadAsync(f);
var names = Object.keys(zip.files).filter(function (n) { return !zip.files[n].dir; });
var total = 0;
for (var j = 0; j < names.length; j++) {
var name = names[j];
if (/\.xml$/i.test(name)) {
var xml = await zip.file(name).async('string');
var det = C.detectSongImport(name, xml);
var parsed = det.format === 'openlyrics' ? C.parseOpenLyrics(xml, base) : C.parseEasyWorshipXml(xml, base);
total += addImportedSongs(parsed.songs);
entry.skipped = entry.skipped.concat(parsed.report.skipped);
entry.warnings = entry.warnings.concat(parsed.report.warnings);
} else if (/\.(osj|json)$/i.test(name)) {
var osj = C.parseOpenLpServiceJson(await zip.file(name).async('string'), base);
total += addImportedSongs(osj.songs);
entry.skipped = entry.skipped.concat(osj.report.skipped);
entry.warnings = entry.warnings.concat(osj.report.warnings);
}
}
entry.format = kind === 'ewsx' ? 'ewsx-zip' : 'openlp-service';
if (total) entry.okText = total + ' ' + t('importSongsAdded');
else { entry.skipped.push(f.name); entry.warnings.push('no-song-text'); }
} else {
entry.skipped.push(f.name);
entry.warnings.push('unknown-format');
}
} catch (e) {
entry.skipped.push(f.name);
entry.warnings.push(t('error') + ': ' + (e.message || e));
}
reports.push(entry);
}
save();
var box = main ? $('#platformReport', main) : null;
var html = '<div class="notice"><strong>' + esc(t('importReport')) + '</strong>' + reports.map(function (r) {
return '<br><strong>' + esc(r.file) + '</strong> (' + esc(r.format) + ')' +
(r.okText ? '<br>✓ ' + esc(t('importReportOk')) + ': ' + esc(r.okText) : '') +
(r.skipped.length ? '<br>↷ ' + esc(t('importReportSkipped')) + ': ' + esc(r.skipped.join(', ')) : '') +
(r.warnings.length ? '<br>⚠ ' + esc(t('importReportWarn')) + ': ' +
r.warnings.map(function (w) { return esc(importWarningText(w)); }).join('；') : '');
}).join('') + '</div>';
if (box) box.innerHTML = html;
toast(t('done') + ': ' + reports.map(function (r) { return r.file; }).join(', '));
return reports;
}

/* ---------- phone remote: host side (WebRTC data channel, LAN only) ---------- */
var remotePc = null, remoteDc = null, remoteStatus = 'idle';
function drawQr(canvas, text) {
if (!canvas || !window.WLQRCode) return false;
try {
var qr = window.WLQRCode.makeQr(text);
var n = qr.getModuleCount(), quiet = 4;
var scale = Math.max(2, Math.floor(340 / (n + quiet * 2)));
canvas.width = canvas.height = (n + quiet * 2) * scale;
var ctx = canvas.getContext('2d');
ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
ctx.fillStyle = '#000';
for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) {
if (qr.isDark(r, c)) ctx.fillRect((c + quiet) * scale, (r + quiet) * scale, scale, scale);
}
return true;
} catch (e) { return false; }
}
function waitIceGathering(pc) {
return new Promise(function (resolve) {
if (pc.iceGatheringState === 'complete') { resolve(); return; }
var done = false;
var finish = function () { if (!done) { done = true; resolve(); } };
setTimeout(finish, 4000);
pc.addEventListener('icegatheringstatechange', function () {
if (pc.iceGatheringState === 'complete') finish();
});
});
}
function setRemoteStatus(status, main) {
remoteStatus = status;
var elx = main ? $('#remoteStatus', main) : $('#remoteStatus');
if (elx) {
elx.textContent = status === 'connected' ? '🟢 ' + t('remoteConnected') :
status === 'waiting' ? '🟡 ' + t('remoteWaiting') :
status === 'connecting' ? '🟡 ' + t('remoteConnecting') :
status === 'disconnected' ? '🔴 ' + t('remoteDisconnected') : '';
}
}
function sendRemoteState() {
if (!remoteDc || remoteDc.readyState !== 'open') return;
try {
remoteDc.send(JSON.stringify(C.buildRemoteState(
liveDeck.title, liveDeck.slides.map(slideText),
C.sectionFirstPages(liveDeck.slides), liveIdx, overlayMsg, blackout)));
} catch (e) {}
}
function handleRemoteCommand(msg) {
if (!msg || msg.kind !== 'cmd') return;
if (msg.cmd === 'next') stepLive(1);
else if (msg.cmd === 'prev') stepLive(-1);
else if (msg.cmd === 'black') setBlackout('black');
else if (msg.cmd === 'white') setBlackout('white');
else if (msg.cmd === 'restore') setBlackout('');
else if (msg.cmd === 'goto' && liveDeck.slides.length) {
liveIdx = Math.max(0, Math.min(liveDeck.slides.length - 1, +msg.page || 0));
blackout = '';
if ($('#projector').classList.contains('on')) renderProjector();
renderPreviewLive(); broadcastStage();
}
sendRemoteState();
}
function stopRemote(main) {
if (remoteDc) { try { remoteDc.close(); } catch (e) {} remoteDc = null; }
if (remotePc) { try { remotePc.close(); } catch (e) {} remotePc = null; }
setRemoteStatus('idle', main);
var box = main ? $('#remotePairBox', main) : null;
if (box) box.style.display = 'none';
}
async function startRemotePairing(main) {
if (!window.RTCPeerConnection) { toast(t('remoteUnsupported')); return; }
stopRemote(main);
remotePc = new RTCPeerConnection({ iceServers: [] });
remoteDc = remotePc.createDataChannel('remote');
remoteDc.onopen = function () { setRemoteStatus('connected', main); sendRemoteState(); toast(t('remoteConnected')); };
remoteDc.onclose = function () { setRemoteStatus('disconnected', main); };
remoteDc.onmessage = function (e) {
try { handleRemoteCommand(JSON.parse(e.data)); } catch (err) {}
};
remotePc.onconnectionstatechange = function () {
if (remotePc && (remotePc.connectionState === 'disconnected' || remotePc.connectionState === 'failed' ||
remotePc.connectionState === 'closed')) setRemoteStatus('disconnected', main);
};
var offer = await remotePc.createOffer();
await remotePc.setLocalDescription(offer);
await waitIceGathering(remotePc);
var code = C.encodePairingCode(remotePc.localDescription.sdp, 'offer');
var url = location.href.split(/[?#]/)[0] + '?remote=' + encodeURIComponent(code);
var box = $('#remotePairBox', main);
if (box) box.style.display = 'block';
var codeEl = $('#remoteOfferCode', main);
if (codeEl) codeEl.value = code;
drawQr($('#remoteQr', main), url);
setRemoteStatus('waiting', main);
}
async function connectRemoteAnswer(main) {
var input = $('#remoteAnswerCode', main);
var decoded = C.decodePairingCode(input ? input.value : '');
if (!remotePc || !decoded || decoded.type !== 'answer') { toast(t('remotePairFail')); return; }
try {
setRemoteStatus('connecting', main);
await remotePc.setRemoteDescription({ type: 'answer', sdp: decoded.sdp });
} catch (e) {
setRemoteStatus('disconnected', main);
toast(t('remotePairFail'));
}
}

/* ---------- phone remote: remote-device side (?remote=CODE) ---------- */
function renderRemoteMode(offerCode) {
document.title = t('remoteModeTitle') + ' — ' + t('appName');
var header = document.querySelector('header.top'), tabs = $('#tabs'), main = $('#main');
if (header) header.style.display = 'none';
if (tabs) tabs.style.display = 'none';
if (main) main.style.display = 'none';
var root = document.createElement('div');
root.id = 'remoteRoot';
root.innerHTML =
'<h1>📱 ' + esc(t('remoteModeTitle')) + '</h1>' +
'<p class="muted" id="remoteDevStatus">' + esc(t('remoteConnecting')) + '</p>' +
'<div class="card" id="remoteAnswerBox" style="display:none">' +
'<p>' + esc(t('remoteAnswerHint')) + '</p>' +
'<canvas id="remoteAnswerQr" style="max-width:100%;height:auto;background:#fff;border-radius:12px"></canvas>' +
'<label>' + esc(t('remoteAnswerLabel')) + '</label>' +
'<textarea id="remoteAnswerText" rows="4" readonly></textarea>' +
'<div class="row" style="margin-top:10px"><button class="btn" id="remoteCopyAnswer">' + esc(t('remoteCopyCode')) + '</button></div></div>' +
'<div class="card" id="remotePasteBox" style="display:none">' +
'<label>' + esc(t('remotePasteHost')) + '</label>' +
'<textarea id="remotePasteCode" rows="4"></textarea>' +
'<div class="row" style="margin-top:10px"><button class="btn primary" id="remotePasteBtn">' + esc(t('remoteConnectBtn')) + '</button></div></div>' +
'<div class="card"><div class="muted small">' + esc(t('remoteCurrent')) + '</div>' +
'<div id="remoteTitle" style="font-size:1.5em;font-weight:800"></div>' +
'<div id="remoteCurrentText" style="white-space:pre-wrap;font-size:1.2em;min-height:3em"></div>' +
'<div class="muted" id="remoteProgress"></div></div>' +
'<div class="remote-grid">' +
'<button class="btn remote-big" data-remote-cmd="prev">◀ ' + esc(t('prev')) + '</button>' +
'<button class="btn primary remote-big" data-remote-cmd="next">' + esc(t('next')) + ' ▶</button>' +
'<button class="btn remote-big" data-remote-cmd="black">' + esc(t('remoteBlack')) + '</button>' +
'<button class="btn remote-big" data-remote-cmd="white">' + esc(t('remoteWhite')) + '</button>' +
'<button class="btn accent remote-big" data-remote-cmd="restore" style="grid-column:1/-1">' + esc(t('remoteRestore')) + '</button></div>' +
'<h3>' + esc(t('remoteSections')) + '</h3><div id="remoteSections" class="row"></div>';
document.body.appendChild(root);
var statusEl = $('#remoteDevStatus', root);
var dc = null;
function sendCmd(cmd, page) {
if (!dc || dc.readyState !== 'open') { toast(t('remoteDisconnected')); return; }
dc.send(JSON.stringify({ kind: 'cmd', cmd: cmd, page: page }));
}
$$('[data-remote-cmd]', root).forEach(function (b) {
b.onclick = function () { sendCmd(b.getAttribute('data-remote-cmd')); };
});
$('#remoteCopyAnswer', root).onclick = function () {
var ta = $('#remoteAnswerText', root);
ta.select();
if (navigator.clipboard) navigator.clipboard.writeText(ta.value).catch(function () {});
else document.execCommand('copy');
toast(t('done'));
};
async function join(code) {
var decoded = C.decodePairingCode(code);
if (!decoded || decoded.type !== 'offer') { statusEl.textContent = '🔴 ' + t('remotePairFail'); return; }
if (!window.RTCPeerConnection) { statusEl.textContent = '🔴 ' + t('remoteUnsupported'); return; }
var pc = new RTCPeerConnection({ iceServers: [] });
pc.ondatachannel = function (e) {
dc = e.channel;
dc.onopen = function () {
statusEl.textContent = '🟢 ' + t('remoteConnected');
$('#remoteAnswerBox', root).style.display = 'none';
};
dc.onclose = function () { statusEl.textContent = '🔴 ' + t('remoteDisconnected'); };
dc.onmessage = function (ev) {
var msg;
try { msg = JSON.parse(ev.data); } catch (err) { return; }
if (msg.kind !== 'state') return;
$('#remoteTitle', root).textContent = msg.title || t('remoteNoDeck');
$('#remoteCurrentText', root).textContent = msg.blackout ? '(' + t(msg.blackout === 'white' ? 'remoteWhite' : 'remoteBlack') + ')' : (msg.current || '');
$('#remoteProgress', root).textContent = msg.total ? (msg.idx + 1) + ' / ' + msg.total : '';
$('#remoteSections', root).innerHTML = (msg.sections || []).map(function (s) {
return '<button class="chip" data-remote-goto="' + s.page + '">' + esc(s.section) + '</button>';
}).join('');
$$('[data-remote-goto]', root).forEach(function (b) {
b.onclick = function () { sendCmd('goto', +b.getAttribute('data-remote-goto')); };
});
};
};
pc.onconnectionstatechange = function () {
if (pc.connectionState === 'disconnected' || pc.connectionState === 'failed') {
statusEl.textContent = '🔴 ' + t('remoteDisconnected');
}
};
try {
await pc.setRemoteDescription({ type: 'offer', sdp: decoded.sdp });
var answer = await pc.createAnswer();
await pc.setLocalDescription(answer);
await waitIceGathering(pc);
var answerCode = C.encodePairingCode(pc.localDescription.sdp, 'answer');
$('#remoteAnswerBox', root).style.display = 'block';
$('#remoteAnswerText', root).value = answerCode;
drawQr($('#remoteAnswerQr', root), answerCode);
statusEl.textContent = '🟡 ' + t('remoteWaiting');
} catch (e) {
statusEl.textContent = '🔴 ' + t('remotePairFail');
}
}
if (offerCode) join(offerCode);
else {
$('#remotePasteBox', root).style.display = 'block';
statusEl.textContent = t('remoteHint');
$('#remotePasteBtn', root).onclick = function () { join($('#remotePasteCode', root).value); };
}
if (state.wakeLock && 'wakeLock' in navigator) {
navigator.wakeLock.request('screen').catch(function () {});
}
}

/* ---------- stage view v1.3 cards: layout / message / lower third / remote ---------- */
function stageBlockLabel(block) {
return t('stageBlock' + block.charAt(0).toUpperCase() + block.slice(1));
}
function bindStageV13(main) {
ensureV13State();
var host = document.createElement('div');
host.innerHTML =
'<div class="card"><h2>' + esc(t('stageMsgTitle')) + '</h2>' +
'<p class="muted small">' + esc(t('stageMsgHint')) + '</p>' +
'<input id="stageMsgInput" placeholder="' + esc(t('stageMsgPlaceholder')) + '" value="' + esc(stageMessage) + '">' +
'<div class="row" style="margin-top:10px"><button class="btn accent" id="stageMsgSendBtn">' + esc(t('stageMsgSend')) + '</button>' +
'<button class="btn" id="stageMsgClearBtn">' + esc(t('stageMsgClear')) + '</button></div></div>' +
'<div class="card"><h2>' + esc(t('stageLayoutTitle')) + '</h2>' +
'<p class="muted small">' + esc(t('stageOrderHint')) + '</p><div id="stageLayoutList"></div>' +
'<div class="row"><div class="grow"><label for="stageYellow">' + esc(t('stageYellowSec')) + '</label>' +
'<input id="stageYellow" type="number" min="0" max="3600"></div>' +
'<div class="grow"><label for="stageRed">' + esc(t('stageRedSec')) + '</label>' +
'<input id="stageRed" type="number" min="0" max="3600"></div></div></div>' +
'<div class="card"><h2>' + esc(t('lowerTitle')) + '</h2>' +
'<p class="muted small">' + esc(t('lowerHint')) + '</p>' +
'<div class="row"><div class="grow"><label for="lowerBgSel">' + esc(t('lowerBg')) + '</label>' +
'<select id="lowerBgSel"><option value="green">' + esc(t('lowerGreen')) + '</option>' +
'<option value="blue">' + esc(t('lowerBlue')) + '</option><option value="black">' + esc(t('lowerBlack')) + '</option>' +
'<option value="white">' + esc(t('lowerWhite')) + '</option></select></div>' +
'<div class="grow"><label for="lowerLinesSel">' + esc(t('lowerLines')) + '</label>' +
'<select id="lowerLinesSel"><option>1</option><option>2</option><option>3</option><option>4</option></select></div></div>' +
'<label for="lowerFont">' + esc(t('lowerFontSize')) + '</label>' +
'<input id="lowerFont" type="range" min="0.6" max="1.8" step="0.1">' +
'<label for="lowerBottom">' + esc(t('lowerPosition')) + '</label>' +
'<input id="lowerBottom" type="range" min="0" max="40" step="1">' +
'<label class="check"><input type="checkbox" id="lowerTitleChk"> ' + esc(t('lowerShowTitle')) + '</label>' +
'<div class="row" style="margin-top:10px"><button class="btn primary" id="openLowerBtn">' + esc(t('lowerOpen')) + '</button></div></div>' +
'<div class="card"><h2>📱 ' + esc(t('remoteTitle')) + '</h2>' +
'<p class="muted small">' + esc(t('remoteHint')) + '</p>' +
'<p id="remoteStatus" aria-live="polite"></p>' +
'<div class="row"><button class="btn primary" id="remoteStartBtn">' + esc(t('remoteStart')) + '</button>' +
'<button class="btn" id="remoteStopBtn">' + esc(t('remoteStop')) + '</button></div>' +
'<div id="remotePairBox" style="display:none;margin-top:14px;text-align:center">' +
'<canvas id="remoteQr" style="max-width:100%;height:auto;background:#fff;border-radius:12px"></canvas>' +
'<label style="text-align:left">' + esc(t('remoteCopyCode')) + '</label>' +
'<textarea id="remoteOfferCode" rows="3" readonly></textarea>' +
'<div class="row" style="margin-top:8px"><button class="btn small" id="remoteCopyBtn">' + esc(t('remoteCopyCode')) + '</button></div>' +
'<label style="text-align:left" for="remoteAnswerCode">' + esc(t('remoteAnswerLabel')) + '</label>' +
'<textarea id="remoteAnswerCode" rows="3"></textarea>' +
'<div class="row" style="margin-top:8px"><button class="btn accent" id="remoteConnectBtn">' + esc(t('remoteConnectBtn')) + '</button></div></div></div>';
var pvCard = $('#pvScreen', main);
pvCard = pvCard ? pvCard.closest('.card') : null;
if (pvCard && pvCard.parentNode) pvCard.parentNode.insertBefore(host, pvCard);
else main.appendChild(host);
$('#stageMsgSendBtn', main).onclick = function () {
stageMessage = $('#stageMsgInput', main).value.trim();
broadcastStage(); toast(t('done'));
};
$('#stageMsgClearBtn', main).onclick = function () {
stageMessage = ''; $('#stageMsgInput', main).value = '';
broadcastStage();
};
function renderLayoutList() {
var layout = state.stageLayout;
$('#stageLayoutList', main).innerHTML = layout.order.map(function (block, i) {
return '<div class="list-item"><label class="check grow" style="margin:0">' +
'<input type="checkbox" data-stage-show="' + block + '"' + (layout.show[block] ? ' checked' : '') + '> ' +
esc(stageBlockLabel(block)) + '</label>' +
'<button class="btn small" data-stage-up="' + i + '" aria-label="up">▲</button>' +
'<button class="btn small" data-stage-down="' + i + '" aria-label="down">▼</button></div>';
}).join('');
$$('[data-stage-show]', main).forEach(function (n) {
n.onchange = function () {
state.stageLayout.show[n.getAttribute('data-stage-show')] = n.checked;
state.stageLayout = C.normalizeStageLayout(state.stageLayout);
save(); broadcastStage();
};
});
$$('[data-stage-up]', main).forEach(function (b) {
b.onclick = function () {
var i = +b.getAttribute('data-stage-up');
if (i > 0) {
state.stageLayout.order = C.moveItem(state.stageLayout.order, i, i - 1);
save(); broadcastStage(); renderLayoutList();
}
};
});
$$('[data-stage-down]', main).forEach(function (b) {
b.onclick = function () {
var i = +b.getAttribute('data-stage-down');
if (i < state.stageLayout.order.length - 1) {
state.stageLayout.order = C.moveItem(state.stageLayout.order, i, i + 1);
save(); broadcastStage(); renderLayoutList();
}
};
});
}
renderLayoutList();
$('#stageYellow', main).value = state.stageLayout.yellowSec;
$('#stageRed', main).value = state.stageLayout.redSec;
function saveThresholds() {
state.stageLayout.yellowSec = +$('#stageYellow', main).value || 0;
state.stageLayout.redSec = +$('#stageRed', main).value || 0;
state.stageLayout = C.normalizeStageLayout(state.stageLayout);
save(); broadcastStage();
}
$('#stageYellow', main).addEventListener('change', saveThresholds);
$('#stageRed', main).addEventListener('change', saveThresholds);
var lower = state.lowerThird;
$('#lowerBgSel', main).value = lower.bg;
$('#lowerLinesSel', main).value = String(lower.lines);
$('#lowerFont', main).value = lower.fontScale;
$('#lowerBottom', main).value = lower.bottom;
$('#lowerTitleChk', main).checked = !!lower.showTitle;
function saveLower() {
state.lowerThird = {
bg: $('#lowerBgSel', main).value,
lines: +$('#lowerLinesSel', main).value || 2,
fontScale: +$('#lowerFont', main).value || 1,
bottom: +$('#lowerBottom', main).value || 0,
showTitle: $('#lowerTitleChk', main).checked
};
save(); broadcastStage();
}
['lowerBgSel', 'lowerLinesSel', 'lowerFont', 'lowerBottom', 'lowerTitleChk'].forEach(function (id) {
$('#' + id, main).addEventListener('input', saveLower);
$('#' + id, main).addEventListener('change', saveLower);
});
$('#openLowerBtn', main).onclick = function () {
window.open('lower.html', 'wlhk-lower', 'width=1280,height=720');
setTimeout(broadcastStage, 600);
};
setRemoteStatus(remoteStatus, main);
if (remotePc) $('#remotePairBox', main).style.display = 'block';
$('#remoteStartBtn', main).onclick = function () { startRemotePairing(main); };
$('#remoteStopBtn', main).onclick = function () { stopRemote(main); };
$('#remoteConnectBtn', main).onclick = function () { connectRemoteAnswer(main); };
$('#remoteCopyBtn', main).onclick = function () {
var ta = $('#remoteOfferCode', main);
ta.select();
if (navigator.clipboard) navigator.clipboard.writeText(ta.value).catch(function () {});
else document.execCommand('copy');
toast(t('done'));
};
}

/* ---------- service item macro editor ---------- */
var macroEditorIdx = -1;
function macroParamHTML(step, i) {
if (step.type === 'overlay' || step.type === 'stageMessage') {
return '<input class="grow" data-macro-param="' + i + '" placeholder="' + esc(t('macroTextPlaceholder')) +
'" value="' + esc(step.text || '') + '">';
}
if (step.type === 'countdown') {
return '<label>' + esc(t('macroMinutes')) + ' <input type="number" min="0.1" step="0.5" data-macro-param="' + i +
'" value="' + (step.minutes || 5) + '" style="width:100px"></label>';
}
if (step.type === 'gotoSection') {
return '<input class="grow" data-macro-param="' + i + '" placeholder="' + esc(t('macroSection')) +
'" value="' + esc(step.section || '') + '">';
}
if (step.type === 'gotoPage') {
return '<label>' + esc(t('macroPage')) + ' <input type="number" min="1" data-macro-param="' + i +
'" value="' + (step.page || 1) + '" style="width:100px"></label>';
}
if (step.type === 'wait') {
return '<label>' + esc(t('macroWaitSec')) + ' <input type="number" min="0" max="60" data-macro-param="' + i +
'" value="' + (step.seconds || 1) + '" style="width:100px"></label>';
}
return '';
}
function renderMacroEditor(main, svc) {
var box = $('#macroEditor', main);
if (!box) return;
if (macroEditorIdx < 0 || !svc.items[macroEditorIdx]) { box.innerHTML = ''; return; }
var item = svc.items[macroEditorIdx];
if (!item.macro || typeof item.macro !== 'object') item.macro = { actions: [], autoRun: false };
var actions = item.macro.actions || [];
box.innerHTML = '<div class="card"><h2>⚡ ' + esc(t('macroTitle')) + ' — ' + esc(item.title) + '</h2>' +
'<p class="muted small">' + esc(t('macroHint')) + '</p>' +
(actions.length ? actions.map(function (step, i) {
return '<div class="list-item"><span class="muted">' + (i + 1) + '.</span>' +
'<select data-macro-type="' + i + '" style="width:auto">' +
C.MACRO_ACTION_TYPES.map(function (type) {
return '<option value="' + type + '"' + (step.type === type ? ' selected' : '') + '>' +
esc(t('macroAction_' + type)) + '</option>';
}).join('') + '</select>' + macroParamHTML(step, i) +
'<button class="btn small" data-macro-up="' + i + '">▲</button>' +
'<button class="btn small" data-macro-down="' + i + '">▼</button>' +
'<button class="btn small danger" data-macro-del="' + i + '">' + esc(t('delete')) + '</button></div>';
}).join('') : '<p class="muted">' + esc(t('macroNone')) + '</p>') +
'<div class="row" style="margin-top:10px"><button class="btn" id="macroAddBtn">＋ ' + esc(t('macroAddAction')) + '</button>' +
'<label class="check"><input type="checkbox" id="macroAutoChk"' + (item.macro.autoRun ? ' checked' : '') + '> ' +
esc(t('macroAutoRun')) + '</label>' +
'<button class="btn accent" id="macroRunBtn">▶ ' + esc(t('macroRun')) + '</button></div></div>';
function persist() {
item.macro.actions = C.normalizeMacro(item.macro.actions).actions;
save(); snapshotService();
}
$$('[data-macro-type]', box).forEach(function (sel) {
sel.onchange = function () {
var i = +sel.getAttribute('data-macro-type');
item.macro.actions[i] = { type: sel.value };
persist(); renderMacroEditor(main, svc);
};
});
$$('[data-macro-param]', box).forEach(function (input) {
input.addEventListener('change', function () {
var i = +input.getAttribute('data-macro-param');
var step = item.macro.actions[i];
if (!step) return;
if (step.type === 'countdown') step.minutes = +input.value || 5;
else if (step.type === 'gotoPage') step.page = +input.value || 1;
else if (step.type === 'wait') step.seconds = +input.value || 0;
else if (step.type === 'gotoSection') step.section = input.value;
else step.text = input.value;
persist();
});
});
$$('[data-macro-del]', box).forEach(function (b) {
b.onclick = function () {
item.macro.actions.splice(+b.getAttribute('data-macro-del'), 1);
persist(); renderMacroEditor(main, svc);
};
});
$$('[data-macro-up]', box).forEach(function (b) {
b.onclick = function () {
var i = +b.getAttribute('data-macro-up');
if (i > 0) { item.macro.actions = C.moveItem(item.macro.actions, i, i - 1); persist(); renderMacroEditor(main, svc); }
};
});
$$('[data-macro-down]', box).forEach(function (b) {
b.onclick = function () {
var i = +b.getAttribute('data-macro-down');
if (i < item.macro.actions.length - 1) {
item.macro.actions = C.moveItem(item.macro.actions, i, i + 1); persist(); renderMacroEditor(main, svc);
}
};
});
$('#macroAddBtn', box).onclick = function () {
item.macro.actions.push({ type: 'next' });
persist(); renderMacroEditor(main, svc);
};
$('#macroAutoChk', box).onchange = function (e) {
item.macro.autoRun = e.target.checked;
persist();
};
$('#macroRunBtn', box).onclick = function () { runMacro(item.macro.actions); };
}

var HELP = {
'zh-Hant': [
['iPad 連投影（AirPlay／HDMI）', 'AirPlay：iPad 同 Apple TV／支援 AirPlay 嘅電視連同一 Wi-Fi → iPad 右上角下拉控制中心 → 螢幕鏡像 → 揀電視 → 返嚟撳「全屏投影」。HDMI：用 USB-C／Lightning 轉 HDMI 線駁投影機，iPad 會鏡像畫面；入投影頁撳全屏。WebApp 限制：瀏覽器唔可以直接控制第二個螢幕，舞台屏要開新視窗手動拖過去；鏡像時 iPad 畫面同投影一樣，唔好喺投影中途開其他 App。'],
['PowerPoint／Keynote 點入？', '匯入中心可直接匯入 .pptx（本機解析文字框、圖片、備註，生成可編輯投影片；動畫／SmartArt／圖表可能走樣）同 .key（抽取預覽 PDF／封面，新版通常只得封面）。版面最準路線：喺 PowerPoint／Keynote 匯出 PDF 再匯入逐頁出屏；要再編輯文字先用 .pptx 直接匯入。舊 .ppt 請另存 .pptx 或匯出 PDF。'],
['Canva 連結點入？', '匯入中心貼上 Canva 公開檢視連結（分享 → 任何有連結者可檢視）即嵌入投影；嵌入會令設計變公開、需要網絡、翻頁由 Canva 播放器控制。最穩路線：Canva 分享 → 下載 PDF／PNG／MP4 → 匯入本程式，離線可用、解像度自己控制。'],
['加入主畫面', 'Safari 開呢頁 → 分享掣 → 加入主畫面。之後全屏開，離線都用到（媒體同資料存喺裝置）。'],
['經文點加入？', '經文頁有範本下載、貼上匯入、表格填寫同經文庫。只加入教會已獲授權或公有領域譯本；投影會顯示譯本出處。'],
['影片播唔到？', 'iPad Safari 以 MP4（H.264＋AAC）最穩。MOV／WebM 視乎編碼；播唔到請轉 MP4 再匯入。HEIC 相片唔支援時轉 JPG。'],
['手機遙控點配對？', '進階模式 → 舞台屏 → 手機遙控 → 開始配對出 QR。遙控手機同主機要同一 Wi-Fi；手機掃 QR 入遙控模式，將回應碼貼返主機連接。純 WebRTC 點對點，唔經伺服器，唔同網絡連唔到（唔係雲端遙控）。遙控可轉頁、黑屏／白屏、跳段。'],
['直播下三分一／舞台屏加強', '舞台屏頁可開下三分一視窗：純色背景（綠／藍／黑／白）加歌詞字幕，俾 OBS 色度鍵疊加；唔係真 alpha 或 NDI。舞台屏版面可自訂次序同開關、倒數剩餘時間變黃／紅、即時訊息只俾台上睇。'],
['匯入其他平台／巨集／標註', '匯入中心支援 OpenLyrics XML（OpenLP 等）、ProPresenter .pro6／.pro（只抽文字，報告講明還原程度）、EasyWorship .ewsx、OpenLP .oszl；歌庫 .db 要先匯出 XML。程序清單每項可綁動作巨集一撳做晒。投影時撳「標註」用 Pencil／手指圈畫，離開投影自動清除。']
],
'zh-Hans': [
['iPad 连投影（AirPlay／HDMI）', 'AirPlay：iPad 与 Apple TV／支援 AirPlay 的电视连同一 Wi-Fi → 控制中心 → 屏幕镜像 → 选电视 → 回来按「全屏投影」。HDMI：用 USB-C／Lightning 转 HDMI 线接投影机。WebApp 限制：浏览器不能直接控制第二屏，舞台屏要开新视窗手动拖过去。'],
['PowerPoint／Keynote 怎样入？', '汇入中心可直接汇入 .pptx（本机解析文字框、图片、备注，生成可编辑投影片；动画／SmartArt／图表可能走样）和 .key（抽取预览 PDF／封面，新版通常只有封面）。版面最准路线：在 PowerPoint／Keynote 汇出 PDF 再汇入；要再编辑文字才用 .pptx 直接汇入。旧 .ppt 请另存 .pptx 或汇出 PDF。'],
['Canva 链接怎样入？', '汇入中心贴上 Canva 公开检视链接（分享 → 任何有链接者可检视）即嵌入投影；嵌入会令设计变公开、需要网络、翻页由 Canva 播放器控制。最稳路线：Canva 分享 → 下载 PDF／PNG／MP4 → 汇入本程式，离线可用。'],
['加入主画面', 'Safari 打开本页 → 分享 → 加入主画面。之后全屏开启，离线可用。'],
['经文怎样加入？', '经文页有范本下载、贴上汇入、表格填写和经文库。只加入教会已授权或公有领域译本。'],
['影片播不到？', 'iPad Safari 以 MP4（H.264＋AAC）最稳；播不到请转 MP4。HEIC 不支援时转 JPG。'],
['手机遥控怎样配对？', '进阶模式 → 舞台屏 → 手机遥控 → 开始配对出 QR。遥控手机和主机要同一 Wi-Fi；手机扫 QR 入遥控模式，将回应码贴回主机连接。纯 WebRTC 点对点，不经服务器，不同网络连不到（不是云端遥控）。遥控可转页、黑屏／白屏、跳段。'],
['直播下三分一／舞台屏加强', '舞台屏页可开下三分一视窗：纯色背景（绿／蓝／黑／白）加歌词字幕，给 OBS 色度键叠加；不是真 alpha 或 NDI。舞台屏版面可自订次序和开关、倒数剩余时间变黄／红、即时讯息只给台上看。'],
['汇入其他平台／巨集／标注', '汇入中心支援 OpenLyrics XML（OpenLP 等）、ProPresenter .pro6／.pro（只抽文字，报告讲明还原程度）、EasyWorship .ewsx、OpenLP .oszl；歌库 .db 要先汇出 XML。程序清单每项可绑动作巨集一按做完。投影时按「标注」用 Pencil／手指圈画，离开投影自动清除。']
],
en: [
['Connect iPad to a projector (AirPlay / HDMI)', 'AirPlay: put the iPad and Apple TV / AirPlay TV on the same Wi-Fi → Control Centre → Screen Mirroring → pick the TV → tap Fullscreen project. HDMI: use a USB-C/Lightning to HDMI adapter. Web-app limit: the browser cannot drive a second screen directly; drag the stage window across yourself. While mirroring, the projector shows exactly what the iPad shows.'],
['How do PowerPoint / Keynote files get in?', 'The Import centre opens .pptx directly (on-device parsing of text boxes, images and notes into editable slides; animations/SmartArt/charts may differ) and .key (extracts preview PDF/cover; newer files usually only have a cover). For exact layout, export PDF from PowerPoint/Keynote and import that; use direct .pptx when you need to edit text. Old .ppt: save as .pptx or export PDF.'],
['How do Canva links get in?', 'Paste a public Canva view link (Share → Anyone with the link can view) in the Import centre to embed it for projection; embedding makes the design public, needs internet, and paging is controlled by the Canva player. Most reliable route: Canva Share → Download PDF/PNG/MP4 → import here for offline use and resolution control.'],
['Add to Home Screen', 'In Safari: Share → Add to Home Screen. It then opens fullscreen and works offline; media and data stay on the device.'],
['Adding scripture', 'The Scripture page has template downloads, paste import, table entry and a verse library. Only add licensed or public-domain translations; the translation is shown on screen.'],
['Video will not play?', 'MP4 (H.264 + AAC) is most reliable in iPad Safari. Convert other codecs to MP4. Convert HEIC photos to JPG if unsupported.'],
['Pairing the phone remote', 'Advanced mode → Stage → Phone remote → Start pairing to show a QR code. The remote phone and host must share one Wi-Fi network; scan the QR to enter remote mode, then paste the reply code back on the host. Pure peer-to-peer WebRTC with no server — different networks cannot connect (not a cloud remote). The remote can page, black/white out and jump to sections.'],
['Livestream lower third / stage upgrades', 'The Stage page opens a lower-third window: solid colour (green/blue/black/white) plus lyrics for OBS chroma keying — not true alpha or NDI. Stage layout order and blocks are customisable, the countdown turns yellow/red as time runs low, and instant messages go to the stage only.'],
['Platform import / macros / annotation', 'The Import centre supports OpenLyrics XML (OpenLP etc.), ProPresenter .pro6/.pro (text only, with a fidelity report), EasyWorship .ewsx and OpenLP .oszl; song .db files must be exported to XML first. Each service item can carry an action macro. While projecting, tap Annotate to draw with Pencil or finger; marks clear when you leave projection.']
]};
function viewHelp(main) {
var items = HELP[state.lang] || HELP['zh-Hant'];
main.appendChild(el('<h1>' + esc(t('helpTitle')) + '</h1>' + items.map(function (item) {
return '<div class="card"><h2>' + esc(item[0]) + '</h2><p>' + esc(item[1]) + '</p></div>';
}).join('') +
'<p class="muted">' + esc(t('appName')) + ' v' + VERSION + ' · MIT · ' + esc(t('demoNote')) + '</p>'));
}
function viewSettings(main) {
main.appendChild(el(
'<h1>' + esc(t('settingsTitle')) + '</h1>' +
'<label for="setLang">' + esc(t('language')) + '</label><select id="setLang">' +
'<option value="zh-Hant">繁體中文（香港）</option><option value="zh-Hans">简体中文</option><option value="en">English</option></select>' +
'<label for="setFont">' + esc(t('fontScale')) + '</label><select id="setFont">' +
'<option value="1">' + esc(t('fontNormal')) + '</option><option value="1.15">' + esc(t('fontLarge')) + '</option>' +
'<option value="1.3">' + esc(t('fontXLarge')) + '</option></select>' +
'<label class="check"><input type="checkbox" id="setContrast"> ' + esc(t('highContrast')) + '</label>' +
'<label class="check"><input type="checkbox" id="setMotion"> ' + esc(t('reduceMotion')) + '</label>' +
'<label class="check"><input type="checkbox" id="setWake"> ' + esc(t('wakeLock')) + '</label>' +
'<p class="muted">' + esc(t('version')) + ' ' + VERSION + '</p>'));
$('#setLang', main).value = state.lang;
$('#setFont', main).value = String(state.fontScale);
$('#setContrast', main).checked = state.highContrast;
$('#setMotion', main).checked = state.reduceMotion;
$('#setWake', main).checked = state.wakeLock;
$('#setLang', main).onchange = function (e) { state.lang = e.target.value; save(); applySettings(); showView('settings'); };
$('#setFont', main).onchange = function (e) { state.fontScale = +e.target.value; save(); applySettings(); };
$('#setContrast', main).onchange = function (e) { state.highContrast = e.target.checked; save(); applySettings(); };
$('#setMotion', main).onchange = function (e) { state.reduceMotion = e.target.checked; save(); applySettings(); };
$('#setWake', main).onchange = function (e) { state.wakeLock = e.target.checked; save(); };
}

/* ---------- carousel + countdown-to-time (v1.2.0) ---------- */
var countdownAutoDone = false, carouselAudio = null;
function maybeCountdownAutoNext() {
var slide = liveDeck.slides[liveIdx];
if (!slide || slide.special !== 'countdown' || !slide.targetTime || !slide.autoNext || countdownAutoDone) return;
if (Date.now() < slide.targetTime) return;
countdownAutoDone = true;
if (liveIdx + 1 < liveDeck.slides.length) stepLive(1);
else toast(t('countdownDone'));
}
function buildCarouselDeck() {
ensureV12State();
var deck = emptyDeck(t('carouselTitle'));
deck.kind = 'carousel';
deck.loop = !!state.carousel.loop;
deck.musicId = state.carousel.musicId || '';
state.carousel.items.forEach(function (item) {
var secs = +item.seconds || +state.carousel.seconds || 8;
if (item.type === 'announce') {
var slide = C.makeSlide('announce');
slide.bg = { kind: 'inherit' };
slide.elements[0].text = item.text || '';
slide.autoAdvance = secs;
deck.slides.push(slide);
} else if (item.type === 'deck' && item.deck) {
(item.deck.slides || []).forEach(function (sl) {
var copy = JSON.parse(JSON.stringify(sl));
copy.autoAdvance = secs;
deck.slides.push(copy);
});
} else if (item.type === 'image') {
var meta = state.media.filter(function (m) { return m.id === item.mediaId; })[0];
if (meta) { var img = mediaSlide(meta, {}); img.autoAdvance = secs; deck.slides.push(img); }
}
});
return deck;
}
async function startCarouselMusic(musicId) {
stopCarouselMusic();
if (!musicId) return;
var url = await mediaGetUrl(musicId);
if (!url) return;
carouselAudio = new Audio(url);
carouselAudio.loop = true;
carouselAudio.play().catch(function () {});
}
function stopCarouselMusic() {
if (carouselAudio) { carouselAudio.pause(); carouselAudio = null; }
}
function bindAnnounce(main) {
ensureV12State();
function itemLabel(item) {
return item.type === 'announce' ? '📣 ' + (item.text || '').split('\n')[0].slice(0, 40) :
item.type === 'deck' ? '🖼 ' + (item.title || '') : '🎬 ' + (item.name || '');
}
function renderCarousel() {
var box = $('#carouselList', main);
box.innerHTML = state.carousel.items.length ? state.carousel.items.map(function (item, i) {
return '<div class="list-item"><span class="title">' + (i + 1) + '. ' + esc(itemLabel(item)) + '</span>' +
'<label>' + esc(t('carouselSeconds')) + ' <input type="number" min="2" data-csec="' + i + '" value="' + (item.seconds || state.carousel.seconds || 8) + '" style="width:80px"></label>' +
'<button class="btn small" data-cup="' + i + '">▲</button><button class="btn small" data-cdown="' + i + '">▼</button>' +
'<button class="btn small danger" data-cdel="' + i + '">' + esc(t('delete')) + '</button></div>';
}).join('') : '<p class="muted">' + esc(t('carouselEmpty')) + '</p>';
$$('[data-csec]', box).forEach(function (n) { n.onchange = function () {
state.carousel.items[+n.getAttribute('data-csec')].seconds = Math.max(2, +n.value || 8); save(); }; });
$$('[data-cup]', box).forEach(function (b) { b.onclick = function () { var i = +b.getAttribute('data-cup');
if (i > 0) { state.carousel.items = C.moveItem(state.carousel.items, i, i - 1); save(); renderCarousel(); } }; });
$$('[data-cdown]', box).forEach(function (b) { b.onclick = function () { var i = +b.getAttribute('data-cdown');
if (i < state.carousel.items.length - 1) { state.carousel.items = C.moveItem(state.carousel.items, i, i + 1); save(); renderCarousel(); } }; });
$$('[data-cdel]', box).forEach(function (b) { b.onclick = function () {
state.carousel.items.splice(+b.getAttribute('data-cdel'), 1); save(); renderCarousel(); }; });
var imgSel = $('#carouselImage', main);
imgSel.innerHTML = state.media.filter(function (m) { return m.kind === 'image'; })
.map(function (m) { return '<option value="' + m.id + '">' + esc(m.name) + '</option>'; }).join('');
var musSel = $('#carouselMusic', main);
musSel.innerHTML = '<option value="">' + esc(t('noMusic')) + '</option>' +
state.media.filter(function (m) { return m.kind === 'audio'; })
.map(function (m) { return '<option value="' + m.id + '"' + (m.id === state.carousel.musicId ? ' selected' : '') + '>' + esc(m.name) + '</option>'; }).join('');
}
$('#addAnnounceBtn', main).onclick = function () {
var text = $('#announceText', main).value.trim();
if (!text) return;
state.carousel.items.push({ id: C.uid('car'), type: 'announce', text: text, seconds: +state.carousel.seconds || 8 });
$('#announceText', main).value = ''; save(); renderCarousel();
};
$('#addDeckBtn', main).onclick = function () {
var src = previewDeck.slides.length ? previewDeck : state.editorDeck;
if (!src || !src.slides.length) { toast(t('emptyDeck')); return; }
state.carousel.items.push({ id: C.uid('car'), type: 'deck', title: src.title || 'Slides',
deck: C.sanitizeForStorage(JSON.parse(JSON.stringify(src))), seconds: +state.carousel.seconds || 8 });
save(); renderCarousel();
};
$('#addImageBtn', main).onclick = function () {
var id = $('#carouselImage', main).value;
var meta = state.media.filter(function (m) { return m.id === id; })[0];
if (!meta) { toast(t('emptyDeck')); return; }
state.carousel.items.push({ id: C.uid('car'), type: 'image', mediaId: meta.id, name: meta.name, seconds: +state.carousel.seconds || 8 });
save(); renderCarousel();
};
$('#carouselSeconds', main).value = state.carousel.seconds || 8;
$('#carouselSeconds', main).onchange = function (e) { state.carousel.seconds = Math.max(2, +e.target.value || 8); save(); };
$('#carouselLoop', main).checked = !!state.carousel.loop;
$('#carouselLoop', main).onchange = function (e) { state.carousel.loop = e.target.checked; save(); };
$('#carouselMusic', main).onchange = function (e) { state.carousel.musicId = e.target.value; save(); };
$('#startCarouselBtn', main).onclick = function () {
var deck = buildCarouselDeck();
if (!deck.slides.length) { toast(t('carouselEmpty')); return; }
setPreview(deck, 0); takeLive(); startCarouselMusic(deck.musicId); openProjector();
};
$('#stopCarouselBtn', main).onclick = function () { stopCarouselMusic(); clearTimeout(autoTimer); toast(t('stopCarousel')); };
if (state.countdownTo.time) $('#countdownTime', main).value = state.countdownTo.time;
$('#countdownAutoNext', main).checked = state.countdownTo.autoNext !== false;
$('#startCountdownToBtn', main).onclick = function () {
var time = $('#countdownTime', main).value;
var target = C.countdownTarget(time);
if (!target) { toast(t('error')); return; }
state.countdownTo = { time: time, autoNext: $('#countdownAutoNext', main).checked };
save();
countdownAutoDone = false;
var deck = emptyDeck(t('countdownToTitle'));
deck.kind = 'countdown';
deck.slides = [{ id: C.uid('slide'), special: 'countdown', targetTime: target,
targetLabel: t('startsAt') + ' ' + time, autoNext: state.countdownTo.autoNext,
bg: { kind: 'inherit' }, elements: [], note: '', transition: 'fade', autoAdvance: 0 }];
var rest = buildCarouselDeck();
deck.slides = deck.slides.concat(rest.slides);
deck.loop = rest.loop; deck.musicId = rest.musicId;
setPreview(deck, 0); takeLive(); openProjector();
};
renderCarousel();
}

/* ---------- clocks / countdown ---------- */
function tickClocks() {
var now = new Date();
var hh = String(now.getHours()).padStart(2, '0'), mm = String(now.getMinutes()).padStart(2, '0');
$$('[data-clock]').forEach(function (n) { n.textContent = hh + ':' + mm; });
var remain = countdownEnd ? Math.max(0, (countdownEnd - Date.now()) / 1000) : 0;
$$('[data-countdown]').forEach(function (n) { n.textContent = C.formatHMS(remain); });
maybeCountdownAutoNext();
}
setInterval(tickClocks, 500);

/* ---------- settings / mode / language ---------- */
function applySettings() {
document.documentElement.lang = state.lang;
document.title = t('appName') + ' — ' + t('appSub');
document.documentElement.style.setProperty('--font-scale', state.fontScale);
document.body.classList.toggle('hc', !!state.highContrast);
document.body.classList.toggle('reduce-motion', !!state.reduceMotion);
$('#langSelect').value = state.lang;
$$('[data-i18n]').forEach(function (n) { n.textContent = t(n.getAttribute('data-i18n')); });
applyMode();
}
function applyMode() {
$('#modeSimpleBtn').setAttribute('aria-pressed', state.mode === 'simple');
$('#modeAdvancedBtn').setAttribute('aria-pressed', state.mode === 'advanced');
renderTabs();
}

/* ---------- update check ---------- */
async function checkUpdate() {
if (location.protocol.indexOf('http') !== 0) return;
if (Date.now() < (state.updateLaterUntil || 0)) return;
try {
var resp = await fetch('version.json', { cache: 'no-store' });
if (!resp.ok) return;
var data = await resp.json();
if (C.compareVersion(data.version, VERSION) > 0 && data.version !== state.skipVersion) {
$('#updateVer').textContent = ' v' + data.version;
$('#updateBar').classList.add('on');
$('#updateNowBtn').onclick = function () { location.reload(); };
$('#updateLaterBtn').onclick = function () {
state.updateLaterUntil = Date.now() + 7 * 86400000; save();
$('#updateBar').classList.remove('on');
};
$('#updateSkipBtn').onclick = function () {
state.skipVersion = data.version; save();
$('#updateBar').classList.remove('on');
};
}
} catch (e) { /* offline: silent */ }
}

/* ---------- autotest (browser checks) ---------- */
function runAutotest() {
var checks = [];
function ok(cond, name) { checks.push([!!cond, name]); }
ok(document.documentElement.scrollWidth <= window.innerWidth + 1, 'no-horizontal-overflow');
ok($$('#tabs button').length >= 5, 'tabs-visible');
ok(previewDeck.slides.length > 0, 'demo-deck-loaded');
var ref = C.parseReference('約3:16-18');
ok(ref && ref.bookId === 'JHN' && ref.verseEnd === 18, 'parse-ref');
ok(C.paginateLyrics('[副歌]\na\nb\nc\nd\ne', '', 4).length === 2, 'lyrics-paginate');
ok(Object.keys(I18N['zh-Hant']).length === Object.keys(I18N.en).length, 'i18n-aligned');
ok(C.transposeChord('Bb', 2) === 'C' && C.transposeChords('[G]a [C]', 2) === '[A]a [D]', 'transpose');
ok(C.capoKey('G', 2) === 'F', 'capo');
ok(C.addCcliLog([{ date: '2026-12-20', title: 'A' }], { date: '2026-12-20', title: 'a' }).length === 1, 'ccli-dedupe');
ok(C.nextCarouselIndex(2, 3, true) === 0 && C.countdownTarget('10:00', new Date(2026, 11, 20, 9, 0)) > 0, 'carousel-countdown');
ok(typeof loadBibleBook === 'function' && !document.querySelector('script[src*="bible/CUV/PSA"]'), 'bible-lazy-not-preloaded');
var tpl = C.parseVerseTemplates(VERSE_TEMPLATES['01-經文快速貼上範本.txt']);
ok(tpl.entries.length === 2, 'verse-template');
var pairCode = C.encodePairingCode('v=0\r\na=ice-ufrag:Ab1\r\na=ice-pwd:abcdefghijklmnopqrstuv\r\na=fingerprint:sha-256 ' +
Array(32).fill('AB').join(':') + '\r\na=setup:actpass\r\na=mid:0\r\na=candidate:1 1 udp 1 x.local 9 typ host', 'offer');
var pairDec = C.decodePairingCode(pairCode);
ok(pairDec && pairDec.type === 'offer' && pairDec.sdp.indexOf('a=ice-ufrag:Ab1') >= 0, 'pairing-code-roundtrip');
ok(window.WLQRCode && window.WLQRCode.makeQr(pairCode).getModuleCount() >= 21, 'qr-encoder-local');
var ol = C.parseOpenLyrics('<song xmlns="http://openlyrics.info/namespace/2009/song"><properties><titles><title>T</title></titles><ccliNo>9</ccliNo></properties><lyrics><verse name="c"><lines>line</lines></verse></lyrics></song>');
ok(ol.songs.length === 1 && ol.songs[0].ccli === '9' && ol.songs[0].text.indexOf('[副歌]') === 0, 'openlyrics-parse');
ok(C.normalizeMacro([{ type: 'next' }, { type: 'bogus' }]).actions.length === 1, 'macro-normalize');
ok(C.normalizeStageLayout({ order: ['next'] }).order[0] === 'next', 'stage-layout-normalize');
ok(C.countdownAlertLevel(10, 120, 30) === 'red' && C.lowerThirdLines('a\nb\nc', 2).length === 2, 'countdown-alert-lower-third');
var stroke = C.makeStroke('#fff', 5);
C.strokeAddPoint(stroke, 0.1, 0.1); C.strokeAddPoint(stroke, 0.2, 0.2);
ok(C.undoLastStroke([stroke]).length === 0, 'annotation-undo');
var passed = checks.filter(function (c) { return c[0]; }).length;
var div = document.createElement('div');
div.id = 'autotestResult';
div.textContent = 'AUTOTEST ' + passed + '/' + checks.length + ' :: ' +
checks.map(function (c) { return (c[0] ? 'ok ' : 'FAIL ') + c[1]; }).join(', ');
document.body.appendChild(div);
}

/* ---------- init ---------- */
function init() {
if (!state.verseLibrary) state.verseLibrary = [];
ensureEditorDeck();
applySettings();
$('#modeSimpleBtn').onclick = function () { state.mode = 'simple'; save(); applyMode(); showView(currentView); };
$('#modeAdvancedBtn').onclick = function () { state.mode = 'advanced'; save(); applyMode(); showView(currentView); };
$('#langSelect').onchange = function (e) { state.lang = e.target.value; save(); applySettings(); showView(currentView); };
$('#zonePrev').onclick = function () { stepLive(-1); };
$('#zoneNext').onclick = function () { stepLive(1); };
var touchX = null;
$('#projector').addEventListener('touchstart', function (e) { touchX = e.touches[0].clientX; }, { passive: true });
$('#projector').addEventListener('touchend', function (e) {
if (touchX === null) return;
var dx = e.changedTouches[0].clientX - touchX;
if (Math.abs(dx) > 60) stepLive(dx < 0 ? 1 : -1);
touchX = null;
}, { passive: true });
document.addEventListener('keydown', function (e) {
var tag = (e.target.tagName || '').toLowerCase();
if (tag === 'input' || tag === 'textarea' || tag === 'select' || e.target.contentEditable === 'true') return;
var projecting = $('#projector').classList.contains('on');
if (e.key === 'Escape' && projecting) closeProjector();
else if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'PageDown') { e.preventDefault(); projecting ? stepLive(1) : stepPreview(1); }
else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); projecting ? stepLive(-1) : stepPreview(-1); }
else if (/^[bB]$/.test(e.key)) { showSpecial('black'); if (projecting) renderProjector(); }
else if (/^[wW]$/.test(e.key)) { showSpecial('white'); if (projecting) renderProjector(); }
else if (/^[lL]$/.test(e.key)) { showSpecial('logo'); if (projecting) renderProjector(); }
});
document.addEventListener('fullscreenchange', function () {
if (!document.fullscreenElement && $('#projector').classList.contains('on') && !window.__wlKeepProjector) {
/* keep overlay open so Esc handling stays predictable on iPad */
}
});
/* demo deck: Psalm 23 */
var psalm = Object.keys(BIBLE.DEMO.CUV['PSA 23']).map(function (n) {
return { n: +n, text: BIBLE.DEMO.CUV['PSA 23'][n] };
});
var demoDeck = emptyDeck('詩篇 23');
demoDeck.kind = 'scripture';
demoDeck.slides = C.paginateVerses(psalm, 1).map(function (page) {
var slide = C.makeSlide('verse');
slide.bg = { kind: 'inherit' };
slide.elements[0].text = page[0].n + ' ' + page[0].text;
slide.elements[1].text = '詩篇 23 · 和合本（1919）';
return slide;
});
suppressHistory = true; setPreview(demoDeck, 0); suppressHistory = false;
var params = new URLSearchParams(location.search);
var langParam = params.get('lang');
if (params.has('remote')) {
if (['zh-Hant','zh-Hans','en'].indexOf(langParam) >= 0) { state.lang = langParam; applySettings(); }
renderRemoteMode(params.get('remote') || '');
return;
}
if (['zh-Hant','zh-Hans','en'].indexOf(langParam) >= 0 && langParam !== state.lang) { state.lang = langParam; save(); applySettings(); }
var demo = params.get('demo');
if (demo === 'slides') showView('slides');
else if (demo === 'scripture') showView('scripture');
else if (demo === 'import') showView('import');
else if (demo === 'history') {
if (!state.history.length) { /* demo seed, in-memory only, never saved */
var demoDeck2 = JSON.parse(JSON.stringify(demoDeck));
state.history = [
{ id: 'demo1', type: 'scripture', title: '約翰福音 3:16', ref: '約翰福音 3:16', time: Date.now() - 3600000, deck: demoDeck2 },
{ id: 'demo2', type: 'lyrics', title: 'Amazing Grace', time: Date.now() - 86400000, deck: demoDeck2 },
{ id: 'demo3', type: 'service', title: '主日崇拜', time: Date.now() - 172800000, service: { id: 'demo-svc', name: '主日崇拜', items: [{ id: 'i1', type: 'scripture', title: '詩篇 23', deck: demoDeck2 }] } }
];
state.snapshots.service = [{ id: 'demo-s1', time: Date.now() - 3600000, title: '主日崇拜', count: 3, data: state.history[2].service }];
state.snapshots.editor = [{ id: 'demo-s2', time: Date.now() - 7200000, title: 'Slides', count: 3, data: state.editorDeck }];
}
showView('history');
}
else if (demo === 'lyrics') showView('lyrics');
else if (demo === 'announce') showView('instant');
else if (demo === 'project') { showView('project'); }
else if (demo === 'stage') { state.mode = 'advanced'; applyMode(); showView('stage'); }
else if (demo === 'service') { state.mode = 'advanced'; applyMode(); showView('service'); }
else if (demo === 'remote') { renderRemoteMode(''); return; }
else showView('home');
if (demo === 'projector') { showView('project'); openProjector(); }
if (demo === 'testpattern') { showView('project'); showSpecial('test'); openProjector(); }
if (demo === 'annot') {
showView('project'); openProjector();
setTimeout(function () {
setAnnotMode(true);
var demoStroke = C.makeStroke('#f5c542', 6);
[[0.18, 0.30], [0.38, 0.20], [0.62, 0.22], [0.82, 0.34], [0.78, 0.52], [0.5, 0.60], [0.24, 0.52], [0.18, 0.30]]
.forEach(function (pt) { C.strokeAddPoint(demoStroke, pt[0], pt[1]); });
annotList().push(demoStroke);
drawAnnotation();
}, 350);
}
if (params.get('autotest') === '1') setTimeout(runAutotest, 400);
if ('serviceWorker' in navigator && location.protocol.indexOf('http') === 0) {
navigator.serviceWorker.register('sw.js').catch(function () {});
}
checkUpdate();
}
window.addEventListener('resize', function () {
if ($('#projector').classList.contains('on')) { layoutProjector(); drawAnnotation(); }
var info = $('#outputInfo');
if (info) info.textContent = t('outputInfo') + ' · ' + outputInfoText();
});
document.addEventListener('DOMContentLoaded', init);
})();
