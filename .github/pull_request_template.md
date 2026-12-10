## What changed and why

<!-- A short summary a reviewer can read in a minute. Link the issue or request if there is one. -->

## How it was tested

- [ ] `npm run check` (typecheck, lint, API tests)
- [ ] `npm run test:e2e` (if screens changed)
- [ ] Tried it in the browser, in light and dark mode
- [ ] New behaviour has tests

## Checklist

- [ ] Database change? A migration is included, and it was applied to a copy of real data first
- [ ] New environment setting? Added to `backend/.env.example` and `docs/DEPLOYMENT.md`
- [ ] Permissions or security affected? Enforced in the API, not only hidden in the UI
- [ ] `CHANGELOG.md` updated under "Unreleased"
- [ ] No secrets, personal data or real customer data in the code or test data
