// Milestone Stone — the setup window's script (moved out of setup.html so the CSP can forbid inline scripts).
const api = window.setupAPI;
const I = window.StoneI18n;
const $ = id => document.getElementById(id);

let lang = 'tr';
let info = null;
let repos = [];               // from GitHub: { repo, private, branch, description }
let selected = new Set();     // "owner/name", lower case
let names = new Map();        // lower case -> "owner/name" as written
const plans = new Map();      // lower case -> 'checking' | true | false | null

function T(key, params) { return I.t(lang, key, params); }

function applyTexts() {
  document.documentElement.lang = lang;
  document.title = T('setup.title');
  for (const el of document.querySelectorAll('[data-t]')) el.textContent = T(el.dataset.t);
  $('filter').placeholder = T('setup.filter');
  if (info && info.login) $('who').textContent = T('setup.signedIn', { login: info.login });
  renderList();
}

function show(view) {
  for (const id of ['welcome', 'code', 'pick']) $(id).classList.toggle('hidden', id !== view);
  $('pickFoot').classList.toggle('hidden', view !== 'pick');
}

function note(text) {
  $('welcomeNote').textContent = text || '';
  $('welcomeNote').classList.toggle('hidden', !text);
}

// --- 1. Connect -----------------------------------------------------------------
$('language').onchange = async () => { lang = await api.setLanguage($('language').value); applyTexts(); };
api.onLanguage(l => { lang = l; applyTexts(); });

$('local').onclick = () => api.close();

$('connect').onclick = async () => {
  note('');
  $('connect').disabled = true;
  const res = await api.connect($('private').checked);
  $('connect').disabled = false;
  if (res.error === 'noClientId') { note(T('setup.noClientId')); return; }
  if (res.error) { note(T('setup.failed', { msg: res.message || res.error })); return; }
  $('userCode').textContent = res.userCode;
  show('code');
};
$('reopen').onclick = () => api.reopen();
$('cancel').onclick = () => { api.cancel(); show('welcome'); };

api.onAuth(async r => {
  if (r.ok) { info = await api.info(); openPicker(); return; }
  if (r.code === 'signedOut') return;
  show('welcome');
  note(r.code === 'expired' ? T('setup.expired') : r.code === 'denied' ? T('setup.denied') : T('setup.failed', { msg: r.message || r.code }));
});

// --- 2. Choose repositories -------------------------------------------------------
async function openPicker() {
  show('pick');
  $('who').textContent = info.login ? T('setup.signedIn', { login: info.login }) : '';
  $('disconnect').classList.toggle('hidden', !info.login);
  selected = new Set(info.watched.map(n => n.toLowerCase()));
  for (const n of info.watched) names.set(n.toLowerCase(), n);
  $('listNote').textContent = T('setup.loading');
  renderList();
  const res = await api.repos();
  if (res.error) {
    $('listNote').textContent = T('setup.failed', { msg: res.message || res.error });
    if (res.error === 'unauthorized' || res.error === 'noToken') { show('welcome'); note(T('setup.failed', { msg: res.message || res.error })); }
    return;
  }
  repos = res.repos;
  for (const r of repos) names.set(r.repo.toLowerCase(), r.repo);
  $('listNote').textContent = repos.length ? '' : T('setup.none');
  renderList();
  for (const key of selected) checkPlan(key);
}

$('disconnect').onclick = async () => {
  await api.disconnect();
  info = await api.info();
  repos = []; plans.clear();
  show('welcome');
};

$('filter').oninput = renderList;

function branchOf(key) {
  const r = repos.find(x => x.repo.toLowerCase() === key);
  return r ? r.branch : 'main';
}

async function checkPlan(key) {
  if (plans.has(key) && plans.get(key) !== null) return;
  plans.set(key, 'checking');
  renderList();
  plans.set(key, await api.hasPlan(names.get(key), branchOf(key)));
  renderList();
}

function renderList() {
  const ul = $('list');
  if (!ul || $('pick').classList.contains('hidden')) return;
  const q = $('filter').value.trim().toLowerCase();
  ul.innerHTML = '';
  // Watched repositories that are not in the user's own list (someone else's
  // public repository, or added by hand) come first, so they can be removed.
  const listed = new Set(repos.map(r => r.repo.toLowerCase()));
  const extra = [...selected].filter(k => !listed.has(k)).map(k => ({ repo: names.get(k) || k, manual: true, branch: 'main' }));
  for (const r of [...extra, ...repos]) {
    const key = r.repo.toLowerCase();
    if (q && !key.includes(q)) continue;
    ul.append(row(r, key));
  }
  $('count').textContent = T('setup.selected', { n: selected.size });
}

function row(r, key) {
  const li = document.createElement('li');
  const label = document.createElement('label');
  const box = document.createElement('input');
  box.type = 'checkbox';
  box.checked = selected.has(key);
  box.onchange = () => {
    if (box.checked) { selected.add(key); checkPlan(key); } else selected.delete(key);
    renderList();
  };
  const name = document.createElement('span'); name.className = 'name'; name.textContent = r.repo;
  label.append(box, name);
  if (r.private) { const b = document.createElement('span'); b.className = 'badge'; b.textContent = T('setup.private_badge'); label.append(b); }
  const plan = document.createElement('span'); plan.className = 'plan';
  const p = plans.get(key);
  if (p === 'checking') plan.textContent = T('setup.checking');
  else if (p === true) { plan.textContent = T('setup.hasPlan'); plan.classList.add('yes'); }
  else if (p === false) { plan.textContent = T('setup.noPlan'); plan.classList.add('no'); }
  label.append(plan);
  li.append(label);
  if (r.manual) { const d = document.createElement('div'); d.className = 'desc'; d.textContent = T('setup.manual'); li.append(d); }
  else if (r.description) { const d = document.createElement('div'); d.className = 'desc'; d.textContent = r.description; li.append(d); }

  // A ticked repository without a plan: create one on GitHub, or ask Claude.
  if (p === false && selected.has(key)) {
    const help = document.createElement('div'); help.className = 'help';
    help.append(T('setup.noPlanHelp'));
    const btns = document.createElement('div'); btns.className = 'row';
    const create = document.createElement('button'); create.className = 'small'; create.textContent = T('setup.createOnGithub');
    create.onclick = () => { api.createPlan(r.repo, r.branch); plans.delete(key); };
    const claude = document.createElement('button'); claude.className = 'small'; claude.textContent = T('setup.askClaude');
    claude.onclick = () => { api.copy(T('setup.claudePrompt', { repo: r.repo })); claude.textContent = T('setup.copied'); };
    btns.append(create, claude); help.append(btns); li.append(help);
  }
  return li;
}

$('save').onclick = async () => {
  $('save').disabled = true;
  const list = [...selected].map(k => {
    const r = repos.find(x => x.repo.toLowerCase() === k);
    return r ? { repo: r.repo, branch: r.branch } : names.get(k) || k;
  });
  const res = await api.save(list);
  $('save').disabled = false;
  $('listNote').textContent = res.ok ? T('setup.saved') : T('setup.failed', { msg: res.message });
  window.scrollTo(0, 0);
  $('pick').scrollIntoView();
};
$('close').onclick = () => api.close();

// When the user comes back from creating a plan on GitHub, look again.
window.addEventListener('focus', () => { for (const key of selected) if (!plans.has(key)) checkPlan(key); });

(async () => {
  info = await api.info();
  lang = info.lang;
  $('language').value = info.language;
  applyTexts();
  if (info.canList) openPicker(); else show('welcome');
})();
