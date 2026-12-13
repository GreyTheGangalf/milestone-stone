// Milestone Stone — user-facing texts in Turkish and English (v0.8).
// Used by main.js (tray, notifications, tooltip), index.html (the stone) and
// setup.html (the setup window). Works both as a Node module and as a plain
// <script> in the page (then it sets window.StoneI18n).
// Has no Electron dependency, so it can be tested with `node --test`.
(function (root) {
    const LANGUAGES = ['tr', 'en'];
    const CHOICES = ['auto', ...LANGUAGES];

    const STRINGS = {
        tr: {
            appName: 'Milestone Taşı',

            // Tray menu
            'tray.show': 'Taşı göster',
            'tray.hide': 'Taşı gizle',
            'tray.project': 'Proje: {name}',
            'tray.auto': 'Otomatik: en son hareket eden',
            'tray.notPulled': 'henüz çekilmedi',
            'tray.size': 'Boyut',
            'tray.small': 'Küçük',
            'tray.medium': 'Orta',
            'tray.large': 'Büyük',
            'tray.custom': 'Özel',
            'tray.fineTune': 'İnce ayar: taşın üstünde Ctrl + fare tekerleği',
            'tray.resetPosition': 'Köşeye geri al',
            'tray.alwaysOnTop': 'Her zaman üstte tut',
            'tray.openAtLogin': 'Windows açılınca başlat',
            'tray.notifications': 'Tamamlanınca bildirim gönder',
            'tray.sound': 'Mühürlerken ses çal',
            'tray.try': 'Dene',
            'tray.tryNotification': 'Bildirim',
            'tray.trySeal': 'Mühürleme anı',
            'tray.pullNow': "GitHub'dan şimdi çek",
            'tray.repos': 'Depoları seç…',
            'tray.connect': 'GitHub ile bağlan…',
            'tray.disconnect': 'GitHub bağlantısını kes ({login})',
            'tray.language': 'Dil / Language',
            'tray.langAuto': 'Sistem dili',
            'tray.quit': 'Taşı kapat',
            'tray.streak': '{n} gündür ilerliyor',

            // Tooltip and notifications
            'summary.allSealed': 'hepsi mühürlendi',
            'summary.paused': ' (duraklatıldı)',
            'notify.completed': '{id} tamamlandı',
            'notify.completedTitle': '{id} tamamlandı: {title}',
            'notify.hint': 'Taşa tıklayıp geriye bakışını yazabilir ve mühürleyebilirsin.',
            'notify.lines': [
                'Bir taş daha yerine oturdu. Yol artık biraz daha belli.',
                'Küçük adımlar birikti ve bir kilometre taşı oldu.',
                'Bitti dediğin şey gerçekten bitti. Bunu bir an kutla.',
                'Durmadın, bitirdin. Kısa bir molayı hak ettin.',
                'Sözünü tuttun. Sıradaki taş seni bekliyor.',
                'Bu taşı sen yonttun. İzini bırakmak için mühürle.'
            ],

            // The stone (index.html)
            'stone.aria': 'Milestone taşı',
            'stone.flipBack': 'Geri çevir',
            'stone.prev': 'Önceki taş',
            'stone.next': 'Sonraki taş',
            'stone.retroPlaceholder': 'Geriye bakış: ne çalıştı, ne bozuldu?',
            'stone.pause': 'Duraklat',
            'stone.resume': 'Devam et',
            'stone.seal': 'Mühürle',
            'stone.hide': 'taşı gizle',
            'stone.hideTitle': 'Taş tepside (saatin yanındaki gizli simgeler) durmaya devam eder',
            'stone.itemDone': 'Tamamlandı',
            'stone.itemNotDone': 'Tamamlanmadı',
            'status.active': 'aktif',
            'status.paused': 'duraklatıldı',
            'status.done': 'mühürlendi',
            'status.pending': 'sırası gelmedi',
            'stone.noProgress': 'henüz ilerleme yok',
            'stone.progressToday': 'son ilerleme bugün',
            'stone.progressDays': 'son ilerleme {n} gün önce',
            'stats.streak': '{n} gün üst üste',
            'stats.today': 'bugün ilerledin',
            'stats.done': '{n} iş tamam',
            'stats.sealed': '{n} mühür',

            // Setup window (setup.html)
            'setup.title': 'Milestone Taşı · Kurulum',
            'setup.welcome': 'Taşa hoş geldin',
            'setup.intro': 'Taş, projelerinin GitHub depolarındaki milestone planını gösterir. Bağlanınca depolarını listeleyip hangilerini izleyeceğini seçersin; hiçbir dosyayı elle düzenlemen gerekmez.',
            'setup.language': 'Dil',
            'setup.private': 'Özel (private) depolarımı da göster',
            'setup.privateNote': "GitHub, özel depoları okumak için uygulamalara yalnızca tam depo erişimi verebiliyor. Taş bu izinle hiçbir şey yazmaz, yalnızca okur. Depoların herkese açıksa bunu işaretleme.",
            'setup.connect': 'GitHub ile bağlan',
            'setup.local': 'Şimdilik GitHub olmadan kullan',
            'setup.noClientId': 'Bu kurulumda GitHub uygulaması tanımlı değil. config.json içine "oauthClientId" yazılmalı (README → GitHub uygulaması).',
            'setup.codeTitle': "GitHub'da bu kodu gir",
            'setup.codeHelp': 'Kod panoya kopyalandı ve GitHub sayfası açıldı. Kodu yapıştırıp onayla; bu pencere kendiliğinden devam eder.',
            'setup.copyOpen': 'Kodu kopyala ve sayfayı yeniden aç',
            'setup.waiting': 'Onay bekleniyor…',
            'setup.cancel': 'Vazgeç',
            'setup.expired': 'Kodun süresi doldu. Yeniden dene.',
            'setup.denied': 'GitHub bağlantısı reddedildi.',
            'setup.failed': 'Bağlanılamadı: {msg}',
            'setup.retry': 'Yeniden dene',
            'setup.signedIn': '{login} olarak bağlandın',
            'setup.pickTitle': 'Taş hangi depoları izlesin?',
            'setup.pickHelp': 'İşaretlediğin her deponun kendi milestones.json planı taşa gelir. Taş en son hareket edeni gösterir.',
            'setup.filter': 'Depo ara…',
            'setup.loading': 'Depolar yükleniyor…',
            'setup.none': 'Hiç depo bulunamadı.',
            'setup.private_badge': 'özel',
            'setup.checking': 'plan aranıyor…',
            'setup.hasPlan': 'plan var',
            'setup.noPlan': 'plan yok',
            'setup.noPlanHelp': 'Bu depoda henüz milestones.json yok. İki yol var:',
            'setup.createOnGithub': "Boş planı GitHub'da oluştur",
            'setup.askClaude': "Claude'a söyleyeceğini kopyala",
            'setup.claudePrompt': "milestone-stone skill'iyle {repo} deposundaki PROJE.md (ya da README) dosyasından bir milestone planı çıkar, bana göster, onaylarsam depoya milestones.json olarak commit'le.",
            'setup.copied': 'Kopyalandı',
            'setup.selected': '{n} depo seçili',
            'setup.save': 'Kaydet ve taşa gönder',
            'setup.saved': 'Kaydedildi. Taş birkaç saniye içinde depoları çekecek.',
            'setup.close': 'Kapat',
            'setup.disconnect': 'Bağlantıyı kes',
            'setup.manual': 'Elle eklenmiş, listede görünmüyor',

            // A new, empty plan (setup window, and the stone before the first pull)
            'plan.firstTitle': 'Başlangıç',
            'plan.firstItems': ['Milestone planı yazıldı', 'İlk iş bitti'],
            // Local mode (no GitHub): the plan on this computer only (v1.0)
            'plan.localProject': 'İlk projem',

            // Tray: Claude skill (v1.0)
            'tray.installSkill': 'Claude skill\'ini kur',
            'tray.updateSkill': 'Claude skill\'ini güncelle',
            'skill.installedTitle': 'Claude skill\'i kuruldu',
            'skill.updatedTitle': 'Claude skill\'i güncellendi',
            'skill.installedBody': 'Claude Code bir sonraki oturumda görecek. claude.ai için açılan klasörü zip\'leyip Customize > Skills\'ten yükle.',
            'skill.failedTitle': 'Skill kurulamadı',
        },
        en: {
            appName: 'Milestone Stone',

            'tray.show': 'Show the stone',
            'tray.hide': 'Hide the stone',
            'tray.project': 'Project: {name}',
            'tray.auto': 'Automatic: latest activity',
            'tray.notPulled': 'not pulled yet',
            'tray.size': 'Size',
            'tray.small': 'Small',
            'tray.medium': 'Medium',
            'tray.large': 'Large',
            'tray.custom': 'Custom',
            'tray.fineTune': 'Fine-tune: Ctrl + mouse wheel over the stone',
            'tray.resetPosition': 'Back to the corner',
            'tray.alwaysOnTop': 'Always on top',
            'tray.openAtLogin': 'Start with Windows',
            'tray.notifications': 'Notify when a milestone is complete',
            'tray.sound': 'Play a sound when sealing',
            'tray.try': 'Try',
            'tray.tryNotification': 'Notification',
            'tray.trySeal': 'Sealing moment',
            'tray.pullNow': 'Pull from GitHub now',
            'tray.repos': 'Choose repositories…',
            'tray.connect': 'Connect with GitHub…',
            'tray.disconnect': 'Disconnect GitHub ({login})',
            'tray.language': 'Dil / Language',
            'tray.langAuto': 'System language',
            'tray.quit': 'Quit the stone',
            'tray.streak': 'progress {n} days in a row',

            'summary.allSealed': 'all sealed',
            'summary.paused': ' (paused)',
            'notify.completed': '{id} complete',
            'notify.completedTitle': '{id} complete: {title}',
            'notify.hint': 'Click the stone to write your look back and seal it.',
            'notify.lines': [
                'One more stone in place. The road is a little clearer now.',
                'Small steps added up to a milestone.',
                'What you called done is really done. Take a moment.',
                'You kept going and you finished. A short break is earned.',
                'You kept your word. The next stone is waiting.',
                'You carved this one. Seal it to leave your mark.'
            ],

            'stone.aria': 'Milestone stone',
            'stone.flipBack': 'Turn back',
            'stone.prev': 'Previous stone',
            'stone.next': 'Next stone',
            'stone.retroPlaceholder': 'Look back: what worked, what broke?',
            'stone.pause': 'Pause',
            'stone.resume': 'Resume',
            'stone.seal': 'Seal',
            'stone.hide': 'hide the stone',
            'stone.hideTitle': 'The stone stays in the tray (hidden icons next to the clock)',
            'stone.itemDone': 'Done',
            'stone.itemNotDone': 'Not done',
            'status.active': 'active',
            'status.paused': 'paused',
            'status.done': 'sealed',
            'status.pending': 'not started',
            'stone.noProgress': 'no progress yet',
            'stone.progressToday': 'last progress today',
            'stone.progressDays': 'last progress {n} days ago',
            'stats.streak': '{n} days in a row',
            'stats.today': 'progress today',
            'stats.done': '{n} done',
            'stats.sealed': '{n} sealed',

            'setup.title': 'Milestone Stone · Setup',
            'setup.welcome': 'Welcome to the stone',
            'setup.intro': 'The stone shows the milestone plan kept in your projects\' GitHub repositories. Connect, pick the repositories to watch, and you never need to edit a file by hand.',
            'setup.language': 'Language',
            'setup.private': 'Also show my private repositories',
            'setup.privateNote': 'To read private repositories, GitHub only offers apps full repository access. The stone never writes with it, it only reads. Leave this off if your repositories are public.',
            'setup.connect': 'Connect with GitHub',
            'setup.local': 'Use without GitHub for now',
            'setup.noClientId': 'No GitHub app is set up for this build. Put "oauthClientId" in config.json (README → GitHub app).',
            'setup.codeTitle': 'Enter this code on GitHub',
            'setup.codeHelp': 'The code is on the clipboard and the GitHub page is open. Paste it and approve; this window goes on by itself.',
            'setup.copyOpen': 'Copy the code and open the page again',
            'setup.waiting': 'Waiting for approval…',
            'setup.cancel': 'Cancel',
            'setup.expired': 'The code expired. Try again.',
            'setup.denied': 'The GitHub connection was declined.',
            'setup.failed': 'Could not connect: {msg}',
            'setup.retry': 'Try again',
            'setup.signedIn': 'Connected as {login}',
            'setup.pickTitle': 'Which repositories should the stone watch?',
            'setup.pickHelp': 'Each repository you tick brings its own milestones.json plan to the stone. The stone shows the one with the latest activity.',
            'setup.filter': 'Search repositories…',
            'setup.loading': 'Loading repositories…',
            'setup.none': 'No repositories found.',
            'setup.private_badge': 'private',
            'setup.checking': 'looking for a plan…',
            'setup.hasPlan': 'has a plan',
            'setup.noPlan': 'no plan',
            'setup.noPlanHelp': 'This repository has no milestones.json yet. Two ways to start:',
            'setup.createOnGithub': 'Create an empty plan on GitHub',
            'setup.askClaude': 'Copy what to tell Claude',
            'setup.claudePrompt': 'Using the milestone-stone skill, extract a milestone plan from PROJE.md (or the README) in the {repo} repository, show it to me, and once I approve commit it to the repository as milestones.json.',
            'setup.copied': 'Copied',
            'setup.selected': '{n} selected',
            'setup.save': 'Save and send to the stone',
            'setup.saved': 'Saved. The stone pulls the repositories in a few seconds.',
            'setup.close': 'Close',
            'setup.disconnect': 'Disconnect',
            'setup.manual': 'Added by hand, not in the list',

            'plan.firstTitle': 'Getting started',
            'plan.firstItems': ['Milestone plan written', 'First task done'],
            'plan.localProject': 'My first project',

            'tray.installSkill': 'Install the Claude skill',
            'tray.updateSkill': 'Update the Claude skill',
            'skill.installedTitle': 'Claude skill installed',
            'skill.updatedTitle': 'Claude skill updated',
            'skill.installedBody': 'Claude Code picks it up in its next session. For claude.ai, zip the folder that opened and upload it under Customize > Skills.',
            'skill.failedTitle': 'Could not install the skill',
        }
    };

    // "auto" (or anything unknown) follows the OS: Turkish for a Turkish
    // system, English for everything else.
    function resolveLanguage(choice, osLocales) {
        if (LANGUAGES.includes(choice)) return choice;
        const list = Array.isArray(osLocales) ? osLocales : [osLocales];
        for (const l of list) {
            if (typeof l !== 'string' || !l) continue;
            const base = l.toLowerCase().split(/[-_]/)[0];
            if (LANGUAGES.includes(base)) return base;
        }
        return 'en';
    }

    // t('tr', 'stats.done', { n: 3 }) -> "3 iş tamam". Falls back to English,
    // then to the key itself, so a missing text never breaks the stone.
    function t(lang, key, params) {
        const table = STRINGS[lang] || STRINGS.en;
        let s = table[key] !== undefined ? table[key] : STRINGS.en[key] !== undefined ? STRINGS.en[key] : key;
        if (typeof s === 'string' && params) {
            s = s.replace(/\{(\w+)\}/g, (m, k) => (params[k] !== undefined ? String(params[k]) : m));
        }
        return s;
    }

    function locale(lang) { return lang === 'tr' ? 'tr-TR' : 'en-US'; }

    const api = { LANGUAGES, CHOICES, STRINGS, resolveLanguage, t, locale };
    if (typeof module === 'object' && module.exports) module.exports = api;
    else root.StoneI18n = api;
})(typeof window !== 'undefined' ? window : globalThis);