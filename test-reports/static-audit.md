# Static / Security / Config Audit — SceleFlow (`project_ddp`)

- **Scope:** `C:\Users\lenovo\Downloads\project_ddp` — static only, **no source code edited**.
- **Method:** `git grep` over tracked files (83 files, `git ls-files`) — this inherently excludes `node_modules/`, `apps/api/.venv/`, `dist/`, `.git/`, and `*.db`. Cross-checked with targeted file reads, `git check-ignore`, `npm audit`, and `uv pip list` on the venv. No full equivalence harness for GPA/rubric (light spot-check only, per task).
- **Date sampled:** 2026-12-09 (Asia/Bangkok)
- **HEAD:** `4e5a941` on branch `main`

## Summary by severity

| Severity | Count | Headlines |
|---|---|---|
| Critical | **0** | No real hardcoded production secrets, keys, or private keys found. |
| High | **0** | — |
| Medium | **3** | Stale `package-lock.json` (removed Hono/Drizzle stack still locked; 4 moderate `esbuild` audit hits via orphan `drizzle-kit`); `.env` file is never loaded by any code despite README instructions; SCELE tokens stored plaintext in SQLite. |
| Low | **5** | Public demo credentials (intentional, isolated); 27× `except Exception`, majority silently swallowing; unpinned Python deps (no lockfile); undocumented env vars `WEB_URL`/`HOST`; unhandled-exception handler returns `str(exc)` to clients. |
| Info | **6** | Zero TODO/FIXME/XXX, zero `console.*`/`print(`, zero TS `any` in tracked source; 5 Python `# type: ignore`; GPA/rubric constants identical TS↔Python (edge-case divergences only); hardcoded Vite proxy target; session cookie flags are correct. |

---

## Critical

None.

## High

None.

## Medium

### M-1. `package-lock.json` is stale — describes a removed JS backend stack; all 4 `npm audit` findings come from it

- `npm audit` (summary only, nothing fixed): **4 moderate, 0 high/critical/low**. All four are one chain: `esbuild <=0.24.2` (GHSA-67mh-4wv8-2f99, dev-server request-read flaw) ← `@esbuild-kit/core-utils` ← `@esbuild-kit/esm-loader` ← `drizzle-kit`.
- Root cause is lockfile drift, not current dependencies. `package-lock.json:16-34` still records an `apps/api` workspace entry with `@hono/node-server`, `hono`, `@libsql/client`, `drizzle-orm` (`package-lock.json:24`), `drizzle-kit` (`package-lock.json:30`), and `tsx` — none of which appear in any current `package.json`. `apps/api/package.json` now contains only Python scripts (`dev`/`start`/`test`/`typecheck` → `python run.py` / `pytest` / `compileall`).
- `npm ls drizzle-kit esbuild` confirms the installed tree carries them as **extraneous**: `drizzle-kit@0.31.11 extraneous`, `@esbuild-kit/core-utils@3.3.2 extraneous`, root `esbuild@0.28.2 extraneous`. The `esbuild` actually used by current web tooling (`vite@8.3.8`, `@tanstack/router-plugin`) resolves to deduped `0.28.2`, which is not the vulnerable range.
- Impact: `npm audit` fails out of the box, and a clean `npm ci` from this lockfile would reinstall a vulnerable dev toolchain (`drizzle-kit`'s bundled `esbuild 0.25.12`/`0.18.20`) that no source file imports. Fix direction (not applied): regenerate the lockfile from current manifests (`npm install`) and prune extraneous packages.

### M-2. `.env` is documented everywhere but loaded by nothing

- README instructs `cp .env.example .env` (`README.md:190-194`) and documents the variables (`README.md:280-289`); `.env.example` defines `PORT`, `DATABASE_URL`, `CORS_ORIGIN`, `APP_ORIGIN`, `SSO_CAS_BASE_URL`, `SSO_CALLBACK_URL`.
- No tracked code loads a `.env` file: zero `load_dotenv`/`dotenv` imports in `apps/api/app`, `apps/api/run.py`, or `apps/web/src` (grep). `apps/api/run.py` and `apps/api/app/services/sso_ui.py` read process environment only (`os.environ.get`). `python-dotenv 1.2.4` happens to be installed in the venv but is neither declared in `apps/api/pyproject.toml`/`requirements.txt` nor imported anywhere.
- Consequence: following the README silently yields built-in defaults (which coincide with `.env.example` values), so a deployment that edits `.env` expecting a custom `PORT`/`DATABASE_URL`/`SSO_CALLBACK_URL`/`CORS_ORIGIN` gets no effect — for SSO callback/CORS this can surface as a broken login flow rather than a config error.

### M-3. Real SCELE credentials/tokens are stored plaintext in SQLite

- `apps/api/app/db.py:56` — `lms_connections.token TEXT`; `apps/api/app/db.py:72` — `users.scele_token TEXT` (plus migration/backfill references at `db.py:141`, `db.py:157`, `db.py:187-219`).
- These columns hold live Moodle/SCELE web-service tokens (written/read throughout `apps/api/app/routers/auth.py` and `apps/api/app/routers/lms.py`, e.g. `auth.py:316`, `auth.py:589`, `lms.py:241`). Anyone who obtains `apps/api/local.db` (present on disk, 114,688 bytes) obtains usable LMS tokens for every connected user.
- Mitigations already present: the DB is git-ignored and untracked (see Info I-6), and session tokens themselves are generated with `secrets.token_hex(32)` (`auth.py:117`, `auth.py:371`, `auth.py:600`) — this finding is about at-rest storage, not generation. Rated Medium rather than High because the app is a local/single-host SQLite deployment; it would rise if this DB were hosted multi-user or backed up/shared.

## Low

### L-1. Intentionally-public demo account credentials in source and UI copy (known/intentional)

- `apps/api/app/services/demo_account.py:16-24` — `DEMO_USERNAME = "demo.ilkom"`, `DEMO_PASSWORD = "demo123"` (`demo_account.py:18`); enforced at `demo_account.py:628-632` and used by credential login at `apps/api/app/routers/auth.py:158`. Also published in `README.md:240-241`, rendered on the login page (`apps/web/src/routes/login.tsx:414-415`), and exercised in tests (`apps/api/tests/test_api.py:1254-1257`).
- Additionally, `POST /api/auth/demo` creates a demo session without any credential check (`README.md:266`).
- Rated Low/Info per task guidance: the demo identity is isolated by `owner_id = "demo-ilkom-sem1"` (`demo_account.py:16`, `:651-652`) and cannot reach real SSO users' rows. Residual risk is only if a production deployment forgets this account exists (public known-password session, seeded fake grades). Consider gating demo login behind an env flag for real deployments.

### L-2. 27× `except Exception` — zero bare `except:`, but most handlers swallow silently

Grep counts per file (`git grep -c "except Exception" -- apps/api/app`): `scele_adapter.py` 14, `sso_ui.py` 3, `sync_service.py` 3, `courses.py` 2, `lms.py` 2, `db.py` 1, `auth.py` 1, `curriculum.py` 1 — **27 total, 0 bare `except:`**.

Well-handled (re-raise / convert / log — not findings):
- `apps/api/app/db.py:281-283` — rollback then `raise`.
- `apps/api/app/services/scele_adapter.py:751`, `:896` — wrapped into `RuntimeError` with endpoint context.
- `apps/api/app/routers/lms.py:297`, `:394` — converted to `502` JSON responses; `SceleAuthError` is caught separately first (`lms.py:292`, `:389`).
- `apps/api/app/services/sync_service.py:353-354`, `:436-437` — `logger.error(...)`; `:293` converts to a coded sync error.
- `scele_adapter.py` consistently re-raises `SceleAuthError` before the generic handler (`:1086-1088`, `:1234-1236`, `:1251-1253`, `:1365-1367`, `:1477-1479`, `:1509-1511`, `:1590-1592`), so auth failures are not masked as empty data.

Silent swallowing (no log line; failure becomes empty/default data):
- `apps/api/app/routers/courses.py:49` — any rubric parse/validate error → `rubric = None`; `:60` — any LMS grade-item error → `lms_grade_items = []`.
- `apps/api/app/routers/curriculum.py:40` — any JSON error → `return []`.
- `apps/api/app/routers/auth.py:469` — CAS ticket validation exception → redirect `cas_unreachable` with the exception discarded (no log).
- `apps/api/app/services/sso_ui.py:318` → fallback login URL; `:398` → regex fallback; `:415` → `return None`.
- `apps/api/app/services/scele_adapter.py:763` (`data = None`), `:870` (`pass`, commented "Non-fatal"), `:903` (`token_data = None`), `:1018` (`return False`), `:1038` (`return []`), `:1088` (`return []`), `:1236`/`:1253` (flag + empty result), `:1367` (empty calendar), `:1479`/`:1511` (`pass`), `:1592` (default empty grade entry).

Impact is observability/correctness, not security: upstream SCELE breakage presents as legitimately-empty data. Recommend at minimum `logger.warning(..., exc_info=...)` on the silent sites.

### L-3. Python dependencies are unpinned ranges with no lockfile (two sources of truth, currently in sync)

- `apps/api/pyproject.toml:6-17` and `apps/api/requirements.txt:1-6` declare identical floors (`fastapi>=0.115.0`, `uvicorn[standard]>=0.32.0`, `httpx>=0.28.0`, `pydantic>=2.10.0`, `beautifulsoup4>=4.12.0`, `pytest>=8.3.0`) — **no specifier drift between the two files**. The only structural difference is placement: `pytest` is a dev extra in `pyproject.toml:14-17` but merged into `requirements.txt:6`.
- Neither file pins (`==`) or caps (`<`) anything, and there is no `uv.lock`/`poetry.lock`/`Pipfile.lock` in `git ls-files`, so installs are non-reproducible. The current venv (uv-managed; `python -m pip` is absent — "No module named pip"; `uv pip list` used instead) on Python 3.14.6 (`requires-python >=3.11`, `pyproject.toml:5`) has drifted well past the floors: fastapi 0.165.0, uvicorn 0.55.0, httpx 0.29.0, pydantic 2.14.4, beautifulsoup4 4.15.0, pytest 9.2.0, plus transitives starlette 1.10.0 / anyio 4.16.0 / etc. All satisfy the declared floors; none is guaranteed reproducible.
- Related: `python-dotenv 1.2.4` is present in the venv but declared in neither manifest and imported nowhere (see M-2).

### L-4. Undocumented env vars read by the backend

| Var | Read at | In `.env.example` / README |
|---|---|---|
| `WEB_URL` | `apps/api/app/main.py:36` (third CORS-origin source) | **No** |
| `HOST` | `apps/api/run.py:66` (default `0.0.0.0`) | **No** |
| `DDP_NO_VENV_REEXEC` | `apps/api/run.py:27`, `:40` (internal venv re-exec guard) | **No** (internal; acceptable, but undocumented) |

All six documented vars (`PORT`, `DATABASE_URL`, `CORS_ORIGIN`, `APP_ORIGIN`, `SSO_CAS_BASE_URL`, `SSO_CALLBACK_URL`) **are** used in code — there are no documented-but-dead vars. Full used set: `DATABASE_URL` `apps/api/app/db.py:230`; `CORS_ORIGIN`/`WEB_URL`/`APP_ORIGIN` `main.py:36-37`; `SSO_CAS_BASE_URL` `apps/api/app/services/sso_ui.py:23`; `APP_ORIGIN`/`CORS_ORIGIN` `sso_ui.py:28-30`; `SSO_CALLBACK_URL` `sso_ui.py:35`; `HOST`/`PORT` `run.py:66-67`. Tests additionally set `DATABASE_URL` via monkeypatch (`apps/api/tests/test_api.py:92`, `:128`, `:200`) — expected, not a finding.

### L-5. Unhandled-exception handler returns the raw exception message to clients

`apps/api/app/main.py:126-135` — `logger.exception(...)` at `:131` is correct, but the 500 response body is `{"error": str(exc) or ...}` (`main.py:134`), which can echo internal paths/SNippets from downstream libraries to API callers. Low impact for this app's threat model; a generic message would be safer. (Validation handler at `main.py:90-105` returning field errors is fine.)

## Info

### I-1. Debug/tech-debt greps are remarkably clean (tracked source)

- `TODO|FIXME|HACK|XXX` (case-sensitive, word form): **0 hits**. A case-insensitive search only matches the assignment status literal `"todo"` (e.g. `apps/api/app/schemas.py:19`, `packages/shared/src/schemas.ts:7`), the word "Metodologi" in curriculum text (`packages/shared/src/curriculum.ts:546`), and a lockfile integrity hash — no real TODOs.
- `console.log|debug|warn|error|info` in `apps/web` + `packages`: **0**. The bare word `console` anywhere in tracked `.ts/.tsx/.py`: **0**. `debugger` statements: **0**.
- Python `print(` in `apps/api/app`: **0** (also 0 in `apps/api/tests`).
- TypeScript `any`: **0** in all tracked `.ts/.tsx` — `: any`, `as any`, `<any>`, `any[]`, `Array<any>`, `Record<…, any>`, `@ts-ignore`, `@ts-nocheck`, `@ts-expect-error` all zero; per-file counts are uniformly zero, so there are no top offenders. (The git-ignored generated `apps/web/src/routeTree.gen.ts` exists locally and contains 7 `any|console.` pattern matches; it is generated output excluded from this tracked-source scan, not hand-written source.)
- Python suppression comments: only 5 `# type: ignore[...]` sites — `apps/api/app/routers/auth.py:223`, `:227`; `apps/api/app/services/gpa.py:61`, `:84`; `apps/api/app/services/scele_adapter.py:808`. No `eslint-disable`/`noqa` in tracked files.

### I-2. Secrets scan: no real hardcoded secrets; all hits are user-input pass-through or token generation

Pattern `api[_-]?key|secret|password|AKIA|BEGIN.*PRIVATE KEY|private_key` over `apps/api/app`, `apps/web/src`, `packages/shared/src`, and root/workspace configs:

- **No** `AKIA…` keys, **no** `BEGIN … PRIVATE KEY` blocks, **no** `api_key = "…"` assignments (case-insensitive re-check over all tracked files also zero).
- Every `password` hit is user-supplied input flowing to the identity provider: schema field `apps/api/app/schemas.py:215`, pass-through at `apps/api/app/routers/auth.py:170`, `apps/api/app/routers/lms.py:387`, `apps/api/app/services/scele_adapter.py:880-892`, `apps/api/app/services/sso_ui.py:347-377`, and login-form state in `apps/web/src/routes/login.tsx` / `SceleActivationCard.tsx`. No password literal other than the intentional demo password (L-1).
- Every `secret` hit is the stdlib `secrets` module used correctly: `import secrets` (`auth.py:6`) and `secrets.token_hex(32)` session-token generation (`auth.py:117`, `:371`, `:600`). No hardcoded signing/session secret anywhere — sessions are opaque random tokens looked up server-side.
- `token`-word frequencies are dominated by SCELE/Moodle token plumbing (`scele_adapter.py` 48, `lms.py` 48, `auth.py` 50 occurrences) — handling of user-provided tokens, not embedded credentials. At-rest handling is covered in M-3.

### I-3. Env audit (frontend): zero `VITE_*` vars; API access is same-origin relative

- `import.meta.env` / `VITE_` / `process.env` in `apps/web/src`, `apps/web/vite.config.ts`, `apps/web/index.html`, `packages/`: **0 hits**. The web app calls relative `/api/...` paths with `credentials: "include"` (`apps/web/src/lib/api.ts`, `request()`), so production requires same-origin serving or a reverse proxy — there is no env-configurable API base URL.
- Dev proxy target is hardcoded: `apps/web/vite.config.ts:29` — `target: "http://localhost:3001"` (dev server port 5173 at `vite.config.ts:28`). Fine for local dev; noted because `PORT`/backend-port changes (`.env.example`) silently desync from it.

### I-4. GPA/rubric duplication drift (TS ↔ Python): constants identical; only edge-case semantics differ

Spot-check only (no equivalence harness run), per task:

**Identical constants:**
- `GRADE_SCALE` — `packages/shared/src/gpa.ts:1-11` vs `apps/api/app/services/gpa.py:11-21`: `A 4.0, A- 3.7, B+ 3.3, B 3.0, B- 2.7, C+ 2.3, C 2.0, D 1.0, E 0.0`. Identical.
- Score thresholds — `gpa.ts:27-37` vs `gpa.py:35-45`: `85/80/75/70/65/60/55/40/0 → A/A-/B+/B/B-/C+/C/D/E`, both clamped to 0–100 (`gpa.ts:40`, `gpa.py:50`). Identical.
- Rubric presets — weights and component IDs extracted programmatically from both files: **35 weights and 35 IDs, same order, exact match** (`packages/shared/src/rubric.ts:68-440` vs `apps/api/app/services/rubric.py:18-390`), including the `ddp1` preset summing to 105 (labelled `"BRP DDP 1 (105%)"` on both sides: `rubric.ts:445`, `rubric.py:393`). Preset labels also match (`rubric.py:392-401`).
- Target-grade thresholds — `rubric.ts:1070-1078` vs `rubric.py:453-458`: `A 85, A- 80, B+ 75, B 70`. Identical. Evaluation formulas (projected/accumulated, sub-item averaging, `requiredRemainingFor`) mirror each other (`rubric.ts:1080-1192` vs `rubric.py:1111-1234`).

**Edge-case divergences (Info; no constant mismatch found):**
- NaN handling: TS `resolveCourseGrade` (`gpa.ts:65-72`) has no finiteness check — a `NaN` numeric score maps to letter `E` with `numericScore: NaN`. Python (`gpa.py:70`) requires `math.isfinite` and falls through to the letter/null branches.
- Letter normalization: TS (`gpa.ts:74-80`) trusts the `LetterGrade` type and does no trim/uppercase/validation; Python (`gpa.py:78-85`) normalizes `strip().upper()` and validates membership, returning nulls for invalid letters.
- Rounding mode: TS uses `toFixed(2/4/1)` (`gpa.ts:68,111,144`; throughout `rubric.ts`); Python uses `round(..., 2/4/1)` (`gpa.py:73,139,174`; `rubric.py:1070,1159-1210`). Python's banker's rounding can differ by 0.01 from JS decimal rounding on exact-half float values. Not observed on the constants above, but it is the one place a future value could drift between the web preview and the API.

### I-5. Positive security observations (static)

- Session cookie: `HttpOnly`, `SameSite=Lax`, `Path=/`, 7-day max-age, and `Secure` set whenever the app origin is https — `apps/api/app/routers/auth.py:89-97`.
- CORS: origins are an explicit allowlist built from env vars plus four localhost defaults (`apps/api/app/main.py:34-52`, applied at `:73-79` with `allow_credentials=True`); `allow_origins` is never `"*"`. `allow_methods`/`allow_headers` are `"*"` (`main.py:77-78`) — acceptable with an explicit origin list, noted for completeness.
- No FastAPI `docs_url`/`openapi_url` overrides and no always-on debug flag in tracked code; uvicorn `reload` is opt-in via `--reload` only (`apps/api/run.py:65`, `:85`); launcher binds `HOST` env or `0.0.0.0` (`run.py:66`) — see L-4 for the undocumented var.

### I-6. Git state and ignore hygiene are correct

- `git status --short`: clean except this audit batch's own untracked `test-reports/` outputs. Branch: `main`. Recent log:
  - `4e5a941 docs(readme): remove former contributor from README`
  - `1782cf7 feat: persist curriculum plans in sqlite, enrich demo grades, and update README`
  - `71a3bfc feat(demo): add isolated Sem 1 Ilmu Komputer demo account (IP 3.73) and SceleFlow SVG logos`
  - `6127a52 docs(readme): add SceleFlow showcase README with screenshots and ignore .agents`
  - `ed5d475 Merge pull request #9 from 4rul23/feat/curriculum-csui-sync`
- `.gitignore` covers `.env` (`.gitignore:3`), `*.db`/`*.db-wal`/`*.db-shm` (`:5-7`), `node_modules`, `dist`, `.venv/`, `__pycache__/`, `.pytest_cache/`, `.agents/`, and the generated `apps/web/src/routeTree.gen.ts`. Verified: `git check-ignore -v apps/api/local.db` → `.gitignore:5:*.db`; `git ls-files` contains **no** `.db`/sqlite files and no `.env` (only `.env.example`); `git ls-files --error-unmatch apps/api/local.db` fails as expected. The on-disk `apps/api/local.db` (114,688 bytes) is correctly untracked — see M-3 for why its contents still matter.
- Only `.env.example` exists at the repo root; no real `.env` file is present in the tree.

---

## Counts snapshot (tracked source)

| Check | Result |
|---|---|
| Tracked files (`git ls-files`) | 83 |
| `TODO`/`FIXME`/`HACK`/`XXX` (word form) | 0 |
| `console.*` / `debugger` (web+shared) | 0 / 0 |
| TS `any` family / `@ts-ignore` / `@ts-nocheck` | 0 / 0 / 0 |
| Python `print(` in `apps/api/app` | 0 |
| Bare `except:` | 0 |
| `except Exception` | 27 (see L-2) |
| Python `# type: ignore` | 5 |
| Hardcoded prod secrets / AKIA / private keys | 0 |
| `npm audit` | 4 moderate (stale-lock chain only), 0 high/critical |
| Env vars documented (`.env.example`) | 6 — all used in code |
| Env vars used in backend code | 9 (6 documented + `WEB_URL`, `HOST`, `DDP_NO_VENV_REEXEC`) |
| Env vars used in frontend code | 0 (`VITE_*` none) |
| GPA scale / thresholds TS↔PY | identical |
| Rubric preset weights+IDs TS↔PY | 35/35 identical, same order |
