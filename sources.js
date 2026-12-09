// Milestone Stone — which GitHub repositories the stone watches (v0.7).
// Each watched repository keeps its own milestones.json. The stone keeps a
// local copy of each one in %USERPROFILE%\.milestone-stone\repos\ and shows one
// of them: the one with the most recent change, unless the user picked one in
// the tray menu.
// Has no Electron dependency, so it can be tested with `node --test`.
const fs = require('fs');
const path = require('path');
const { parse, atomicWrite } = require('./store');

const DEFAULTS = { path: 'milestones.json', branch: 'main', intervalMinutes: 5, token: '' };
const MIN_INTERVAL_MINUTES = 1;
const REPO_RE = /^[\w.-]+\/[\w.-]+$/;

// One entry of the "repos" list: "owner/name" or { repo, path, branch, token }.
function normalizeRepo(entry, base, i) {
    const r = typeof entry === 'string' ? { repo: entry } : { ...(entry || {}) };
    const where = `repos[${i}]`;
    if (typeof r.repo !== 'string' || !REPO_RE.test(r.repo.trim())) throw new Error(`${where}.repo must look like "owner/name"`);
    const p = r.path === undefined ? base.path : r.path;
    const b = r.branch === undefined ? base.branch : r.branch;
    if (typeof p !== 'string' || !p.trim()) throw new Error(`${where}.path is empty`);
    if (typeof b !== 'string' || !b.trim()) throw new Error(`${where}.branch is empty`);
    const repo = r.repo.trim();
    const filePath = p.trim().replace(/\\/g, '/').replace(/^\/+/, '');
    const branch = b.trim();
    const token = typeof r.token === 'string' && r.token.trim() ? r.token.trim() : base.token;
    return { key: repoKey(repo, branch, filePath), repo, path: filePath, branch, token, intervalMinutes: base.intervalMinutes };
}

// A file name for a repository's local copy: "owner__name", plus the branch and
// path when they are not the defaults, so two entries never share a file.
function repoKey(repo, branch = DEFAULTS.branch, filePath = DEFAULTS.path) {
    let key = repo.replace('/', '__');
    if (branch !== DEFAULTS.branch || filePath !== DEFAULTS.path) {
        key += '__' + `${branch}__${filePath}`.replace(/[^\w.-]+/g, '_');
    }
    return key;
}

// Reads config.json. Returns null for local mode (no file, or "source" is not
// "github"). Throws on a broken config so the user can see why GitHub mode did
// not start.
// Accepts the v0.3 shape ("github": { repo, path, branch, intervalMinutes, token })
// and the v0.7 shape ("repos": [...] with shared intervalMinutes and token).
// The token can also come from the MILESTONE_STONE_GITHUB_TOKEN env variable;
// a token on a single repo entry wins over the shared one.
function loadSources(file, env = process.env) {
    let text;
    try { text = fs.readFileSync(file, 'utf8'); } catch { return null; }
    const cfg = JSON.parse(text.replace(/^﻿/, ''));
    if (!cfg || cfg.source !== 'github') return null;

    const legacy = cfg.github && typeof cfg.github === 'object' ? cfg.github : {};
    const shared = { ...DEFAULTS, ...legacy, ...pick(cfg, ['path', 'branch', 'intervalMinutes', 'token']) };
    const minutes = Number(shared.intervalMinutes);
    shared.intervalMinutes = Number.isFinite(minutes) ? Math.max(MIN_INTERVAL_MINUTES, minutes) : DEFAULTS.intervalMinutes;
    shared.token = env.MILESTONE_STONE_GITHUB_TOKEN || (typeof shared.token === 'string' ? shared.token.trim() : '');

    let list;
    if (Array.isArray(cfg.repos)) list = cfg.repos;
    else if (legacy.repo !== undefined) list = [{ repo: legacy.repo }];
    else throw new Error('add the repositories to watch to "repos", e.g. ["owner/name"]');
    if (!list.length) throw new Error('"repos" is empty');

    const repos = [];
    const seen = new Set();
    list.forEach((entry, i) => {
        const r = normalizeRepo(entry, shared, i);
        if (seen.has(r.key)) return;   // listed twice: watch it once
        seen.add(r.key);
        repos.push(r);
    });
    return { intervalMinutes: shared.intervalMinutes, repos };
}

function pick(obj, keys) {
    const out = {};
    for (const k of keys) if (obj[k] !== undefined) out[k] = obj[k];
    return out;
}

function cacheFile(dir, source) {
    return path.join(dir, `${source.key}.json`);
}

// Reads a repository's local copy. Returns null when there is none yet or it is broken.
function readCache(file) {
    try { return parse(fs.readFileSync(file, 'utf8')); } catch { return null; }
}

function updatedTime(state) {
    const t = state && state.updatedAt ? Date.parse(state.updatedAt) : NaN;
    return Number.isFinite(t) ? t : 0;
}

// The source whose plan changed last (by "updatedAt", which the skill and the
// stone set on every write). `states` maps source keys to plans (or null).
// Returns null when no source has a plan yet. On a tie the earlier entry in
// config.json wins.
function mostRecent(repos, states) {
    let best = null, bestTime = -1;
    for (const r of repos) {
        const s = states.get(r.key);
        if (!s) continue;
        const t = updatedTime(s);
        if (t > bestTime) { best = r; bestTime = t; }
    }
    return best;
}

// Before v0.7 the single GitHub repository was kept in milestones.json.
// Copies that file as the first repository's local copy once, so the ticks
// made on the stone are not lost when upgrading. Returns true when it copied.
function seedFromLegacy(legacyFile, firstCacheFile) {
    if (fs.existsSync(firstCacheFile)) return false;
    let text;
    try { text = fs.readFileSync(legacyFile, 'utf8'); parse(text); } catch { return false; }
    fs.mkdirSync(path.dirname(firstCacheFile), { recursive: true });
    atomicWrite(firstCacheFile, text);
    return true;
}

// "owner/name" -> "name", for the small label on the stone.
function shortName(source) {
    return source ? source.repo.split('/')[1] : '';
}

module.exports = { loadSources, normalizeRepo, repoKey, cacheFile, readCache, mostRecent, seedFromLegacy, shortName, updatedTime };