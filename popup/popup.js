const channelCard = document.getElementById('channelCard');
const channelAvatar = document.getElementById('channelAvatar');
const channelTitle = document.getElementById('channelTitle');
const channelHandle = document.getElementById('channelHandle');
const channelUrlText = document.getElementById('channelUrlText');
const postsCta = document.getElementById('postsCta');
const openPanelBtn = document.getElementById('openPanelBtn');
const changeChannel = document.getElementById('changeChannel');
const toggleChangeBtn = document.getElementById('toggleChangeBtn');
const channelInput = document.getElementById('channelInput');
const saveChannelBtn = document.getElementById('saveChannelBtn');
const toast = document.getElementById('toast');

let activeChannel = null;

function applyTheme(theme) {
  document.body.classList.toggle('light-theme', theme === 'light');
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), 2200);
}

function fallbackChannelFromUrl(channelUrl) {
  if (!channelUrl) return null;

  let path = '';
  try {
    path = new URL(channelUrl).pathname.replace(/\/+$/, '');
  } catch (error) {
    return null;
  }

  const handle = path.split('/').pop() || path;

  return {
    title: handle.replace(/^@/, '') || 'YouTube kanalı',
    handle: handle.startsWith('@') ? handle : '',
    avatarUrl: '',
    channelUrl,
    postsUrl: `${channelUrl.replace(/\/+$/, '')}/posts`
  };
}
function isSamePostsPage(tabUrl, channel) {
  if (!tabUrl || !channel?.postsUrl) return false;

  try {
    const tab = new URL(tabUrl);
    const posts = new URL(channel.postsUrl);
    return tab.hostname === posts.hostname && tab.pathname.replace(/\/+$/, '') === posts.pathname.replace(/\/+$/, '');
  } catch (error) {
    return false;
  }
}

function getSafeAvatar(channel) {
  const avatar =
    channel?.avatarDataUrl ||
    channel?.avatarUrl ||
    channel?.thumbnail ||
    channel?.thumbnails?.high?.url ||
    channel?.thumbnails?.medium?.url ||
    channel?.thumbnails?.default?.url ||
    '';

  if (!avatar) return '';

  if (avatar.includes('../icons/') || avatar.includes('/icons/')) {
    return '';
  }

  return avatar;
}

function renderChannel(channel) {
  activeChannel = channel;

  if (!channel) {
    channelCard.classList.add('empty');
    channelAvatar.removeAttribute('src');
    channelAvatar.alt = 'Kanal logosu yok';
    channelTitle.textContent = 'Kanal eklenmedi';
    channelHandle.textContent = 'Yeni kanal linki ekleyin';
    channelUrlText.textContent = 'Community sayfasına git';
    return;
  }

  channelCard.classList.remove('empty');

  const avatar = getSafeAvatar(channel);

  if (avatar) {
    channelAvatar.src = avatar;
    channelAvatar.alt = channel.title || 'Kanal logosu';
  } else {
    channelAvatar.removeAttribute('src');
    channelAvatar.alt = 'Kanal logosu yok';
  }

  channelTitle.textContent = channel.title || channel.handle || 'YouTube kanalı';
  channelHandle.textContent = channel.handle || channel.channelId || '';
  channelUrlText.textContent = channel.channelUrl || '';
  channelInput.value = '';
}

async function updateCtaVisibility() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    postsCta.classList.toggle('hidden', !isSamePostsPage(tab?.url, activeChannel));
  } catch (error) {
    postsCta.classList.add('hidden');
  }
}

function sendRuntimeMessage(message) {
  return new Promise((resolve) => {
    chrome.runtime.sendMessage(message, (response) => resolve(response));
  });
}

async function saveChannelFromInput() {
  const value = channelInput.value.trim();
  if (!value) {
    showToast('Kanal linki girin');
    return;
  }

  saveChannelBtn.disabled = true;
  saveChannelBtn.textContent = 'Aliniyor';

  const response = await sendRuntimeMessage({ type: 'RESOLVE_CHANNEL', value });
  saveChannelBtn.disabled = false;
  saveChannelBtn.textContent = 'Kaydet';

  if (!response?.ok) {
    showToast(response?.error || 'Kanal alinamadi');
    return;
  }

  const channel = response.channel;
  await chrome.storage.local.set({
    channelData: channel,
    channelUrl: channel.channelUrl,
    floatingPanelOpen: false
  });
  renderChannel(channel);
  changeChannel.classList.remove('open');
  toggleChangeBtn.setAttribute('aria-expanded', 'false');
  await updateCtaVisibility();
  showToast('Kanal guncellendi');
}

async function loadPopup() {
  const data = await chrome.storage.local.get(['channelData', 'channelUrl', 'youtubeTheme']);
  applyTheme(data.youtubeTheme || 'dark');
  renderChannel(data.channelData || fallbackChannelFromUrl(data.channelUrl));
  await updateCtaVisibility();
}

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName !== 'local') return;

  if (changes.youtubeTheme) {
    applyTheme(changes.youtubeTheme.newValue || 'dark');
  }

  if (changes.channelData) {
    renderChannel(changes.channelData.newValue || null);
    updateCtaVisibility();
  }
});

channelCard.addEventListener('click', async () => {
  if (!activeChannel?.postsUrl) return;
  await chrome.tabs.create({ url: activeChannel.postsUrl });
  window.close();
});

saveChannelBtn.addEventListener('click', saveChannelFromInput);

toggleChangeBtn.addEventListener('click', () => {
  const isOpen = !changeChannel.classList.contains('open');
  changeChannel.classList.toggle('open', isOpen);
  toggleChangeBtn.setAttribute('aria-expanded', String(isOpen));
  if (isOpen) {
    window.setTimeout(() => channelInput.focus(), 120);
  }
});

channelInput.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') {
    saveChannelFromInput();
  }
});

openPanelBtn.addEventListener('click', async () => {
  const response = await sendRuntimeMessage({ type: 'OPEN_FLOATING_PANEL' });
  if (!response?.ok) {
    showToast(response?.error || 'Panel acilamadi');
    return;
  }
  window.close();
});

loadPopup();
