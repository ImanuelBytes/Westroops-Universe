const CENSUS_SHEET_ID = '1CqdIEaRJD6h8lHxXqhLfB_NsyVRsHsWw_DPrziuNMs8';
const CENSUS_TAB = 'Jawaban Sensus';
const PHOTO_FOLDER_KEY = 'westroopsCensusPhotoFolder';
const WIB = 'Asia/Jakarta';
const HEADERS = [
  'ID Pengiriman', 'Timestamp (WIB)', 'Nama lengkap', 'Status jemaat', 'Kolom',
  'Jenis kelamin', 'Tanggal lahir', 'Umur saat mengisi', 'Kategori umur',
  'Domisili (Alamat di Jakarta)', 'Asal gereja', 'Minat & Bakat', 'Ngana pe foto paling gaga',
];
const ADDITIONAL_HEADERS = ['Email', 'No. HP Aktif', 'Nama Panggilan'];
const INTERESTS = [
  'Musik', 'Menyanyi', 'Olahraga', 'Media & dokumentasi', 'Seni & desain', 'Pelayanan sosial', 'Lainnya',
];

function doGet() {
  return HtmlService.createHtmlOutputFromFile('Index').setTitle('Sensus Westroops');
}

function beginCensus() {
  const token = Utilities.getUuid();
  const openedAt = new Date().toISOString();
  CacheService.getScriptCache().put('census-' + token, openedAt, 21600);
  return {token, openedAt};
}

function submitCensus(form) {
  const token = text_(form.token);
  if (!/^[a-f0-9-]{36}$/i.test(token)) throw Error('Buka kembali formulir sebelum mengirim jawaban.');

  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const book = SpreadsheetApp.openById(CENSUS_SHEET_ID);
    const existing = book.getSheetByName(CENSUS_TAB);
    if (existing && findResponse_(existing, token)) return {saved: true};

    const started = CacheService.getScriptCache().get('census-' + token);
    if (!started) throw Error('Sesi formulir telah berakhir. Buka kembali formulir.');

    const today = Utilities.formatDate(new Date(started), WIB, 'yyyy-MM-dd');
    const birth = birthInfo_(text_(form.lahir), today);
    const statusValue = text_(form.status);
    const registeredStatus = 'Sudah Terdaftar di Jemaat';
    const status = select_(statusValue === 'Sudah Terdaftar Kolom' ? registeredStatus : statusValue,
      ['Jemaat Baru', registeredStatus], 'status jemaat');
    const kolom = status === registeredStatus
      ? select_(form.kolom, ['Kolom 1', 'Kolom 2', 'Kolom 3', 'Kolom 4', 'Kolom 5', 'Kolom 6'], 'kolom')
      : '';
    const interests = [...new Set(text_(form.minat).split('|').filter(Boolean))];
    if (interests.some(interest => !INTERESTS.includes(interest))) throw Error('Pilihan minat dan bakat tidak valid.');
    const email = required_(form.email, 160, 'email');
    if (!/^[^\s@]+@[^\s@]+$/.test(email)) throw Error('Periksa kembali email.');
    const phone = required_(form.hp, 20, 'nomor HP');
    const nickname = required_(form.namaPanggilan, 60, 'nama panggilan');
    if (!/^\+?[\d ().-]+$/.test(phone) || !/\d/.test(phone)) throw Error('Periksa kembali nomor HP.');
    const row = [
      token,
      Utilities.formatDate(new Date(started), WIB, 'yyyy-MM-dd HH:mm:ss'),
      required_(form.nama, 120, 'nama lengkap'),
      status,
      kolom,
      select_(form.gender, ['Laki-laki', 'Perempuan'], 'jenis kelamin'),
      birth.date,
      birth.age,
      birth.category,
      required_(form.domisili, 500, 'domisili'),
      required_(form.gereja, 160, 'asal gereja'),
      interests.join(', '),
    ];

    const photo = checkPhoto_(form.foto);
    const sheet = existing || book.insertSheet(CENSUS_TAB);
    const [emailColumn, phoneColumn, nicknameColumn] = ensureHeaders_(sheet);
    const upload = photo ? savePhoto_(photo, token) : null;
    row.push(upload ? 'https://drive.google.com/open?id=' + upload.id : '');
    while (row.length < Math.max(emailColumn, phoneColumn, nicknameColumn)) row.push('');
    row[emailColumn - 1] = email;
    row[phoneColumn - 1] = phone;
    row[nicknameColumn - 1] = nickname;
    try {
      const nextRow = sheet.getLastRow() + 1;
      if (nextRow > sheet.getMaxRows()) sheet.insertRowsAfter(nextRow - 1, 1);
      sheet.getRange(nextRow, phoneColumn).setNumberFormat('@');
      sheet.getRange(nextRow, nicknameColumn).setNumberFormat('@');
      sheet.getRange(nextRow, 1, 1, row.length).setValues([row.map(safeCell_)]);
      SpreadsheetApp.flush();
    } catch (error) {
      if (findResponse_(sheet, token)) return {saved: true};
      if (upload) Drive.Files.update({trashed: true}, upload.id);
      throw Error('Jawaban belum tersimpan. Silakan coba lagi.');
    }
    return {saved: true};
  } finally {
    lock.releaseLock();
  }
}

function findResponse_(sheet, token) {
  const last = sheet.getLastRow();
  return last > 1 && Boolean(sheet.getRange(2, 1, last - 1, 1)
    .createTextFinder(token).matchEntireCell(true).findNext());
}

function ensureHeaders_(sheet) {
  if (sheet.getLastRow() === 0) {
    const headers = [...HEADERS, ...ADDITIONAL_HEADERS];
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight('bold');
    sheet.setFrozenRows(1);
    return ADDITIONAL_HEADERS.map((_, index) => HEADERS.length + index + 1);
  }
  const width = sheet.getLastColumn();
  const [headers] = sheet.getRange(1, 1, 1, width).getValues();
  if (HEADERS.some((header, index) => headers[index] !== header)) {
    throw Error('Kolom tujuan sensus perlu diperiksa oleh pengurus.');
  }
  const missing = ADDITIONAL_HEADERS.filter(header => !headers.includes(header));
  if (missing.length) {
    const requiredWidth = width + missing.length;
    const maxColumns = sheet.getMaxColumns();
    if (requiredWidth > maxColumns) sheet.insertColumnsAfter(maxColumns, requiredWidth - maxColumns);
    sheet.getRange(1, width + 1, 1, missing.length).setValues([missing]).setFontWeight('bold');
    headers.push(...missing);
  }
  return ADDITIONAL_HEADERS.map(header => headers.indexOf(header) + 1);
}

function text_(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function required_(value, limit, label) {
  const cleaned = text_(value);
  if (!cleaned || cleaned.length > limit) throw Error('Periksa kembali ' + label + '.');
  return cleaned;
}

function select_(value, choices, label) {
  const cleaned = text_(value);
  if (!choices.includes(cleaned)) throw Error('Periksa kembali pilihan ' + label + '.');
  return cleaned;
}

function birthInfo_(iso, today) {
  const date = new Date(iso + 'T00:00:00Z');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso) || isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== iso || iso > today) {
    throw Error('Periksa kembali tanggal lahir.');
  }
  const age = Number(today.slice(0, 4)) - Number(iso.slice(0, 4)) - Number(today.slice(5) < iso.slice(5));
  const category = age < 18 ? 'Remaja' : age <= 31 ? 'Pemuda' : 'Lewat batas umur Pemuda';
  return {date: iso, age, category};
}

function safeCell_(value) {
  // Preserve user-provided text as text, including names or addresses that begin like a formula.
  return typeof value === 'string' && /^[=+\-@]/.test(value) ? "'" + value : value;
}

function censusApiPhoto_(form) {
  const encoded = form.fotoBase64;
  const mime = form.fotoMime;
  if (typeof encoded !== 'string' || !encoded || !['image/jpeg', 'image/png', 'image/webp'].includes(mime)) {
    throw Error('Foto wajib diunggah dalam format JPG, PNG, atau WebP.');
  }

  const maxPhotoBytes = 5 * 1024 * 1024;
  const maxBase64Length = Math.ceil(maxPhotoBytes / 3) * 4;
  // A repeated group of four can exhaust the V8 regex stack near the size limit.
  if (encoded.length > maxBase64Length || encoded.length % 4 !== 0
    || !/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)) {
    throw Error('Ukuran atau format foto tidak valid.');
  }
  const bytes = Utilities.base64Decode(encoded);
  if (!bytes.length || bytes.length > maxPhotoBytes) throw Error('Ukuran foto maksimal 5 MB.');
  const filename = text_(form.fotoName).replace(/[\\/:*?"<>|]/g, '_').slice(0, 100) || 'foto';
  return Utilities.newBlob(bytes, mime, filename);
}

function checkPhoto_(blob) {
  if (!blob || typeof blob.getBytes !== 'function') return null;
  const bytes = blob.getBytes();
  if (!bytes.length) return null;
  if (bytes.length > 5 * 1024 * 1024) throw Error('Ukuran foto maksimal 5 MB.');
  const signature = bytes.slice(0, 12).map(byte => byte & 255);
  const check = (...expected) => expected.every((byte, index) => signature[index] === byte);
  if (check(255, 216, 255)) return {blob, extension: 'jpg', mime: 'image/jpeg'};
  if (check(137, 80, 78, 71, 13, 10, 26, 10)) return {blob, extension: 'png', mime: 'image/png'};
  if (check(82, 73, 70, 70) && signature.slice(8).join() === '87,69,66,80') {
    return {blob, extension: 'webp', mime: 'image/webp'};
  }
  throw Error('Foto harus berformat JPG, PNG, atau WebP.');
}

function savePhoto_(photo, token) {
  const properties = PropertiesService.getScriptProperties();
  let folder = properties.getProperty(PHOTO_FOLDER_KEY);
  if (!folder) {
    const created = Drive.Files.create({name: 'Foto Sensus Westroops', mimeType: 'application/vnd.google-apps.folder'});
    folder = created.id;
    properties.setProperty(PHOTO_FOLDER_KEY, folder);
  }
  const name = token + '.' + photo.extension;
  return Drive.Files.create({name, parents: [folder]}, photo.blob.setContentType(photo.mime).setName(name), {fields: 'id'});
}
