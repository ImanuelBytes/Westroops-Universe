const heroMedia = {
  photo: './assets/awaken-5.jpg',
  alt: 'heroPhoto',
  youtubeId: 'zJUvkh6JsuE',
};

const jadwalIbadah = {
  format: { creative: 'creativeWorship', discussion: 'focusGroup' },
  tanggal: [
    { iso: '2027-01-24', jenis: 'discussion' },
    { iso: '2027-02-14', jenis: 'creative' },
    { iso: '2027-02-28', jenis: 'discussion' },
    { iso: '2027-03-14', jenis: 'creative' },
    { iso: '2027-03-28', jenis: 'discussion' },
  ],
};

const worshipReplay = { youtubeId: 'WxjDj3dbx70', date: '2026-11-22' };
const activitiesWorkbook = 'https://docs.google.com/spreadsheets/d/19Sbw3KdjJfgEHc65MZcOfuIMC4BBZSg5/edit#gid=356965200';

function contentPhotoUrl(value) {
  return typeof value === 'string' ? value : value?.url;
}

const kegiatanKategori = [
  {
    label: 'categoryWorship',
    kegiatan: [
      {
        title: 'congregationWorship',
        poster: 'ibadah',
        display: ['servicePosterTop', 'servicePosterBottom'],
        schedule: 'serviceSchedule',
        description: 'serviceSummary',
        detail: 'serviceDetail',
        calendar: jadwalIbadah,
      },
      {
        title: 'regionalWorship',
        poster: 'wilayah',
        display: ['regionalPosterTop', 'regionalPosterBottom'],
        description: 'regionalWorshipSummary',
        detail: 'comingSoonActivity',
      },
    ],
  },
  {
    label: 'categoryAnnualEvent',
    kegiatan: [
      {
        eventId: 'awaken',
        title: 'AWAKEN',
        photo: heroMedia.photo,
        alt: heroMedia.alt,
        description: 'awakenSummary',
      },
      {
        eventId: 'missio',
        title: 'MISSIO DEI',
        poster: 'misi',
        display: ['Missio', 'Dei'],
        description: 'missioSummary',
      },
      {
        eventId: 'christmas',
        title: 'christmas',
        poster: 'natal',
        display: ['christmasPosterTop', 'christmasPosterBottom'],
        description: 'christmasSummary',
      },
    ],
  },
  {
    id: 'sports',
    label: 'sports',
    kegiatan: [
      { title: 'sportBadminton', poster: 'sport', display: ['sportBadminton'], description: 'comingSoonActivity', detail: 'comingSoonActivity' },
      { title: 'sportTennis', poster: 'sport', display: ['sportTennis'], description: 'comingSoonActivity', detail: 'comingSoonActivity' },
      { title: 'sportPadel', poster: 'sport', display: ['sportPadel'], description: 'comingSoonActivity', detail: 'comingSoonActivity' },
      { title: 'sportBasketball', poster: 'sport', display: ['sportBasketball'], description: 'comingSoonActivity', detail: 'comingSoonActivity' },
      { title: 'sportEsports', poster: 'sport', display: ['sportEsports'], description: 'comingSoonActivity', detail: 'comingSoonActivity' },
    ],
  },
];

const memori = [
  {
    id: 'awaken-1', title: 'AWAKEN 1.0', year: '2022', theme: 'It Shall Come to Pass', photo: './assets/awaken-1.jpg',
    chair: 'Aristide Sondakh', coordinator: 'Andre Lumempow',
    themeSong: 'Pilihanku · GMS Live', themeSongUrl: 'https://youtu.be/eg_bAR3uZks',
  },
  {
    id: 'awaken-2', title: 'AWAKEN 2.0', year: '2023', theme: 'Stay With ME', photo: './assets/awaken-2.jpg', position: '50% 44%',
    chair: 'Cecilia Montolalu', chairPhoto: './assets/board-pemuda/cecilia-montolalu.jpg', coordinator: 'Jovial Lalenoh',
    themeSong: 'Besar di Dalamku · JPCC Worship', themeSongUrl: 'https://youtu.be/0mR0H3047hQ',
  },
  {
    id: 'awaken-3', title: 'AWAKEN 3.0', year: '2024', theme: 'Born to Serve', photo: './assets/awaken-3.jpg',
    chair: 'Justicea Rundubelo', coordinator: 'Pnt. Clief Rampengan',
    themeSong: 'MelayaniMu · GMS Kidz', themeSongUrl: 'https://youtu.be/qhXNldXlgMk',
  },
  {
    id: 'awaken-4', title: 'AWAKEN 4.0', year: '2025', theme: 'Back to the Core', photo: './assets/awaken-4.jpg',
    chair: 'Adriel MacAnders', chairPhoto: './assets/board-remaja/adriel-macanders.jpg', coordinator: 'Kevin Sagiman',
    themeSong: 'TBA',
  },
  {
    id: 'awaken-5', title: 'AWAKEN 5.0', year: '2026', theme: 'Release', photo: heroMedia.photo, alt: heroMedia.alt,
    chair: 'Pnt. Axcellent Walukow', coordinator: 'Kambey Elisabet',
    themeSong: 'Hidupku Takkan Sama · True Worshippers', themeSongUrl: 'https://youtu.be/zJUvkh6JsuE',
  },
];

const memoriSports = [
  { id: 'gforce-2025', title: 'G-FORCE 2025', year: '2025' },
  { id: 'popg-2025', title: 'POPG Wilayah 2025', year: '2025' },
];

function documentationSlots(id, title, count) {
  return Array.from({length: count}, (_, index) => ({
    id: id + '-documentation-' + (index + 1),
    title: title + ' · ' + (index + 1),
  }));
}

const annualEvents = {
  awaken: { title: 'AWAKEN', editions: memori },
  missio: {
    title: 'MISSIO DEI', editions: [
      {
        id: 'missio-2022', title: 'MISSIO DEI', year: '2022', theme: 'Jesus Choose You', scripture: 'Yohanes 15:16',
        dateStart: '2022-08-06', dateEnd: '2022-08-07', venue: 'Panti Asuhan Beriku Hati, Cisauk',
        chair: 'Angelica Kumendong', coordinator: 'Gabriel Mowendu',
        themeSong: 'Cukup Bagiku · GMS Kidz', themeSongUrl: 'https://youtu.be/JlBlOu1i_Jw',
      },
      {
        id: 'missio-2023', title: 'MISSIO DEI', year: '2023', theme: 'G.O.S.P.E.L (God Sent Us to Serve People)', scripture: 'Yohanes 12:26',
        dateStart: '2023-08-18', dateEnd: '2023-08-19', venue: 'Panti Asuhan Beriku Hati, Cisauk',
        chair: 'Cecilia Montolalu', chairPhoto: './assets/board-pemuda/cecilia-montolalu.jpg', coordinator: 'Jerikho Pellae',
        themeSong: "S'perti Kasih-Mu · GMS Kidz", themeSongUrl: 'https://youtu.be/le5y_TKa-Qw',
      },
      {
        id: 'missio-2024', title: 'MISSIO DEI', year: '2024', theme: 'A Heart To Serve',
        dateStart: '2024-08-24', venue: 'Panti Asuhan Yayasan Talenta Kasih, Jakarta Pusat',
        chair: 'Justicea Rundubelo', coordinator: 'Pnt. Clief Rampengan',
        themeSong: "Ku Mau B'ritakan · Army of God", themeSongUrl: 'https://youtu.be/XPobLj6WFWI',
      },
      {
        id: 'missio-2025', title: 'MISSIO DEI', year: '2025', theme: 'From Core to Care', scripture: '1 Yohanes 3:18',
        dateStart: '2025-08-16', venue: 'Panti Asuhan Beriku Hati, Cisauk',
        chair: 'Adriel MacAnders', chairPhoto: './assets/board-remaja/adriel-macanders.jpg', coordinator: 'Kevin Sagiman',
        themeSong: 'TBA',
      },
      {
        id: 'missio-2026', title: 'MISSIO DEI', year: '2026', theme: 'Renew: Empty to Overflow', scripture: 'Filipi 2:5–7',
        dateStart: '2026-08-29', venue: 'Panti Asuhan Kristen Hati Bangsa, Jelambar',
        chair: 'Pnt. Axcellent Walukow', coordinator: 'Kambey Elisabet',
        themeSong: 'PKJ 242 - Seindah Siang di Sinari Terang · YMC GKI', themeSongUrl: 'https://youtu.be/bwdDDbGIrIA',
      },
    ],
  },
  christmas: { title: 'Christmas', editions: [] },
};
const annualFields = {
  theme: 'eventTheme',
  dateStart: 'eventDateStart',
  dateEnd: 'eventDateEnd',
  venue: 'eventVenue',
  explanation: 'eventThemeExplanation',
  scripture: 'eventScripture',
  themeSong: 'eventThemeSong',
  themeSongUrl: 'eventThemeSongUrl',
  pic: 'activityPic',
  chair: 'eventChair',
  coordinator: 'eventCoordinator',
};
const annualPhotoFields = ['pic', 'chair', 'coordinator'];

function defaultArchivePortrait(edition, field, name) {
  return name === edition[field] ? edition[field + 'Photo'] : undefined;
}

function annualFieldKey(id, field) {
  return 'annual' + id[0].toUpperCase() + id.slice(1) + field[0].toUpperCase() + field.slice(1);
}

function annualYears(value) {
  return [...new Set(String(value ?? '').split(',').map(year => year.trim()).filter(year => /^[1-9]\d{3}$/.test(year)))];
}

function annualEditions(id, configuredYears) {
  const event = annualEvents[id];
  const editions = new Map(event.editions.map(edition => [edition.year, edition]));
  for (const year of annualYears(configuredYears)) {
    if (!editions.has(year)) editions.set(year, {id: id + '-' + year, title: event.title, year});
  }
  const dated = [...editions.values()].sort((first, second) => first.year.localeCompare(second.year));
  return [
    {id, title: 'archiveUndated', photos: id === 'awaken' ? [] : documentationSlots(id, event.title, 5)},
    ...dated.map(edition => {
      const title = [edition.title, edition.year].join(' · ');
      const photos = edition.photo ? [{...edition}, ...documentationSlots(edition.id, title, 4)]
        : documentationSlots(edition.id, title, 5);
      return {...edition, photos};
    }),
  ];
}

memoriSports.push(...documentationSlots('sports', 'Sports', 5));

const kategoriMemori = [
  { label: 'Awaken', eventId: 'awaken' },
  { label: 'Missio Dei', eventId: 'missio' },
  { label: 'christmasCategory', eventId: 'christmas' },
  { label: 'sports' },
];

// Komisi Pemuda diambil dari "Roles & Teams", baris 5–9.
const board = [
  {
    komisi: 'youthBoard',
    anggota: [
      { nama: 'Gerungan Maragau', namaLengkap: 'Gerungan Napoleon Markus Maragau', photoKey: 'gerungan-maragau', jabatan: 'chair', fokus: 'chairFocus', umur: 27, foto: './assets/board-pemuda/gerungan-maragau.jpg' },
      { nama: 'Erland Wowor', namaLengkap: 'Erland Prescoot Fisher Wowor', photoKey: 'erland-wowor', jabatan: 'viceChair', fokus: 'viceChairFocus', umur: 28, foto: './assets/board-pemuda/erland-wowor.jpg' },
      { nama: 'Cecilia Montolalu', namaLengkap: 'Cecilia Febrina Montolalu Jehosua', photoKey: 'cecilia-montolalu', jabatan: 'secretary', fokus: 'secretaryFocus', umur: 23, foto: './assets/board-pemuda/cecilia-montolalu.jpg' },
      { nama: 'Jelita Tampinongkol', namaLengkap: 'Jelita Yulia Maria Tampinongkol', photoKey: 'jelita-tampinongkol', jabatan: 'viceSecretary', fokus: 'secretarySupportFocus', umur: 20, foto: './assets/board-pemuda/jelita-tampinongkol.jpg' },
      { nama: 'Cantika Laurie', namaLengkap: 'Cantika Violita Laurie', photoKey: 'cantika-laurie', jabatan: 'treasurer', fokus: 'treasurerFinanceFocus', umur: 25, foto: './assets/board-pemuda/cantika-laurie.jpg' },
    ],
  },
  {
    komisi: 'teenBoard',
    anggota: [
      { nama: 'Kirsten Gerungan', namaLengkap: 'Kirsten Kimberly Injily Gerungan', photoKey: 'kirsten-gerungan', jabatan: 'chair', fokus: 'chairFocus', umur: 24, foto: './assets/board-remaja/kirsten-gerungan.jpg' },
      { nama: 'Adriel MacAnders', namaLengkap: 'Adriel MacAnders Pratama Montiley', photoKey: 'adriel-macanders', jabatan: 'viceChair', fokus: 'viceChairFocus', umur: 24, foto: './assets/board-remaja/adriel-macanders.jpg' },
      { nama: 'Inri Tambajong', namaLengkap: 'Inri Pingkan Tambajong', photoKey: 'inri-tambajong', jabatan: 'secretary', fokus: 'secretaryFocus', umur: 23, foto: './assets/board-remaja/inri-tambajong.jpg' },
      { nama: 'Michela Lumingkewas', namaLengkap: 'Michela Tamariska Lumingkewas', photoKey: 'michela-lumingkewas', jabatan: 'treasurer', fokus: 'secretarySupportFocus', umur: 22, foto: './assets/board-remaja/michela-lumingkewas.jpg' },
    ],
  },
];
