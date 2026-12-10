const DIRECTORY_SHEET = '1CqdIEaRJD6h8lHxXqhLfB_NsyVRsHsWw_DPrziuNMs8';
const DIRECTORY_TAB = 'Jawaban Sensus';
const DIRECTORY_KEY = 'WESTROOPS_DIRECTORY_TOKEN';
const DIRECTORY_TZ = 'Asia/Jakarta';
const DIRECTORY_PHOTO_LIMIT = 5 * 1024 * 1024;
const DIRECTORY_PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const DIRECTORY_TEST_IDS = new Set(['cbdfe14e-ea31-47a7-ac8a-901578cf7c17']);
const DIRECTORY_MEMBER_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const DIRECTORY_INTERESTS = {
  'Musik': 'music', 'Menyanyi': 'singing', 'Olahraga': 'sports',
  'Media & dokumentasi': 'media', 'Seni & desain': 'creativeArts',
  'Pelayanan sosial': 'outreach', 'Lainnya': 'otherInterest',
};

function doGet() {
  return directoryJson_({ok: false, error: 'unauthorized'});
}

function doPost(event) {
  try {
    if (!event?.postData || event.postData.length > 1024) return directoryJson_({ok: false, error: 'invalid_request'});
    const request = JSON.parse(event.postData.contents);
    const key = PropertiesService.getScriptProperties().getProperty(DIRECTORY_KEY);
    if (!directoryKeyMatches_(key, request?.token)) return directoryJson_({ok: false, error: 'unauthorized'});
    if (!['list', 'photo'].includes(request.action)) return directoryJson_({ok: false, error: 'invalid_request'});

    const members = directoryMembers_();
    if (request.action === 'list') {
      return directoryJson_({
        ok: true,
        members: members.map(({photoId, ...member}) => ({...member, hasPhoto: Boolean(photoId)})),
      });
    }
    const member = members.find(item => item.id === request.memberId);
    if (!member?.photoId) return directoryJson_({ok: false, error: 'not_found'});
    return directoryJson_(directoryPhoto_(member.photoId));
  } catch {
    return directoryJson_({ok: false, error: 'source_unavailable'});
  }
}

function directoryKeyMatches_(expected, received) {
  if (!expected || typeof received !== 'string' || expected.length !== received.length) return false;
  let different = 0;
  for (let index = 0; index < expected.length; index++) different |= expected.charCodeAt(index) ^ received.charCodeAt(index);
  return different === 0;
}

function directoryMembers_() {
  const book = SpreadsheetApp.openById(DIRECTORY_SHEET);
  const tab = book.getSheetByName(DIRECTORY_TAB);
  if (!tab || tab.getLastRow() < 2) return [];
  const rows = tab.getDataRange().getValues();
  const headings = rows.shift();
  const position = label => headings.indexOf(label);
  const idColumn = position('ID Pengiriman');
  const nameColumn = position('Nama lengkap');
  const birthColumn = position('Tanggal lahir');
  const churchColumn = position('Asal gereja');
  const interestColumn = position('Minat & Bakat');
  const photoColumn = position('Ngana pe foto paling gaga');
  if ([idColumn, nameColumn, birthColumn, photoColumn].some(index => index < 0)) throw Error('Required census columns missing');

  const today = Utilities.formatDate(new Date(), DIRECTORY_TZ, 'yyyy-MM-dd');
  const sheetZone = book.getSpreadsheetTimeZone();
  const members = [];
  for (const row of rows) {
    const id = String(row[idColumn] || '').trim().toLowerCase();
    const name = String(row[nameColumn] || '').trim().replace(/\s+/g, ' ');
    if (!name || !DIRECTORY_MEMBER_ID.test(id) || DIRECTORY_TEST_IDS.has(id) ||
        /^kimi antonelli$/i.test(name) || /^uji sensus\b/i.test(name)) continue;
    const age = directoryAge_(row[birthColumn], today, sheetZone);
    if (age === null) continue;
    const photo = String(row[photoColumn] || '').match(/^https:\/\/drive\.google\.com\/open\?id=([A-Za-z0-9_-]+)$/);
    const interests = String(row[interestColumn] || '').split(',').map(label => DIRECTORY_INTERESTS[label.trim()]).filter(Boolean);
    members.push({
      id,
      nama: name,
      umur: age,
      kelompok: age < 18 ? 'teens' : 'youth',
      lewatBatas: age > 31,
      asalGereja: String(row[churchColumn] || '').trim(),
      minat: [...new Set(interests)],
      photoId: photo?.[1] || '',
    });
  }
  return members;
}

function directoryAge_(value, today, sheetZone) {
  const iso = value instanceof Date && !isNaN(value.getTime())
    ? Utilities.formatDate(value, sheetZone, 'yyyy-MM-dd') : String(value || '').trim();
  const birth = new Date(iso + 'T00:00:00Z');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso) || isNaN(birth.getTime()) || birth.toISOString().slice(0, 10) !== iso || iso > today) return null;
  return Number(today.slice(0, 4)) - Number(iso.slice(0, 4)) - Number(today.slice(5) < iso.slice(5));
}

function directoryPhoto_(id) {
  const response = UrlFetchApp.fetch('https://www.googleapis.com/drive/v3/files/' + encodeURIComponent(id) + '?alt=media', {
    headers: {Authorization: 'Bearer ' + ScriptApp.getOAuthToken()},
    muteHttpExceptions: true,
    followRedirects: false,
  });
  if (response.getResponseCode() !== 200) return {ok: false, error: 'not_found'};
  const blob = response.getBlob();
  const mime = blob.getContentType();
  const bytes = blob.getBytes();
  if (!DIRECTORY_PHOTO_TYPES.includes(mime) || !bytes.length || bytes.length > DIRECTORY_PHOTO_LIMIT) return {ok: false, error: 'not_found'};
  return {ok: true, mime, base64: Utilities.base64Encode(bytes)};
}

function directoryJson_(value) {
  return ContentService.createTextOutput(JSON.stringify(value)).setMimeType(ContentService.MimeType.JSON);
}
