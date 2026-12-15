import assert from 'node:assert/strict';

const site = process.argv[2];
if (!site) {
  console.error('Usage: node work/check-directadmin.mjs https://youth.gmimimanueljakarta.or.id/');
  process.exit(1);
}
const origin = new URL(site).origin;

async function request(path, options, status = 200, label = path) {
  const response = await fetch(new URL(path, origin), {
    ...options,
    redirect: 'error',
    signal: AbortSignal.timeout(30000),
  });
  assert.ok([status].flat().includes(response.status), label + ' returned HTTP ' + response.status);
  return response;
}

async function jsonRequest(path, options, status) {
  const response = await request(path, options, status);
  assert.match(response.headers.get('content-type') ?? '', /^application\/json\b/i, path);
  assert.match(response.headers.get('cache-control') ?? '', /\bno-store\b/i, path);
  return response.json();
}

function post(body) {
  return {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify(body),
  };
}

const index = await request('/');
assert.match(await index.text(), /Westroops Universe/);

const adminPage = await request('/admin.html');
const adminMarkup = await adminPage.text();
assert.match(adminMarkup, /<title>Admin Console/);
assert.match(adminMarkup, /<form\b[^>]*\bid="login-form"[^>]*\bmethod="post"/i);
for (const asset of ['style.css', 'admin.css', 'content.js', 'locales.js', 'admin.js']) {
  assert.ok(adminMarkup.includes('./' + asset), 'Admin Console references ' + asset);
  const response = await request('/' + asset);
  assert.doesNotMatch(response.headers.get('content-type') ?? '', /^text\/html\b/i, asset);
  await response.arrayBuffer();
}

const census = await jsonRequest('/api/census/begin', {method: 'POST'});
assert.equal(census.ok, true, 'Apps Script census');
assert.match(census.token, /^[0-9a-f-]{36}$/i);
assert.ok(Number.isFinite(Date.parse(census.openedAt)));

const roster = await jsonRequest('/api/roster');
assert.ok(Array.isArray(roster.members));
const publicFields = ['nama', 'namaPanggilan', 'umur', 'kelompok', 'lewatBatas', 'asalGereja', 'minat', 'foto'];
for (const member of roster.members) {
  assert.ok(Object.keys(member).every(key => publicFields.includes(key)), 'Only public roster fields');
}
const photo = roster.members.find(member => member.kelompok === 'youth' && member.foto)?.foto;
if (photo) {
  assert.match(photo, /^\/api\/roster\/photo\/[0-9a-f-]{36}$/);
  const response = await request(photo, {}, 200, 'Youth roster photo');
  assert.match(response.headers.get('content-type') ?? '', /^image\/(jpeg|png|webp)$/);
  assert.ok((await response.arrayBuffer()).byteLength > 0);
}

const schedule = await jsonRequest('/api/activities');
assert.ok(Array.isArray(schedule.activities));
let previousDate = '';
for (const activity of schedule.activities) {
  assert.match(activity.date, /^\d{4}-\d{2}-\d{2}$/);
  assert.ok(activity.date >= previousDate, 'Activities are in date order');
  assert.ok(activity.title);
  if (!/^(ibadah|worship)\b/i.test(activity.category)) assert.equal(activity.khadim, undefined);
  previousDate = activity.date;
}

const content = await jsonRequest('/api/content', post({action: 'getContent'}));
assert.equal(content.ok, true, 'Apps Script content');
const form = await jsonRequest('/api/content', post({action: 'getFormConfig'}));
assert.equal(form.ok, true, 'Apps Script form config');
assert.ok(Array.isArray(form.interests));

for (const action of ['adminListUsers', 'adminAuditLog']) {
  const missing = await jsonRequest('/api/content', post({action}), 401);
  assert.equal(missing.error, 'session_required', action + ' requires a session');
  const invalid = await jsonRequest('/api/content', post({action, sessionToken: 'invalid-deployment-check'}));
  assert.equal(invalid.ok, false, action + ' rejects an invalid session upstream');
  assert.match(invalid.error, /sesi|session/i, action + ' returns a session rejection');
}

await jsonRequest('/api/census/begin', {}, 405);
await jsonRequest('/api/census/submit', post([]), 400);
const rejectedSubmission = await jsonRequest('/api/census/submit', post({token: 'invalid-smoke-session'}));
assert.equal(rejectedSubmission.ok, false, 'Apps Script rejects a submission without a valid session');
assert.notEqual(rejectedSubmission.saved, true);
await jsonRequest('/api/content', post({action: 'unsupported'}), 400);
await jsonRequest('/api/roster', {headers: {'Sec-Fetch-Site': 'cross-site'}}, 403);
await jsonRequest('/api/activities', {method: 'POST'}, 405);
await jsonRequest('/api/roster/photo/invalid', {}, 404);
for (const privatePath of ['/census-connection.json', '/roster-connection.json', '/work/census-connection.json']) {
  await request(privatePath, {}, 404);
}

console.log('DirectAdmin smoke checks passed for the public site, census, roster, Activities, content, and Admin Console sessions.');
