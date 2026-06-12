const ICON_STROKE = '#ff0000';
const ICON_BASE_ATTRS = 'fill="none" stroke="#ff0000" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"';

async function syncPanelTheme() {
  const { youtubeTheme } = await chrome.storage.local.get(['youtubeTheme']);
  document.body.classList.toggle('light-theme', youtubeTheme === 'light');
}

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName === 'local' && changes.youtubeTheme) {
    document.body.classList.toggle('light-theme', changes.youtubeTheme.newValue === 'light');
  }
  if (areaName === 'local' && changes.channelData) {
    updateChannelLogo(changes.channelData.newValue);
  }
  if (areaName === 'local' && changes.panelLinks) {
    panelLinks = Array.isArray(changes.panelLinks.newValue) ? changes.panelLinks.newValue.slice(0, 4) : [];
    renderPanelLinks();
  }
});

syncPanelTheme();

const POST_TYPES = {
  resim: {
    name: 'Resim',
    icon: `<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <rect x="3.75" y="6.5" width="16.5" height="11" rx="2.25" ${ICON_BASE_ATTRS}/>
      <path d="M7.5 14.5l2.4-2.4 2.2 2.2 1.8-1.8 2.6 2.6" ${ICON_BASE_ATTRS}/>
      <circle cx="9" cy="10" r="0.85" fill="${ICON_STROKE}" stroke="none"/>
      <text x="12" y="22" font-size="4.2" font-weight="600" text-anchor="middle" fill="${ICON_STROKE}" font-family="Segoe UI, Arial, sans-serif">IMG</text>
    </svg>`
  },
  gif: {
    name: 'Gif',
    icon: `<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <rect x="4.25" y="4.25" width="15.5" height="15.5" rx="2.5" ${ICON_BASE_ATTRS}/>
      <text x="12" y="14.1" font-size="5.2" font-weight="600" text-anchor="middle" fill="${ICON_STROKE}" font-family="Segoe UI, Arial, sans-serif">GIF</text>
    </svg>`
  },
  'resim-anket': {
    name: 'Resim Anket',
    icon: `<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <rect x="5" y="5" width="5.2" height="5.2" rx="1" ${ICON_BASE_ATTRS}/>
      <rect x="13.8" y="5" width="5.2" height="5.2" rx="1" ${ICON_BASE_ATTRS}/>
      <rect x="5" y="13.8" width="5.2" height="5.2" rx="1" ${ICON_BASE_ATTRS}/>
      <rect x="13.8" y="13.8" width="5.2" height="5.2" rx="1" ${ICON_BASE_ATTRS}/>
    </svg>`
  },
  'test-sorusu': {
    name: 'Test Sorusu',
    icon: `<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <circle cx="12" cy="12" r="7.9" ${ICON_BASE_ATTRS}/>
      <path d="M9.8 10.15a2.35 2.35 0 1 1 4.44 1.08c-.46.86-1.33 1.22-1.93 1.71-.45.36-.68.74-.68 1.46" ${ICON_BASE_ATTRS}/>
      <circle cx="12" cy="16.95" r="0.65" fill="${ICON_STROKE}" stroke="none"/>
    </svg>`
  },
  'oynatma-listesi': {
    name: 'Oynatma Listesi',
    icon: `<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <path d="M4 7.25h10.25" ${ICON_BASE_ATTRS}/>
      <path d="M4 11.75h10.25" ${ICON_BASE_ATTRS}/>
      <path d="M4 16.25h6.5" ${ICON_BASE_ATTRS}/>
      <path d="M15.25 7v7.15" ${ICON_BASE_ATTRS}/>
      <path d="M15.25 14.15a2.6 2.6 0 1 0 2.6 2.6V8.9H20" ${ICON_BASE_ATTRS}/>
    </svg>`
  }
};

function getDeleteIcon() {
  return `<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <path d="M7 7l10 10" ${ICON_BASE_ATTRS}/>
    <path d="M17 7L7 17" ${ICON_BASE_ATTRS}/>
  </svg>`;
}

const MONTHS_TR = [
  'Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran',
  'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'
];

const DAYS_TR = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];
const DAYS_FULL_TR = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar'];

const TODAY = new Date();
const CURRENT_YEAR = TODAY.getFullYear();
const CURRENT_MONTH = TODAY.getMonth();

let currentYear = CURRENT_YEAR;
let currentMonth = CURRENT_MONTH;
let editMode = false;
let multiSelectMode = false;
let selectedDates = new Set();
let postsData = {};
let completedPostsData = {};
let panelLinks = [];
let currentDetailDate = null;
let completionCarryMode = false;
let bulkCompletionMode = false;
let modalCompletionDate = null;
let modalCompletionDirty = false;

const editModeBtn = document.getElementById('editModeBtn');
const multiSelectBtn = document.getElementById('multiSelectBtn');
const channelLogo = document.getElementById('channelLogo');
const headerEl = document.querySelector('.header');
const prevMonthBtn = document.getElementById('prevMonthBtn');
const nextMonthBtn = document.getElementById('nextMonthBtn');
const currentMonthEl = document.getElementById('currentMonth');
const calendarGrid = document.getElementById('calendarGrid');
const modal = document.getElementById('modal');
const modalTitle = document.getElementById('modalTitle');
const modalBody = document.getElementById('modalBody');
const closeModalBtn = document.getElementById('closeModalBtn');
const multiSelectActions = document.getElementById('multiSelectActions');
const assignToSelectedBtn = document.getElementById('assignToSelectedBtn');
const clearSelectionBtn = document.getElementById('clearSelectionBtn');
const selectedCountEl = document.getElementById('selectedCount');
const detailView = document.getElementById('detailView');
const closeDetailBtn = document.getElementById('closeDetailBtn');
const detailDay = document.getElementById('detailDay');
const detailDayName = document.getElementById('detailDayName');
const detailMonthYear = document.getElementById('detailMonthYear');
const detailPostType = document.getElementById('detailPostType');
const prevDayBtn = document.getElementById('prevDayBtn');
const nextDayBtn = document.getElementById('nextDayBtn');
let completionToggleBtn = null;
let detailLinksSection = null;

async function loadPostsData() {
  const data = await chrome.storage.local.get(['posts', 'completedPosts', 'panelLinks', 'channelData']);
  postsData = data.posts || {};
  completedPostsData = data.completedPosts || {};
  panelLinks = Array.isArray(data.panelLinks) ? data.panelLinks.slice(0, 4) : [];
  updateChannelLogo(data.channelData);
}

async function savePostsData() {
  await chrome.storage.local.set({ posts: postsData });
}

async function saveCompletedPostsData() {
  await chrome.storage.local.set({ completedPosts: completedPostsData });
}

async function savePanelLinks() {
  panelLinks = panelLinks
    .map((link, index) => ({
      label: (link.label || `Link ${index + 1}`).trim(),
      url: normalizeLinkUrl(link.url || '')
    }))
    .filter(link => link.url)
    .slice(0, 4);
  await chrome.storage.local.set({ panelLinks });
}

function updateChannelLogo(channelData) {
  if (!channelLogo) return;
  channelLogo.src = channelData?.avatarUrl || '../icons/icon48.png';
  channelLogo.title = channelData?.title || 'Gonderi Takvimi';
}

function setCompletedDate(dateStr, isCompleted) {
  if (isCompleted) {
    completedPostsData[dateStr] = true;
  } else {
    delete completedPostsData[dateStr];
  }
  saveCompletedPostsData();
}

function getDayEntry(dateStr) {
  const entry = postsData[dateStr];
  if (!entry) return { type: null, links: [] };
  if (typeof entry === 'string') return { type: entry, links: [] };
  return {
    type: entry.type || null,
    links: Array.isArray(entry.links) ? entry.links.slice(0, 4) : []
  };
}

function setDayEntry(dateStr, nextEntry) {
  const links = Array.isArray(nextEntry.links) ? nextEntry.links.slice(0, 4) : [];
  if (!nextEntry.type && links.length === 0) {
    delete postsData[dateStr];
    return;
  }
  postsData[dateStr] = {
    type: nextEntry.type || null,
    links
  };
}

function getPostType(dateStr) {
  return getDayEntry(dateStr).type;
}

function setPostType(dateStr, type) {
  const entry = getDayEntry(dateStr);
  setDayEntry(dateStr, { ...entry, type });
}

function getDayLinks(dateStr) {
  return getDayEntry(dateStr).links;
}

function setDayLinks(dateStr, links) {
  const entry = getDayEntry(dateStr);
  setDayEntry(dateStr, { ...entry, links: links.slice(0, 4) });
  savePostsData();
}

function setEditModeClass() {
  document.body.classList.toggle('edit-mode', editMode);
}

function formatDate(year, month, day) {
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function parseDate(dateStr) {
  const [year, month, day] = dateStr.split('-').map(Number);
  return { year, month: month - 1, day };
}

function isToday(year, month, day) {
  const today = new Date();
  return year === today.getFullYear() && 
         month === today.getMonth() && 
         day === today.getDate();
}

function isPast(year, month, day) {
  const date = new Date(year, month, day);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return date < today;
}

function getDaysInMonth(year, month) {
  return new Date(year, month + 1, 0).getDate();
}

function getFirstDayOfMonth(year, month) {
  const day = new Date(year, month, 1).getDay();
  return day === 0 ? 6 : day - 1;
}

function renderCalendar(direction = 0) {
  updateNavigationButtons();
  
  const slideClass = direction > 0 ? 'slide-left' : direction < 0 ? 'slide-right' : '';
  if (slideClass) {
    calendarGrid.classList.add(slideClass);
  }
  
  setTimeout(() => {
    calendarGrid.innerHTML = '';
    currentMonthEl.textContent = `${MONTHS_TR[currentMonth]} ${currentYear}`;
    
    const daysInMonth = getDaysInMonth(currentYear, currentMonth);
    const firstDay = getFirstDayOfMonth(currentYear, currentMonth);
    
    const fragment = document.createDocumentFragment();
    
    const totalCells = Math.ceil((firstDay + daysInMonth) / 7) * 7;
    
    for (let i = 0; i < firstDay; i++) {
      const emptyCard = document.createElement('div');
      emptyCard.className = 'day-card empty';
      emptyCard.setAttribute('data-empty', 'true');
      fragment.appendChild(emptyCard);
    }
    
    for (let day = 1; day <= daysInMonth; day++) {
      const dayCard = createDayCard(currentYear, currentMonth, day);
      dayCard.setAttribute('data-date', formatDate(currentYear, currentMonth, day));
      fragment.appendChild(dayCard);
    }
    
    const trailingEmptyCells = totalCells - (firstDay + daysInMonth);
    for (let i = 0; i < trailingEmptyCells; i++) {
      const emptyCard = document.createElement('div');
      emptyCard.className = 'day-card empty';
      emptyCard.setAttribute('data-empty', 'true');
      fragment.appendChild(emptyCard);
    }
    
    calendarGrid.appendChild(fragment);
    
    if (slideClass) {
      calendarGrid.classList.remove(slideClass);
    }
  }, slideClass ? 150 : 0);
}

function updateNavigationButtons() {
  const isCurrentMonth = currentYear === CURRENT_YEAR && currentMonth === CURRENT_MONTH;
  
  if (isCurrentMonth) {
    prevMonthBtn.style.display = 'none';
  } else {
    prevMonthBtn.style.display = 'flex';
  }
}

function createDayCard(year, month, day) {
  const card = document.createElement('div');
  card.className = 'day-card';
  
  const dateStr = formatDate(year, month, day);
  const dayOfWeek = new Date(year, month, day).getDay();
  const dayName = DAYS_TR[dayOfWeek === 0 ? 6 : dayOfWeek - 1];
  
  if (isPast(year, month, day)) {
    card.classList.add('past');
  }
  
  if (isToday(year, month, day)) {
    card.classList.add('today');
  }
  
  if (selectedDates.has(dateStr)) {
    card.classList.add('selected');
  }

  const postType = getPostType(dateStr);

  if (!isPast(year, month, day) && postType) {
    if (completedPostsData[dateStr]) {
      card.classList.add('status-done');
    } else {
      card.classList.add('status-pending');
    }
  }
  
  const cardContent = document.createElement('div');
  cardContent.className = 'day-card-content';

  const dayNumber = document.createElement('div');
  dayNumber.className = 'day-number';
  dayNumber.textContent = day;
  
  const dayNameEl = document.createElement('div');
  dayNameEl.className = 'day-name';
  dayNameEl.textContent = dayName;

  cardContent.appendChild(dayNumber);
  cardContent.appendChild(dayNameEl);
  card.appendChild(cardContent);
  
  if (postType) {
    const editIcon = document.createElement('div');
    editIcon.className = 'day-edit-icon';
    editIcon.innerHTML = POST_TYPES[postType].icon;
    card.appendChild(editIcon);

    const preview = document.createElement('div');
    preview.className = 'day-preview';
    preview.innerHTML = `
      <div class="day-preview-icon">${POST_TYPES[postType].icon}</div>
      <div class="day-preview-text">${POST_TYPES[postType].name}</div>
    `;
    card.appendChild(preview);
  }
  
  card.addEventListener('click', () => handleDayClick(year, month, day, dateStr));
  
  return card;
}

function handleDayClick(year, month, day, dateStr) {
  if (isPast(year, month, day)) return;
  
  if (editMode && multiSelectMode) {
    if (selectedDates.has(dateStr)) {
      selectedDates.delete(dateStr);
    } else {
      selectedDates.add(dateStr);
    }
    updateSelectedCount();
    renderCalendar();
  } else if (editMode) {
    showDetailView(year, month, day);
  } else {
    showDetailView(year, month, day);
  }
}

function showPostTypeModal(dateStr, isMultiple = false) {
  modalTitle.textContent = isMultiple ? 'Seçili Günlere Ata' : 'Gönderi Türü Seç';
  modalBody.innerHTML = '';
  bulkCompletionMode = isMultiple ? false : Boolean(completedPostsData[dateStr]);
  modalCompletionDate = isMultiple ? null : dateStr;
  modalCompletionDirty = false;
  let pendingPostType;

  const modalPlanControl = document.createElement('div');
  modalPlanControl.className = 'modal-plan-control';
  modalPlanControl.appendChild(createPlanToggle({
    active: bulkCompletionMode,
    label: 'Planlandı',
    onToggle: (isActive) => {
      bulkCompletionMode = isActive;
      if (!isMultiple) {
        modalCompletionDirty = true;
      }
    }
  }));
  modalBody.appendChild(modalPlanControl);
  
  Object.keys(POST_TYPES).forEach(type => {
    const btn = document.createElement('button');
    btn.className = 'post-type-btn';
    
    const icon = document.createElement('div');
    icon.className = 'post-type-icon';
    icon.innerHTML = POST_TYPES[type].icon;
    
    const name = document.createElement('div');
    name.className = 'post-type-name';
    name.textContent = POST_TYPES[type].name;
    
    btn.appendChild(icon);
    btn.appendChild(name);
    
    btn.addEventListener('click', () => {
      if (isMultiple) {
        pendingPostType = type;
        modalBody.querySelectorAll('.post-type-btn').forEach(item => item.classList.remove('chosen'));
        btn.classList.add('chosen');
        return;
      } else {
        setPostType(dateStr, type);
        if (bulkCompletionMode) {
          completedPostsData[dateStr] = true;
        } else {
          delete completedPostsData[dateStr];
        }
      }
      savePostsData();
      saveCompletedPostsData();
      closeModal();
      renderCalendar();
    });
    
    modalBody.appendChild(btn);
  });
  
  const deleteBtn = document.createElement('button');
  deleteBtn.className = 'post-type-btn delete';
  
  const deleteIcon = document.createElement('div');
  deleteIcon.className = 'post-type-icon';
  deleteIcon.innerHTML = getDeleteIcon();
  
  const deleteName = document.createElement('div');
  deleteName.className = 'post-type-name';
  deleteName.textContent = 'Yok';
  
  deleteBtn.appendChild(deleteIcon);
  deleteBtn.appendChild(deleteName);
  
  deleteBtn.addEventListener('click', () => {
    if (isMultiple) {
      pendingPostType = null;
      modalBody.querySelectorAll('.post-type-btn').forEach(item => item.classList.remove('chosen'));
      deleteBtn.classList.add('chosen');
      return;
    } else {
      setPostType(dateStr, null);
      delete completedPostsData[dateStr];
    }
    savePostsData();
    saveCompletedPostsData();
    closeModal();
    renderCalendar();
  });
  
  modalBody.appendChild(deleteBtn);

  if (isMultiple) {
    const saveBtn = document.createElement('button');
    saveBtn.type = 'button';
    saveBtn.className = 'modal-save-btn';
    saveBtn.textContent = 'Kaydet';
    saveBtn.addEventListener('click', () => {
      selectedDates.forEach(date => {
        if (pendingPostType === undefined) {
          // Keep existing post type; only update planning state.
        } else if (pendingPostType) {
          setPostType(date, pendingPostType);
        } else {
          setPostType(date, null);
        }

        if (bulkCompletionMode) {
          completedPostsData[date] = true;
        } else {
          delete completedPostsData[date];
        }
      });
      selectedDates.clear();
      multiSelectMode = false;
      multiSelectBtn.classList.remove('active');
      multiSelectActions.classList.add('hidden');
      savePostsData();
      saveCompletedPostsData();
      closeModal();
      renderCalendar();
    });
    modalBody.appendChild(saveBtn);
  }
  
  modal.classList.add('show');
}

function closeModal() {
  if (modalCompletionDirty && modalCompletionDate) {
    setCompletedDate(modalCompletionDate, bulkCompletionMode);
    renderCalendar();
  }
  modalCompletionDate = null;
  modalCompletionDirty = false;
  modal.classList.remove('show');
}

function showDetailView(year, month, day) {
  currentDetailDate = { year, month, day };
  completionCarryMode = Boolean(completedPostsData[formatDate(year, month, day)]);
  ensureCompletionControl();
  updateDetailView();
  detailView.classList.add('show');
}

function ensureCompletionControl() {
  if (completionToggleBtn) return;

  const detailDate = detailView.querySelector('.detail-date');
  const completionControl = document.createElement('div');
  completionControl.className = 'completion-control';

  completionToggleBtn = createPlanToggle({
    active: completionCarryMode,
    label: 'Planlandı',
    onToggle: (isActive) => {
      completionCarryMode = isActive;
      if (currentDetailDate) {
        const dateStr = formatDate(currentDetailDate.year, currentDetailDate.month, currentDetailDate.day);
        setCompletedDate(dateStr, isActive);
        renderCalendar();
      }
      updateCompletionControl();
    }
  });

  completionControl.appendChild(completionToggleBtn);
  detailDate.insertAdjacentElement('afterend', completionControl);
}

function createPlanToggle({ active, label, onToggle }) {
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'completion-toggle';
  toggle.setAttribute('aria-label', label);
  toggle.setAttribute('aria-pressed', String(active));
  toggle.innerHTML = `
    <span class="completion-check">
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M5 12.4l4.3 4.3L19 7" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"></path>
      </svg>
    </span>
    <span class="completion-label">${label}</span>
  `;
  toggle.classList.toggle('active', active);
  toggle.addEventListener('click', () => {
    const isActive = !toggle.classList.contains('active');
    toggle.classList.toggle('active', isActive);
    toggle.setAttribute('aria-pressed', String(isActive));
    onToggle(isActive);
  });
  return toggle;
}

function ensureLinksSection() {
  if (detailLinksSection) return;

  detailLinksSection = document.createElement('div');
  detailLinksSection.className = 'detail-links-section';
  detailPostType.insertAdjacentElement('afterend', detailLinksSection);
}

function updateCompletionControl() {
  if (!completionToggleBtn || !currentDetailDate) return;

  const dateStr = formatDate(currentDetailDate.year, currentDetailDate.month, currentDetailDate.day);
  const isCompleted = Boolean(completedPostsData[dateStr]);
  completionToggleBtn.classList.toggle('active', completionCarryMode);
  completionToggleBtn.classList.toggle('saved', isCompleted);
  completionToggleBtn.setAttribute('aria-pressed', String(completionCarryMode));
}

function updateDetailView() {
  const { year, month, day } = currentDetailDate;
  const dateStr = formatDate(year, month, day);
  const dayOfWeek = new Date(year, month, day).getDay();
  const dayNameFull = DAYS_FULL_TR[dayOfWeek === 0 ? 6 : dayOfWeek - 1];
  
  detailDay.textContent = day;
  detailDayName.textContent = dayNameFull;
  detailMonthYear.textContent = `${MONTHS_TR[month]} ${year}`;
  
  const type = getPostType(dateStr);
  if (type) {
    detailPostType.className = 'detail-post-type';
    detailPostType.innerHTML = `
      <div class="post-type-icon">${POST_TYPES[type].icon}</div>
      <div class="post-type-name">${POST_TYPES[type].name}</div>
    `;
  } else {
    detailPostType.className = 'detail-post-type empty';
    detailPostType.textContent = 'Bu gün için gönderi planlanmamış';
  }

  detailPostType.classList.toggle('editable', editMode);
  detailPostType.title = editMode ? 'Gonderi turunu degistir' : '';

  updateCompletionControl();
}

function normalizeLinkUrl(value) {
  const trimmed = value.trim();
  if (!trimmed) return '';
  try {
    return new URL(trimmed).toString();
  } catch (error) {
    try {
      return new URL(`https://${trimmed}`).toString();
    } catch (innerError) {
      return '';
    }
  }
}

function ensurePanelLinksSection() {
  let section = document.getElementById('panelLinksSection');
  if (section) return section;

  section = document.createElement('section');
  section.id = 'panelLinksSection';
  section.className = 'panel-links-section';
  section.innerHTML = `
    <div class="panel-links-head">
      <div>
        <span class="panel-links-kicker">Hizli Linkler</span>
        <strong>Link Yönetimi</strong>
      </div>
      <span class="panel-links-count">0/4</span>
    </div>
    <div class="panel-links-body"></div>
  `;
  headerEl.insertAdjacentElement('afterend', section);
  return section;
}

function renderPanelLinks() {
  const section = ensurePanelLinksSection();
  const body = section.querySelector('.panel-links-body');
  const count = section.querySelector('.panel-links-count');
  body.innerHTML = '';
  count.textContent = `${panelLinks.length}/4`;
  section.classList.toggle('is-editing', editMode);
  section.classList.toggle('is-empty', !editMode && panelLinks.length === 0);

  if (!editMode && panelLinks.length === 0) {
    return;
  }

  if (editMode) {
    panelLinks.forEach((link, index) => {
      const item = document.createElement('div');
      item.className = 'panel-link-row';

      const labelInput = document.createElement('input');
      labelInput.type = 'text';
      labelInput.value = link.label || '';
      labelInput.placeholder = 'Başlık';

      const urlInput = document.createElement('input');
      urlInput.type = 'url';
      urlInput.value = link.url || '';
      urlInput.placeholder = 'https://...';

      const controls = document.createElement('div');
      controls.className = 'panel-link-controls';

      const upBtn = document.createElement('button');
      upBtn.type = 'button';
      upBtn.textContent = '↑';
      upBtn.disabled = index === 0;

      const downBtn = document.createElement('button');
      downBtn.type = 'button';
      downBtn.textContent = '↓';
      downBtn.disabled = index === panelLinks.length - 1;

      const deleteBtn = document.createElement('button');
      deleteBtn.type = 'button';
      deleteBtn.textContent = '×';

      function saveCurrent() {
        panelLinks[index] = {
          label: labelInput.value.trim() || `Link ${index + 1}`,
          url: normalizeLinkUrl(urlInput.value)
        };
        savePanelLinks().then(renderPanelLinks);
      }

      labelInput.addEventListener('change', saveCurrent);
      urlInput.addEventListener('change', saveCurrent);
      upBtn.addEventListener('click', () => {
        [panelLinks[index - 1], panelLinks[index]] = [panelLinks[index], panelLinks[index - 1]];
        savePanelLinks().then(renderPanelLinks);
      });
      downBtn.addEventListener('click', () => {
        [panelLinks[index + 1], panelLinks[index]] = [panelLinks[index], panelLinks[index + 1]];
        savePanelLinks().then(renderPanelLinks);
      });
      deleteBtn.addEventListener('click', () => {
        panelLinks.splice(index, 1);
        savePanelLinks().then(renderPanelLinks);
      });

      controls.append(upBtn, downBtn, deleteBtn);
      item.append(labelInput, urlInput, controls);
      body.appendChild(item);
    });

    if (panelLinks.length < 4) {
      const addBtn = document.createElement('button');
      addBtn.type = 'button';
      addBtn.className = 'panel-link-add';
      addBtn.textContent = '+ Link ekle';
      addBtn.addEventListener('click', () => {
        panelLinks.push({ label: `Link ${panelLinks.length + 1}`, url: '' });
        renderPanelLinks();
      });
      body.appendChild(addBtn);
    }
    return;
  }

  panelLinks.forEach((link) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'panel-link-chip';
    button.innerHTML = `<span>${link.label || 'Link'}</span><small>Aç</small>`;
    button.addEventListener('click', () => chrome.tabs.create({ url: link.url }));
    body.appendChild(button);
  });
}

function renderLinks(dateStr) {
  ensureLinksSection();
  const links = getDayLinks(dateStr);
  detailLinksSection.innerHTML = '';

  if (!editMode && links.length === 0) {
    detailLinksSection.classList.add('hidden');
    return;
  }

  detailLinksSection.classList.remove('hidden');

  const title = document.createElement('div');
  title.className = 'links-title';
  title.textContent = 'Link Yönetimi';
  detailLinksSection.appendChild(title);

  const list = document.createElement('div');
  list.className = editMode ? 'links-list editing' : 'links-list';
  detailLinksSection.appendChild(list);

  links.forEach((link, index) => {
    const item = document.createElement(editMode ? 'div' : 'button');
    item.className = 'link-chip';

    if (editMode) {
      const labelInput = document.createElement('input');
      labelInput.type = 'text';
      labelInput.value = link.label || '';
      labelInput.placeholder = 'Başlık';

      const urlInput = document.createElement('input');
      urlInput.type = 'url';
      urlInput.value = link.url || '';
      urlInput.placeholder = 'https://...';

      const controls = document.createElement('div');
      controls.className = 'link-controls';

      const upBtn = document.createElement('button');
      upBtn.type = 'button';
      upBtn.textContent = '↑';
      upBtn.disabled = index === 0;

      const downBtn = document.createElement('button');
      downBtn.type = 'button';
      downBtn.textContent = '↓';
      downBtn.disabled = index === links.length - 1;

      const deleteBtn = document.createElement('button');
      deleteBtn.type = 'button';
      deleteBtn.textContent = '×';

      function saveCurrent() {
        links[index] = {
          label: labelInput.value.trim() || `Link ${index + 1}`,
          url: normalizeLinkUrl(urlInput.value)
        };
        setDayLinks(dateStr, links.filter(item => item.url));
        renderCalendar();
      }

      labelInput.addEventListener('change', saveCurrent);
      urlInput.addEventListener('change', saveCurrent);
      upBtn.addEventListener('click', () => {
        [links[index - 1], links[index]] = [links[index], links[index - 1]];
        setDayLinks(dateStr, links);
        renderLinks(dateStr);
      });
      downBtn.addEventListener('click', () => {
        [links[index + 1], links[index]] = [links[index], links[index + 1]];
        setDayLinks(dateStr, links);
        renderLinks(dateStr);
      });
      deleteBtn.addEventListener('click', () => {
        links.splice(index, 1);
        setDayLinks(dateStr, links);
        renderLinks(dateStr);
        renderCalendar();
      });

      controls.append(upBtn, downBtn, deleteBtn);
      item.append(labelInput, urlInput, controls);
    } else {
      item.type = 'button';
      item.innerHTML = `<span>${link.label || 'Link'}</span><small>Aç</small>`;
      item.addEventListener('click', () => chrome.tabs.create({ url: link.url }));
    }

    list.appendChild(item);
  });

  if (editMode && links.length < 4) {
    const addBtn = document.createElement('button');
    addBtn.type = 'button';
    addBtn.className = 'add-link-btn';
    addBtn.textContent = '+ Link ekle';
    addBtn.addEventListener('click', () => {
      setDayLinks(dateStr, links.concat([{ label: `Link ${links.length + 1}`, url: '' }]));
      renderLinks(dateStr);
    });
    detailLinksSection.appendChild(addBtn);
  }
}

function closeDetailView() {
  detailView.classList.remove('show');
  currentDetailDate = null;
}

function navigateDetailDay(direction) {
  if (!currentDetailDate) return;

  const previousDateStr = formatDate(currentDetailDate.year, currentDetailDate.month, currentDetailDate.day);
  const shouldGlow = direction > 0 && completionCarryMode;
  if (direction > 0 && completionCarryMode) {
    completedPostsData[previousDateStr] = true;
    saveCompletedPostsData();
  }
  
  let { year, month, day } = currentDetailDate;
  day += direction;
  
  if (day < 1) {
    month--;
    if (month < 0) {
      month = 11;
      year--;
    }
    day = getDaysInMonth(year, month);
  } else if (day > getDaysInMonth(year, month)) {
    month++;
    if (month > 11) {
      month = 0;
      year++;
    }
    day = 1;
  }
  
  const outClass = direction > 0 ? 'slide-out-next' : 'slide-out-prev';
  const inClass = direction > 0 ? 'slide-in-next' : 'slide-in-prev';
  detailView.classList.remove('slide-next', 'slide-prev', 'slide-out-next', 'slide-out-prev', 'slide-in-next', 'slide-in-prev', 'success-advance');
  detailView.classList.add(outClass);
  if (shouldGlow) {
    detailView.classList.add('success-advance');
  }

  window.setTimeout(() => {
    currentDetailDate = { year, month, day };
    updateDetailView();
    detailView.classList.remove(outClass);
    detailView.classList.add(inClass);
  }, 110);

  window.setTimeout(() => {
    detailView.classList.remove(outClass, inClass, 'success-advance');
  }, 360);
  
  if (year !== currentYear || month !== currentMonth) {
    currentYear = year;
    currentMonth = month;
    renderCalendar();
  } else if (direction > 0 && completionCarryMode) {
    renderCalendar();
  }
}

function updateSelectedCount() {
  selectedCountEl.textContent = selectedDates.size;
  if (selectedDates.size > 0) {
    multiSelectActions.classList.remove('hidden');
  } else {
    multiSelectActions.classList.add('hidden');
  }
}

editModeBtn.addEventListener('click', () => {
  editMode = !editMode;
  editModeBtn.classList.toggle('active');
  setEditModeClass();
  renderPanelLinks();
  
  if (editMode) {
    multiSelectBtn.classList.remove('hidden');
  } else {
    multiSelectBtn.classList.add('hidden');
    if (multiSelectMode) {
      multiSelectMode = false;
      multiSelectBtn.classList.remove('active');
      selectedDates.clear();
      multiSelectActions.classList.add('hidden');
      renderCalendar();
    }
  }
});

multiSelectBtn.addEventListener('click', () => {
  multiSelectMode = !multiSelectMode;
  multiSelectBtn.classList.toggle('active');
  
  if (!multiSelectMode) {
    selectedDates.clear();
    multiSelectActions.classList.add('hidden');
    renderCalendar();
  }
});

function navigateMonth(direction) {
  const oldYear = currentYear;
  const oldMonth = currentMonth;
  
  if (direction < 0) {
    if (currentYear === CURRENT_YEAR && currentMonth === CURRENT_MONTH) {
      return;
    }
    currentMonth--;
    if (currentMonth < 0) {
      currentMonth = 11;
      currentYear--;
    }
  } else {
    currentMonth++;
    if (currentMonth > 11) {
      currentMonth = 0;
      currentYear++;
    }
  }
  
  renderCalendar(direction);
}

prevMonthBtn.addEventListener('click', () => navigateMonth(-1));
nextMonthBtn.addEventListener('click', () => navigateMonth(1));

let wheelTimeout;
calendarGrid.addEventListener('wheel', (e) => {
  e.preventDefault();
  
  clearTimeout(wheelTimeout);
  wheelTimeout = setTimeout(() => {
    if (e.deltaY > 0) {
      navigateMonth(1);
    } else if (e.deltaY < 0) {
      navigateMonth(-1);
    }
  }, 50);
}, { passive: false });

closeModalBtn.addEventListener('click', closeModal);
modal.querySelector('.modal-backdrop').addEventListener('click', closeModal);

assignToSelectedBtn.addEventListener('click', () => {
  if (selectedDates.size > 0) {
    showPostTypeModal(null, true);
  }
});

clearSelectionBtn.addEventListener('click', () => {
  selectedDates.clear();
  multiSelectMode = false;
  multiSelectBtn.classList.remove('active');
  multiSelectActions.classList.add('hidden');
  renderCalendar();
});

closeDetailBtn.addEventListener('click', closeDetailView);
detailView.querySelector('.detail-backdrop').addEventListener('click', closeDetailView);
detailPostType.addEventListener('click', () => {
  if (!editMode || !currentDetailDate) return;
  const dateStr = formatDate(currentDetailDate.year, currentDetailDate.month, currentDetailDate.day);
  showPostTypeModal(dateStr);
});

prevDayBtn.addEventListener('click', () => navigateDetailDay(-1));
nextDayBtn.addEventListener('click', () => navigateDetailDay(1));

async function init() {
  await loadPostsData();
  renderPanelLinks();
  renderCalendar();
}

init();
