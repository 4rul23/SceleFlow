# Runtime Smoke Test — task-4

- **Date:** 2026-12-09 ~19:04 (Asia/Bangkok)
- **API:** FastAPI via `apps/api/.venv/Scripts/python.exe run.py`, `PORT=8765`, `HOST=127.0.0.1`,
  `DATABASE_URL=$env:TEMP\sceleflow-smoke-8765.db` (isolated temp DB; `apps/api/local.db` untouched — mtime remained `2026-12-06T23:27:32+07:00` before and after).
- **Web:** `npm run dev --workspace=@ddp/web -- --port 53173 --host 127.0.0.1` (background job).
- **Method:** `curl.exe` (cookie jar in `%TEMP%\sceleflow-cookies-8765.txt`); POST bodies sent via `--data @file` (see note 1).

## Server startup log (API, abridged)

```
INFO:     Started server process [50988]
INFO:     Waiting for application startup.
INFO:     Application startup complete.
INFO:     Uvicorn running on http://127.0.0.1:8765 (Press CTRL+C to quit)
INFO:     127.0.0.1:53271 - "GET /api/health HTTP/1.1" 200 OK
... (all requests below logged as expected: 200/201/400/404)
```

Vite startup: `VITE v8.3.8 ready in 2795 ms — Local: http://127.0.0.1:53173/`

## Endpoint results

| # | Method & path | Expected | Actual status | Actual body (snippet) | Verdict |
|---|---|---|---|---|---|
| 1 | GET `/api/health` | 200 `{ok:true,...}` | 200 | `{"ok":true,"service":"api","runtime":"python-fastapi","timestamp":1796817836629}` | PASS |
| 2 | GET `/docs` | 200, Swagger UI | 200 | `<title>Sceleflow API - Swagger UI</title>`, `SwaggerUIBundle({url:'/openapi.json',...})` | PASS |
| 3 | GET `/openapi.json` | 200, paths list | 200 | 22 paths, title `Sceleflow API` v0.1.0 (list below) | PASS |
| 4 | GET `/api/does-not-exist` | 404 `{error:"Endpoint tidak ditemukan"}` | 404 | `{"error":"Endpoint tidak ditemukan"}` | PASS |
| 5 | GET `/api/auth/me` (unauth) | 200 unauthenticated shape | 200 | `{"authenticated":false,"user":null,"ssoLoginUrl":"/api/auth/sso/login","casBaseUrl":"https://sso.ui.ac.id/cas2"}` | PASS |
| 6 | POST `/api/auth/demo` | 200 + session cookie | 200 | `{"ok":true,"authenticated":true,"user":{"id":"demo-ilkom-sem1","username":"demo.ilkom","fullName":"Raka Pratama",...,"role":"mahasiswa"},"isDemo":true}`; cookie jar populated | PASS |
| 7a | GET `/api/courses?scope=current` (auth) | 200, courses + GPA summary | 200 | count=6 (post-cleanup tally, note 2); `summary={"gpa":3.73,"totalCredits":18,"gradedCredits":18}`, `activeSemesterLabel="Gasal 2025/2026"`, `excludedCount=0` | PASS |
| 7b | GET `/api/assignments` (auth) | 200, assignments | 200 | `{"assignments":[...]}` count=24 | PASS |
| 8a | POST `/api/auth/logout` (auth) | 200 | 200 | `{"ok":true,"ssoLogoutUrl":"https://sso.ui.ac.id/cas2/logout?url=http%3A%2F%2Flocalhost%3A5173"}` | PASS |
| 8b | GET `/api/auth/me` after logout | 200 unauthenticated | 200 | `{"authenticated":false,"user":null,...}` (same as #5) | PASS |
| 9 | OPTIONS `/api/courses` preflight, `Origin: http://localhost:5173` | 200 + ACAO echo | 200 | `access-control-allow-origin: http://localhost:5173`, `access-control-allow-credentials: true`, `access-control-allow-methods: DELETE, GET, HEAD, OPTIONS, PATCH, POST, PUT, QUERY`, `vary: Origin, ...` | PASS |
| 10a | POST `/api/courses` `{"name":"BadCourse","credits":-5}` (auth) | 400 `{error}` | 400 | `{"error":"Input should be greater than or equal to 1","details":[{...,"loc":["body","credits"],...}]}` | PASS |
| 10b | POST `/api/courses` `{"credits":3}` (missing name, auth) | 400 `{error}` | 400 | `{"error":"Field required","details":[{...,"loc":["body","name"],"msg":"Field required",...}]}` | PASS |
| 11 | POST `/api/courses/gpa/predict` `{currentGpa:3.5,completedCredits:20,targetGpa:3.7,upcomingCredits:20}` | 200 `{requiredGpa:3.9}` | 200 | `{"requiredGpa":3.9}` (identical with and without cookie — endpoint is unauthenticated) | PASS |
| 12 | POST `/api/courses` valid minimal (extra check) | 201 created | 201 | `{"course":{"id":"10dfb43a-...","code":"SMK1","name":"SmokeTmpCourse","credits":2,...}}`; then DELETE → 200 `{"deleted":true,...}` (temp DB only) | PASS |
| 13 | GET `http://127.0.0.1:53173/` (Vite) | 200 HTML shell | 200 | `<title>SceleFlow - Tracker Tugas & Prediksi IPK</title>`, `<div id="root"></div>`, `/src/main.tsx` | PASS |
| 14 | GET `http://127.0.0.1:53173/gpa` (Vite SPA fallback) | 200 | 200 | size 1700 (same index shell) | PASS |
| 15 | GET `http://127.0.0.1:53173/api/health` (Vite proxy) | 200 if API on :3001 | 502 | Vite log: `http proxy error: /api/health AggregateError [ECONNREFUSED]` — proxy target is `http://localhost:3001` (`apps/web/vite.config.ts:29`), smoke API was on 8765 | EXPECTED-FAIL (config, not app bug) |

### OpenAPI paths (22)

`/api/health`, `/api/auth/demo`, `/api/auth/sso/credentials`, `/api/auth/login`, `/api/auth/sso/login`,
`/api/auth/sso/callback`, `/api/auth/me`, `/api/auth/logout`, `/api/auth/scele/token`, `/api/courses`,
`/api/courses/{course_id}`, `/api/courses/gpa/predict`, `/api/curriculum/plan`, `/api/assignments`,
`/api/assignments/{assignment_id}`, `/api/lms/status`, `/api/lms/login`, `/api/lms/scele/login`,
`/api/lms/scele/token`, `/api/lms/sync`, `/api/lms/settings`, `/api/lms/disconnect`

## Notes

1. **PowerShell quoting artifact (test-harness, not app):** the first POST attempts using inline
   `-d '{"name":...}'` from pwsh had their inner double quotes stripped by PowerShell native-arg
   passing, yielding `400 {"error":"JSON decode error",...}`. Re-running with `--data @payload.json`
   produced the correct results in rows 10a/10b/11. Server log shows both attempts faithfully.
2. **Courses tally:** an intermediate `?scope=current` read taken immediately after creating the
   extra `SmokeTmpCourse` (semester 1, no semesterLabel) returned count=1 / gpa 0 — the just-created
   course apparently drove the "current semester" derivation. After deleting that course, both
   `scope=current`, `scope=all`, and unscoped reads consistently returned count=6 with
   `gpa=3.73, totalCredits=18, gradedCredits=18`. Worth a look by backend owner if `scope=current`
   semantics are meant to be stable under course creation, but not a smoke failure.
3. GPA predict endpoint responds identically without a session cookie (rows 11 in both modes) — presumably by design (pure calculator).
4. `local.db` was never mutated: verified mtime identical before/after (`2026-12-06T23:27:32+07:00`); all writes went to `%TEMP%\sceleflow-smoke-8765.db` (90,112 bytes at teardown).

## Teardown

Both background jobs killed (`job_kill`); verified ports 8765 and 53173 free
(`Get-NetTCPConnection` empty, `curl` to :8765 exits 7 connection-refused).

## Verdict

**PASS** — 14/15 checks pass; the single non-pass (#15, Vite `/api` proxy 502) is the expected
consequence of running the smoke API on port 8765 while `vite.config.ts` proxies to `:3001`.
In the normal dev setup (API on default 3001 via `run.py`) the proxy path is expected to work;
direct-to-API integration (auth/session, courses, assignments, validation, GPA, CORS, 404 shape) is fully functional.
