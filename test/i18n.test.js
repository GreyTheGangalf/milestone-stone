// Run with node --test: npm test
const test = require('node:test');
const assert = require('node:assert');
const { STRINGS, LANGUAGES, resolveLanguage, t, locale } = require('../i18n');

test('"auto" follows the system language, English when it is not Turkish', () => {
    assert.strictEqual(resolveLanguage('auto', ['tr-TR', 'en-US']), 'tr');
    assert.strictEqual(resolveLanguage('auto', ['de-DE', 'tr']), 'tr');
    assert.strictEqual(resolveLanguage('auto', ['de-DE']), 'en');
    assert.strictEqual(resolveLanguage('auto', 'tr_TR'), 'tr');
    assert.strictEqual(resolveLanguage('auto', []), 'en');
    assert.strictEqual(resolveLanguage('en', ['tr-TR']), 'en');
    assert.strictEqual(resolveLanguage('xx', ['tr-TR']), 'tr');
});

test('every text exists in both languages, with the same placeholders', () => {
    for (const key of Object.keys(STRINGS.tr)) {
        assert.ok(key in STRINGS.en, `en is missing ${key}`);
        const ph = v => JSON.stringify(String(v).match(/\{\w+\}/g) || []);
        if (typeof STRINGS.tr[key] === 'string') assert.strictEqual(ph(STRINGS.en[key]), ph(STRINGS.tr[key]), key);
        else assert.strictEqual(STRINGS.en[key].length, STRINGS.tr[key].length, key);
    }
    for (const key of Object.keys(STRINGS.en)) assert.ok(key in STRINGS.tr, `tr is missing ${key}`);
    assert.deepStrictEqual(LANGUAGES, ['tr', 'en']);
});

test('placeholders are filled, unknown keys fall back', () => {
    assert.strictEqual(t('tr', 'stats.done', { n: 3 }), '3 iş tamam');
    assert.strictEqual(t('en', 'stats.done', { n: 3 }), '3 done');
    assert.strictEqual(t('fr', 'stats.done', { n: 1 }), '1 done');
    assert.strictEqual(t('tr', 'no.such.key'), 'no.such.key');
    assert.strictEqual(locale('tr'), 'tr-TR');
    assert.strictEqual(locale('en'), 'en-US');
});