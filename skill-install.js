// Milestone Stone — copies the bundled Claude skill into Claude Code's skills
// folder (v1.0). Tray: "Install the Claude skill".
// Has no Electron dependency, so it can be tested with `node --test`.
const fs = require('fs');
const path = require('path');

// The folder name is the skill's name: Claude Code finds it as
// %USERPROFILE%\.claude\skills\milestone-stone\SKILL.md
const SKILL_NAME = 'milestone-stone';

function skillTarget(home) {
    return path.join(home, '.claude', 'skills', SKILL_NAME);
}

function isInstalled(target) {
    return fs.existsSync(path.join(target, 'SKILL.md'));
}

// Copies `source` (the skill folder in the app) to `target`.
// Files of an older copy are overwritten; files the user added are kept.
// Returns { updated }: true when a copy was already there.
function installSkill(source, target) {
    if (!fs.existsSync(path.join(source, 'SKILL.md'))) {
        throw new Error(`no SKILL.md in ${source}`);
    }
    const updated = isInstalled(target);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.cpSync(source, target, { recursive: true, force: true });
    return { updated };
}

module.exports = { SKILL_NAME, skillTarget, isInstalled, installSkill };