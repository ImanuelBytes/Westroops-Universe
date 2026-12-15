import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve, extname, sep} from 'node:path';

const PREVIEW_USER = 'komisitik';
const PREVIEW_PASS = 'westroops2026';
const authHeaders = {'WWW-Authenticate': 'Basic realm="Westroops preview"'};

function isAuthorized(req) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Basic ')) return false;
  const [user, pass] = Buffer.from(header.slice(6), 'base64').toString('utf8').split(':');
  return user === PREVIEW_USER && pass === PREVIEW_PASS;
}

const root = resolve('outputs/westroops');
const connectionPath = resolve('work/roster-connection.json');
const censusConnectionPath = resolve('work/census-connection.json');
const memberIdPattern = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
const memberPhotoPattern = new RegExp('^/api/roster/photo/(' + memberIdPattern + ')$');
const photoTypes = new Set(['image/jpeg', 'image/png', 'image/webp']);
const privateHeaders = {'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff'};
let cachedDirectory;
let pendingDirectory;
const types = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
};

async function readRoster(action, memberId) {
  const {url, token} = JSON.parse(await readFile(connectionPath, 'utf8'));
  if (!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(url) || !/^[a-f0-9]{64}$/.test(token)) {
    throw Error('Roster connection is not configured');
  }
  const response = await fetch(url, {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({token, action, memberId}),
    signal: AbortSignal.timeout(25000),
  });
  if (!response.ok) throw Error('Roster service unavailable');
  return response.json();
}

async function memberList() {
  if (cachedDirectory && cachedDirectory.expires > Date.now()) return cachedDirectory.members;
  pendingDirectory ??= (async () => {
    const result = await readRoster('list');
    if (!result.ok || !Array.isArray(result.members)) throw Error('Roster service unavailable');
    const members = result.members.filter(member => typeof member?.namaPanggilan === 'string' && member.namaPanggilan.trim())
      .map(({id, namaPanggilan, umur, kelompok, lewatBatas, asalGereja, minat, hasPhoto}) => ({
        nama: namaPanggilan.trim(), namaPanggilan: namaPanggilan.trim(), umur, kelompok, lewatBatas, asalGereja, minat,
        foto: hasPhoto ? '/api/roster/photo/' + id : null,
      }));
    cachedDirectory = {members, expires: Date.now() + 15000};
    return members;
  })().finally(() => { pendingDirectory = undefined; });
  return pendingDirectory;
}

async function serveRoster(req, res, pathname) {
  if (req.headers['sec-fetch-site'] === 'cross-site') {
    return res.writeHead(403, privateHeaders).end();
  }
  if (req.method !== 'GET') return res.writeHead(405, {...privateHeaders, Allow: 'GET'}).end();
  try {
    if (pathname === '/api/roster') {
      const members = await memberList();
      return res.writeHead(200, {...privateHeaders, 'Content-Type': 'application/json'}).end(JSON.stringify({members}));
    }
    const photo = pathname.match(memberPhotoPattern);
    if (!photo) return res.writeHead(404, privateHeaders).end();
    const image = await readRoster('photo', photo[1]);
    if (image.error === 'not_found') return res.writeHead(404, privateHeaders).end();
    if (!image.ok || !photoTypes.has(image.mime) || typeof image.base64 !== 'string') throw Error('Photo unavailable');
    const bytes = Buffer.from(image.base64, 'base64');
    if (!bytes.length || bytes.length > 5 * 1024 * 1024) throw Error('Invalid photo');
    return res.writeHead(200, {...privateHeaders, 'Content-Type': image.mime}).end(bytes);
  } catch {
    return res.writeHead(503, privateHeaders).end();
  }
}

async function serveActivities(req, res) {
  if (req.headers['sec-fetch-site'] === 'cross-site') return res.writeHead(403, privateHeaders).end();
  if (req.method !== 'GET') return res.writeHead(405, {...privateHeaders, Allow: 'GET'}).end();
  try {
    const {ok, activities} = await readRoster('activities');
    if (!ok || !Array.isArray(activities)) throw Error('Schedule unavailable');
    return res.writeHead(200, {...privateHeaders, 'Content-Type': 'application/json'}).end(JSON.stringify({activities}));
  } catch {
    return res.writeHead(503, privateHeaders).end();
  }
}

async function censusAction(action, form) {
  const {url, token} = JSON.parse(await readFile(censusConnectionPath, 'utf8'));
  if (!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(url) || !/^[a-f0-9]{64}$/.test(token)) {
    throw Error('Census connection is not configured');
  }
  const body = action === 'begin' ? {token, action} : {token, action, form};
  const response = await fetch(url, {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(25000),
  });
  if (!response.ok) throw Error('Census service unavailable');
  return response.json();
}

function readJsonBody(req, limit = 8 * 1024 * 1024) {
  return new Promise((resolvePromise, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', chunk => {
      size += chunk.length;
      if (size > limit) { reject(Error('Payload too large')); req.destroy(); return; }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try { resolvePromise(JSON.parse(Buffer.concat(chunks).toString('utf8'))); }
      catch (error) { reject(error); }
    });
    req.on('error', reject);
  });
}

async function serveCensus(req, res, pathname) {
  if (req.headers['sec-fetch-site'] === 'cross-site') return res.writeHead(403, privateHeaders).end();
  if (req.method !== 'POST') return res.writeHead(405, {...privateHeaders, Allow: 'POST'}).end();
  try {
    if (pathname === '/api/census/begin') {
      const result = await censusAction('begin');
      return res.writeHead(200, {...privateHeaders, 'Content-Type': 'application/json'}).end(JSON.stringify(result));
    }
    if (pathname === '/api/census/submit') {
      const form = await readJsonBody(req);
      const result = await censusAction('submit', form);
      return res.writeHead(200, {...privateHeaders, 'Content-Type': 'application/json'}).end(JSON.stringify(result));
    }
    return res.writeHead(404, privateHeaders).end();
  } catch {
    return res.writeHead(503, privateHeaders).end();
  }
}

const ADMIN_ACTIONS = new Set([
  'adminLogin', 'adminLogout', 'adminListUsers', 'adminAddUser', 'adminDeleteUser',
  'adminSaveContent', 'adminSaveFormConfig', 'adminAuditLog', 'adminUploadPhoto',
]);
const PUBLIC_ACTIONS = new Set(['getContent', 'getFormConfig', 'track']);

async function censusCall(action, extra) {
  const {url, token} = JSON.parse(await readFile(censusConnectionPath, 'utf8'));
  if (!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(url) || !/^[a-f0-9]{64}$/.test(token)) {
    throw Error('Census connection is not configured');
  }
  const response = await fetch(url, {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({token, action, ...extra}),
    signal: AbortSignal.timeout(25000),
  });
  if (!response.ok) throw Error('Census service unavailable');
  return response.json();
}

async function serveContent(req, res, pathname) {
  if (req.headers['sec-fetch-site'] === 'cross-site') return res.writeHead(403, privateHeaders).end();
  if (req.method !== 'POST') return res.writeHead(405, {...privateHeaders, Allow: 'POST'}).end();
  try {
    const body = await readJsonBody(req, 10 * 1024 * 1024);
    const action = String(body.action || '');
    if (!ADMIN_ACTIONS.has(action) && !PUBLIC_ACTIONS.has(action)) return res.writeHead(400, privateHeaders).end();
    const {action: _drop, ...rest} = body;
    rest.userAgent = String(req.headers['user-agent'] || '').slice(0, 200);
    const result = await censusCall(action, rest);
    return res.writeHead(200, {...privateHeaders, 'Content-Type': 'application/json'}).end(JSON.stringify(result));
  } catch {
    return res.writeHead(503, privateHeaders).end();
  }
}

http.createServer(async (req,res)=>{
  try {
    if (!isAuthorized(req)) return res.writeHead(401, authHeaders).end('Butuh login untuk melihat preview ini.');
    const url = new URL(req.url, 'http://127.0.0.1');
    if (url.pathname === '/api/activities') return await serveActivities(req, res);
    if (url.pathname === '/api/roster' || url.pathname.startsWith('/api/roster/')) return await serveRoster(req, res, url.pathname);
    if (url.pathname.startsWith('/api/census/')) return await serveCensus(req, res, url.pathname);
    if (url.pathname === '/api/content') return await serveContent(req, res, url.pathname);
    const path = resolve(root, '.' + decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname));
    if (!path.startsWith(root + sep)) return res.writeHead(404).end();
    const bytes = await readFile(path);
    res.writeHead(200, {'Content-Type': types[extname(path)] || 'application/octet-stream', 'Cache-Control':'no-cache'});
    res.end(bytes);
  } catch {
    res.writeHead(404).end();
  }
}).listen(4173, '0.0.0.0', () => console.log('http://0.0.0.0:4173/'));
