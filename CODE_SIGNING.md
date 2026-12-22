# Code signing policy

Free code signing for the Windows installer is provided by [SignPath.io](https://signpath.io), certificate by [SignPath Foundation](https://signpath.org).

The application is pending: until the signing is set up, releases are not signed and Windows SmartScreen may warn about them. See [Install](README.md#install).

## What is signed

Only the Windows installer of Milestone Stone (`Milestone-Stone-Setup-<version>.exe`) and the program it installs, built from this repository by the [Build Windows installer](.github/workflows/build.yml) workflow on a GitHub-hosted runner. Nothing built on a personal computer is signed, and no binaries from other projects are signed under this certificate.

## Team roles

| Role | Members |
|---|---|
| Committers and reviewers | [GreyTheGangalf](https://github.com/GreyTheGangalf) |
| Approvers | [GreyTheGangalf](https://github.com/GreyTheGangalf) |

Changes from people outside this list come through pull requests and are reviewed before they are merged. Every signing request is approved by hand. The maintainer uses multi-factor authentication on GitHub and SignPath.

## Privacy policy

This program will not transfer any information to other networked systems unless specifically requested by the user or the person installing or operating it.

In detail: the stone only talks to GitHub. It signs in to GitHub when you choose **Connect with GitHub**, and it reads the `milestones.json` file of the repositories you chose to watch. It never writes to GitHub, and there is no other server, no analytics and no tracking. See [Your data and privacy](README.md#your-data-and-privacy).

GitHub's own privacy statement applies to your GitHub account: https://docs.github.com/site-policy/privacy-policies/github-general-privacy-statement