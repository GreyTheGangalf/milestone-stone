// Milestone Stone — Windows desktop widget (Electron)
const { app, BrowserWindow, ipcMain, screen, net, powerMonitor, Tray, Menu, Notification, nativeImage, shell, clipboard, safeStorage, session } = require('electron');
const os = require('os');
const path = require('path');
const fs = require('fs');
const { createStore } = require('./store');
const { createGithubPoller } = require('./remote');
const { loadSources, cacheFile, readCache, mostRecent, seedFromLegacy, shortName, emptyPlan, readRawConfig, watchedNames, withRepos, saveRawConfig } = require('./sources');
const { SIZES, SCALE_STEP, clampScale, sizeName, loadPrefs, savePrefs } = require('./prefs');
const { findNewlyCompleted, findNewlySealed, completionMessage, progressSummary } = require('./notify');
const { localDay, addDay, loadActivity, saveActivity, madeProgress, summary } = require('./stats');
const { resolveLanguage, t } = require('./i18n');
const auth = require('./github-auth');
const { skillTarget, isInstalled, installSkill } = require('./skill-install');

// The state file lives in a fixed place so the skill can read and write it too:
// %USERPROFILE%\.milestone-stone\milestones.json
const DATA_DIR = path.join(os.homedir(), '.milestone-stone');
const DATA_FILE = path.join(DATA_DIR, 'milestones.json');
// Optional: %USERPROFILE%\.milestone-stone\config.json switches to GitHub mode
// and lists the repositories to watch. Without it the widget works on the
// local file only. See config.example.json.
const CONFIG_FILE = path.join(DATA_DIR, 'config.json');
// GitHub mode: a local copy of each watched repository's milestones.json.
const REPOS_DIR = path.join(DATA_DIR, 'repos');
const TEMPLATE_FILE = path.join(__dirname, 'milestones.json');
// Preferences of this computer (size, position, always on top, notifications, sound).
const PREFS_FILE = path.join(DATA_DIR, 'prefs.json');
// Days with progress, for the streak.
const ACTIVITY_FILE = path.join(DATA_DIR, 'activity.json');
// "Connect with GitHub": the token, encrypted for this Windows user (v0.8).
const AUTH_FILE = path.join(DATA_DIR, 'auth.json');
// The first copy of a watched repository's plan before it is pulled (v0.8).
const NEW_PLAN_FILE = path.join(DATA_DIR, 'new-plan.json');
// The Claude skill that comes with the app (v1.0). The installer puts it next
// to app.asar (extraResources in package.json), so it can be copied as files.
const SKILL_SOURCE = app.isPackaged
  ? path.join(process.resourcesPath, 'skills', 'milestone-stone')
  : path.join(__dirname, 'skills', 'milestone-stone');
const SKILL_TARGET = skillTarget(os.homedir());

const ICON_DIR = path.join(__dirname, 'assets');
const TRAY_ICON = path.join(ICON_DIR, process.platform === 'win32' ? 'icon.ico' : 'icon.png');
const NOTIFY_ICON = path.join(ICON_DIR, 'icon.png');

// Window size for the open plan at 100%. The page is zoomed by the same factor.
const BASE_W = 340, BASE_H = 500, MARGIN = 8;
// Size of the closed stone at 100%, from the bottom right corner of the window
// (12 px margin + the stone at 27% of 300 x 450). Used to keep it on screen.
const STONE_W = 12 + 300 * 0.27, STONE_H = 12 + 450 * 0.27;
const CLOSED_SCALE = 0.27;

// The sealing sound plays without a click when the skill seals a stone.
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

let store = null;                  // reads and writes the file the stone shows now
let dataFile = DATA_FILE;          // that file: milestones.json, or a repository's copy in repos\
let sources = null;                // GitHub mode: { intervalMinutes, repos }; null in local mode
let active = null;                 // GitHub mode: the repository the stone shows
const pollers = new Map();         // repository key -> poller
const lastSeen = new Map();        // file -> copy of the plan we last saw, to spot new completions and ticks

let win = null;
let tray = null;
let prefs = null;
let activity = { days: [] };
let lang = 'tr';                   // language of the texts: 'tr' or 'en' (prefs.language, or the OS)
let account = null;                // { token, login, scope } after "Connect with GitHub"
let configText = null;             // config.json as last read, to spot changes made from outside
let setupWin = null;               // the setup window, while it is open
let login = null;                  // the device flow in progress: { device, abort }
let hidden = false;                // hidden to the tray for this run only
let drag = null;                   // window position when a drag started
let cardOpen = false;
let boundsBeforeOpen = null;       // where the window was before the open plan was moved on screen
let restoreTimer = null;
const liveNotifications = new Set(); // keeps notifications alive so their click handler works

// Only one stone at a time. Starting it again (for example by hand after it
// started with Windows) shows the running stone instead.
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', showStone);
  app.whenReady().then(start);
}

// The Windows display language(s), most preferred first.
function systemLanguages() {
  try { if (app.getPreferredSystemLanguages) { const l = app.getPreferredSystemLanguages(); if (l && l.length) return l; } } catch { }
  return [app.getLocale()];
}

// A text in the stone's language (see i18n.js).
function T(key, params) { return t(lang, key, params); }

function setLanguage(choice) {
  prefs.language = choice;
  lang = resolveLanguage(choice, systemLanguages());
  updatePrefs();
  sendView();
  if (setupWin && !setupWin.isDestroyed()) setupWin.webContents.send('setup:lang', lang);
}

function snapshot(state) {
  return state ? JSON.parse(JSON.stringify(state)) : null;
}

function start() {
  // Windows shows notifications only for an app with an AppUserModelID.
  // While developing (npm start) the app is electron.exe itself.
  app.setAppUserModelId(app.isPackaged ? 'com.greythegangalf.milestone-stone' : process.execPath);
  // No default menu: its Ctrl + / Ctrl - shortcuts would zoom the page
  // without resizing the window.
  Menu.setApplicationMenu(null);

  fs.mkdirSync(DATA_DIR, { recursive: true });
  prefs = loadPrefs(PREFS_FILE);
  lang = resolveLanguage(prefs.language, systemLanguages());
  activity = loadActivity(ACTIVITY_FILE);
  account = auth.loadAuth(AUTH_FILE, safeStorage);
  sources = readSources();
  if (sources) active = startingRepo();
  openStore(active ? cacheFile(REPOS_DIR, active) : DATA_FILE, active);

  createWindow();
  createTray();
  startPollers();
  powerMonitor.on('resume', pollAllNow);

  // config.json can change from outside too: the skill adds a repository it
  // found a plan in ("stone.js watch"), or the user edits it by hand.
  fs.watchFile(CONFIG_FILE, { interval: 2000 }, () => {
    if (readConfigText() !== configText) reloadSources();
  });

  // First start: open the setup window. Someone who already has a
  // config.json (v0.3-v0.7) set the stone up by hand and is not asked again.
  if (!prefs.setupDone) {
    if (fs.existsSync(CONFIG_FILE)) { prefs.setupDone = true; updatePrefs(); }
    else openSetup();
  }

  // Right after Windows starts, the screen size and the taskbar may not be
  // settled yet, so the corner moves. Place the stone again when the screen
  // changes, and a few times during the first half minute.
  for (const ev of ['display-metrics-changed', 'display-added', 'display-removed']) screen.on(ev, placeWindow);
  for (const ms of [2000, 8000, 30000]) setTimeout(placeWindow, ms);
  powerMonitor.on('resume', placeWindow);
  powerMonitor.on('unlock-screen', placeWindow);
}

// Shows `file` on the stone: reads it (from the template if it is missing)
// and watches it. Refreshes the stone when the file changes from outside (the
// skill, a hand edit, a pull from GitHub). The store filters out the widget's
// own writes and half-written/corrupt files.
// `repo` is the watched repository the file belongs to (GitHub mode). Until
// its plan is pulled, the stone shows a small empty plan named after it.
// In local mode a missing file starts as a small plan in the user's language
// (v1.0); milestones.json in the app is only the last fallback.
function openStore(file, repo = null) {
  if (store) fs.unwatchFile(dataFile);
  dataFile = file;
  let templateFile = TEMPLATE_FILE;
  if (!fs.existsSync(file)) {
    const name = repo ? shortName(repo) : T('plan.localProject');
    try { writeJson(NEW_PLAN_FILE, emptyPlan(name, lang)); templateFile = NEW_PLAN_FILE; }
    catch (e) { console.warn(`[milestone-stone] could not write ${NEW_PLAN_FILE}: ${e.message}`); }
  }
  store = createStore({ dataFile, templateFile });
  const state = store.init();
  if (!lastSeen.has(dataFile)) lastSeen.set(dataFile, snapshot(state));
  fs.watchFile(dataFile, { interval: 1000 }, () => {
    if (store.checkExternalChange()) externalChange();
  });
  return state;
}

function writeJson(file, obj) {
  fs.writeFileSync(file, JSON.stringify(obj, null, 2), 'utf8');
}

function createWindow() {
  win = new BrowserWindow({
    ...windowBounds(),
    show: false,
    transparent: true, frame: false, resizable: false,
    skipTaskbar: true, hasShadow: false, focusable: true,
    alwaysOnTop: prefs.alwaysOnTop,
    icon: NOTIFY_ICON,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true }
  });
  win.setIgnoreMouseEvents(true, { forward: true });
  win.loadFile('index.html');

  win.webContents.on('did-finish-load', () => { win.webContents.setZoomFactor(openScale()); sendView(); sendSource(false); });
  // The stone always shows when the app starts, even if it was hidden last time.
  win.once('ready-to-show', () => { placeWindow(); win.showInactive(); });

  // Ctrl + mouse wheel over the stone: fine size adjustment.
  win.webContents.on('zoom-changed', (_e, direction) => {
    setScale(prefs.scale + (direction === 'in' ? SCALE_STEP : -SCALE_STEP));
  });

  // Keep the stone if the window is closed some other way (e.g. Alt+F4): hide it to the tray.
  win.on('close', (e) => {
    if (!app.isQuitting) { e.preventDefault(); hideStone(); }
  });
}

// --- Size and position ------------------------------------------------------
// The open plan never gets smaller than 100%, so its text stays readable even
// when the stone itself is small. The window is sized for the open plan; the
// closed stone is shrunk inside the page (see sendView).
function openScale() { return Math.max(1, prefs.scale); }

function sendView() {
  if (!win || win.isDestroyed()) return;
  win.webContents.send('view', { closedScale: CLOSED_SCALE * prefs.scale / openScale(), sound: prefs.sound, lang });
}

// The window's bottom right corner is anchored to the bottom right corner of
// the primary screen's work area (the screen without the taskbar), moved by
// the saved position. Anchoring to the corner keeps the stone in the same
// place when the screen size or the taskbar changes.
function windowBounds() {
  const s = openScale();
  const width = Math.round(BASE_W * s), height = Math.round(BASE_H * s);
  const wa = screen.getPrimaryDisplay().workArea;
  const off = prefs.position || { right: MARGIN, bottom: MARGIN };
  return keepStoneOnScreen({ x: wa.x + wa.width - width - off.right, y: wa.y + wa.height - height - off.bottom, width, height });
}

// The window is mostly transparent; only the closed stone in its bottom right
// corner has to stay inside the work area of the screen it is on.
function keepStoneOnScreen(b) {
  const wa = screen.getDisplayMatching(b).workArea;
  const sw = Math.round(STONE_W * prefs.scale), sh = Math.round(STONE_H * prefs.scale);
  const right = Math.min(Math.max(b.x + b.width, wa.x + sw), wa.x + wa.width);
  const bottom = Math.min(Math.max(b.y + b.height, wa.y + sh), wa.y + wa.height);
  return { ...b, x: right - b.width, y: bottom - b.height };
}

// The whole window inside the work area, for the open plan.
function keepWindowOnScreen(b) {
  const wa = screen.getDisplayMatching(b).workArea;
  const x = Math.min(Math.max(b.x, wa.x), wa.x + wa.width - b.width);
  const y = Math.min(Math.max(b.y, wa.y), wa.y + wa.height - b.height);
  return { ...b, x, y };
}

function placeWindow() {
  if (!win || win.isDestroyed() || drag || cardOpen) return;
  win.setBounds(windowBounds());
}

// Saves where the window is now, as distances from the primary screen's corner.
function rememberPosition(b) {
  const wa = screen.getPrimaryDisplay().workArea;
  prefs.position = { right: wa.x + wa.width - (b.x + b.width), bottom: wa.y + wa.height - (b.y + b.height) };
  updatePrefs();
}

function resetPosition() {
  prefs.position = null;
  updatePrefs();
  placeWindow();
}

function setScale(value) {
  const scale = clampScale(value);
  if (scale === prefs.scale) return;
  prefs.scale = scale;
  if (win && !win.isDestroyed()) {
    if (!cardOpen) win.setBounds(windowBounds());
    win.webContents.setZoomFactor(openScale());
    sendView();
  }
  updatePrefs();
}

// Opening the plan near the top or left edge would push it off screen: move
// the window in for as long as the plan is open, then put it back.
function setCardOpen(open) {
  if (!win || win.isDestroyed()) return;
  clearTimeout(restoreTimer);
  if (open) {
    cardOpen = true;
    const b = win.getBounds();
    const inside = keepWindowOnScreen(b);
    if (inside.x !== b.x || inside.y !== b.y) {
      if (!boundsBeforeOpen) boundsBeforeOpen = b;
      win.setBounds(inside);
    }
  } else {
    // Wait for the closing animation before moving back.
    restoreTimer = setTimeout(() => {
      cardOpen = false;
      if (boundsBeforeOpen) { boundsBeforeOpen = null; placeWindow(); }
    }, 700);
  }
}

function updatePrefs() {
  try { savePrefs(PREFS_FILE, prefs); }
  catch (e) { console.warn(`[milestone-stone] could not save ${PREFS_FILE}: ${e.message}`); }
  updateTrayMenu();
}

function showStone() {
  if (!win || win.isDestroyed()) return;
  hidden = false;
  win.show();
  win.moveTop();   // bring it to the front once, even when it is not "always on top"
  updateTrayMenu();
}

function hideStone() {
  if (!win || win.isDestroyed()) return;
  hidden = true;
  win.hide();
  updateTrayMenu();
}

function setAlwaysOnTop(on) {
  prefs.alwaysOnTop = on;
  if (win && !win.isDestroyed()) win.setAlwaysOnTop(on);
  updatePrefs();
}

// --- Start with Windows ------------------------------------------------------
// While developing, Windows has to start electron.exe with this folder as the
// app; the packaged .exe needs no arguments.
function loginItemOptions() {
  return app.isPackaged ? {} : { path: process.execPath, args: [path.resolve(app.getAppPath())] };
}
function opensAtLogin() {
  try { return app.getLoginItemSettings(loginItemOptions()).openAtLogin; } catch { return false; }
}
function setOpenAtLogin(on) {
  app.setLoginItemSettings({ openAtLogin: on, ...loginItemOptions() });
  updateTrayMenu();
}

// --- Claude skill (v1.0) -------------------------------------------------------
// Copies the bundled skill to %USERPROFILE%\.claude\skills\milestone-stone for
// Claude Code and opens that folder (claude.ai takes it as a zip upload).
function installClaudeSkill() {
  let title, body;
  try {
    const { updated } = installSkill(SKILL_SOURCE, SKILL_TARGET);
    title = T(updated ? 'skill.updatedTitle' : 'skill.installedTitle');
    body = T('skill.installedBody');
    shell.openPath(SKILL_TARGET);
  } catch (e) {
    console.warn(`[milestone-stone] could not install the skill: ${e.message}`);
    title = T('skill.failedTitle');
    body = e.message;
  }
  if (Notification.isSupported()) new Notification({ title, body, icon: NOTIFY_ICON }).show();
  updateTrayMenu();
}

// --- Tray (the hidden icons next to the clock) ---------------------------------
// Windows shows an empty slot when the tray image cannot be read, so fall back
// to the PNG (scaled to tray size) if the .ico is missing or unreadable.
function trayImage() {
  let img = nativeImage.createFromPath(TRAY_ICON);
  if (img.isEmpty()) {
    console.warn(`[milestone-stone] could not read tray icon ${TRAY_ICON}, using ${NOTIFY_ICON}`);
    img = nativeImage.createFromPath(NOTIFY_ICON);
    if (!img.isEmpty()) img = img.resize({ width: 16, height: 16, quality: 'best' });
  }
  if (img.isEmpty()) console.warn(`[milestone-stone] no tray icon found in ${ICON_DIR}`);
  return img;
}

function createTray() {
  tray = new Tray(trayImage());
  // Left click always brings the stone to the front (it may be behind windows).
  // Hiding is in the menu and on the stone itself.
  tray.on('click', showStone);
  updateTrayMenu();
}

function updateTrayMenu() {
  if (!tray) return;
  const current = sizeName(prefs.scale);
  const pct = (scale) => (lang === 'tr' ? `%${Math.round(scale * 100)}` : `${Math.round(scale * 100)}%`);
  const sizeItem = (name, key) => ({
    label: `${T(key)} (${pct(SIZES[name])})`, type: 'radio', checked: current === name,
    click: () => setScale(SIZES[name])
  });
  const sizeMenu = [sizeItem('small', 'tray.small'), sizeItem('medium', 'tray.medium'), sizeItem('large', 'tray.large')];
  if (!current) sizeMenu.push({ label: `${T('tray.custom')} (${pct(prefs.scale)})`, type: 'radio', checked: true, enabled: false });
  sizeMenu.push({ type: 'separator' }, { label: T('tray.fineTune'), enabled: false });

  const langItem = (choice, label) => ({ label, type: 'radio', checked: prefs.language === choice, click: () => setLanguage(choice) });

  const template = [
    { label: hidden ? T('tray.show') : T('tray.hide'), click: () => (hidden ? showStone() : hideStone()) },
    ...projectMenu(),
    { label: account || sources ? T('tray.repos') : T('tray.connect'), click: openSetup },
    { type: 'separator' },
    { label: T('tray.size'), submenu: sizeMenu },
    { label: T('tray.resetPosition'), enabled: !!prefs.position, click: resetPosition },
    { label: T('tray.alwaysOnTop'), type: 'checkbox', checked: prefs.alwaysOnTop, click: (i) => setAlwaysOnTop(i.checked) },
    { label: T('tray.openAtLogin'), type: 'checkbox', checked: opensAtLogin(), click: (i) => setOpenAtLogin(i.checked) },
    {
      label: T('tray.language'), submenu: [
        langItem('auto', T('tray.langAuto')), { type: 'separator' },
        langItem('tr', 'Türkçe'), langItem('en', 'English')
      ]
    },
    { type: 'separator' },
    {
      label: T('tray.notifications'), type: 'checkbox', checked: prefs.notifications,
      click: (i) => { prefs.notifications = i.checked; updatePrefs(); }
    },
    {
      label: T('tray.sound'), type: 'checkbox', checked: prefs.sound,
      click: (i) => { prefs.sound = i.checked; updatePrefs(); sendView(); }
    },
    {
      label: T('tray.try'), submenu: [
        { label: T('tray.tryNotification'), click: () => showCompletion(sampleMilestone(), true) },
        { label: T('tray.trySeal'), click: () => { showStone(); notifyRenderer('play-seal'); } }
      ]
    }
  ];
  template.push({ type: 'separator' }, { label: isInstalled(SKILL_TARGET) ? T('tray.updateSkill') : T('tray.installSkill'), click: installClaudeSkill });
  if (pollers.size) template.push({ label: T('tray.pullNow'), click: pollAllNow });
  if (account) template.push({ label: T('tray.disconnect', { login: account.login || 'GitHub' }), click: disconnect });
  template.push({ type: 'separator' }, { label: T('tray.quit'), click: quit });

  tray.setContextMenu(Menu.buildFromTemplate(template));
  const state = store.read();
  const { streak } = summary(state, activity);
  const where = active ? ` · ${shortName(active)}` : '';
  // Windows cuts tray tooltips at 127 characters.
  tray.setToolTip((progressSummary(state, lang) + where + (streak > 1 ? ` · ${T('tray.streak', { n: streak })}` : '')).slice(0, 127));
}

// "Proje" in the tray menu: follow the most recent change, or keep one repository.
function projectMenu() {
  if (!sources) return [];
  const pinned = prefs.repo && sources.repos.some(r => r.key === prefs.repo) ? prefs.repo : null;
  const items = [{
    label: T('tray.auto'), type: 'radio', checked: !pinned,
    click: () => { prefs.repo = null; updatePrefs(); followMostRecent(); }
  }, { type: 'separator' }];
  const prefix = `${T('appName')} · `;
  for (const r of sources.repos) {
    const s = readCache(cacheFile(REPOS_DIR, r));
    items.push({
      label: `${r.repo}  ·  ${s ? progressSummary(s, lang).slice(prefix.length) : T('tray.notPulled')}`,
      type: 'radio', checked: pinned === r.key, enabled: !!s || r === active,
      click: () => { prefs.repo = r.key; updatePrefs(); switchTo(r); }
    });
  }
  return [{ label: T('tray.project', { name: active ? shortName(active) : '-' }), submenu: items }];
}

function quit() {
  app.isQuitting = true;
  app.quit();
}

// --- Streak -------------------------------------------------------------------
// A day counts for the streak when at least one more item is done than before,
// whether the tick came from the stone, the skill or GitHub.
function recordProgress(prev, next) {
  if (!madeProgress(prev, next)) return;
  const today = localDay();
  if (activity.days.includes(today)) return;
  activity = addDay(activity, today);
  try { saveActivity(ACTIVITY_FILE, activity); }
  catch (e) { console.warn(`[milestone-stone] could not save ${ACTIVITY_FILE}: ${e.message}`); }
}

function stateChanged(state) {
  recordProgress(lastSeen.get(dataFile), state);
  lastSeen.set(dataFile, snapshot(state));
  notifyRenderer('stats-changed');
  updateTrayMenu();
}

// --- Completion notifications ----------------------------------------------
// Called whenever the state file changed from outside (the skill, a hand edit,
// or a pull from GitHub). Ticks made on the stone itself do not notify: the
// user is looking at the stone then and the seal button shows up anyway.
function externalChange() {
  notifyRenderer('external-change');
  const state = store.read();
  if (prefs.notifications) {
    for (const m of findNewlyCompleted(lastSeen.get(dataFile), state)) showCompletion(m, false, active);
  }
  stateChanged(state);
}

function sampleMilestone() {
  const state = store.read();
  return (state && state.milestones[state.current]) || { id: 'M0', title: '' };
}

// `source` is the repository the milestone belongs to (GitHub mode). Its name
// goes in the title when more than one repository is watched, and clicking the
// notification shows that repository's plan.
function showCompletion(m, force = false, source = null) {
  if (!Notification.isSupported()) { console.warn('[milestone-stone] notifications are not supported here'); return; }
  if (!force && !prefs.notifications) return;
  const msg = completionMessage(m, Math.random, lang);
  const title = source && sources && sources.repos.length > 1 ? `${shortName(source)} · ${msg.title}` : msg.title;
  const n = new Notification({ title, body: msg.body, icon: NOTIFY_ICON, silent: false });
  liveNotifications.add(n);
  const release = () => liveNotifications.delete(n);
  n.on('click', () => {
    if (source && source !== active) {
      // If the stone was kept on one repository, keep it on this one now,
      // so the tray menu and the next pulls agree with what is shown.
      if (prefs.repo) { prefs.repo = source.key; updatePrefs(); }
      switchTo(source);
    }
    showStone(); notifyRenderer('open-card'); release();
  });
  n.on('close', release);
  n.on('failed', (_e, err) => { console.warn(`[milestone-stone] notification failed: ${err}`); release(); });
  n.show();
}

// --- GitHub mode: several repositories ------------------------------------------
// Each watched repository is pulled every few minutes into its own local copy
// (repos\<owner>__<name>.json). The local copy stays the cache, so on a network
// error or an offline start the stone shows the last state it had. Ticks made
// on the stone go to the copy of the repository shown, and a pull never removes
// them (see keepLocalTicks in remote.js).
// A private repository needs a token in config.json (see README).
function readSources() {
  configText = readConfigText();
  try { return loadSources(CONFIG_FILE, process.env, { token: account ? account.token : '' }); }
  catch (e) { console.warn(`[milestone-stone] ${CONFIG_FILE} ignored, staying in local mode: ${e.message}`); return null; }
}

function readConfigText() {
  try { return fs.readFileSync(CONFIG_FILE, 'utf8'); } catch { return null; }
}

function cacheStates() {
  const states = new Map();
  for (const r of sources.repos) states.set(r.key, readCache(cacheFile(REPOS_DIR, r)));
  return states;
}

// The repository to show when the app starts: the one picked in the tray, or
// the one changed last. Before v0.7 the single repository was kept in
// milestones.json; its copy (with the ticks made on the stone) becomes the
// first repository's copy.
function startingRepo() {
  const first = sources.repos[0];
  // Only for the v0.3 config ("github": {...}). A new user who connects in the
  // setup window starts from the repositories' own plans, not the local one.
  if (hasLegacyConfig() && seedFromLegacy(DATA_FILE, cacheFile(REPOS_DIR, first))) {
    console.log(`[milestone-stone] moved the plan in ${DATA_FILE} to the copy of ${first.repo}`);
  }
  const pinned = sources.repos.find(r => r.key === prefs.repo);
  return pinned || mostRecent(sources.repos, cacheStates()) || first;
}

function hasLegacyConfig() {
  try { const raw = readRawConfig(CONFIG_FILE); return !!(raw.github && raw.github.repo && !Array.isArray(raw.repos)); }
  catch { return false; }
}

function startPollers() {
  if (!sources) return;
  fs.mkdirSync(REPOS_DIR, { recursive: true });
  for (const r of sources.repos) {
    const file = cacheFile(REPOS_DIR, r);
    if (!lastSeen.has(file)) lastSeen.set(file, readCache(file));
  }
  sources.repos.forEach((r, i) => {
    const poller = createGithubPoller({
      config: r,
      dataFile: cacheFile(REPOS_DIR, r),
      fetch: net.fetch,   // Chromium's network stack: follows the Windows proxy settings
      onUpdate: () => repoUpdated(r)
    });
    pollers.set(r.key, poller);
    // A few seconds apart, so the first pulls do not all go out at once.
    setTimeout(() => poller.start(), i * 3000);
    console.log(`[milestone-stone] GitHub mode: ${r.repo}/${r.path} (${r.branch}), every ${r.intervalMinutes} min`
      + (r.token ? ', with token' : ''));
  });
  updateTrayMenu();
}

function stopPollers() {
  for (const p of pollers.values()) p.stop();
  pollers.clear();
}

// config.json or the GitHub sign-in changed: watch the new list of
// repositories without restarting the app. The stone stays on the repository
// it shows if that one is still watched.
function reloadSources() {
  stopPollers();
  const shownKey = active ? active.key : null;
  sources = readSources();
  if (sources) {
    active = sources.repos.find(r => r.key === shownKey) || startingRepo();
    if (!shownKey || active.key !== shownKey) openStore(cacheFile(REPOS_DIR, active), active);
  } else {
    active = null;
    if (dataFile !== DATA_FILE) openStore(DATA_FILE);
  }
  console.log(`[milestone-stone] ${sources ? sources.repos.length + ' repositories' : 'local mode'} after a config change`);
  sendSource(true);
  notifyRenderer('stats-changed');
  startPollers();
  updateTrayMenu();
}

function pollAllNow() {
  for (const p of pollers.values()) p.pollNow();
}

// A pull wrote new content into a repository's copy.
function repoUpdated(r) {
  if (r === active) {
    if (store.checkExternalChange()) externalChange();
    return;
  }
  const file = cacheFile(REPOS_DIR, r);
  const state = readCache(file);
  if (!state) return;
  const pinned = sources.repos.some(x => x.key === prefs.repo);
  if (!pinned && mostRecent(sources.repos, cacheStates()) === r) {
    switchTo(r);   // plays the seal there if this change sealed a stone
    return;
  }
  // Not shown: notify about a completion there, and remember what we saw.
  const before = lastSeen.get(file);
  if (prefs.notifications) for (const m of findNewlyCompleted(before, state)) showCompletion(m, false, r);
  if (before) recordProgress(before, state);
  lastSeen.set(file, snapshot(state));
  updateTrayMenu();
}

// In "Otomatik" mode, show the repository changed last.
function followMostRecent() {
  const r = mostRecent(sources.repos, cacheStates());
  if (r && r !== active) switchTo(r);
  else updateTrayMenu();
}

// Shows another repository's plan. If that plan sealed a stone since we last
// saw it, the stone plays the cut for it.
function switchTo(r) {
  if (!sources || r === active) { updateTrayMenu(); return; }
  const file = cacheFile(REPOS_DIR, r);
  const before = lastSeen.get(file);
  active = r;
  const state = openStore(file, r);
  const sealed = findNewlySealed(before, state);
  if (before && prefs.notifications) for (const m of findNewlyCompleted(before, state)) showCompletion(m, false, r);
  if (before) recordProgress(before, state);
  lastSeen.set(file, snapshot(state));
  sendSource(true);
  if (sealed.length) notifyRenderer('play-seal', sealed[sealed.length - 1].id);
  notifyRenderer('stats-changed');
  updateTrayMenu();
}

// Tells the page which repository it shows (for the label on the stone).
// `reload` asks it to load the plan again without treating it as a change.
function sendSource(reload) {
  notifyRenderer('source', {
    name: active ? shortName(active) : '',
    full: active ? active.repo : '',
    count: sources ? sources.repos.length : 0,
    reload
  });
}

function notifyRenderer(channel, data) {
  if (win && !win.isDestroyed()) win.webContents.send(channel, data);
}

// --- Setup window: connect with GitHub, choose repositories (v0.8) ------------
// Opens on the first start and from the tray. Nothing here needs config.json
// to be edited by hand: the window writes it (keeping what is already there)
// and the stone picks up the new list right away.
function openSetup() {
  if (setupWin && !setupWin.isDestroyed()) { setupWin.show(); setupWin.focus(); return; }
  setupWin = new BrowserWindow({
    width: 560, height: 680, minWidth: 460, minHeight: 520,
    title: T('setup.title'), icon: NOTIFY_ICON, autoHideMenuBar: true, show: false,
    backgroundColor: '#1c1a17',
    webPreferences: { preload: path.join(__dirname, 'setup-preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true }
  });
  setupWin.loadFile('setup.html');
  setupWin.once('ready-to-show', () => setupWin.show());
  setupWin.on('closed', () => {
    setupWin = null;
    cancelLogin();
    // Closing the window once counts as done: it does not open again on
    // the next start. The tray menu can always open it.
    if (!prefs.setupDone) { prefs.setupDone = true; updatePrefs(); }
  });
}

function sendSetup(channel, data) {
  if (setupWin && !setupWin.isDestroyed()) setupWin.webContents.send(channel, data);
}

// Only https links to github.com leave the app; anything else is ignored.
function openLink(url) {
  let u;
  try { u = new URL(String(url)); } catch { return; }
  if (u.protocol === 'https:' && u.hostname === 'github.com' && !u.username && !u.password) shell.openExternal(u.href);
}

// "owner/name" as GitHub allows it. Repository names from the setup window
// are checked before they go into an API path or a github.com link.
const REPO_NAME = /^[A-Za-z0-9][A-Za-z0-9_-]{0,38}\/[A-Za-z0-9._-]{1,100}$/;
function isRepoName(repo) {
  return typeof repo === 'string' && REPO_NAME.test(repo) && !/\/\.\.?$/.test(repo);
}

// The token used to list repositories: the one from "Connect with GitHub",
// otherwise one the user put in config.json or the env variable (v0.3-v0.7).
function listingToken() {
  if (account) return account.token;
  if (process.env.MILESTONE_STONE_GITHUB_TOKEN) return process.env.MILESTONE_STONE_GITHUB_TOKEN;
  try { const raw = readRawConfig(CONFIG_FILE); return (typeof raw.token === 'string' && raw.token.trim()) || (raw.github && raw.github.token) || ''; }
  catch { return ''; }
}

function rawConfigOrEmpty() {
  try { return readRawConfig(CONFIG_FILE); } catch { return {}; }
}

function cancelLogin() {
  if (login) { login.abort.abort(); login = null; }
}

function disconnect() {
  cancelLogin();
  auth.clearAuth(AUTH_FILE);
  account = null;
  sendSetup('setup:auth', { ok: false, code: 'signedOut' });
  reloadSources();
}

ipcMain.handle('setup:info', () => ({
  lang,
  language: prefs.language,
  login: account ? account.login : '',
  scope: account ? account.scope : '',
  canList: !!listingToken(),
  clientId: !!auth.clientIdFrom(rawConfigOrEmpty()),
  watched: watchedNames(rawConfigOrEmpty())
}));

ipcMain.handle('setup:language', (_e, choice) => { setLanguage(choice); return lang; });

// Starts the device flow: asks GitHub for a code, puts it on the clipboard and
// opens github.com/login/device. Waiting for the approval goes on in the
// background and ends with a 'setup:auth' message to the window.
ipcMain.handle('setup:connect', async (_e, includePrivate) => {
  cancelLogin();
  const clientId = auth.clientIdFrom(rawConfigOrEmpty());
  if (!clientId) return { error: 'noClientId' };
  let device;
  try { device = await auth.requestDeviceCode({ clientId, scope: auth.scopeFor(!!includePrivate), fetch: net.fetch }); }
  catch (e) { return { error: 'failed', message: e.message }; }
  const abort = new AbortController();
  login = { device, abort };
  clipboard.writeText(device.userCode);
  openLink(device.verificationUri);
  auth.pollForToken({ clientId, device, fetch: net.fetch, signal: abort.signal })
    .then(async ({ token, scope }) => {
      if (login && login.abort === abort) login = null;
      let name = '';
      try { name = await auth.getLogin({ token, fetch: net.fetch }); } catch { }
      account = { token, login: name, scope };
      try { auth.saveAuth(AUTH_FILE, account, safeStorage); }
      catch (e) { console.warn(`[milestone-stone] the GitHub sign-in is kept for this run only: ${e.message}`); }
      sendSetup('setup:auth', { ok: true, login: name, scope });
      reloadSources();   // the pollers use the new token
    })
    .catch(e => {
      if (login && login.abort === abort) login = null;
      if (e.code !== 'cancelled') sendSetup('setup:auth', { ok: false, code: e.code || 'failed', message: e.message });
    });
  return { userCode: device.userCode, verificationUri: device.verificationUri, expiresIn: device.expiresIn };
});

ipcMain.handle('setup:reopen', () => {
  if (!login) return false;
  clipboard.writeText(login.device.userCode);
  openLink(login.device.verificationUri);
  return true;
});
ipcMain.on('setup:cancel', cancelLogin);

ipcMain.handle('setup:repos', async () => {
  const token = listingToken();
  if (!token) return { error: 'noToken' };
  try { return { repos: await auth.listRepos({ token, fetch: net.fetch }) }; }
  catch (e) { return { error: e.code === 'unauthorized' ? 'unauthorized' : 'failed', message: e.message }; }
});

// Whether a repository has a plan. A repository already watched is checked on
// the branch and path it is watched with.
ipcMain.handle('setup:has-plan', (_e, repo, branch) => {
  if (!isRepoName(repo)) return null;
  const watched = sources && sources.repos.find(r => r.repo.toLowerCase() === String(repo).toLowerCase());
  return auth.hasPlan({
    token: listingToken(), repo, fetch: net.fetch,
    branch: watched ? watched.branch : branch || 'main',
    path: watched ? watched.path : 'milestones.json'
  });
});

ipcMain.on('setup:create-plan', (_e, repo, branch) => {
  if (!isRepoName(repo)) return;
  const plan = emptyPlan(String(repo).split('/')[1], lang);
  openLink(auth.newPlanUrl(repo, branch || 'main', JSON.stringify(plan, null, 2) + '\n'));
});
ipcMain.on('setup:copy', (_e, text) => clipboard.writeText(String(text)));
ipcMain.on('setup:open', (_e, url) => openLink(String(url)));

ipcMain.handle('setup:save', (_e, names) => {
  let raw;
  try { raw = readRawConfig(CONFIG_FILE); }
  catch (e) { return { ok: false, message: `config.json: ${e.message}` }; }
  try { saveRawConfig(CONFIG_FILE, withRepos(raw, Array.isArray(names) ? names : [])); }
  catch (e) { return { ok: false, message: e.message }; }
  prefs.setupDone = true;
  updatePrefs();
  reloadSources();
  return { ok: true };
});

ipcMain.handle('setup:disconnect', () => { disconnect(); return true; });
ipcMain.on('setup:close', () => { if (setupWin && !setupWin.isDestroyed()) setupWin.close(); });

ipcMain.handle('load', () => store.read());
ipcMain.handle('stats', () => summary(store.read(), activity));
ipcMain.handle('save', (_e, state) => {
  // If the skill wrote the file and the widget has not loaded it yet, do not
  // overwrite the skill's change with stale state: refresh the stone first.
  if (store.checkExternalChange()) { externalChange(); return { ok: false, reason: 'conflict' }; }
  try {
    store.write(state);
    stateChanged(state);
    return { ok: true };
  }
  catch (e) { console.warn('[milestone-stone]', e.message); return { ok: false, reason: e.message }; }
});
ipcMain.on('set-ignore', (_e, ignore) => {
  if (win) win.setIgnoreMouseEvents(ignore, { forward: true });
});
ipcMain.on('card-open', (_e, open) => setCardOpen(!!open));

// Dragging the closed stone. The page sends how far the mouse moved since the
// drag started, in screen coordinates; the window follows. setBounds with the
// fixed size keeps the window from growing on screens with different scaling.
ipcMain.on('drag-start', () => {
  if (!win || win.isDestroyed() || cardOpen) return;
  drag = win.getBounds();
});
ipcMain.on('drag-move', (_e, dx, dy) => {
  if (!drag || !Number.isFinite(dx) || !Number.isFinite(dy)) return;
  win.setBounds({ ...drag, x: Math.round(drag.x + dx), y: Math.round(drag.y + dy) });
});
ipcMain.on('drag-end', () => {
  if (!drag) return;
  const b = keepStoneOnScreen({ ...win.getBounds(), width: drag.width, height: drag.height });
  drag = null;
  win.setBounds(b);
  rememberPosition(b);
});

ipcMain.on('hide', hideStone);
ipcMain.on('quit', quit);

// Both windows show local pages only: no navigation away from them, no new
// windows (links go to the browser through openLink), no extra webviews.
app.on('web-contents-created', (_e, contents) => {
  contents.on('will-navigate', (e) => e.preventDefault());
  contents.on('will-attach-webview', (e) => e.preventDefault());
  contents.setWindowOpenHandler(({ url }) => { openLink(url); return { action: 'deny' }; });
});

// The pages ask for no browser permissions (camera, notifications, ...):
// deny every request. Notifications are shown by this process, not the page.
app.whenReady().then(() => {
  session.defaultSession.setPermissionRequestHandler((_wc, _perm, done) => done(false));
  session.defaultSession.setPermissionCheckHandler(() => false);
});

// The tray keeps the app running while the stone is hidden.
app.on('window-all-closed', () => { });
app.on('before-quit', () => {
  app.isQuitting = true;
  stopPollers();
  cancelLogin();
  fs.unwatchFile(dataFile);
  fs.unwatchFile(CONFIG_FILE);
});