/* Optional cloud layer: bring-your-own OAuth Client ID.
Google Drive: GIS token client, scope drive.file (only files this app creates/opens).
OneDrive: MSAL.js popup, scope Files.ReadWrite.AppFolder (app folder only).
Tokens live in memory + sessionStorage only; client IDs in localStorage on this device.
Nothing is connected until the user sets a Client ID and taps Connect. */
(function () {
'use strict';
function loadScript(src) {
return new Promise(function (resolve, reject) {
if (document.querySelector('script[src="' + src + '"]')) return resolve();
var s = document.createElement('script');
s.src = src; s.onload = resolve; s.onerror = function () { reject(new Error('load failed: ' + src)); };
document.head.appendChild(s);
});
}
var googleToken = sessionStorage.getItem('wlhk.gToken') || '';
var msToken = sessionStorage.getItem('wlhk.mToken') || '';

async function googleConnect(clientId) {
await loadScript('https://accounts.google.com/gsi/client');
return new Promise(function (resolve, reject) {
var client = google.accounts.oauth2.initTokenClient({
client_id: clientId,
scope: 'https://www.googleapis.com/auth/drive.file',
callback: function (resp) {
if (resp.error) return reject(new Error(resp.error));
googleToken = resp.access_token;
sessionStorage.setItem('wlhk.gToken', googleToken);
resolve(true);
},
error_callback: function (e) { reject(new Error(e.type || 'oauth error')); }
});
client.requestAccessToken();
});
}
async function gFetch(url, opts) {
opts = opts || {}; opts.headers = Object.assign({ Authorization: 'Bearer ' + googleToken }, opts.headers || {});
var r = await fetch(url, opts);
if (!r.ok) throw new Error('Drive ' + r.status);
return r;
}
async function googleList() {
var q = encodeURIComponent("trashed=false and (mimeType='text/plain' or mimeType='application/json')");
var r = await gFetch('https://www.googleapis.com/drive/v3/files?q=' + q + '&fields=files(id,name,modifiedTime,mimeType)&orderBy=modifiedTime desc&pageSize=50');
return (await r.json()).files || [];
}
async function googleDownload(id) {
var r = await gFetch('https://www.googleapis.com/drive/v3/files/' + id + '?alt=media');
return await r.text();
}
async function googleUpload(name, text, mime) {
var boundary = 'wlhk' + Date.now();
var body = '--' + boundary + '\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n' +
JSON.stringify({ name: name }) + '\r\n--' + boundary + '\r\nContent-Type: ' + (mime || 'text/plain') + '\r\n\r\n' +
text + '\r\n--' + boundary + '--';
var r = await gFetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart', {
method: 'POST', headers: { 'Content-Type': 'multipart/related; boundary=' + boundary }, body: body
});
return await r.json();
}

async function msConnect(clientId) {
await loadScript('https://alcdn.msauth.net/browser/2.38.0/js/msal-browser.min.js');
var app = new msal.PublicClientApplication({
auth: { clientId: clientId, authority: 'https://login.microsoftonline.com/common', redirectUri: location.href.split('#')[0] },
cache: { cacheLocation: 'sessionStorage' }
});
await app.initialize();
var resp = await app.acquireTokenPopup({ scopes: ['Files.ReadWrite.AppFolder'] });
msToken = resp.accessToken;
sessionStorage.setItem('wlhk.mToken', msToken);
return true;
}
async function mFetch(url, opts) {
opts = opts || {}; opts.headers = Object.assign({ Authorization: 'Bearer ' + msToken }, opts.headers || {});
var r = await fetch(url, opts);
if (!r.ok) throw new Error('OneDrive ' + r.status);
return r;
}
async function msList() {
var r = await mFetch('https://graph.microsoft.com/v1.0/me/drive/special/approot/children?$select=id,name,lastModifiedDateTime,file&$top=50');
return (await r.json()).value || [];
}
async function msDownload(id) {
var r = await mFetch('https://graph.microsoft.com/v1.0/me/drive/items/' + id + '/content');
return await r.text();
}
async function msUpload(name, text) {
var r = await mFetch('https://graph.microsoft.com/v1.0/me/drive/special/approot:/' + encodeURIComponent(name) + ':/content', {
method: 'PUT', headers: { 'Content-Type': 'text/plain' }, body: text
});
return await r.json();
}
window.WLCloud = {
googleConnect: googleConnect, googleList: googleList, googleDownload: googleDownload, googleUpload: googleUpload,
msConnect: msConnect, msList: msList, msDownload: msDownload, msUpload: msUpload,
googleConnected: function () { return !!googleToken; },
msConnected: function () { return !!msToken; },
disconnect: function () {
googleToken = ''; msToken = '';
sessionStorage.removeItem('wlhk.gToken'); sessionStorage.removeItem('wlhk.mToken');
}
};
})();
