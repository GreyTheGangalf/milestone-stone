#!/usr/bin/env node
// Milestone Stone skill helper. No dependencies, Node only.
//
//   node stone.js path              print the state file path
//   node stone.js show              validate the file and print a short summary
//   node stone.js cat               print the file as is
//   node stone.js apply <new.json>  validate new.json, set updatedAt/updatedBy
//                                   and write it atomically to the state file
//   node stone.js repos             list the GitHub repositories the stone watches
//                                   (from config.json; "local mode" if none)
//   node stone.js watch owner/name [branch] [path]
//                                   add a repository to the stone's list (only
//                                   after the user agreed); the running stone
//                                   picks it up within a few seconds
//
// Set MILESTONE_STONE_FILE to use a different file.
const fs = require('fs');
const os = require('os');
const path = require('path');

const FILE = process.env.MILESTONE_STONE_FILE
    || path.join(os.homedir(), '.milestone-stone', 'milestones.json');
const CONFIG = path.join(os.homedir(), '.milestone-stone', 'config.json');
const STATUSES = ['pending', 'active', 'paused', 'done'];

function fail(msg) { console.error('ERROR: ' + msg); process.exit(1); }

function validate(s) {
    if (!s || typeof s !== 'object' || Array.isArray(s)) return 'root is not an object';
    if (!Array.isArray(s.milestones) || !s.milestones.length) return 'milestones is empty or not an array';
    let open = 0;
    for (const [i, m] of s.milestones.entries()) {
        if (!m || typeof m.id !== 'string' || !/^M\d+$/.test(m.id)) return `milestones[${i}].id must look like "M<number>"`;
        if (typeof m.title !== 'string') return `${m.id}.title is missing`;
        if (!STATUSES.includes(m.status)) return `${m.id}.status is invalid: ${m.status}`;
        if (!Array.isArray(m.items)) return `${m.id}.items is not an array`;
        for (const [j, it] of m.items.entries()) {
            if (!it || typeof it.text !== 'string' || typeof it.done !== 'boolean') return `${m.id}.items[${j}] must be { text, done }`;
        }
        if (m.status === 'done' && !m.doneAt) return `${m.id} is sealed but has no doneAt`;
        if (m.status === 'active' || m.status === 'paused') open++;
    }
    if (open > 1) return 'more than one milestone is active/paused';
    if (s.current !== undefined && (!Number.isInteger(s.current) || s.current < 0 || s.current > s.milestones.length)) return 'current is out of range';
    const ids = s.milestones.map(m => m.id);
    if (new Set(ids).size !== ids.length) return 'duplicate milestone id';
    return null;
}

function readJson(file) {
    let text;
    try { text = fs.readFileSync(file, 'utf8'); } catch { fail(`could not read ${file}`); }
    try { return JSON.parse(text.replace(/^﻿/, '')); } catch (e) { fail(`${file} is not valid JSON: ${e.message}`); }
}

function atomicWrite(file, text) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const tmp = `${file}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, text, 'utf8');
    for (let i = 0; i < 5; i++) {
        try { fs.renameSync(tmp, file); return; }
        catch (e) {
            if (!['EPERM', 'EBUSY', 'EACCES'].includes(e.code)) throw e;
            Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 50 * (i + 1));
        }
    }
    fs.writeFileSync(file, text, 'utf8');
    try { fs.unlinkSync(tmp); } catch { }
}

// The repositories in config.json, as "owner/name  branch  path" lines.
// Accepts the v0.3 shape ("github": {...}) and the v0.7 shape ("repos": [...]).
function repos() {
    let cfg;
    try { cfg = JSON.parse(fs.readFileSync(CONFIG, 'utf8').replace(/^\uFEFF/, '')); }
    catch { return `local mode (no readable ${CONFIG})`; }
    if (!cfg || cfg.source !== 'github') return 'local mode (config.json "source" is not "github")';
    const base = { ...(cfg.github || {}), ...cfg };
    const list = Array.isArray(cfg.repos) ? cfg.repos : cfg.github && cfg.github.repo ? [cfg.github.repo] : [];
    if (!list.length) return 'GitHub mode, but no repositories are listed';
    return list.map(e => {
        const r = typeof e === 'string' ? { repo: e } : e || {};
        return `${r.repo}  branch: ${r.branch || base.branch || 'main'}  path: ${r.path || base.path || 'milestones.json'}`;
    }).join('\n');
}

// Adds a repository to "repos" in config.json, keeping everything else.
// Switches a local-mode stone to GitHub mode. Does nothing if it is listed.
function watch(repo, branch, filePath) {
    if (!/^[\w.-]+\/[\w.-]+$/.test(repo || '')) fail('usage: node stone.js watch owner/name [branch] [path]');
    let cfg = {};
    if (fs.existsSync(CONFIG)) {
        try { cfg = JSON.parse(fs.readFileSync(CONFIG, 'utf8').replace(/^\uFEFF/, '')); }
        catch (e) { fail(`${CONFIG} is not valid JSON, not changed: ${e.message}`); }
        if (!cfg || typeof cfg !== 'object' || Array.isArray(cfg)) fail(`${CONFIG} is not an object, not changed`);
    }
    // The v0.3 shape: turn "github": { repo, ... } into the "repos" list.
    if (!Array.isArray(cfg.repos) && cfg.github && typeof cfg.github === 'object') {
        const { repo: old, ...shared } = cfg.github;
        for (const [k, v] of Object.entries(shared)) if (cfg[k] === undefined) cfg[k] = v;
        cfg.repos = old ? [old] : [];
        delete cfg.github;
    }
    if (!Array.isArray(cfg.repos)) cfg.repos = [];
    const names = cfg.repos.map(e => String(typeof e === 'string' ? e : e && e.repo).toLowerCase());
    if (cfg.source === 'github' && names.includes(repo.toLowerCase())) return `${repo} is already watched.`;
    if (!names.includes(repo.toLowerCase())) {
        const entry = { repo };
        if (branch && branch !== (cfg.branch || 'main')) entry.branch = branch;
        if (filePath && filePath !== (cfg.path || 'milestones.json')) entry.path = filePath;
        cfg.repos.push(Object.keys(entry).length > 1 ? entry : repo);
    }
    cfg.source = 'github';
    if (cfg.intervalMinutes === undefined) cfg.intervalMinutes = 5;
    atomicWrite(CONFIG, JSON.stringify(cfg, null, 4) + '\n');
    return `Added ${repo}. The stone watches ${cfg.repos.length} repositor${cfg.repos.length === 1 ? 'y' : 'ies'} now and pulls it within a few seconds.`;
}

function summary(s) {
    const lines = [`Project: ${s.project || '(untitled)'}   file: ${FILE}`];
    s.milestones.forEach((m, i) => {
        const n = m.items.filter(x => x.done).length;
        const mark = i === s.current ? '▶' : ' ';
        lines.push(`${mark} ${m.id} [${m.status}] ${m.title} (${n}/${m.items.length})`);
        if (i === s.current) m.items.forEach(x => lines.push(`     ${x.done ? '+' : '·'} ${x.text}`));
    });
    if (s.current >= s.milestones.length) lines.push('All stones are sealed.');
    return lines.join('\n');
}

const [cmd, arg] = process.argv.slice(2);
if (cmd === 'path') console.log(FILE);
else if (cmd === 'cat') process.stdout.write(fs.readFileSync(FILE, 'utf8'));
else if (cmd === 'show') {
    const s = readJson(FILE); const err = validate(s);
    if (err) fail('does not match schema: ' + err);
    console.log(summary(s));
} else if (cmd === 'apply') {
    if (!arg) fail('usage: node stone.js apply <new.json>');
    const s = readJson(arg); const err = validate(s);
    if (err) fail('not written, does not match schema: ' + err);
    s.schemaVersion = s.schemaVersion || 1;
    s.updatedAt = new Date().toISOString();
    s.updatedBy = 'skill';
    atomicWrite(FILE, JSON.stringify(s, null, 2) + '\n');
    console.log('Written.\n' + summary(s));
} else if (cmd === 'repos') {
    console.log(repos());
} else if (cmd === 'watch') {
    const [, , , branch, filePath] = process.argv.slice(1);
    console.log(watch(arg, branch, filePath));
} else {
    fail('commands: path | show | cat | apply <new.json> | repos | watch owner/name [branch] [path]');
}