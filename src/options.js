const $ = (id) => document.getElementById(id);

const PROFILE_FIELDS = [
  ['firstName', 'First name'],
  ['lastName', 'Last name'],
  ['email', 'Email', 'email'],
  ['phone', 'Phone', 'tel'],
  ['city', 'Town or city'],
  ['county', 'County or region'],
  ['country', 'Country'],
  ['location', 'Location as you would write it'],
  ['currentTitle', 'Current job title'],
  ['currentCompany', 'Current employer'],
  ['yearsExperience', 'Years of experience', 'number'],
  ['headline', 'Headline'],
  ['linkedin', 'LinkedIn', 'url'],
  ['github', 'GitHub', 'url'],
  ['website', 'Website', 'url'],
  ['licenceNumber', 'Licence or registration number'],
  ['skills', 'Skills, separated by commas'],
  ['summary', 'Summary', 'textarea'],
];

let settings = null;

function buildForm(profile) {
  const form = $('profile');
  form.innerHTML = '';
  PROFILE_FIELDS.forEach(([key, text, type]) => {
    const label = document.createElement('label');
    label.htmlFor = 'p-' + key;
    label.textContent = text;
    const input = document.createElement(type === 'textarea' ? 'textarea' : 'input');
    input.id = 'p-' + key;
    input.name = key;
    if (type && type !== 'textarea') {
      input.type = type;
    }
    const value = profile[key];
    input.value = Array.isArray(value) ? value.join(', ') : value === undefined || value === null ? '' : value;
    form.append(label, input);
  });
}

function readForm() {
  const profile = Object.assign({}, settings.profile);
  PROFILE_FIELDS.forEach(([key]) => {
    profile[key] = $('p-' + key).value.trim();
  });
  profile.fullName = [profile.firstName, profile.lastName].filter(Boolean).join(' ');
  return profile;
}

function showKeyPage() {
  const url = settings.server.replace(/\/+$/, '') + '/me/autofill/';
  $('key-page').href = url;
  $('key-page').textContent = url;
}

function status(id, text, isError) {
  $(id).textContent = text;
  $(id).className = isError ? 'error' : 'muted';
}

async function connect() {
  const server = $('server').value.trim() || DEFAULT_SERVER;
  const key = $('key').value.trim();
  if (!key) {
    status('connect-status', 'Paste your key first.', true);
    return;
  }
  status('connect-status', 'Connecting...');
  try {
    const data = await request({ server, key }, '/api/autofill/profile/');
    settings = Object.assign(settings, { server, key, profile: data.profile, connectedAs: data.account || '' });
    await saveSettings({ server, key, profile: data.profile, connectedAs: settings.connectedAs });
    buildForm(settings.profile);
    showKeyPage();
    status('connect-status', 'Connected as ' + (settings.connectedAs || 'your account') + '. Your details are below.');
  } catch (error) {
    status('connect-status', error.message, true);
  }
}

async function disconnect() {
  settings.key = '';
  settings.connectedAs = '';
  $('key').value = '';
  await saveSettings({ key: '', connectedAs: '' });
  status('connect-status', 'Disconnected. Your details below are kept until you change them.');
}

async function save(event) {
  event.preventDefault();
  settings.profile = readForm();
  await saveSettings({ profile: settings.profile });
  status('save-status', 'Saved.');
}

async function start() {
  settings = await loadSettings();
  $('server').value = settings.server;
  $('key').value = settings.key;
  showKeyPage();
  buildForm(settings.profile);
  if (settings.connectedAs) {
    status('connect-status', 'Connected as ' + settings.connectedAs + '.');
  }
  $('server').addEventListener('change', () => {
    settings.server = $('server').value.trim() || DEFAULT_SERVER;
    showKeyPage();
  });
  $('connect').addEventListener('click', connect);
  $('disconnect').addEventListener('click', disconnect);
  $('save').addEventListener('click', save);
}

start();
