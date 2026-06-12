const ENV_KEY_NAME = 'yt_api';
const YOUTUBE_API_BASE = 'https://www.googleapis.com/youtube/v3/channels';

let cachedApiKey = '';

async function getApiKey() {
  if (cachedApiKey) return cachedApiKey;

  const response = await fetch(chrome.runtime.getURL('.env'));
  const text = await response.text();
  const lines = text.split(/\r?\n/);
  const keyLine = lines.find((line) => line.trim().startsWith(`${ENV_KEY_NAME}=`));
  cachedApiKey = keyLine ? keyLine.split('=').slice(1).join('=').trim() : '';
  return cachedApiKey;
}

function normalizeChannelInput(value) {
  const trimmed = value.trim();
  if (!trimmed) return null;

  let url;
  try {
    url = new URL(trimmed);
  } catch (error) {
    try {
      url = new URL(`https://www.youtube.com/${trimmed.replace(/^\/+/, '')}`);
    } catch (innerError) {
      return null;
    }
  }

  const host = url.hostname.replace(/^www\./, '');
  const parts = url.pathname.split('/').filter(Boolean);
  if (host !== 'youtube.com' || !parts.length) return null;

  if (parts[0].startsWith('@')) {
    return { kind: 'handle', value: parts[0].slice(1), path: `/${parts[0]}` };
  }

  if (parts[0] === 'channel' && parts[1]) {
    return { kind: 'id', value: parts[1], path: `/channel/${parts[1]}` };
  }

  if ((parts[0] === 'user' || parts[0] === 'c') && parts[1]) {
    return { kind: 'username', value: parts[1], path: `/${parts[0]}/${parts[1]}` };
  }

  return { kind: 'handle', value: parts[0].replace(/^@/, ''), path: `/@${parts[0].replace(/^@/, '')}` };
}

async function fetchChannels(params) {
  const apiKey = await getApiKey();
  if (!apiKey) throw new Error('YouTube API anahtari bulunamadi');

  const url = new URL(YOUTUBE_API_BASE);
  url.searchParams.set('part', 'snippet,statistics');
  url.searchParams.set('key', apiKey);
  Object.entries(params).forEach(([key, value]) => url.searchParams.set(key, value));

  const response = await fetch(url.toString());
  if (!response.ok) {
    throw new Error(`YouTube API hatasi: ${response.status}`);
  }

  return response.json();
}

async function imageUrlToDataUrl(imageUrl) {
  if (!imageUrl) return '';

  try {
    const response = await fetch(imageUrl);
    if (!response.ok) return '';

    const blob = await response.blob();

    return await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result || '');
      reader.onerror = () => resolve('');
      reader.readAsDataURL(blob);
    });
  } catch (error) {
    return '';
  }
}

async function resolveChannel(value) {
  const input = normalizeChannelInput(value);
  if (!input) throw new Error('Gecerli bir YouTube kanal linki girin');

  let data;
  if (input.kind === 'id') {
    data = await fetchChannels({ id: input.value });
  } else if (input.kind === 'username') {
    data = await fetchChannels({ forUsername: input.value });
  } else {
    data = await fetchChannels({ forHandle: input.value.startsWith('@') ? input.value : `@${input.value}` });
  }

  let channel = data.items?.[0];
  if (!channel && input.kind !== 'id') {
    const handleValue = input.value.replace(/^@/, '');
    const candidates = [handleValue, `@${handleValue}`];
    for (const candidate of candidates) {
      const fallback = await fetchChannels({ forHandle: candidate });
      channel = fallback.items?.[0];
      if (channel) break;
    }
  }

  if (!channel) throw new Error('Kanal bulunamadi');

  const snippet = channel.snippet || {};
  const customUrl = snippet.customUrl || '';
  const handle = customUrl.startsWith('@') ? customUrl : (input.kind === 'handle' ? `@${input.value}` : customUrl);
  const channelPath = handle ? `/${handle}` : `/channel/${channel.id}`;
  const channelUrl = `https://www.youtube.com${channelPath}`;

  const avatarUrl =
  snippet.thumbnails?.high?.url ||
  snippet.thumbnails?.medium?.url ||
  snippet.thumbnails?.default?.url ||
  '';

const avatarDataUrl = await imageUrlToDataUrl(avatarUrl);

  return {
    id: channel.id,
    channelId: channel.id,
    title: snippet.title || handle || channel.id,
    description: snippet.description || '',
    avatarUrl,
    avatarDataUrl,
    handle,
    customUrl,
    channelUrl,
    postsUrl: `${channelUrl}/posts`,
    subscriberCount: channel.statistics?.subscriberCount || '',
    videoCount: channel.statistics?.videoCount || '',
    fetchedAt: Date.now()
  };
}

async function openFloatingPanelOnActiveTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) throw new Error('Aktif sekme bulunamadi');
  await chrome.tabs.sendMessage(tab.id, { type: 'YPT_OPEN_FLOATING_PANEL' });
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  (async () => {
    if (message?.type === 'RESOLVE_CHANNEL') {
      const channel = await resolveChannel(message.value || '');
      sendResponse({ ok: true, channel });
      return;
    }

    if (message?.type === 'OPEN_FLOATING_PANEL') {
      await openFloatingPanelOnActiveTab();
      sendResponse({ ok: true });
      return;
    }

    sendResponse({ ok: false, error: 'Bilinmeyen mesaj' });
  })().catch((error) => {
    sendResponse({ ok: false, error: error.message || String(error) });
  });

  return true;
});
