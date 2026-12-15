import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const logs = [];
const created = [];
const cache = new Map();
const properties = new Map();
const formats = new Map();
const fakeSheet = {
  getLastRow: () => logs.length,
  getLastColumn: () => Math.max(...logs.map(row => row.length)),
  getMaxRows: () => 1000,
  getMaxColumns: () => 26,
  getRange: (row, column, height = 1, width = 1) => ({
    setValues(rows) {
      rows.forEach((values, offset) => {
        const target = logs[row - 1 + offset] ??= [];
        values.forEach((value, index) => { target[column - 1 + index] = value; });
      });
      return this;
    },
    setFontWeight() {},
    setNumberFormat(format) { formats.set(row + ':' + column, format); },
    getValues: () => Array.from({length: height}, (_, offset) =>
      Array.from({length: width}, (_, index) => logs[row - 1 + offset]?.[column - 1 + index] ?? '')),
    createTextFinder: id => ({matchEntireCell: () => ({findNext: () => logs.find(row => row[0] === id)})}),
  }),
  setFrozenRows() {},
};
const context = vm.createContext({
  CacheService: {getScriptCache: () => ({put: (k,v) => cache.set(k,v),get: k => cache.get(k)})},
  LockService: {getScriptLock: () => ({waitLock() {}, releaseLock() {}})},
  PropertiesService: {getScriptProperties: () => ({getProperty: k => properties.get(k),setProperty: (k,v) => properties.set(k,v)})},
  SpreadsheetApp: {
    openById(id) {
      assert.equal(id, '1CqdIEaRJD6h8lHxXqhLfB_NsyVRsHsWw_DPrziuNMs8');
      return {getSheetByName: () => logs.length ? fakeSheet : null, insertSheet: () => fakeSheet};
    },
    flush() {},
  },
  Utilities: {
    getUuid: () => 'c9665d17-8dc0-4f12-be32-cb5c01b7d21' + logs.length,
    base64Decode: value => Buffer.from(value, 'base64'),
    newBlob: (bytes, mime, name) => ({getBytes: () => bytes, mime, name}),
    formatDate: (date, zone, format) => {
      assert.equal(zone, 'Asia/Jakarta');
      return format === 'yyyy-MM-dd' ? '2026-12-10' : '2026-12-10 09:30:00';
    },
  },
  Drive: {
    Files: {
      create(record) {
        created.push(record);
        return {id: 'test-file-' + created.length};
      },
    },
  },
});
vm.runInContext(fs.readFileSync('outputs/sensus-westroops/Code.gs','utf8'), context);
const photoLimit = 5 * 1024 * 1024;
const apiPhoto = fotoBase64 => context.censusApiPhoto_({fotoBase64, fotoMime: 'image/png', fotoName: 'u/ji.png'});
const exactPhoto = apiPhoto(Buffer.alloc(photoLimit).toString('base64'));
assert.equal(exactPhoto.getBytes().length, photoLimit);
assert.equal(exactPhoto.name, 'u_ji.png');
assert.throws(() => apiPhoto(Buffer.alloc(photoLimit + 1).toString('base64')), /maksimal 5 MB/);
for (const invalid of ['AA=A', 'AAAA\nAAA', 'AAA', '====']) {
  assert.throws(() => apiPhoto(invalid), /Ukuran atau format foto tidak valid/);
}
for (const [date, age, kind] of [
  ['2008-12-11',17,'Remaja'], ['2008-12-10',18,'Pemuda'],
  ['1995-12-10',31,'Pemuda'], ['1994-12-10',32,'Lewat batas umur Pemuda'],
]) {
  const result = context.birthInfo_(date,'2026-12-10');
  assert.equal(result.age,age);
  assert.equal(result.category,kind);
}
assert.throws(() => context.birthInfo_('2020-02-30','2026-12-10'));
const token = context.beginCensus().token;
const answers = {
  token,
  nama: 'Demo Westroops',
  namaPanggilan: 'Demo',
  status: 'Sudah Terdaftar di Jemaat',
  kolom: 'Kolom 4',
  gender: 'Perempuan',
  lahir: '2008-12-10',
  domisili: '=A1',
  gereja: 'Gereja Fiktif',
  email: 'demo@example.com',
  hp: '081234567890',
  minat: 'Musik|Olahraga',
  foto: {getBytes: () => [255,216,255,0], setContentType() { return this; }, setName() { return this; }},
};
assert.throws(() => context.submitCensus({...answers,kolom:''}));
assert.throws(() => context.submitCensus({...answers,namaPanggilan:'  '}), /nama panggilan/);
assert.throws(() => context.submitCensus({...answers,email:''}), /email/);
assert.throws(() => context.submitCensus({...answers,hp:'abc'}), /nomor HP/);
assert.throws(() => context.submitCensus({...answers,gender:'Memilih untuk tidak menjawab'}), /jenis kelamin/);
assert.equal(context.submitCensus(answers).saved,true);
assert.equal(context.submitCensus(answers).saved,true);
assert.equal(logs.length,2);
assert.equal(logs[1][1],'2026-12-10 09:30:00');
assert.equal(logs[1][3],'Sudah Terdaftar di Jemaat');
assert.equal(logs[1][4],'Kolom 4');
assert.equal(logs[1][8],'Pemuda');
assert.equal(logs[1][9],"'=A1");
assert.equal(logs[1][12],'https://drive.google.com/open?id=test-file-2');
assert.deepEqual(logs[0].slice(13), ['Email', 'No. HP Aktif', 'Nama Panggilan']);
assert.equal(logs[1][13], 'demo@example.com');
assert.equal(logs[1][14], '081234567890');
assert.equal(logs[1][15], 'Demo');
assert.equal(formats.get('2:15'), '@');
assert.equal(created.length,2);
assert.equal(created[1].parents[0],'test-file-1');

logs[0].splice(13, 3, 'Kolom pengurus');
logs[1].splice(13, 3, 'Catatan lama');
const nextToken = context.beginCensus().token;
assert.equal(context.submitCensus({...answers, token: nextToken, status:'Sudah Terdaftar Kolom', hp: '+6281234567890'}).saved, true);
assert.equal(logs[2][3],'Sudah Terdaftar di Jemaat');
assert.deepEqual(logs[0].slice(13), ['Kolom pengurus', 'Email', 'No. HP Aktif', 'Nama Panggilan']);
assert.deepEqual(logs[1].slice(13), ['Catatan lama']);
assert.deepEqual(logs[2].slice(13), ['', 'demo@example.com', "'+6281234567890", 'Demo']);
assert.equal(formats.get('3:16'), '@');
const html=fs.readFileSync('outputs/westroops/sensus.html','utf8');
new vm.Script(html.match(/<script>([\s\S]*?)<\/script>/)[1]);
console.log('Census backend: Base64 size and format, age, timestamps, private upload, retries, contact fields, and existing sheet migration passed with local mocks.');
