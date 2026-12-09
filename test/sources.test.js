// Run with node --test: npm test
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { loadSources, repoKey, cacheFile, readCache, mostRecent, seedFromLegacy, shortName } = require('../sources');
const { keepLocalTicks } = require('../remote');

const TEMPLATE = path.join(__dirname, '..', 'milestones.json');

function tmpDir() { return fs.mkdtempSync(path.join(os.tmpdir(), 'stone-sources-')); }
function writeConfig(cfg) {
    const file = path.join(tmpDir(), 'config.json');
    fs.writeFileSync(file, typeof cfg === 'string' ? cfg : JSON.stringify(cfg));
    return file;
}
function plan(updatedAt) {
    const s = JSON.parse(fs.readFileSync(TEMPLATE, 'utf8'));
    s.updatedAt = updatedAt;
    return s;
}

test('no config or local source means local mode', () => {
    assert.strictEqual(loadSources(path.join(tmpDir(), 'none.json')), null);
    assert.strictEqual(loadSources(writeConfig({ source: 'local' })), null);
});

test('the v0.3 single-repo config still works', () => {
    const cfg = loadSources(writeConfig({ source: 'github', github: { repo: 'me/data', branch: 'dev', intervalMinutes: 2, token: ' t ' } }), {});
    assert.strictEqual(cfg.repos.length, 1);
    const r = cfg.repos[0];
    assert.deepStrictEqual([r.repo, r.branch, r.path, r.token, r.intervalMinutes], ['me/data', 'dev', 'milestones.json', 't', 2]);
});

test('a list of repos shares interval and token, an entry can override them', () => {
    const cfg = loadSources(writeConfig('﻿' + JSON.stringify({
        source: 'github', intervalMinutes: 0.2, token: 'shared',
        repos: ['me/a', { repo: 'me/b', path: '/docs\\milestones.json', token: 'own' }, 'me/a']
    })), {});
    assert.strictEqual(cfg.intervalMinutes, 1);           // at least one minute
    assert.deepStrictEqual(cfg.repos.map(r => r.repo), ['me/a', 'me/b']);   // listed twice, watched once
    assert.strictEqual(cfg.repos[0].token, 'shared');
    assert.strictEqual(cfg.repos[1].token, 'own');
    assert.strictEqual(cfg.repos[1].path, 'docs/milestones.json');
});

test('the token can come from the environment', () => {
    const cfg = loadSources(writeConfig({ source: 'github', repos: ['me/a'] }), { MILESTONE_STONE_GITHUB_TOKEN: 'env' });
    assert.strictEqual(cfg.repos[0].token, 'env');
});

test('a broken config says what is wrong', () => {
    assert.throws(() => loadSources(writeConfig({ source: 'github', repos: ['not a repo'] })), /repos\[0\]\.repo/);
    assert.throws(() => loadSources(writeConfig({ source: 'github', repos: [] })), /empty/);
    assert.throws(() => loadSources(writeConfig({ source: 'github' })), /repos/);
    assert.throws(() => loadSources(writeConfig('{ broken')));
});

test('each repo gets its own local file name', () => {
    assert.strictEqual(repoKey('me/a'), 'me__a');
    assert.strictEqual(repoKey('me/a', 'dev', 'docs/m.json'), 'me__a__dev__docs_m.json');
    assert.notStrictEqual(repoKey('me/a', 'main', 'x.json'), repoKey('me/a'));
    assert.strictEqual(shortName({ repo: 'me/a' }), 'a');
});

test('the repo changed last is shown, repos without a plan are skipped', () => {
    const repos = [{ key: 'a' }, { key: 'b' }, { key: 'c' }];
    const states = new Map([['a', plan('2026-12-01T10:00:00Z')], ['b', plan('2026-12-09T10:00:00Z')], ['c', null]]);
    assert.strictEqual(mostRecent(repos, states).key, 'b');
    assert.strictEqual(mostRecent(repos, new Map([['a', plan(null)], ['b', plan(null)]])).key, 'a');   // tie: first in config
    assert.strictEqual(mostRecent(repos, new Map()), null);
});

test('upgrading moves the old single-repo copy, with its ticks, once', () => {
    const dir = tmpDir();
    const legacy = path.join(dir, 'milestones.json');
    const s = plan('2026-12-01T10:00:00Z');
    s.milestones[0].items[0].done = true;
    fs.writeFileSync(legacy, JSON.stringify(s));
    const first = cacheFile(path.join(dir, 'repos'), { key: 'me__a' });
    assert.strictEqual(seedFromLegacy(legacy, first), true);
    assert.strictEqual(readCache(first).milestones[0].items[0].done, true);
    assert.strictEqual(seedFromLegacy(legacy, first), false);   // never overwrites an existing copy
});

test('a broken old file is not moved', () => {
    const dir = tmpDir();
    const legacy = path.join(dir, 'milestones.json');
    fs.writeFileSync(legacy, '{ half');
    assert.strictEqual(seedFromLegacy(legacy, path.join(dir, 'repos', 'x.json')), false);
});

test('ticks stay with their own repo', () => {
    // Two repos with the same plan text: a tick in one copy does not travel to the other.
    const a = plan(null), b = plan(null);
    a.milestones[0].items[0].done = true;
    const { kept } = keepLocalTicks(plan(null), b);
    assert.strictEqual(kept, 0);
    assert.strictEqual(keepLocalTicks(plan(null), a).kept, 1);
});