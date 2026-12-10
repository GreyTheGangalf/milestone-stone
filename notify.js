// Milestone Stone — finds milestones that were just completed, and words the
// notification for them. The notification itself is shown by main.js.
// Has no Electron dependency, so it can be tested with `node --test`.
const { STRINGS, t } = require('./i18n');

// A milestone is "completed" when it is still open (active or paused) and
// every item of its definition of done is ticked. Sealing it is the next step.
function isCompleted(m) {
    return !!m && (m.status === 'active' || m.status === 'paused')
        && Array.isArray(m.items) && m.items.length > 0 && m.items.every(it => it && it.done);
}

// Returns the milestones that are completed in `next` but were not in `prev`.
// Milestones are matched by id. With no `prev` (first look at the file)
// nothing is reported, so starting the widget never sends a notification.
function findNewlyCompleted(prev, next) {
    if (!prev || !Array.isArray(prev.milestones) || !next || !Array.isArray(next.milestones)) return [];
    const before = new Set(prev.milestones.filter(isCompleted).map(m => m.id));
    return next.milestones.filter(m => isCompleted(m) && !before.has(m.id));
}

// Returns the milestones that are sealed (status "done") in `next` but were
// not in `prev`. Used when the stone switches to another repository whose
// plan was sealed meanwhile, so the cut still plays. No `prev`, nothing.
function findNewlySealed(prev, next) {
    if (!prev || !Array.isArray(prev.milestones) || !next || !Array.isArray(next.milestones)) return [];
    const before = new Set(prev.milestones.filter(m => m && m.status === 'done').map(m => m.id));
    return next.milestones.filter(m => m && m.status === 'done' && !before.has(m.id));
}

// The user-facing texts live in i18n.js. `lang` is 'tr' or 'en'; Turkish is
// the default so older callers keep their texts.
const MESSAGES = STRINGS.tr['notify.lines'];

function completionMessage(m, random = Math.random, lang = 'tr') {
    const lines = t(lang, 'notify.lines');
    const line = lines[Math.floor(random() * lines.length) % lines.length];
    const title = m.title ? t(lang, 'notify.completedTitle', { id: m.id, title: m.title }) : t(lang, 'notify.completed', { id: m.id });
    return { title, body: `${line}\n${t(lang, 'notify.hint')}` };
}

// Short summary for the tray tooltip, e.g. "Milestone Taşı · M1 %60" or
// "Milestone Stone · M1 60%".
function progressSummary(state, lang = 'tr') {
    const name = t(lang, 'appName');
    if (!state || !Array.isArray(state.milestones)) return name;
    const m = state.milestones[state.current];
    if (!m) return `${name} · ${t(lang, 'summary.allSealed')}`;
    const total = m.items.length;
    const done = m.items.filter(it => it.done).length;
    const pct = total ? Math.round(done / total * 100) : 0;
    const percent = lang === 'tr' ? `%${pct}` : `${pct}%`;
    return `${name} · ${m.id} ${percent}${m.status === 'paused' ? t(lang, 'summary.paused') : ''}`;
}

module.exports = { isCompleted, findNewlyCompleted, findNewlySealed, completionMessage, progressSummary, MESSAGES };