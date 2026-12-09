# Frontend + Shared Typecheck and Production Build

- **Project:** SceleFlow (`project_ddp`) — React 19 / Vite 8 `apps/web`, `packages/shared` TS, FastAPI `apps/api`
- **Task:** shared task-2 (Frontend+shared typecheck and build)
- **Date:** 2026-12-09 19:03–19:04 +07:00 (Asia/Bangkok)
- **Working directory:** `C:\Users\lenovo\Downloads\project_ddp`
- **Shell:** Windows pwsh, non-interactive
- **Source edits:** none. Only writes were the expected `apps/web/dist/` build output and this report.

## Environment

| Tool | Version |
|---|---|
| Node.js | `v24.18.0` |
| npm | `12.0.1` |

Commands used to obtain versions:

```powershell
node -v; npm -v
# v24.18.0
# 12.0.1
```

## 1. Typecheck — `npm run typecheck`

Root script (`package.json`): `npm run typecheck --workspaces --if-present`
(workspace checks: `@ddp/api` → `python -m compileall -q app run.py`;
`@ddp/web` → `tsc --noEmit`; `@ddp/shared` → `tsc --noEmit`).

Command run from repo root:

```powershell
cmd /c "npm run typecheck 2>&1"
```

- **Exit code:** `0`
- **Duration:** 6.09 s (first/cold run), 2.45 s (clean re-run captured below; warm `tsc`/`compileall` caches)
- **Errors/warnings:** none

Verbatim output (clean re-run):

```text
npm notice run typecheck
npm notice run npm run typecheck --workspaces --if-present
npm notice run @ddp/api@0.1.0 typecheck
npm notice run python -m compileall -q app run.py
npm notice run @ddp/web@0.1.0 typecheck
npm notice run tsc --noEmit
npm notice run @ddp/shared@0.1.0 typecheck
EXIT_CODE=0
DURATION_SEC=2.45
```

Note: the first run was also exit 0 with no diagnostics; its output only
added PowerShell `NativeCommandError` framing around npm's stderr notices
(an artifact of pwsh treating native-command stderr as errors), not real
typecheck errors. No `file:line` diagnostics were emitted by any workspace.

**Typecheck verdict: PASS** — web `tsc --noEmit`, shared `tsc --noEmit`, and
api `compileall` all clean.

## 2. Production build — `npm run build`

Root script (`package.json`): `npm run build --workspace=@ddp/web`
(`vite build`).

Command run from repo root:

```powershell
cmd /c "npm run build 2>&1"
```

- **Exit code:** `0`
- **Duration:** Vite reports `built in 10.08s`; wall-clock measured around the
  whole `npm run build` invocation in pwsh was 19.17 s (includes npm/cmd overhead)
- **Modules transformed:** 722
- **Errors:** none
- **Chunk-size warning:** none emitted (largest chunk 426.97 kB is below Vite's
  default 500 kB warning threshold)
- **Other warnings:** one informational `[PLUGIN_TIMINGS]` advisory from
  Rolldown (see verbatim output) — performance hint only, not a failure.

Verbatim output:

```text
npm notice run build
npm notice run npm run build --workspace=@ddp/web
npm notice run @ddp/web@0.1.0 build
npm notice run vite build
vite v8.3.8 building client environment for production...
transforming...
✓ 722 modules transformed.
rendering chunks...
computing gzip size...
dist/index.html                                1.61 kB │ gzip:   0.78 kB
dist/assets/index-DpdpKDrW.css                81.64 kB │ gzip:  12.34 kB
dist/assets/use-reduced-motion-DNvmrptN.js     0.20 kB │ gzip:   0.17 kB
dist/assets/MetricStripCard-ByGYdTiT.js        5.83 kB │ gzip:   2.60 kB
dist/assets/SceleActivationCard-CUzdjPFx.js   11.88 kB │ gzip:   3.17 kB
dist/assets/login-CLPPsem1.js                 13.39 kB │ gzip:   4.03 kB
dist/assets/all-time-C3RJ4zIn.js              46.23 kB │ gzip:  12.15 kB
dist/assets/routes-Bpd0aYde.js                56.82 kB │ gzip:  14.80 kB
dist/assets/assignments-CrZSp7Zu.js           56.83 kB │ gzip:  14.63 kB
dist/assets/gpa-E2Az6rmW.js                   90.45 kB │ gzip:  18.86 kB
dist/assets/src-DqPdu4u9.js                  103.76 kB │ gzip:  29.28 kB
dist/assets/api-CzXyVqEt.js                  128.22 kB │ gzip:  42.58 kB
dist/assets/curriculum-DrGC41aH.js           172.21 kB │ gzip:  42.49 kB
dist/assets/index-BBCJUx3s.js                426.97 kB │ gzip: 134.66 kB

✓ built in 10.08s
[PLUGIN_TIMINGS] JavaScript callbacks ran for 9.9s of this 10.1s build (98%).
The slowest callbacks, timed inside each callback (the wait before a callback starts is excluded, the time it awaits is included):
  - plugin @rolldown/plugin-babel transform (84%, 8.5s, 41 calls)
  - plugin @tailwindcss/vite:generate:build transform (78%, 7.8s, 1 call)
  - plugin vite:build-html transform (19%, 1.9s, 1 call)
These rows add up to more than the total. Callbacks can overlap, so the same time counts for more than one row.
See https://rolldown.rs/reference/InputOptions.checks#bundlertimings for more details.

EXIT_CODE=0
DURATION_SEC=19.17
```

### Bundle assets (`apps/web/dist/`)

On-disk inventory verified after the build (`Get-ChildItem -Recurse apps/web/dist`):
14 files total (1 HTML + 13 assets), 1,196,101 bytes total; `dist/assets/` alone:
13 files, 1,194,484 bytes.

| File | Size (Vite, kB) | Gzip (kB) | Size on disk (bytes) |
|---|---:|---:|---:|
| `index.html` | 1.61 | 0.78 | 1,617 |
| `assets/index-BBCJUx3s.js` | 426.97 | 134.66 | 426,973 |
| `assets/curriculum-DrGC41aH.js` | 172.21 | 42.49 | 172,219 |
| `assets/api-CzXyVqEt.js` | 128.22 | 42.58 | 128,228 |
| `assets/src-DqPdu4u9.js` | 103.76 | 29.28 | 103,768 |
| `assets/gpa-E2Az6rmW.js` | 90.45 | 18.86 | 90,458 |
| `assets/index-DpdpKDrW.css` | 81.64 | 12.34 | 81,643 |
| `assets/assignments-CrZSp7Zu.js` | 56.83 | 14.63 | 56,831 |
| `assets/routes-Bpd0aYde.js` | 56.82 | 14.80 | 56,823 |
| `assets/all-time-C3RJ4zIn.js` | 46.23 | 12.15 | 46,234 |
| `assets/login-CLPPsem1.js` | 13.39 | 4.03 | 13,390 |
| `assets/SceleActivationCard-CUzdjPFx.js` | 11.88 | 3.17 | 11,887 |
| `assets/MetricStripCard-ByGYdTiT.js` | 5.83 | 2.60 | 5,830 |
| `assets/use-reduced-motion-DNvmrptN.js` | 0.20 | 0.17 | 200 |

Highlights:

- Largest chunk is the main entry `index-BBCJUx3s.js`: 426.97 kB raw /
  134.66 kB gzip (~36% of total raw `dist/` bytes).
- Next largest are lazy-looking route chunks `curriculum-*` (172.21 kB /
  42.49 kB gzip) and `api-*` (128.22 kB / 42.58 kB gzip). Route-level code
  splitting is in effect (login, gpa, assignments, routes, all-time chunks).
- CSS is a single 81.64 kB / 12.34 kB gzip stylesheet.
- Total gzip across listed assets ≈ 322 kB (sum of Vite's per-file gzip sizes,
  excluding double-counting `index.html`).

**Build verdict: PASS** — `vite build` completed successfully, no errors,
no chunk-size warnings.

## Overall verdict

| Check | Command | Exit code | Verdict |
|---|---|---:|---|
| Typecheck (web + shared + api) | `npm run typecheck` | 0 | **PASS** — zero diagnostics |
| Production build (web) | `npm run build` | 0 | **PASS** — 722 modules, built in 10.08 s (Vite) |

Both checks pass cleanly. No source code was modified; the only outputs are
`apps/web/dist/` (expected build artifacts) and this report.
