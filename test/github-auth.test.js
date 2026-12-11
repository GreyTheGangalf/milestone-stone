// Run with node --test: npm test
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const auth = require('../github-auth');

function json(status, body) {
    return { status, ok: status >= 200 && status < 300, json: async () => body, headers: { get: () => null } };
}
// A fake fetch that answers from a list, and records the requests.
function fakeFetch(answers) {
    const calls = [];
    const fn = async (url, opts = {}) => {
        calls.push({ url, opts });
        const a = answers.shift();
        if (a instanceof Error) throw a;
        return typeof a === 'function' ? a(url, opts) : a;
    };
    fn.calls = calls;
    return fn;
}
const noSleep = async () => { };

test('client id: config.json, then env, then built-in', () => {
    assert.strictEqual(auth.clientIdFrom({ oauthClientId: ' Iv1.cfg ' }, { MILESTONE_STONE_CLIENT_ID: 'env' }), 'Iv1.cfg');
    assert.strictEqual(auth.clientIdFrom({}, { MILESTONE_STONE_CLIENT_ID: 'env' }), 'env');
    assert.strictEqual(auth.clientIdFrom(null, {}), auth.DEFAULT_CLIENT_ID);
});

test('private repositories need the "repo" scope, public ones none', () => {
    assert.strictEqual(auth.scopeFor(false), '');
    assert.strictEqual(auth.scopeFor(true), 'repo');
});

test('device code request sends the client id and scope', async () => {
    const fetch = fakeFetch([json(200, { device_code: 'dc', user_code: 'ABCD-1234', verification_uri: 'https://github.com/login/device', expires_in: 900, interval: 5 })]);
    const d = await auth.requestDeviceCode({ clientId: 'cid', scope: 'repo', fetch });
    assert.deepStrictEqual(d, { deviceCode: 'dc', userCode: 'ABCD-1234', verificationUri: 'https://github.com/login/device', expiresIn: 900, interval: 5 });
    assert.strictEqual(fetch.calls[0].url, 'https://github.com/login/device/code');
    assert.strictEqual(fetch.calls[0].opts.body, 'client_id=cid&scope=repo');
    await assert.rejects(auth.requestDeviceCode({ clientId: '', fetch }), /client id/);
    const off = fakeFetch([json(400, { error: 'device_flow_disabled', error_description: 'Device Flow must be explicitly enabled' })]);
    await assert.rejects(auth.requestDeviceCode({ clientId: 'cid', fetch: off }), /explicitly enabled/);
});

test('polling waits while pending, slows down when asked, and returns the token', async () => {
    const waits = [];
    const fetch = fakeFetch([
        json(200, { error: 'authorization_pending' }),
        new Error('offline'),
        json(200, { error: 'slow_down', interval: 10 }),
        json(200, { access_token: 'gho_x', scope: 'repo', token_type: 'bearer' })
    ]);
    const device = { deviceCode: 'dc', expiresIn: 900, interval: 5 };
    const r = await auth.pollForToken({ clientId: 'cid', device, fetch, sleep: async ms => { waits.push(ms); } });
    assert.deepStrictEqual(r, { token: 'gho_x', scope: 'repo' });
    assert.deepStrictEqual(waits, [5000, 5000, 5000, 10000]);
    assert.match(fetch.calls[0].opts.body, /grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Adevice_code/);
});

test('polling stops on denial, expiry and cancel', async () => {
    const device = { deviceCode: 'dc', expiresIn: 900, interval: 5 };
    await assert.rejects(auth.pollForToken({ clientId: 'c', device, fetch: fakeFetch([json(200, { error: 'access_denied' })]), sleep: noSleep }), e => e.code === 'denied');
    await assert.rejects(auth.pollForToken({ clientId: 'c', device, fetch: fakeFetch([json(200, { error: 'expired_token' })]), sleep: noSleep }), e => e.code === 'expired');
    let t = 0;
    await assert.rejects(auth.pollForToken({ clientId: 'c', device, fetch: fakeFetch([]), sleep: noSleep, now: () => (t += 1000 * 1000) }), e => e.code === 'expired');
    const ac = new AbortController(); ac.abort();
    await assert.rejects(auth.pollForToken({ clientId: 'c', device, fetch: fakeFetch([]), sleep: noSleep, signal: ac.signal }), e => e.code === 'cancelled');
});

test('repositories are listed page by page, archived ones left out', async () => {
    const page1 = Array.from({ length: 100 }, (_, i) => ({ full_name: `me/r${i}`, private: i === 0, default_branch: 'main' }));
    page1[1].archived = true;
    const fetch = fakeFetch([json(200, page1), json(200, [{ full_name: 'org/x', default_branch: 'master', description: 'd' }])]);
    const list = await auth.listRepos({ token: 'tok', fetch });
    assert.strictEqual(list.length, 100);
    assert.deepStrictEqual(list[0], { repo: 'me/r0', private: true, branch: 'main', pushedAt: null, description: '' });
    assert.deepStrictEqual(list[99], { repo: 'org/x', private: false, branch: 'master', pushedAt: null, description: 'd' });
    assert.strictEqual(fetch.calls[0].opts.headers.Authorization, 'Bearer tok');
    assert.match(fetch.calls[1].url, /page=2/);
    await assert.rejects(auth.listRepos({ token: 'bad', fetch: fakeFetch([json(401, {})]) }), e => e.code === 'unauthorized');
});

test('hasPlan: 200 yes, 404 no, anything else unknown', async () => {
    const f = fakeFetch([json(200, {}), json(404, {}), json(500, {}), new Error('offline')]);
    assert.strictEqual(await auth.hasPlan({ token: 't', repo: 'me/app', branch: 'dev', fetch: f }), true);
    assert.strictEqual(f.calls[0].url, 'https://api.github.com/repos/me/app/contents/milestones.json?ref=dev');
    assert.strictEqual(await auth.hasPlan({ token: 't', repo: 'me/app', fetch: f }), false);
    assert.strictEqual(await auth.hasPlan({ token: 't', repo: 'me/app', fetch: f }), null);
    assert.strictEqual(await auth.hasPlan({ token: 't', repo: 'me/app', fetch: f }), null);
});

test('the new-plan link opens GitHub\'s editor with the plan filled in', () => {
    const url = new URL(auth.newPlanUrl('me/app', 'main', '{"a":1}'));
    assert.strictEqual(url.origin + url.pathname, 'https://github.com/me/app/new/main');
    assert.strictEqual(url.searchParams.get('filename'), 'milestones.json');
    assert.strictEqual(url.searchParams.get('value'), '{"a":1}');
});

test('the token is stored encrypted and read back', () => {
    const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'stone-auth-')), 'auth.json');
    const crypto = {
        isEncryptionAvailable: () => true,
        encryptString: s => Buffer.from(s.split('').reverse().join('')),
        decryptString: b => b.toString().split('').reverse().join('')
    };
    auth.saveAuth(file, { token: 'gho_secret', login: 'me', scope: '' }, crypto);
    assert.ok(!fs.readFileSync(file, 'utf8').includes('gho_secret'));
    assert.deepStrictEqual(auth.loadAuth(file, crypto), { token: 'gho_secret', login: 'me', scope: '' });
    const broken = { ...crypto, decryptString: () => { throw new Error('wrong user'); } };
    assert.strictEqual(auth.loadAuth(file, broken, () => { }), null);
    assert.throws(() => auth.saveAuth(file, { token: 'x' }, { isEncryptionAvailable: () => false }), /secure storage/);
    assert.ok(auth.clearAuth(file));
    assert.strictEqual(auth.loadAuth(file, crypto), null);
});

test('hasPlan asks GitHub without the browser cache', async () => {
    let cache;
    const fetch = async (_url, opts) => { cache = opts.cache; return { status: 200, ok: true }; };
    assert.strictEqual(await auth.hasPlan({ token: 't', repo: 'me/app', fetch }), true);
    assert.strictEqual(cache, 'no-store');
});
