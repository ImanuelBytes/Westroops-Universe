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
    label: 'categoryEvent',
    kegiatan: [
      {
        title: 'AWAKEN',
        photo: heroMedia.photo,
        alt: heroMedia.alt,
        description: 'awakenSummary',
        detail: 'awakenDetail',
        memoryIds: ['awaken-1', 'awaken-2', 'awaken-3', 'awaken-4', 'awaken-5'],
        nextEdition: { title: 'AWAKEN 6.0', text: 'awakenSoon' },
      },
      {
        title: 'MISSIO DEI',
        poster: 'misi',
        display: ['Missio', 'Dei'],
        description: 'missioSummary',
        detail: 'missioDetail',
        nextEdition: { title: 'missioNext', text: 'missioSoon' },
      },
      {
        title: 'christmas',
        poster: 'natal',
        display: ['christmasPosterTop', 'christmasPosterBottom'],
        description: 'christmasSummary',
        detail: 'christmasDetail',
        nextEdition: { title: 'christmasNext', text: 'christmasSoon' },
      },
    ],
  },
  {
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
  { id: 'awaken-1', title: 'AWAKEN 1.0', year: '2022', photo: './assets/awaken-1.jpg' },
  { id: 'awaken-2', title: 'AWAKEN 2.0', year: '2023', photo: './assets/awaken-2.jpg', position: '50% 44%' },
  { id: 'awaken-3', title: 'AWAKEN 3.0', year: '2024', photo: './assets/awaken-3.jpg' },
  { id: 'awaken-4', title: 'AWAKEN 4.0', year: '2025', photo: './assets/awaken-4.jpg' },
  {
    id: 'awaken-5', title: 'AWAKEN 5.0', year: '2026', photo: heroMedia.photo, alt: heroMedia.alt,
    video: { title: 'watchVideo', url: 'https://www.youtube.com/watch?v=zJUvkh6JsuE' },
  },
];

const memoriSports = [
  { id: 'gforce-2025', title: 'G-FORCE 2025', year: '2025' },
  { id: 'popg-2025', title: 'POPG Wilayah 2025', year: '2025' },
];

const kategoriMemori = [
  { label: 'Awaken', foto: memori },
  { label: 'Missio Dei', foto: [] },
  { label: 'christmasCategory', foto: [] },
  { label: 'sports', foto: memoriSports },
];

// Komisi Pemuda diambil dari "Roles & Teams", baris 5–9.
const board = [
  {
    komisi: 'youthBoard',
    anggota: [
      { nama: 'Gerungan Maragau', namaLengkap: 'Gerungan Napoleon Markus Maragau', jabatan: 'chair', fokus: 'chairFocus', umur: 27, foto: './assets/board-pemuda/gerungan-maragau.jpg' },
      { nama: 'Erland Wowor', namaLengkap: 'Erland Prescoot Fisher Wowor', jabatan: 'viceChair', fokus: 'viceChairFocus', umur: 28, foto: './assets/board-pemuda/erland-wowor.jpg' },
      { nama: 'Cecilia Montolalu', namaLengkap: 'Cecilia Febrina Montolalu Jehosua', jabatan: 'secretary', fokus: 'secretaryFocus', umur: 23, foto: './assets/board-pemuda/cecilia-montolalu.jpg' },
      { nama: 'Jelita Tampinongkol', namaLengkap: 'Jelita Yulia Maria Tampinongkol', jabatan: 'viceSecretary', fokus: 'secretarySupportFocus', umur: 20, foto: './assets/board-pemuda/jelita-tampinongkol.jpg' },
      { nama: 'Cantika Laurie', namaLengkap: 'Cantika Violita Laurie', jabatan: 'treasurer', fokus: 'treasurerFinanceFocus', umur: 25, foto: './assets/board-pemuda/cantika-laurie.jpg' },
    ],
  },
  {
    komisi: 'teenBoard',
    anggota: [
      { nama: 'Kirsten Gerungan', namaLengkap: 'Kirsten Kimberly Injily Gerungan', jabatan: 'chair', fokus: 'chairFocus', umur: 24, foto: './assets/board-remaja/kirsten-gerungan.jpg' },
      { nama: 'Adriel MacAnders', namaLengkap: 'Adriel MacAnders Pratama Montiley', jabatan: 'viceChair', fokus: 'viceChairFocus', umur: 24, foto: './assets/board-remaja/adriel-macanders.jpg' },
      { nama: 'Inri Tambajong', namaLengkap: 'Inri Pingkan Tambajong', jabatan: 'secretary', fokus: 'secretaryFocus', umur: 23, foto: './assets/board-remaja/inri-tambajong.jpg' },
      { nama: 'Michela Lumingkewas', namaLengkap: 'Michela Tamariska Lumingkewas', jabatan: 'treasurer', fokus: 'secretarySupportFocus', umur: 22, foto: './assets/board-remaja/michela-lumingkewas.jpg' },
    ],
  },
];
