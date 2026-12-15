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

function directoryDispatch_(request, bodyLength) {
  const key = PropertiesService.getScriptProperties().getProperty(DIRECTORY_KEY);
  if (!directoryKeyMatches_(key, request?.token)) return null;
  try {
    if (bodyLength > 1024) return directoryJson_({ok: false, error: 'invalid_request'});
    if (request.action === 'activities') return directoryJson_({ok: true, activities: upcomingActivities_()});
    if (!['list', 'photo'].includes(request.action)) return directoryJson_({ok: false, error: 'invalid_request'});

    const members = directoryMembers_();
    if (request.action === 'list') {
      return directoryJson_({
        ok: true,
        members: members.map(({photo, ...member}) => ({...member, hasPhoto: Boolean(photo)})),
      });
    }
    const member = members.find(item => item.id === request.memberId);
    if (!member?.photo) return directoryJson_({ok: false, error: 'not_found'});
    return directoryJson_(directoryPhoto_(member.photo));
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
  const nicknameColumn = position('Nama Panggilan');
  const birthColumn = position('Tanggal lahir');
  const churchColumn = position('Asal gereja');
  const interestColumn = position('Minat & Bakat');
  const photoColumn = position('Ngana pe foto paling gaga');
  if ([idColumn, birthColumn, photoColumn].some(index => index < 0)) throw Error('Required census columns missing');
  if (nicknameColumn < 0) return [];
  const photoRange = tab.getRange(2, photoColumn + 1, rows.length, 1);
  const photoLinks = photoRange.getRichTextValues();
  const photoFormulas = photoRange.getFormulas();

  const today = Utilities.formatDate(new Date(), DIRECTORY_TZ, 'yyyy-MM-dd');
  const sheetZone = book.getSpreadsheetTimeZone();
  const members = [];
  for (const [index, row] of rows.entries()) {
    const id = String(row[idColumn] || '').trim().toLowerCase();
    const nickname = String(row[nicknameColumn] || '').trim().replace(/\s+/g, ' ');
    if (!nickname || !DIRECTORY_MEMBER_ID.test(id) || DIRECTORY_TEST_IDS.has(id) ||
        /^kimi antonelli$/i.test(nickname) || /^uji sensus\b/i.test(nickname)) continue;
    const age = directoryAge_(row[birthColumn], today, sheetZone);
    if (age === null) continue;
    const richText = photoLinks[index][0];
    const photo = [row[photoColumn], photoFormulas[index][0], richText?.getLinkUrl(),
      ...(richText?.getRuns().map(run => run.getLinkUrl()) || [])].map(directoryPhotoRef_).find(Boolean);
    const interests = String(row[interestColumn] || '').split(',').map(label => DIRECTORY_INTERESTS[label.trim()]).filter(Boolean);
    members.push({
      id,
      namaPanggilan: nickname,
      umur: age,
      kelompok: age < 18 ? 'teens' : 'youth',
      lewatBatas: age > 31,
      asalGereja: String(row[churchColumn] || '').trim(),
      minat: [...new Set(interests)],
      photo,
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

function directoryPhotoRef_(value) {
  const url = String(value || '').match(/https:\/\/drive\.google\.com\/[^\s"'<>]+/i)?.[0];
  if (!url) return null;
  const id = url.match(/\/file\/d\/([\w-]+)/)?.[1] || url.match(/[?&]id=([\w-]+)/i)?.[1];
  const resourceKey = url.match(/[?&]resourcekey=([\w-]+)/i)?.[1];
  return id ? {id, resourceKey} : null;
}

function directoryPhoto_({id, resourceKey}) {
  let blob;
  try {
    const file = resourceKey ? DriveApp.getFileByIdAndResourceKey(id, resourceKey) : DriveApp.getFileById(id);
    blob = file.getBlob();
  } catch (error) {
    if (/No item with the given ID|Item dengan ID yang ditetapkan/i.test(String(error))) {
      return {ok: false, error: 'not_found'};
    }
    throw error;
  }
  const mime = String(blob.getContentType() || '').split(';')[0].toLowerCase();
  const bytes = blob.getBytes();
  if (!DIRECTORY_PHOTO_TYPES.includes(mime) || !bytes.length || bytes.length > DIRECTORY_PHOTO_LIMIT) return {ok: false, error: 'not_found'};
  return {ok: true, mime, base64: Utilities.base64Encode(bytes)};
}

function directoryJson_(value) {
  return ContentService.createTextOutput(JSON.stringify(value)).setMimeType(ContentService.MimeType.JSON);
}
