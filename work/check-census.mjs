import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const logs = [];
const created = [];
const cache = new Map();
const properties = new Map();
const fakeSheet = {
  getLastRow: () => logs.length,
  getRange: () => ({
    setValues(rows) {
      logs.push(...rows);
      return this;
    },
    setFontWeight() {},
    getValues: () => [logs[0]],
    createTextFinder: id => ({matchEntireCell: () => ({findNext: () => logs.find(row => row[0] === id)})}),
  }),
  setFrozenRows() {},
  appendRow(row) { logs.push(row); },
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
    getUuid: () => 'c9665d17-8dc0-4f12-be32-cb5c01b7d21c',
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
  status: 'Sudah Terdaftar Kolom',
  kolom: 'Kolom 4',
  gender: 'Memilih untuk tidak menjawab',
  lahir: '2008-12-10',
  domisili: '=A1',
  gereja: 'Gereja Fiktif',
  minat: 'Musik|Olahraga',
  foto: {getBytes: () => [255,216,255,0], setContentType() { return this; }, setName() { return this; }},
};
assert.throws(() => context.submitCensus({...answers,kolom:''}));
assert.equal(context.submitCensus(answers).saved,true);
assert.equal(context.submitCensus(answers).saved,true);
assert.equal(logs.length,2);
assert.equal(logs[1][1],'2026-12-10 09:30:00');
assert.equal(logs[1][4],'Kolom 4');
assert.equal(logs[1][8],'Pemuda');
assert.equal(logs[1][9],"'=A1");
assert.equal(logs[1][12],'https://drive.google.com/open?id=test-file-2');
assert.equal(created.length,2);
assert.equal(created[1].parents[0],'test-file-1');
const html=fs.readFileSync('outputs/westroops/sensus.html','utf8');
new vm.Script(html.match(/<script>([\s\S]*?)<\/script>/)[1]);
console.log('Census backend: age thresholds, destination, timestamp, conditional column, private upload, and retry verified with local mocks.');
