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

  async function call(action, payload = {}) {
    const response = await fetch(API, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, sessionToken: state.sessionToken, ...payload }),
    });
    if (!response.ok) throw Error('Layanan tidak tersedia.');
    const result = await response.json();
    if (!result.ok) throw Error(result.error || 'Terjadi kesalahan.');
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
      keys: ['activityControls', 'previousActivity', 'nextActivity', 'details', 'activityDetails', 'closeActivity', 'activityCategories', 'categoryWorship', 'categoryEvent', 'service', 'servicePosterTop', 'servicePosterBottom', 'serviceSchedule', 'serviceTime', 'serviceSummary', 'serviceDetail', 'calendar', 'creativeWorship', 'focusGroup', 'latestReplay', 'openReplay', 'previousMonth', 'nextMonth', 'congregationWorship', 'regionalWorship', 'regionalPosterTop', 'regionalPosterBottom', 'regionalWorshipSummary', 'awakenSummary', 'awakenDetail', 'awakenSoon', 'missioSummary', 'missioDetail', 'missioNext', 'missioSoon', 'christmas', 'christmasPosterTop', 'christmasPosterBottom', 'christmasSummary', 'christmasDetail', 'christmasNext', 'christmasSoon', 'comingSoonActivity', 'sportBadminton', 'sportTennis', 'sportPadel', 'sportBasketball', 'sportEsports', 'history', 'noHistory', 'previousEdition', 'nextEdition'],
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
    for (const item of memori) {
      if (!item.photo) continue;
      slots.push({ key: 'memori.' + item.id, label: item.title, fallback: item.photo, section: 'memori' });
    }
    return slots;
  }

  function currentPhotoUrl(slot) {
    if (Object.hasOwn(state.dirtyPhotos, slot.key)) return state.dirtyPhotos[slot.key];
    if (Object.hasOwn(state.content.photos, slot.key)) return state.content.photos[slot.key];
    return slot.fallback;
  }

  function buildPhotoTile(slot) {
    const tile = document.createElement('div');
    tile.className = 'photo-tile';
    if (Object.hasOwn(state.dirtyPhotos, slot.key)) tile.classList.add('is-dirty');
    const img = document.createElement('img');
    img.src = currentPhotoUrl(slot);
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
    contentStatus.textContent = 'Mengunggah foto…';
    try {
      const base64 = await fileToBase64(file);
      const result = await call('adminUploadPhoto', { base64, mime: file.type, filename: file.name, slotKey: slot.key });
      state.dirtyPhotos[slot.key] = result.url;
      img.src = result.url;
      tile.classList.add('is-dirty');
      contentStatus.textContent = 'Foto siap — klik "Simpan Perubahan" untuk menerapkan.';
    } catch (error) {
      contentStatus.textContent = error.message;
      contentStatus.classList.add('is-error');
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

  function renderContent(filter = '') {
    contentSectionsBox.replaceChildren();
    const term = filter.trim().toLowerCase();
    const slots = photoSlots();
    const assignedKeys = new Set(CONTENT_SECTIONS.flatMap(section => section.keys));
    const leftoverKeys = Object.keys(strings).filter(key => !assignedKeys.has(key)).sort();
    const sections = [...CONTENT_SECTIONS, { id: 'lainnya', label: 'Lainnya', keys: leftoverKeys }];

    for (const section of sections) {
      const sectionSlots = term ? slots.filter(slot => slot.section === section.id && slot.label.toLowerCase().includes(term)) : slots.filter(slot => slot.section === section.id);
      const sectionKeys = section.keys.filter(key => {
        if (!term) return true;
        const values = currentStringValue(key);
        return (key + ' ' + values.join(' ')).toLowerCase().includes(term);
      });
      if (!sectionSlots.length && !sectionKeys.length) continue;

      const details = document.createElement('details');
      details.className = 'content-section';
      details.open = true;
      const summary = document.createElement('summary');
      summary.textContent = section.label;
      details.append(summary);

      if (sectionSlots.length) {
        const heading = document.createElement('p');
        heading.className = 'subgroup-title';
        heading.textContent = 'Foto';
        const grid = document.createElement('div');
        grid.className = 'photo-grid';
        for (const slot of sectionSlots) grid.append(buildPhotoTile(slot));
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
