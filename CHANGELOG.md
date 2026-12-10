# Changelog

What changed in each release, newest first. Format: [Keep a Changelog](https://keepachangelog.com),
version numbers: [Semantic Versioning](https://semver.org) (MAJOR.MINOR.PATCH).

**Releasing:** when `main` is ready to go live, move the "Unreleased" notes under a new version
heading with today's date, commit, then tag and push the tag:

```bash
git tag -a v0.4.0 -m "v0.4.0"
git push origin v0.4.0
```

The tag marks exactly what is deployed, so you can always rebuild or roll back to it.

## [Unreleased]

### Added
- **CI on GitHub Actions:** typecheck, lint, all migrations applied to a fresh MySQL on Linux, API tests, and browser and accessibility tests, on every push and pull request.
- **Security scanning:** dependency audit, secret scanning (gitleaks) and CodeQL, also weekly. Dependabot opens weekly update pull requests.
- **Security headers on every page:** a Content Security Policy, plus no framing, no MIME sniffing, a strict referrer policy, HSTS and a permissions policy.
- **Shorter sessions for admins and super admins:** 2 hours (`SESSION_HOURS_PRIVILEGED`).
- **Override alerts:** an email to Change Managers and admins whenever the break-glass override is used.
- **Request ids and structured logs:** one JSON line per API request. Errors show a reference users can quote.
- **Optional ClamAV virus scanning of uploads** (`CLAMAV_HOST`). If the scanner is down, uploads are refused.
- **Least-privilege database user** with an append-only audit trail (`docs/sql/app-database-user.sql`).
- **Nightly backup script** for the database and attachments, with checksums (`scripts/backup.sh`).
- Root scripts `npm run typecheck`, `npm run lint` and `npm run check`.

### Fixed
- The calendar's scrolling area can be reached by keyboard even in months with no changes.

### Security
- Upgraded Next.js to 16.5.1 and React to 19.3.1. `npm audit` reports no vulnerabilities (`effect` pinned to 3.22.6).

## [0.3.0] - 2026-11-09

### Added
- **Email notifications:** approval needed, decisions, ready to implement, comments, stand-ins, reminders and escalations.
- **Forgot password:** a one-time emailed reset link.
- **Reminders and escalation:** after 2 working days without a decision, then the Change Manager after 4. Due dates show on My approvals.
- **Stand-ins** for approvers on leave.
- **Discussion** on every change.
- **Copy as new request.**
- **Automated accessibility checks** (axe-core) on every screen, in both themes.

### Changed
- Staff email domain is `@milifeghana.com`.

### Fixed
- Lower-case table names in two early migrations, which would fail on Linux MySQL.

## [0.2.0] - 2026-11-08

### Added
- **Reusable form controls:**
  - a date picker that reads typed dates in many formats, with month and year views;
  - a searchable dropdown;
  - a time-window picker.
- **Feedback and navigation:**
  - confirm dialogs and toast messages;
  - loading placeholders and page titles;
  - a warning before leaving unsaved work;
  - Ctrl+K quick jump;
  - relative times.
- **Date ranges** on the audit trail and reports.
- **Redesigned sign-in screens.** Demo accounts moved to `docs/DEMO_ACCOUNTS.md`.

## [0.1.0] - 2026-11-06

### Added
- **The first complete version** (phases 0–7 of HANDOFF.md):
  - the change request wizard, risk scoring and approval routes;
  - freeze windows, the calendar and process flows;
  - implementation checklists and post-implementation reviews;
  - attachments, reports, the audit trail and administration.
- **Security:** segregation of duties with a break-glass override, login rate limits, revocable sessions and forced password change.
- **Tests and deployment:** API and browser tests, a deployment guide and a production bootstrap.
