const $ = (id) => document.getElementById(id);
let settings = null;
let tabId = null;
let page = { url: '', title: '', text: '' };
let questions = [];

async function inFrames(func, args) {
  await ext.scripting.executeScript({ target: { tabId, allFrames: true }, files: ['src/fields.js', 'src/page.js'] });
  const results = await ext.scripting.executeScript({ target: { tabId, allFrames: true }, func, args: args || [] });
  return results.filter((item) => item && item.result);
}

function say(text, isError) {
  $('status').textContent = text;
  $('status').className = isError ? 'error' : '';
}

function profileName(profile) {
  return profile.fullName || [profile.firstName, profile.lastName].filter(Boolean).join(' ');
}

function showWho() {
  const name = profileName(settings.profile);
  if (!name && !settings.profile.email) {
    $('who').innerHTML = '';
    $('who').append('No profile yet. ', link('Set it up', openSettings));
    $('fill').disabled = true;
    return;
  }
  $('who').textContent = 'Filling as ' + (name || settings.profile.email)
    + (settings.connectedAs ? ', from your Monica account.' : ', from your saved details.');
}

function link(text, onClick) {
  const a = document.createElement('a');
  a.href = '#';
  a.textContent = text;
  a.addEventListener('click', (event) => {
    event.preventDefault();
    onClick();
  });
  return a;
}

function openSettings() {
  ext.runtime.openOptionsPage();
  window.close();
}

function row(text, note) {
  const div = document.createElement('div');
  div.className = 'row';
  div.textContent = text;
  if (note) {
    const span = document.createElement('span');
    span.className = 'muted';
    span.textContent = ' ' + note;
    div.append(span);
  }
  return div;
}

async function scan() {
  const results = await inFrames(() => globalThis.MonicaAutofill.scan());
  const top = results.find((item) => item.frameId === 0) || results[0];
  if (top) {
    page = { url: top.result.url, title: top.result.title, text: top.result.text };
  }
  questions = [];
  results.forEach((item) => {
    item.result.fields.forEach((field) => {
      if (field.kind === 'question' && field.empty) {
        questions.push({ frameId: item.frameId, ref: field.ref, label: field.label });
      }
    });
  });
  showQuestions();
}

function showQuestions() {
  $('questions-section').classList.toggle('hidden', !questions.length);
  $('questions').innerHTML = '';
  questions.forEach((question) => $('questions').append(row(question.label)));
  if (!settings.key) {
    $('questions-note').textContent = 'Connect your Monica account in Settings to draft answers to these from your CV.';
    $('draft').classList.add('hidden');
  } else {
    $('questions-note').textContent = 'Drafts use only what is in your CV. Read and edit each one before you use it.';
  }
}

async function fillPage() {
  say('Filling...');
  const results = await inFrames((profile) => globalThis.MonicaAutofill.fill(profile, {}), [settings.profile]);
  const filled = results.reduce((sum, item) => sum + item.result.filled.length, 0);
  const left = results.flatMap((item) => item.result.left);
  say(filled ? 'Filled ' + filled + ' field' + (filled === 1 ? '' : 's') + '. Check them before you submit.' : 'Nothing here matched your details.');
  $('left').innerHTML = '';
  left.filter((item) => item.kind !== 'question').forEach((item) => {
    $('left').append(row(item.label, item.kind === 'sensitive' ? '(answer this yourself)' : ''));
  });
  $('left-section').classList.toggle('hidden', !$('left').children.length);
}

async function draftAnswers() {
  $('draft').disabled = true;
  say('Drafting answers...');
  try {
    const data = await request(settings, '/api/autofill/answers/', {
      questions: questions.map((question) => question.label),
      page,
    });
    $('questions').innerHTML = '';
    questions.forEach((question, index) => {
      const label = document.createElement('label');
      label.textContent = question.label;
      const box = document.createElement('textarea');
      box.value = (data.answers || [])[index] || '';
      box.dataset.index = index;
      $('questions').append(label, box);
    });
    $('draft').classList.add('hidden');
    $('use').classList.remove('hidden');
    say(data.limit ? 'Drafted. ' + data.used + ' of ' + data.limit + ' drafts used this month.' : 'Drafted.');
  } catch (error) {
    say(error.message, true);
    $('draft').disabled = false;
  }
}

async function useAnswers() {
  const byFrame = {};
  document.querySelectorAll('#questions textarea').forEach((box) => {
    const question = questions[Number(box.dataset.index)];
    const text = box.value.trim();
    if (text) {
      byFrame[question.frameId] = byFrame[question.frameId] || {};
      byFrame[question.frameId][question.ref] = text;
    }
  });
  let count = 0;
  for (const [frameId, answers] of Object.entries(byFrame)) {
    const results = await ext.scripting.executeScript({
      target: { tabId, frameIds: [Number(frameId)] },
      func: (given) => globalThis.MonicaAutofill.fill({}, given),
      args: [answers],
    });
    results.forEach((item) => { count += item.result ? item.result.filled.length : 0; });
  }
  say('Filled ' + count + ' answer' + (count === 1 ? '' : 's') + '. Read them on the page before you submit.');
}

async function start() {
  settings = await loadSettings();
  showWho();
  const [tab] = await ext.tabs.query({ active: true, currentWindow: true });
  tabId = tab && tab.id;
  $('settings').addEventListener('click', openSettings);
  $('fill').addEventListener('click', () => fillPage().catch((error) => say(error.message, true)));
  $('draft').addEventListener('click', draftAnswers);
  $('use').addEventListener('click', () => useAnswers().catch((error) => say(error.message, true)));
  try {
    await scan();
  } catch (error) {
    say('Autofill cannot run on this page.', true);
    $('fill').disabled = true;
  }
}

start();
