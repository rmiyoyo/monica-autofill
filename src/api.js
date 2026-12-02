const ext = globalThis.browser || globalThis.chrome;
const DEFAULT_SERVER = 'https://monicahr.com';

async function loadSettings() {
  const stored = await ext.storage.local.get(['server', 'key', 'profile', 'connectedAs']);
  return {
    server: stored.server || DEFAULT_SERVER,
    key: stored.key || '',
    profile: stored.profile || {},
    connectedAs: stored.connectedAs || '',
  };
}

function saveSettings(values) {
  return ext.storage.local.set(values);
}

async function request(settings, path, body) {
  const response = await fetch(settings.server.replace(/\/+$/, '') + path, {
    method: body ? 'POST' : 'GET',
    headers: Object.assign(
      { Authorization: 'Bearer ' + settings.key },
      body ? { 'Content-Type': 'application/json' } : {},
    ),
    body: body ? JSON.stringify(body) : undefined,
  });
  let data = {};
  try {
    data = await response.json();
  } catch (error) {
    data = {};
  }
  if (!response.ok) {
    throw new Error(data.error || 'The server answered ' + response.status + '.');
  }
  return data;
}
