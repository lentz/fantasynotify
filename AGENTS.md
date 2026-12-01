# Repository instructions

## Build, test, and lint

- Use Node.js 26 (matching CI and the Docker image).
- Install dependencies with `npm ci`.
- Run the app locally with `npm start`; this starts Node's watch mode on port `3000` by default and enables the inspector at port `9229`. The app uses HTTPS only when `../key.pem` and `../cert.pem` are accessible; otherwise it listens as plain Express/HTTP.
- Run lint and formatting checks with `npm run lint`. This runs Biome and treats warnings as errors.
- Run the TypeScript check with `npm run typecheck`.
- Run the complete test suite with `npm test`.
- Run a single test file with:
  `node --experimental-test-module-mocks --import ./test/setup.ts --test test/transactions.test.ts`
  Replace `test/transactions.test.ts` with the file being tested. Snapshot tests may require updating through Node's test runner snapshot behavior.
- Run tests in watch mode with `npm run test:watch`.
- CI runs `npm run lint`, `npm run typecheck`, and `npm test` on Node 26.
- The pre-commit hook runs lint and the full test suite.
- Run the league/notification batch manually with `npm run check-leagues`; it requires MongoDB and all external service credentials.

## Environment

- `config.ts` loads `.env` and validates environment variables with Zod. The required variables are `MONGODB_URI`, `RESEND_API_KEY`, `YAHOO_CLIENT_ID`, `YAHOO_CLIENT_SECRET`, and `DOMAIN`; `PORT` is optional and defaults to `3000`.
- The test setup sets example values for all required variables, so run tests without real Yahoo, MongoDB, or Resend credentials.
- Deployment sets `DOMAIN=https://fantasynotify.fly.dev` and `PORT=8080` in the Docker/Fly configuration.

## Architecture

This is a small Express 5 application for signing Yahoo Fantasy Football users up and periodically emailing their league transactions.

- `app.ts` is the web entry point. It initializes MongoDB, installs Helmet and Morgan middleware, configures Handlebars, registers routes, and chooses HTTPS or HTTP based on local certificate files.
- `controller.ts` owns the HTTP flow: signup, Yahoo OAuth callback, unsubscribe, rendering, and error responses. A successful callback creates a `User`, discovers leagues, and saves only users with at least one NFL fantasy league.
- `yahooAuth.ts` configures the Yahoo OAuth client and callback URL.
- `User.ts` defines the Mongoose `User` model and embedded league state. Its `renewToken()` method refreshes Yahoo credentials in place.
- `leagues.ts` syncs a user's Yahoo NFL leagues. It adds newly returned leagues and removes stored leagues absent from Yahoo.
- `transactions.ts` fetches successful add/drop transactions from Yahoo and transforms the Yahoo-specific JSON shape into application types. `filterNew()` uses each league's `lastNotifiedTransaction` key as a cursor to return only transactions newer than the last send.
- `Notification.ts` groups transactions by league name and renders/sends one Resend email. The email template is `views/emailLayout.hbs`.
- `checkLeagues.ts` is the batch entry point used by GitHub Actions. It loads all users in ascending `updatedAt` order, refreshes and syncs credentials/leagues, sends new transaction notifications, updates the per-league cursor, and removes users with revoked Yahoo refresh tokens.
- `db.ts` creates the Mongoose connection and terminates the process on connection errors.
- `views/index.hbs` is the signup/unsubscribe UI; `views/emailLayout.hbs` is the notification email.

## Conventions

- This package uses ECMAScript modules and native Node TypeScript execution. Relative imports include the `.ts` extension (for example, `./config.ts`).
- The source is at the repository root; there is no `src/` or build-output workflow. `tsconfig.json` is configured with `noEmit: true`, NodeNext resolution, strict unchecked-indexed access, and other strict/no-fallthrough settings.
- Keep external HTTP behavior injectable: Yahoo functions accept an optional `httpLib: typeof fetch = fetch` argument. When changing Yahoo response handling, update the affected test mock or fixture rather than depending on live APIs.
- Yahoo's JSON shape is nested and inconsistent in type. Preserve the existing normalization at module boundaries (`mapPlayers`, `getAll`, `leagues.update`) instead of passing raw Yahoo objects into controllers or models.
- Preserve `lastNotifiedTransaction` semantics: Yahoo transaction results are newest-first, and the cursor is the first/all-top transaction key after a successful check. `filterNew()` should only receive a league and its fetched transaction list.
- Persist league changes explicitly when modified through a batch run (`markModified('leagues')`) and when callback-created users are saved.
- Express routes return rendered views or redirects rather than JSON. Route-level OAuth and validation failures should continue through `handleError` for the existing page-level UX.
- Tests use Node's built-in `node:test` runner, `node:test/mock` module mocking, and JSON fixtures in `test/`. Test setup is loaded through `--import ./test/setup.ts`. The test snapshot for notification HTML is stored alongside `Notification.test.ts`.
- Biome controls formatting and linting. The configuration uses two-space indentation, single quotes, and organized imports; generated dependencies are excluded.
