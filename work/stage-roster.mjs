import http from 'node:http';
import {randomBytes} from 'node:crypto';
import {readFile, writeFile} from 'node:fs/promises';
import {join} from 'node:path';

const source = 'outputs/sensus-westroops';
const settings = 'work/roster-connection.json';
let connection;
try {
  connection = JSON.parse(await readFile(settings, 'utf8'));
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
  connection = {url: '', token: randomBytes(32).toString('hex')};
  await writeFile(settings, JSON.stringify(connection) + '\n', {flag: 'wx'});
}
const files = ['Directory.gs', 'directory-appsscript.json', 'Code.gs', 'appsscript.json'];
const bundle = Object.fromEntries(await Promise.all(files.map(async name => [name, await readFile(join(source, name), 'utf8')])));
bundle.property = connection.token;
const route = '/' + randomBytes(24).toString('hex');
const encoded = JSON.stringify(bundle).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

const server = http.createServer((req, res) => {
  if (req.method !== 'GET' || req.url !== route || req.headers.host !== '127.0.0.1:' + server.address().port) {
    return res.writeHead(404).end();
  }
  res.writeHead(200, {'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store'});
  res.end('<!doctype html><title>Westroops setup</title><p>Westroops setup bundle</p><textarea id="bundle" hidden>' + encoded + '</textarea>');
  server.close();
});
server.listen(0, '127.0.0.1', () => console.log('http://127.0.0.1:' + server.address().port + route));
setTimeout(() => server.close(), 10 * 60 * 1000).unref();
