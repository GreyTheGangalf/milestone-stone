// Run with node --test: npm test
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { skillTarget, isInstalled, installSkill } = require('../skill-install');

const SOURCE = path.join(__dirname, '..', 'skills', 'milestone-stone');

function tempHome() {
    return fs.mkdtempSync(path.join(os.tmpdir(), 'stone-skill-'));
}

test('the skill goes to .claude\\skills\\milestone-stone in the home folder', () => {
    assert.strictEqual(skillTarget('/home/me'), path.join('/home/me', '.claude', 'skills', 'milestone-stone'));
});

test('installs the bundled skill, scripts included', () => {
    const target = skillTarget(tempHome());
    assert.strictEqual(isInstalled(target), false);
    assert.deepStrictEqual(installSkill(SOURCE, target), { updated: false });
    assert.ok(isInstalled(target));
    assert.ok(fs.existsSync(path.join(target, 'scripts', 'stone.js')));
    assert.strictEqual(
        fs.readFileSync(path.join(target, 'SKILL.md'), 'utf8'),
        fs.readFileSync(path.join(SOURCE, 'SKILL.md'), 'utf8'));
});

test('a second install updates the copy and keeps files the user added', () => {
    const target = skillTarget(tempHome());
    installSkill(SOURCE, target);
    fs.writeFileSync(path.join(target, 'SKILL.md'), 'old');
    fs.writeFileSync(path.join(target, 'my-notes.md'), 'mine');
    assert.deepStrictEqual(installSkill(SOURCE, target), { updated: true });
    assert.notStrictEqual(fs.readFileSync(path.join(target, 'SKILL.md'), 'utf8'), 'old');
    assert.strictEqual(fs.readFileSync(path.join(target, 'my-notes.md'), 'utf8'), 'mine');
});

test('refuses a folder that is not a skill', () => {
    const empty = tempHome();
    assert.throws(() => installSkill(empty, skillTarget(tempHome())), /no SKILL\.md/);
});