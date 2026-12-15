(function () {
  const API = '/api/content';
  const state = {
    sessionToken: sessionStorage.getItem('admin-session') || '',
    username: sessionStorage.getItem('admin-username') || '',
    role: sessionStorage.getItem('admin-role') || '',
    content: { strings: {}, photos: {} },
    dirtyStrings: {},
    dirtyPhotos: {},
    formConfig: { interests: [], whatsappLink: '', extraQuestions: [] },
  };

  function slugify(value) {
    return String(value).toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
  }

  function t_(key) {
    const row = Object.hasOwn(strings, key) ? strings[key] : [];
    return row[0] || key;
  }

  const ERROR_MESSAGES = {
    payload_too_large: 'Berkas terlalu besar untuk diunggah (maks. 20 MB).',
    session_required: 'Sesi admin telah berakhir. Silakan login kembali.',
    invalid_action: 'Aksi tidak dikenali oleh server.',
    invalid_request: 'Permintaan tidak valid.',
    service_unavailable: 'Layanan sedang tidak tersedia. Coba lagi sebentar lagi.',
  };

  const MAX_PHOTO_BYTES = 20 * 1024 * 1024;

  let toastEl = null;
  function showErrorToast(text) {
    if (!toastEl) {
      toastEl = document.createElement('div');
      toastEl.className = 'admin-toast';
      toastEl.innerHTML = '<div><strong>Error</strong><p></p></div><button type="button" aria-label="Tutup">✕</button>';
      toastEl.querySelector('button').addEventListener('click', () => toastEl.classList.remove('is-open'));
      document.body.append(toastEl);
    }
    toastEl.querySelector('p').textContent = text;
    toastEl.classList.add('is-open');
  }

  async function call(action, payload = {}) {
    const response = await fetch(API, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, sessionToken: state.sessionToken, ...payload }),
    });
    // The server always answers with JSON, success or not — read it before
    // deciding, so a non-2xx response (e.g. 413 for a too-large photo) still
    // surfaces a specific reason instead of a generic "service unavailable".
    const result = await response.json().catch(() => null);
    if (!response.ok) {
      const code = result?.error;
      throw Error(ERROR_MESSAGES[code] || code || ('Layanan tidak tersedia (HTTP ' + response.status + ').'));
    }
    if (!result || !result.ok) throw Error(ERROR_MESSAGES[result?.error] || result?.error || 'Terjadi kesalahan.');
    return result;
  }

  const loginScreen = document.querySelector('#login-screen');
  const appScreen = document.querySelector('#app-screen');
  const loginForm = document.querySelector('#login-form');
  const loginError = document.querySelector('#login-error');

  function applySession(token, username, role) {
    state.sessionToken = token;
    state.username = username;
    state.role = role;
    sessionStorage.setItem('admin-session', token);
    sessionStorage.setItem('admin-username', username);
    sessionStorage.setItem('admin-role', role);
  }

  function clearSession() {
    state.sessionToken = '';
    sessionStorage.removeItem('admin-session');
    sessionStorage.removeItem('admin-username');
    sessionStorage.removeItem('admin-role');
  }

  loginForm.addEventListener('submit', async event => {
    event.preventDefault();
    loginError.hidden = true;
    const data = new FormData(loginForm);
    try {
      const result = await call('adminLogin', { username: data.get('username'), password: data.get('password') });
      applySession(result.sessionToken, result.username, result.role);
      await boot();
    } catch (error) {
      loginError.textContent = error.message;
      loginError.hidden = false;
    }
  });

  document.querySelector('#logout-button').addEventListener('click', async () => {
    try { await call('adminLogout'); } catch { /* session may already be gone */ }
    clearSession();
    location.reload();
  });

  for (const item of document.querySelectorAll('.nav-item')) {
    item.addEventListener('click', () => {
      for (const other of document.querySelectorAll('.nav-item')) other.classList.toggle('is-active', other === item);
      for (const panel of document.querySelectorAll('.admin-panel')) panel.classList.toggle('is-active', panel.dataset.panel === item.dataset.panel);
    });
  }

  // ---------- Content panel ----------
  // Grouped to mirror the public site's own menu & sections (#beranda, #kegiatan, #tentang, #memori),
  // so editors find a string where they'd see it on the page instead of hunting a flat list.
  const CONTENT_SECTIONS = [
    {
      id: 'nav', label: 'Navigasi & Footer',
      keys: ['skip', 'language', 'brandHome', 'mainNav', 'footerNav', 'home', 'activities', 'about', 'memories', 'openMenu', 'closeMenu', 'socialTitle', 'socialNav', 'newcomer', 'censusTitle', 'closeCensus'],
    },
    {
      id: 'hero', label: 'Beranda (Hero)',
      keys: ['welcome', 'community', 'siteDescription', 'annualTheme', 'mute', 'unmute', 'heroVideo', 'heroPhoto'],
    },
    {
      id: 'kegiatan', label: 'Kegiatan',
      keys: ['details', 'activityDetails', 'closeActivity', 'categoryWorship', 'categoryAnnualEvent', 'upcomingActivities', 'upcomingLoading', 'upcomingEmpty', 'upcomingUnavailable', 'service', 'servicePosterTop', 'servicePosterBottom', 'serviceSchedule', 'serviceTime', 'serviceSummary', 'serviceDetail', 'calendar', 'creativeWorship', 'focusGroup', 'latestReplay', 'openReplay', 'previousMonth', 'nextMonth', 'congregationWorship', 'regionalWorship', 'regionalPosterTop', 'regionalPosterBottom', 'regionalWorshipSummary', 'awakenSummary', 'awakenDetail', 'awakenSoon', 'missioSummary', 'missioDetail', 'missioNext', 'missioSoon', 'christmas', 'christmasPosterTop', 'christmasPosterBottom', 'christmasSummary', 'christmasDetail', 'christmasNext', 'christmasSoon', 'comingSoonActivity', 'sportBadminton', 'sportTennis', 'sportPadel', 'sportBasketball', 'sportEsports', 'history', 'noHistory', 'previousEdition', 'nextEdition'],
    },
    {
      id: 'tentang', label: 'Tentang Kami (Pengurus)',
      keys: ['aboutLead', 'aboutCopy', 'youthBoard', 'teenBoard', 'chair', 'viceChair', 'secretary', 'viceSecretary', 'treasurer', 'chairFocus', 'viceChairFocus', 'secretaryFocus', 'secretarySupportFocus', 'treasurerFinanceFocus', 'openProfile', 'closeProfile', 'age', 'ageValue', 'ageMissing', 'focus', 'profilePhoto', 'directoryLoading', 'directoryEmpty', 'directoryUnavailable', 'otherInterest', 'youthMembers', 'teenMembers', 'overYouthAge', 'domicile', 'churchOrigin', 'interests', 'music', 'singing', 'sports', 'media', 'creativeArts', 'outreach'],
    },
    {
      id: 'memori', label: 'Memori (Galeri)',
      keys: ['memoryTitle', 'memoryCategories', 'gallery', 'christmasCategory', 'noPhotos', 'editionPhoto', 'openPhoto', 'closePhoto', 'previousPhoto', 'nextPhoto', 'watchVideo'],
    },
  ];

  const contentSectionsBox = document.querySelector('#content-sections');
  const contentSearch = document.querySelector('#content-search');
  const contentStatus = document.querySelector('#content-status');
  const LANG_LABELS = ['ID', 'EN', 'ZH', 'ES', 'JA', 'IT'];

  function photoSlots() {
    const slots = [{ key: 'hero.photo', label: 'Foto hero (beranda)', fallback: heroMedia.photo, section: 'hero' }];
    for (const group of board) {
      for (const member of group.anggota) {
        slots.push({ key: 'member.' + slugify(member.nama), label: member.nama + ' (' + t_(group.komisi) + ')', fallback: member.foto, section: 'tentang' });
      }
    }
    for (const [index, item] of memoriSports.entries()) {
      slots.push({ key: 'memori.' + item.id, label: 'Dokumentasi Sports ' + (index + 1) + ' · ' + item.title, section: 'sports' });
    }
    return slots;
  }

  function currentPhotoUrl(slot) {
    if (Object.hasOwn(state.dirtyPhotos, slot.key)) return state.dirtyPhotos[slot.key];
    if (Object.hasOwn(state.content.photos, slot.key)) return contentPhotoUrl(state.content.photos[slot.key]);
    return slot.fallback;
  }

  function buildPhotoTile(slot) {
    const tile = document.createElement('div');
    tile.className = 'photo-tile';
    if (Object.hasOwn(state.dirtyPhotos, slot.key)) tile.classList.add('is-dirty');
    const img = document.createElement('img');
    const url = currentPhotoUrl(slot);
    if (url) img.src = url;
    img.hidden = !url;
    img.alt = slot.label;
    img.loading = 'lazy';
    const label = document.createElement('p');
    label.className = 'photo-label';
    label.textContent = slot.label;
    const actions = document.createElement('div');
    actions.className = 'photo-actions';
    const uploadLabel = document.createElement('label');
    uploadLabel.innerHTML = '<svg aria-hidden="true"><use href="#icon-upload"/></svg>Ganti';
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/jpeg,image/png,image/webp';
    input.addEventListener('change', () => handlePhotoUpload(slot, input, tile, img));
    uploadLabel.append(input);
    actions.append(uploadLabel);
    tile.append(img, label, actions);
    return tile;
  }

  function fileToBase64(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result).split(',')[1]);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  async function handlePhotoUpload(slot, input, tile, img) {
    const file = input.files && input.files[0];
    if (!file) return;
    contentStatus.classList.remove('is-error');
    if (file.size > MAX_PHOTO_BYTES) {
      const message = 'Ukuran foto "' + slot.label + '" maksimal 20 MB.';
      contentStatus.textContent = message;
      contentStatus.classList.add('is-error');
      showErrorToast(message);
      input.value = '';
      return;
    }
    contentStatus.textContent = 'Mengunggah foto…';
    try {
      const base64 = await fileToBase64(file);
      const result = await call('adminUploadPhoto', { base64, mime: file.type, filename: file.name, slotKey: slot.key });
      state.dirtyPhotos[slot.key] = result.url;
      img.src = result.url;
      img.hidden = false;
      tile.classList.add('is-dirty');
      slot.onChange?.();
      contentStatus.textContent = 'Foto siap — klik "Simpan Perubahan" untuk menerapkan.';
    } catch (error) {
      contentStatus.textContent = error.message;
      contentStatus.classList.add('is-error');
      showErrorToast(error.message);
    }
  }

  function currentStringValue(key) {
    if (Object.hasOwn(state.dirtyStrings, key)) return state.dirtyStrings[key];
    if (Object.hasOwn(state.content.strings, key)) return state.content.strings[key];
    return strings[key] || ['', '', '', '', '', ''];
  }

  function buildStringRow(key) {
    const values = currentStringValue(key);
    const row = document.createElement('details');
    row.className = 'string-row';
    if (Object.hasOwn(state.dirtyStrings, key)) row.classList.add('is-dirty');
    const summary = document.createElement('summary');
    const keySpan = document.createElement('span');
    keySpan.className = 'key';
    keySpan.textContent = key;
    const preview = document.createElement('span');
    preview.className = 'preview';
    preview.textContent = values[0] || '';
    summary.append(keySpan, preview);
    const langGrid = document.createElement('div');
    langGrid.className = 'lang-grid';
    LANG_LABELS.forEach((label, index) => {
      const langRow = document.createElement('div');
      langRow.className = 'lang-row';
      const tag = document.createElement('span');
      tag.textContent = label;
      const textarea = document.createElement('textarea');
      textarea.value = values[index] || '';
      textarea.addEventListener('input', () => {
        const next = currentStringValue(key).slice();
        next[index] = textarea.value;
        state.dirtyStrings[key] = next;
        row.classList.add('is-dirty');
        preview.textContent = next[0] || '';
      });
      langRow.append(tag, textarea);
      langGrid.append(langRow);
    });
    row.append(summary, langGrid);
    return row;
  }

  function renderAnnualEdition(edition, expanded) {
    const panel = document.createElement('details');
    panel.className = 'admin-archive-edition';
    panel.open = expanded;
    const summary = document.createElement('summary');
    summary.textContent = [t_(edition.title), edition.year].filter(Boolean).join(' · ');
    panel.append(summary);
    const warning = document.createElement('p');
    warning.className = 'archive-admin-warning';
    warning.setAttribute('role', 'status');
    panel.append(warning);
    const fields = document.createElement('div');
    fields.className = 'form-block annual-editor';
    const inputs = new Map();
    for (const [field, keyLabel] of Object.entries(annualFields)) {
      const key = annualFieldKey(edition.id, field);
      const label = document.createElement('label');
      label.textContent = t_(keyLabel);
      const input = document.createElement(field === 'explanation' ? 'textarea' : 'input');
      if (field === 'themeSongUrl') input.type = 'url';
      if (field === 'dateStart' || field === 'dateEnd') input.type = 'date';
      input.value = state.dirtyStrings[key]?.[0] ?? state.content.strings[key]?.[0] ?? edition[field] ?? '';
      inputs.set(field, input);
      input.addEventListener('input', () => {
        state.dirtyStrings[key] = Object.values(languages).map(() => input.value);
        updateWarning();
      });
      label.append(input);
      fields.append(label);
    }
    panel.append(fields);
    const slots = [
      ...annualPhotoFields.map(role => {
        const key = annualFieldKey(edition.id, role);
        const name = inputs.get(role).value.trim();
        return {key, label: 'Foto ' + t_(annualFields[role]), fallback: defaultArchivePortrait(edition, role, name), onChange: updateWarning};
      }),
      ...edition.photos.map((photo, index) => ({
        key: 'memori.' + photo.id, label: 'Dokumentasi ' + (index + 1), fallback: photo.photo, onChange: updateWarning,
      })),
    ];
    function updateWarning() {
      const missing = ['theme', 'dateStart', 'venue', 'explanation', 'scripture', 'chair', 'coordinator']
        .filter(field => !inputs.get(field).value.trim()).map(field => t_(annualFields[field]));
      const song = inputs.get('themeSong').value.trim();
      if (!song || /^tba$/i.test(song)) missing.push(t_('eventThemeSong'));
      else if (!/^https:\/\/\S+$/i.test(inputs.get('themeSongUrl').value.trim())) missing.push(t_('eventThemeSongUrl'));
      for (const role of ['chair', 'coordinator']) {
        const name = inputs.get(role).value.trim();
        const slot = slots.find(photo => photo.key === annualFieldKey(edition.id, role));
        if (name && !currentPhotoUrl({...slot, fallback: defaultArchivePortrait(edition, role, name)})) missing.push(slot.label);
      }
      if (edition.photos.length && !slots.slice(annualPhotoFields.length).some(currentPhotoUrl)) missing.push('Foto dokumentasi');
      const from = inputs.get('dateStart').value;
      const to = inputs.get('dateEnd').value;
      const invalidRange = from && to && to < from;
      inputs.get('dateEnd').setAttribute('aria-invalid', String(Boolean(invalidRange)));
      warning.textContent = [
        missing.length ? 'Lengkapi ' + missing.join(', ') + '.' : '',
        invalidRange ? 'Tanggal selesai harus sama dengan atau setelah tanggal mulai.' : '',
      ].filter(Boolean).join(' ');
      warning.hidden = !warning.textContent;
    }
    updateWarning();
    const heading = document.createElement('p');
    heading.className = 'subgroup-title';
    heading.textContent = 'Foto';
    const grid = document.createElement('div');
    grid.className = 'photo-grid';
    grid.append(...slots.map(buildPhotoTile));
    panel.append(heading, grid);
    return panel;
  }

  function configuredAnnualYears(id) {
    const key = annualFieldKey(id, 'years');
    return state.dirtyStrings[key]?.[0] ?? state.content.strings[key]?.[0];
  }

  function renderAnnualEditor(id) {
    const yearsKey = annualFieldKey(id, 'years');
    const editor = document.createElement('div');
    const add = document.createElement('form');
    add.className = 'form-block inline archive-year-form';
    const label = document.createElement('label');
    label.textContent = 'Tahun edisi';
    const input = document.createElement('input');
    input.inputMode = 'numeric';
    input.pattern = '[1-9][0-9]{3}';
    input.required = true;
    label.append(input);
    const button = document.createElement('button');
    button.className = 'ghost';
    button.textContent = 'Tambah edisi';
    add.append(label, button);
    const list = document.createElement('div');
    const render = highlightedYear => {
      const editions = annualEditions(id, configuredAnnualYears(id));
      list.replaceChildren(...editions.slice().reverse().map(edition =>
        renderAnnualEdition(edition, Boolean(edition.year && edition.year === (highlightedYear || editions.at(-1).year)))));
    };
    add.addEventListener('submit', event => {
      event.preventDefault();
      const year = input.value;
      if (annualEditions(id, configuredAnnualYears(id)).some(edition => edition.year === year)) {
        input.setCustomValidity('Edisi untuk tahun ini sudah ada.');
        input.reportValidity();
        return;
      }
      state.dirtyStrings[yearsKey] = [[...annualYears(configuredAnnualYears(id)), year].sort().join(',')];
      input.value = '';
      render(year);
      contentStatus.textContent = 'Edisi siap diisi. Klik “Simpan Perubahan” untuk menerapkan.';
    });
    input.addEventListener('input', () => input.setCustomValidity(''));
    editor.append(add, list);
    render();
    return editor;
  }

  let scheduleMessage = 'Memuat jadwal…';
  let scheduleRows = [];

  function renderScheduleEditor() {
    const panel = document.createElement('div');
    panel.className = 'form-block';
    const link = document.createElement('a');
    link.href = activitiesWorkbook;
    link.target = '_blank';
    link.rel = 'noopener';
    link.textContent = 'Tambah atau ubah jadwal di Living Document';
    panel.append(link);
    const list = document.createElement('ul');
    for (const row of scheduleRows) {
      const item = document.createElement('li');
      item.textContent = [row.date, row.title, row.category, row.description, row.pic && 'PIC ' + row.pic,
        row.khadim && 'Khadim ' + row.khadim].filter(Boolean).join(' · ');
      list.append(item);
    }
    const status = document.createElement('p');
    status.textContent = scheduleMessage;
    panel.append(status, list);
    return panel;
  }

  async function loadSchedule() {
    try {
      const response = await fetch('/api/activities');
      if (!response.ok) throw Error();
      const result = await response.json();
      if (!Array.isArray(result.activities)) throw Error();
      scheduleRows = result.activities;
      scheduleMessage = scheduleRows.length ? '' : 'Belum ada event terjadwal.';
    } catch {
      scheduleMessage = 'Jadwal dari tab Activities belum dapat dimuat.';
    }
    const panel = document.querySelector('#schedule-admin');
    if (panel) panel.replaceChildren(renderScheduleEditor());
  }

  function renderContent(filter = '') {
    contentSectionsBox.replaceChildren();
    const term = filter.trim().toLowerCase();
    const slots = photoSlots();
    const assignedKeys = new Set(CONTENT_SECTIONS.flatMap(section => section.keys));
    const leftoverKeys = Object.keys(strings).filter(key => !assignedKeys.has(key)).sort();
    const activityEditors = [
      {id: 'schedule', label: 'Kegiatan · Event Terdekat', keys: []},
      ...Object.entries(annualEvents).map(([id, event]) => ({id, label: 'Kegiatan · ' + event.title, keys: []})),
      {id: 'sports', label: 'Kegiatan · Sports', keys: []},
    ];
    const sections = [...CONTENT_SECTIONS, ...activityEditors, { id: 'lainnya', label: 'Lainnya', keys: leftoverKeys }];

    for (const section of sections) {
      const sectionSlots = term ? slots.filter(slot => slot.section === section.id && slot.label.toLowerCase().includes(term)) : slots.filter(slot => slot.section === section.id);
      const sectionKeys = section.keys.filter(key => {
        if (!term) return true;
        const values = currentStringValue(key);
        return (key + ' ' + values.join(' ')).toLowerCase().includes(term);
      });
      const matches = !term || section.label.toLowerCase().includes(term);
      const isAnnual = Object.hasOwn(annualEvents, section.id);
      const matchesEdition = isAnnual && annualEditions(section.id, configuredAnnualYears(section.id))
        .some(edition => [edition.year, edition.theme, ...Object.keys(annualFields).map(field => {
          const key = annualFieldKey(edition.id, field);
          return state.dirtyStrings[key]?.[0] ?? state.content.strings[key]?.[0];
        })].some(value => String(value ?? '').toLowerCase().includes(term)));
      if (!sectionSlots.length && !sectionKeys.length && !matchesEdition && !(matches && (isAnnual || section.id === 'schedule'))) continue;

      const details = document.createElement('details');
      details.className = 'content-section';
      details.open = true;
      const summary = document.createElement('summary');
      summary.textContent = section.label;
      details.append(summary);

      if (isAnnual) details.append(renderAnnualEditor(section.id));
      if (section.id === 'schedule') {
        const schedule = document.createElement('div');
        schedule.id = 'schedule-admin';
        schedule.append(renderScheduleEditor());
        details.append(schedule);
      }
      const visibleSlots = matches ? slots.filter(slot => slot.section === section.id) : sectionSlots;
      if (visibleSlots.length) {
        const heading = document.createElement('p');
        heading.className = 'subgroup-title';
        heading.textContent = 'Foto';
        const grid = document.createElement('div');
        grid.className = 'photo-grid';
        for (const slot of visibleSlots) grid.append(buildPhotoTile(slot));
        details.append(heading, grid);
      }
      if (sectionKeys.length) {
        const heading = document.createElement('p');
        heading.className = 'subgroup-title';
        heading.textContent = 'Teks';
        const list = document.createElement('div');
        list.className = 'string-list';
        for (const key of sectionKeys) list.append(buildStringRow(key));
        details.append(heading, list);
      }
      contentSectionsBox.append(details);
    }
  }

  contentSearch.addEventListener('input', () => renderContent(contentSearch.value));

  document.querySelector('#content-save').addEventListener('click', async () => {
    const items = [];
    for (const [key, value] of Object.entries(state.dirtyStrings)) items.push({ key, type: 'string', value });
    for (const [key, value] of Object.entries(state.dirtyPhotos)) items.push({ key, type: 'photo', value: { url: value } });
    if (!items.length) { contentStatus.textContent = 'Tidak ada perubahan.'; contentStatus.classList.remove('is-error'); return; }
    contentStatus.classList.remove('is-error');
    contentStatus.textContent = 'Menyimpan…';
    try {
      await call('adminSaveContent', { items });
      for (const item of items) {
        if (item.type === 'photo') state.content.photos[item.key] = item.value.url;
        else state.content.strings[item.key] = item.value;
      }
      state.dirtyStrings = {};
      state.dirtyPhotos = {};
      renderContent(contentSearch.value);
      contentStatus.textContent = 'Tersimpan — perubahan langsung berlaku di situs.';
    } catch (error) {
      contentStatus.textContent = error.message;
      contentStatus.classList.add('is-error');
      showErrorToast(error.message);
    }
  });

  // ---------- Form panel ----------
  const whatsappInput = document.querySelector('#form-whatsapp');
  const interestList = document.querySelector('#interest-list');
  const extraList = document.querySelector('#extra-question-list');
  const formStatus = document.querySelector('#form-status');

  function renderInterests() {
    interestList.replaceChildren();
    state.formConfig.interests.forEach((value, index) => {
      const tag = document.createElement('span');
      tag.className = 'tag';
      const input = document.createElement('input');
      input.value = value;
      input.addEventListener('input', () => { state.formConfig.interests[index] = input.value; });
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.textContent = '✕';
      remove.addEventListener('click', () => { state.formConfig.interests.splice(index, 1); renderInterests(); });
      tag.append(input, remove);
      interestList.append(tag);
    });
  }

  document.querySelector('#interest-add').addEventListener('click', () => {
    state.formConfig.interests.push('Baru');
    renderInterests();
  });

  function renderExtraQuestions() {
    extraList.replaceChildren();
    state.formConfig.extraQuestions.forEach((question, index) => {
      const card = document.createElement('div');
      card.className = 'question-card';

      const row1 = document.createElement('div');
      row1.className = 'row';

      const keyInput = document.createElement('input');
      keyInput.type = 'text';
      keyInput.placeholder = 'key (mis. hobi_lain)';
      keyInput.value = question.key || '';
      keyInput.addEventListener('input', () => { question.key = keyInput.value; });

      const labelInput = document.createElement('input');
      labelInput.type = 'text';
      labelInput.placeholder = 'Label pertanyaan';
      labelInput.value = question.label || '';
      labelInput.style.flex = '1';
      labelInput.addEventListener('input', () => { question.label = labelInput.value; });

      const typeSelect = document.createElement('select');
      for (const type of ['text', 'textarea', 'select', 'choice']) {
        const option = document.createElement('option');
        option.value = type;
        option.textContent = type;
        if (question.type === type) option.selected = true;
        typeSelect.append(option);
      }

      const removeButton = document.createElement('button');
      removeButton.type = 'button';
      removeButton.className = 'remove';
      removeButton.innerHTML = '<svg aria-hidden="true"><use href="#icon-trash"/></svg>Hapus';
      removeButton.addEventListener('click', () => { state.formConfig.extraQuestions.splice(index, 1); renderExtraQuestions(); });

      row1.append(keyInput, labelInput, typeSelect, removeButton);

      const optionsInput = document.createElement('input');
      optionsInput.type = 'text';
      optionsInput.placeholder = 'Pilihan, pisahkan koma (untuk select/choice)';
      optionsInput.value = (question.options || []).join(', ');
      optionsInput.hidden = !['select', 'choice'].includes(question.type);
      optionsInput.addEventListener('input', () => {
        question.options = optionsInput.value.split(',').map(value => value.trim()).filter(Boolean);
      });
      typeSelect.addEventListener('change', () => {
        question.type = typeSelect.value;
        optionsInput.hidden = !['select', 'choice'].includes(question.type);
      });

      const requiredLabel = document.createElement('label');
      requiredLabel.className = 'checkbox';
      const requiredBox = document.createElement('input');
      requiredBox.type = 'checkbox';
      requiredBox.checked = Boolean(question.required);
      requiredBox.addEventListener('change', () => { question.required = requiredBox.checked; });
      requiredLabel.append(requiredBox, document.createTextNode('Wajib diisi'));

      card.append(row1, optionsInput, requiredLabel);
      extraList.append(card);
    });
  }

  document.querySelector('#extra-add').addEventListener('click', () => {
    state.formConfig.extraQuestions.push({ key: '', label: '', type: 'text', options: [], required: false });
    renderExtraQuestions();
  });

  document.querySelector('#form-save').addEventListener('click', async () => {
    formStatus.classList.remove('is-error');
    formStatus.textContent = 'Menyimpan…';
    try {
      state.formConfig.whatsappLink = whatsappInput.value.trim();
      await call('adminSaveFormConfig', { config: state.formConfig });
      formStatus.textContent = 'Tersimpan — form sensus langsung memakai pengaturan ini.';
    } catch (error) {
      formStatus.textContent = error.message;
      formStatus.classList.add('is-error');
      showErrorToast(error.message);
    }
  });

  // ---------- Users panel ----------
  const userTableBody = document.querySelector('#user-table tbody');
  const userAddForm = document.querySelector('#user-add-form');
  const userError = document.querySelector('#user-error');

  async function loadUsers() {
    try {
      const result = await call('adminListUsers');
      userTableBody.replaceChildren();
      for (const user of result.users) {
        const tr = document.createElement('tr');
        const nameTd = document.createElement('td');
        nameTd.textContent = user.username;
        const roleTd = document.createElement('td');
        roleTd.textContent = user.role;
        const createdTd = document.createElement('td');
        createdTd.textContent = user.createdAt;
        const actionTd = document.createElement('td');
        const removeButton = document.createElement('button');
        removeButton.className = 'remove';
        removeButton.innerHTML = '<svg aria-hidden="true"><use href="#icon-trash"/></svg>Hapus';
        removeButton.disabled = user.username.toLowerCase() === state.username.toLowerCase();
        removeButton.addEventListener('click', async () => {
          if (!confirm('Hapus pengguna ' + user.username + '?')) return;
          try { await call('adminDeleteUser', { username: user.username }); loadUsers(); }
          catch (error) { alert(error.message); }
        });
        actionTd.append(removeButton);
        tr.append(nameTd, roleTd, createdTd, actionTd);
        userTableBody.append(tr);
      }
    } catch (error) {
      userError.textContent = error.message;
      userError.hidden = false;
    }
  }

  userAddForm.addEventListener('submit', async event => {
    event.preventDefault();
    userError.hidden = true;
    const data = new FormData(userAddForm);
    try {
      await call('adminAddUser', { username: data.get('username'), password: data.get('password'), role: data.get('role') });
      userAddForm.reset();
      loadUsers();
    } catch (error) {
      userError.textContent = error.message;
      userError.hidden = false;
    }
  });

  // ---------- Audit panel ----------
  const auditTableBody = document.querySelector('#audit-table tbody');

  async function loadAudit() {
    try {
      const result = await call('adminAuditLog', { limit: 200 });
      auditTableBody.replaceChildren();
      for (const entry of result.entries) {
        const tr = document.createElement('tr');
        for (const value of [entry.timestamp, entry.type, entry.actor, entry.detail]) {
          const td = document.createElement('td');
          td.textContent = value;
          tr.append(td);
        }
        auditTableBody.append(tr);
      }
    } catch (error) {
      auditTableBody.replaceChildren();
      const tr = document.createElement('tr');
      const td = document.createElement('td');
      td.colSpan = 4;
      td.textContent = error.message;
      tr.append(td);
      auditTableBody.append(tr);
    }
  }

  document.querySelector('#audit-refresh').addEventListener('click', loadAudit);

  // ---------- Boot ----------
  async function boot() {
    document.querySelector('#session-user').textContent = state.username;
    document.querySelector('#session-role').textContent = state.role;
    if (state.role !== 'admin') document.querySelector('#nav-users').hidden = true;
    loginScreen.hidden = true;
    appScreen.hidden = false;

    try {
      const contentResult = await call('getContent');
      state.content = { strings: contentResult.strings || {}, photos: contentResult.photos || {} };
    } catch (error) {
      contentStatus.textContent = error.message;
      contentStatus.classList.add('is-error');
    }
    renderContent();
    loadSchedule();

    try {
      const formResult = await call('getFormConfig');
      state.formConfig = {
        interests: formResult.interests || [],
        whatsappLink: formResult.whatsappLink || '',
        extraQuestions: formResult.extraQuestions || [],
      };
    } catch (error) {
      formStatus.textContent = error.message;
      formStatus.classList.add('is-error');
    }
    whatsappInput.value = state.formConfig.whatsappLink;
    renderInterests();
    renderExtraQuestions();

    if (state.role === 'admin') loadUsers();
    loadAudit();
  }

  if (state.sessionToken) {
    boot().catch(() => {
      clearSession();
      loginScreen.hidden = false;
      appScreen.hidden = true;
    });
  }
})();
