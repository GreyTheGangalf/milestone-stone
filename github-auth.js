// Milestone Stone — "Connect with GitHub" (v0.8).
// Signs the user in with GitHub's device flow: the stone asks GitHub for a
// short code, the user enters it on github.com and approves, and the stone
// gets a token. Nobody copies a token by hand, and no client secret is needed.
// Also lists the user's repositories for the setup window, checks whether a
// repository has a plan, and keeps the token encrypted on disk.
// Has no Electron dependency (encryption is passed in), so it can be tested
// with `node --test`.
const fs = require('fs');
const { atomicWrite } = require('./store');

// The client id of the "Milestone Stone" OAuth App on GitHub. It is not a
// secret. Fill it in after registering the app (README → GitHub app), or set
// "oauthClientId" in config.json / MILESTONE_STONE_CLIENT_ID.
const DEFAULT_CLIENT_ID = 'Ov23liQ92YvsX1vYvUNe';

const DEVICE_CODE_URL = 'https://github.com/login/device/code';
const TOKEN_URL = 'https://github.com/login/oauth/access_token';
const API = 'https://api.github.com';
const GRANT_TYPE = 'urn:ietf:params:oauth:grant-type:device_code';
const TIMEOUT_MS = 15000;
const MAX_REPO_PAGES = 5;   // up to 500 repositories

// No scope: read access to public repositories (and 5000 requests an hour
// instead of 60). "repo" is the only scope GitHub offers OAuth Apps for
// reading private repositories; the stone still only reads with it.
function scopeFor(includePrivate) {
    return includePrivate ? 'repo' : '';
}

// config.json "oauthClientId" wins over the env variable, which wins over the
// built-in one.
function clientIdFrom(rawConfig, env = process.env) {
    const fromCfg = rawConfig && typeof rawConfig.oauthClientId === 'string' ? rawConfig.oauthClientId.trim() : '';
    return fromCfg || (env.MILESTONE_STONE_CLIENT_ID || '').trim() || DEFAULT_CLIENT_ID;
}

function apiHeaders(token) {
    const h = { Accept: 'application/vnd.github+json', 'User-Agent': 'milestone-stone', 'X-GitHub-Api-Version': '2022-11-28' };
    if (token) h.Authorization = `Bearer ${token}`;
    return h;
}

async function postForm(fetch, url, body) {
    const res = await fetch(url, {
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'milestone-stone' },
        body: new URLSearchParams(body).toString(),
        signal: AbortSignal.timeout(TIMEOUT_MS)
    });
    let data = null;
    try { data = await res.json(); } catch { }
    if (!res.ok && !(data && data.error)) throw new Error(`GitHub answered ${res.status}`);
    return data || {};
}

// Step 1: asks GitHub for a code. Returns { deviceCode, userCode,
// verificationUri, expiresIn, interval }.
async function requestDeviceCode({ clientId, scope = '', fetch = globalThis.fetch }) {
    if (!clientId) throw new Error('no OAuth client id');
    const d = await postForm(fetch, DEVICE_CODE_URL, { client_id: clientId, scope });
    if (d.error) throw new Error(d.error_description || d.error);
    if (!d.device_code || !d.user_code) throw new Error('GitHub sent no device code');
    return {
        deviceCode: d.device_code,
        userCode: d.user_code,
        verificationUri: d.verification_uri || 'https://github.com/login/device',
        expiresIn: Number(d.expires_in) || 900,
        interval: Number(d.interval) || 5
    };
}

class AuthError extends Error {
    constructor(code, message) { super(message || code); this.code = code; }
}

// Step 2: asks GitHub every few seconds whether the user approved. Resolves
// to { token, scope }. Rejects with AuthError code 'expired', 'denied',
// 'cancelled' or 'failed'. `signal` (an AbortSignal) cancels the wait.
async function pollForToken({ clientId, device, fetch = globalThis.fetch, sleep = defaultSleep, now = Date.now, signal }) {
    let interval = device.interval;
    const deadline = now() + device.expiresIn * 1000;
    while (true) {
        await sleep(interval * 1000, signal);
        if (signal && signal.aborted) throw new AuthError('cancelled');
        if (now() > deadline) throw new AuthError('expired');
        let d;
        try { d = await postForm(fetch, TOKEN_URL, { client_id: clientId, device_code: device.deviceCode, grant_type: GRANT_TYPE }); }
        catch (e) {
            if (signal && signal.aborted) throw new AuthError('cancelled');
            continue;   // a network hiccup: ask again at the next interval
        }
        if (d.access_token) return { token: d.access_token, scope: d.scope || '' };
        switch (d.error) {
            case 'authorization_pending': break;
            case 'slow_down': interval = Number(d.interval) || interval + 5; break;
            case 'expired_token': throw new AuthError('expired');
            case 'access_denied': throw new AuthError('denied');
            default: throw new AuthError('failed', d.error_description || d.error || 'unknown answer');
        }
    }
}

function defaultSleep(ms, signal) {
    return new Promise(resolve => {
        const timer = setTimeout(resolve, ms);
        if (signal) signal.addEventListener('abort', () => { clearTimeout(timer); resolve(); }, { once: true });
    });
}

async function getJson(fetch, url, token) {
    const res = await fetch(url, { headers: apiHeaders(token), signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (res.status === 401) throw new AuthError('unauthorized', 'GitHub answered 401: the sign-in expired');
    if (!res.ok) throw new Error(`GitHub answered ${res.status}`);
    return res.json();
}

// The signed-in user's login.
async function getLogin({ token, fetch = globalThis.fetch }) {
    const u = await getJson(fetch, `${API}/user`, token);
    return u.login;
}

// The repositories the user owns or works on, most recently pushed first.
// Returns [{ repo: "owner/name", private, branch, pushedAt, description }].
async function listRepos({ token, fetch = globalThis.fetch }) {
    const out = [];
    for (let page = 1; page <= MAX_REPO_PAGES; page++) {
        const url = `${API}/user/repos?per_page=100&page=${page}&sort=pushed&affiliation=owner,collaborator,organization_member`;
        const list = await getJson(fetch, url, token);
        if (!Array.isArray(list)) break;
        for (const r of list) {
            if (!r || typeof r.full_name !== 'string' || r.archived) continue;
            out.push({ repo: r.full_name, private: !!r.private, branch: r.default_branch || 'main', pushedAt: r.pushed_at || null, description: r.description || '' });
        }
        if (list.length < 100) break;
    }
    return out;
}

// Whether `path` exists on `branch` of `repo`: true, false, or null when
// GitHub could not be asked.
async function hasPlan({ token, repo, branch = 'main', path = 'milestones.json', fetch = globalThis.fetch }) {
    const p = path.split('/').map(encodeURIComponent).join('/');
    const url = `${API}/repos/${repo}/contents/${p}?ref=${encodeURIComponent(branch)}`;
    try {
        // no-store: this metadata answer must not be cached for the poller, which
        // asks the same URL for the raw file (see remote.js).
        const res = await fetch(url, { method: 'GET', headers: apiHeaders(token), cache: 'no-store', signal: AbortSignal.timeout(TIMEOUT_MS) });
        if (res.status === 404) return false;
        return res.ok ? true : null;
    } catch { return null; }
}

// A github.com page that opens the "new file" editor with an empty plan
// already filled in, so the user commits it with one click. The stone itself
// never writes to GitHub.
function newPlanUrl(repo, branch, template) {
    const q = new URLSearchParams({ filename: 'milestones.json', value: template });
    return `https://github.com/${repo}/new/${encodeURIComponent(branch)}?${q.toString()}`;
}

// --- Token on disk -----------------------------------------------------------
// %USERPROFILE%\.milestone-stone\auth.json holds { login, scope, token } with
// the token encrypted by Windows for this user (Electron safeStorage, DPAPI).
// `crypto` is { isEncryptionAvailable, encryptString, decryptString }.

function saveAuth(file, { token, login, scope }, crypto) {
    if (!crypto || !crypto.isEncryptionAvailable()) throw new Error('secure storage is not available on this computer');
    const data = { login: login || '', scope: scope || '', token: crypto.encryptString(token).toString('base64'), savedAt: new Date().toISOString() };
    atomicWrite(file, JSON.stringify(data, null, 2));
}

// Returns { token, login, scope } or null (no file, broken file, or the
// token cannot be decrypted, e.g. the file was copied from another user).
function loadAuth(file, crypto, log = console.warn) {
    let data;
    try { data = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return null; }
    if (!data || typeof data.token !== 'string' || !data.token) return null;
    try {
        if (!crypto || !crypto.isEncryptionAvailable()) return null;
        const token = crypto.decryptString(Buffer.from(data.token, 'base64'));
        return token ? { token, login: data.login || '', scope: data.scope || '' } : null;
    } catch (e) {
        log(`[milestone-stone] ${file} could not be read, connect with GitHub again: ${e.message}`);
        return null;
    }
}

function clearAuth(file) {
    try { fs.unlinkSync(file); return true; } catch { return false; }
}

module.exports = {
    DEFAULT_CLIENT_ID, AuthError, scopeFor, clientIdFrom, requestDeviceCode, pollForToken,
    getLogin, listRepos, hasPlan, newPlanUrl, saveAuth, loadAuth, clearAuth
};
