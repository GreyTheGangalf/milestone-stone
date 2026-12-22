# Milestone Stone

A small stone that sits in the corner of your Windows desktop and keeps your project's current milestone in view. The number in its middle is the milestone you are on, and the ring around it fills as you finish its items. When every item is done you seal the stone, and it moves on to the next milestone.

The plan is a plain `milestones.json` file. It can live in each project's GitHub repository, so the stone, you and Claude all work from the same plan.

[Türkçe kılavuz](README.tr.md)

## Features

- **Always in view, never in the way.** A small stone in the bottom-right corner. Click it to flip it over and read the plan, drag it anywhere, or hide it to the tray.
- **Several projects.** Watch any number of GitHub repositories. The stone shows the one with the latest activity, or the one you pick from the tray.
- **Works with Claude.** The included Claude skill reads and updates the same plan: "M1 is done", "extract a milestone plan from the README". Claude never seals a stone without asking.
- **A moment for finishing.** Sealing plays a short animation with a sound made by the app itself (no audio files).
- **Streak and stats.** Days in a row with progress, items done, stones sealed.
- **Notifications.** A Windows notification when a milestone is completed elsewhere (by Claude, on GitHub, or by editing the file).
- **English and Turkish.** Follows the Windows language, or pick one from the tray.

## Requirements

- Windows 10 or 11 (64-bit)
- A GitHub account, if you want the plans to come from your repositories. Without one the stone works on a local file.

## Install

1. Download `Milestone-Stone-Setup-x.y.z.exe` from the [latest release](https://github.com/GreyTheGangalf/milestone-stone/releases/latest).
2. Run it. It installs for your Windows user only (no administrator rights) and starts the stone.
3. The installer is not code-signed yet, so Windows SmartScreen may say "Windows protected your PC". Click **More info**, then **Run anyway**.

To start the stone with Windows, use **Start with Windows** in the tray menu. The stone is also in the Start menu as **Milestone Stone**.

To run it from source instead, install [Node.js](https://nodejs.org) (LTS), then in this folder:

```
npm install
npm start
```

## First start

A setup window opens the first time:

1. **Connect with GitHub.** The app copies a short code to the clipboard and opens `github.com/login/device`. Paste the code and approve. Leave **Also show my private repositories** unticked if your repositories are public: then the stone asks GitHub for no permissions at all.
2. **Tick the repositories the stone should watch.** Each one shows whether it has a plan (`milestones.json` in the repository root). A repository without one offers two buttons:
   - **Create an empty plan on GitHub** opens GitHub's new-file page with a starter plan. You only press "Commit".
   - **Copy what to tell Claude** copies a sentence to paste to Claude, which then writes a real plan from your project's README or notes and commits it.
3. **Save and send to the stone.** The stone pulls the plans within a few seconds.

You can open this window again from the tray (**Choose repositories…**). If you prefer not to use GitHub, choose **Use without GitHub for now**.

## Using the stone

| Action | What it does |
|---|---|
| Click the stone | Flips it over and shows the plan |
| Hold and drag | Moves the stone; the place is remembered |
| **+ / −** | Marks an item done or not done |
| **‹ ›** | Looks at the other milestones |
| **Pause / Resume** | Pauses the milestone; a paused stone turns grey |
| **Seal** | Appears when every item is done; write a short look-back and seal |
| **↺** | Turns the stone back |
| **hide the stone** | Hides it; the app keeps running in the tray |

If a milestone has no progress for 5 days, the ring starts to pulse slowly (change it with `settings.staleDays` in the plan).

### Tray menu

Right-click the stone icon next to the clock (it may be under the **^** arrow):

- **Show / Hide the stone**
- **Project**: *Automatic: latest activity*, or keep the stone on one repository
- **Choose repositories…** / **Connect with GitHub…**
- **Size**: Small, Medium, Large. For fine steps, hold **Ctrl** and turn the mouse wheel over the stone.
- **Back to the corner**, **Always on top**, **Start with Windows**
- **Dil / Language**
- **Notify when a milestone is complete**, **Play a sound when sealing**
- **Try**: see the notification or the sealing moment without finishing a milestone
- **Pull from GitHub now**
- **Disconnect GitHub**, **Quit the stone**

## The plan

A plan is a list of milestones (`M0`, `M1`, …), each with a title and the items that define "done":

```json
{
  "schemaVersion": 1,
  "project": "my-app",
  "current": 0,
  "milestones": [
    {
      "id": "M0",
      "title": "First release",
      "status": "active",
      "items": [
        { "text": "Sign-in works", "done": true },
        { "text": "Settings page", "done": false }
      ]
    },
    { "id": "M1", "title": "Public beta", "status": "pending", "items": [ { "text": "Invite 10 users", "done": false } ] }
  ]
}
```

The full format is in [SCHEMA.md](SCHEMA.md) and [milestones.schema.json](milestones.schema.json). A file that does not match the schema is never applied, so a broken edit cannot wipe the stone.

Ticks you make on the stone are kept on your computer and are never lost when a new version of the plan comes from GitHub. The stone does not write to GitHub: to share a tick, let Claude commit it, or edit the file in the repository.

## Claude skill

The `skills/milestone-stone` folder is a Claude skill. With it, Claude can:

- write a plan from your README or project notes,
- tick an item when it really finishes that work in a watched repository (and tell you which one),
- run the look-back and seal a milestone, only when you ask.

To install it, choose **Install the Claude skill** in the tray menu. It copies the skill to `%USERPROFILE%\.claude\skills\milestone-stone`, where Claude Code finds it, and opens that folder. To use it on claude.ai, zip that folder (right-click, **Send to → Compressed (zipped) folder**) and upload the zip under **Customize → Skills** (https://claude.ai/customize/skills). After updating the stone, choose **Update the Claude skill** to copy the new version.

From source, the same copy is:

```
xcopy /E /I skills\milestone-stone %USERPROFILE%\.claude\skills\milestone-stone
```

The skill needs Node.js; it checks every change against the schema before it writes.

## Your data and privacy

Everything stays on your computer, in `%USERPROFILE%\.milestone-stone\`:

| File | What it holds |
|---|---|
| `config.json` | The repositories you watch and how often they are pulled |
| `auth.json` | Your GitHub sign-in. The token is encrypted with Windows (DPAPI), so only your Windows account can read it |
| `repos\owner__name.json` | The local copy of each repository's plan, with your ticks. The stone shows these when you are offline |
| `milestones.json` | The plan in local mode (without GitHub) |
| `prefs.json` | Size, position, language and tray options |
| `activity.json` | The days you made progress, for the streak |

What goes over the network:

- The stone talks only to GitHub (`api.github.com`, and `github.com` for sign-in). There is no other server, no analytics and no tracking.
- It **reads** the `milestones.json` file of the repositories you chose, every 5 minutes by default. It never writes to GitHub.
- Without the private-repositories option, the sign-in asks for no permissions. With it, GitHub only offers OAuth apps full repository access (`repo`); the stone still only reads.
- Links open in your own browser, and only if they point to `github.com`.

To remove access: **Disconnect GitHub** in the tray deletes the token from this computer. To revoke it on GitHub too, go to **Settings → Applications → Authorized OAuth Apps** and remove "Milestone Stone".

To uninstall, use **Settings → Apps → Installed apps → Milestone Stone → Uninstall**. This also removes the **Start with Windows** entry. Your plans and settings in `%USERPROFILE%\.milestone-stone\` are kept; delete that folder too if you want them gone. The Claude skill stays in `%USERPROFILE%\.claude\skills\milestone-stone` until you delete it.

### Security

The windows run sandboxed with context isolation and a strict Content Security Policy (no remote code, no inline scripts). They cannot navigate away from the app's own pages, and every browser permission request is denied.

## Troubleshooting

- **A repository says "has a plan" but the stone shows only a "Getting started" milestone with two placeholder items ("Başlangıç" in Turkish).** Either the repository's plan is the empty starter plan, or the stone has not pulled it yet (see the next point). Ask Claude to write a real one ("Copy what to tell Claude" in the setup window), or edit `milestones.json` on GitHub.
- **A repository is "not pulled yet" in the tray.** Use **Pull from GitHub now**. If it stays that way, run the stone from source with `npm start` in a terminal: the reason is printed there (401: the sign-in expired, 404: the repository, branch or path is wrong, 403: the rate limit).
- **No notifications.** Check Windows notification settings and Do Not Disturb. When running with `npm start`, pinning `node_modules\electron\dist\electron.exe` to Start helps on some Windows versions.
- **Many repositories without signing in.** GitHub allows 60 requests per hour without a sign-in, enough for about 4 repositories at the default interval. Connect with GitHub, or raise `intervalMinutes` in `config.json`.

## Advanced

Manual setup with `config.json` (repositories on another branch or path, personal access tokens) and the one-time GitHub OAuth app setup for people who build their own copy are described in the [Turkish guide](README.tr.md#github-modu-birden-fazla-proje). A starting point is [config.example.json](config.example.json).

## Development

```
npm test
```

The tests run with Node's built-in test runner and need no Electron window.

To build the installer (on Windows):

```
npm install
npm run dist
```

The setup file is written to `dist\Milestone-Stone-Setup-<version>.exe`. The version comes from `package.json`.

## Code signing policy

Free code signing provided by [SignPath.io](https://signpath.io), certificate by [SignPath Foundation](https://signpath.org). The application is pending, so releases up to 1.0.0 are not signed yet. Who builds, reviews and approves signed releases, and the privacy policy, are in [CODE_SIGNING.md](CODE_SIGNING.md).

## License

[MIT](LICENSE)