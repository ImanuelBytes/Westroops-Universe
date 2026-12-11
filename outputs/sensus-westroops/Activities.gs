const ACTIVITIES_WORKBOOK = '19Sbw3KdjJfgEHc65MZcOfuIMC4BBZSg5';
const ACTIVITIES_TAB = 'Activities';

function upcomingActivities_() {
  const now = Utilities.formatDate(new Date(), DIRECTORY_TZ, 'yyyy-MM-dd');
  const cache = CacheService.getScriptCache();
  const cacheKey = 'activities:' + now;
  const cached = cache.get(cacheKey);
  if (cached) return JSON.parse(cached);

  const file = DriveApp.getFileById(ACTIVITIES_WORKBOOK);
  const entries = Utilities.unzip(file.getBlob().setContentType('application/zip'));
  const activities = parseActivitiesWorkbook_(entries, now);
  const json = JSON.stringify(activities);
  if (Utilities.newBlob(json).getBytes().length < 100000) cache.put(cacheKey, json, 300);
  return activities;
}

function parseActivitiesWorkbook_(entries, today) {
  const files = new Map(entries.map(entry => [entry.getName(), entry]));
  const xml = path => XmlService.parse(files.get(path).getDataAsString()).getRootElement();
  const workbook = xml('xl/workbook.xml');
  const ns = workbook.getNamespace();
  const tab = workbook.getChild('sheets', ns).getChildren('sheet', ns)
    .find(sheet => sheet.getAttribute('name').getValue().trim().toLowerCase() === ACTIVITIES_TAB.toLowerCase());
  if (!tab) throw Error('Activities tab missing');
  const relationId = tab.getAttribute('id',
    XmlService.getNamespace('http://schemas.openxmlformats.org/officeDocument/2006/relationships')).getValue();
  const relations = xml('xl/_rels/workbook.xml.rels');
  const relation = relations.getChildren('Relationship', relations.getNamespace())
    .find(item => item.getAttribute('Id').getValue() === relationId);
  const target = relation.getAttribute('Target').getValue();
  const sheet = xml(target.startsWith('/') ? target.slice(1) : 'xl/' + target);
  const sheetNs = sheet.getNamespace();

  const stringTable = files.has('xl/sharedStrings.xml') ? xml('xl/sharedStrings.xml') : null;
  const textValue = (node, namespace) => {
    if (!node) return '';
    const text = node.getChild('t', namespace);
    if (text) return text.getText();
    return node.getChildren('r', namespace).map(run => run.getChildText('t', namespace) || '').join('');
  };
  const shared = stringTable ? stringTable.getChildren('si', stringTable.getNamespace())
    .map(item => textValue(item, stringTable.getNamespace())) : [];
  const readRow = row => new Map(row.getChildren('c', sheetNs).map(cell => {
    const column = cell.getAttribute('r').getValue().replace(/\d+$/, '');
    const type = cell.getAttribute('t')?.getValue();
    const value = cell.getChildText('v', sheetNs);
    if (type === 's') return [column, shared[Number(value)]];
    if (type === 'inlineStr') return [column, textValue(cell.getChild('is', sheetNs), sheetNs)];
    return [column, value];
  }));
  const [header, ...rows] = sheet.getChild('sheetData', sheetNs).getChildren('row', sheetNs);
  if (!header) throw Error('Activities headers missing');
  const columns = new Map([...readRow(header)].map(([column, label]) => [String(label || '').trim().toLowerCase(), column]));
  const fields = {date: 'tanggal', title: 'title kegiatan', description: 'description kegiatan', pic: 'pic',
    category: 'jenis kegiatan', khadim: 'khadim'};
  if (!Object.values(fields).every(label => columns.has(label))) throw Error('Activities headers missing');

  const date1904 = ['1', 'true'].includes(workbook.getChild('workbookPr', ns)?.getAttribute('date1904')?.getValue());
  const activities = [];
  for (const row of rows) {
    const values = readRow(row);
    const activity = Object.fromEntries(Object.entries(fields).map(([field, label]) =>
      [field, String(values.get(columns.get(label)) ?? '').trim()]));
    activity.date = activityDate_(activity.date, date1904);
    if (!activity.date || activity.date < today || !activity.title) continue;
    if (!/^(ibadah|worship)\b/i.test(activity.category)) delete activity.khadim;
    activities.push(activity);
  }
  return activities.sort((first, second) => first.date.localeCompare(second.date));
}

function activityDate_(value, date1904) {
  if (/^\d{4}-\d{2}-\d{2}(?:T.*)?$/.test(value)) {
    const iso = value.slice(0, 10);
    const date = new Date(iso + 'T00:00:00Z');
    return !isNaN(date) && date.toISOString().slice(0, 10) === iso ? iso : '';
  }
  if (!/^\d+(?:\.\d+)?$/.test(value)) return '';
  const days = Math.floor(Number(value));
  if (days < 0 || days > 2957003) return '';
  const epoch = date1904 ? Date.UTC(1904, 0, 1) : Date.UTC(1899, 11, 30);
  const date = new Date(epoch + days * 86400000).toISOString().slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : '';
}
