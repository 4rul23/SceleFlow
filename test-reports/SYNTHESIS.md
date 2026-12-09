# SceleFlow — Full Test + Real Fasilkom UI Student Reality Synthesis

**Date:** 2026-12-09 (Asia/Bangkok) · **Repo:** `project_ddp` @ `4e5a941` (`main`, clean except untracked `test-reports/`)
**Method:** 8 parallel subagents — 4 test squads (backend pytest, frontend build, static audit, runtime smoke) + 4 research squads (akademik systems, SCELE/BRP grading, curriculum/journey, student-persona UX). No source code was edited by any agent.

---

## 1. Executive verdict

| Question | Answer |
|---|---|
| Does the code work? | **YES — PASS across the board.** 16/16 pytest, typecheck clean, production build clean, 14/14 live API smoke checks. |
| Is it secure/clean? | **Mostly.** 0 Critical / 0 High / 3 Medium findings. No leaked secrets, no TODO/console/`any` debt. |
| Does it match the *real* Fasilkom UI student environment? | **PARTLY.** The academic backbone is surprisingly solid (grade scale + jatah SKS tiers are regulation-exact), but several headline rules are invented/unverified, the frontend demo data is factually wrong for ILKOM Sem-1, and the app has no calendar/reminder/PA layer — so a real maba trusts it only **2–3/5** ("only in IRS season, and only if it agrees with SIAK"). |

---

## 2. Test results (Part 1 — "test everything")

### 2.1 Backend — PASS
- `16 passed, 4 warnings in 2.73s`, exit 0. Single file `apps/api/tests/test_api.py`, 16 test functions covering DB migration/backfill, GPA & rubric math, Pydantic schemas, CAS XML, SCELE adapter (MockTransport), CRUD, auth/LMS, demo isolation, curriculum persistence.
- `python -m compileall -q app run.py` exit 0.
- Warnings only: Starlette httpx deprecation; `DeprecationWarning` at `app/services/sso_ui.py:237`.
- → [backend-pytest.md](backend-pytest.md)

### 2.2 Frontend + shared — PASS
- `npm run typecheck` exit 0 (web `tsc`, shared `tsc`, api `compileall`), zero diagnostics. Node v24.18.0 / npm 12.0.1.
- `npm run build` exit 0, Vite 8.3.8, 722 modules, ~10s. No chunk-size warning. Main bundle 426.97 kB (134.66 kB gzip) + route-level splits (`curriculum` 172kB, `api` 128kB, `src` 104kB, CSS 81.6kB).
- → [frontend-build.md](frontend-build.md)

### 2.3 Runtime integration — PASS (14/14 API)
Live FastAPI on :8765 with isolated temp DB (`apps/api/local.db` untouched) + Vite dev on :53173:
- `GET /api/health` 200 `{ok, service:api, runtime:python-fastapi}`; `/docs` Swagger 200; `/openapi.json` 200 with **22 paths**.
- 404 shape `{"error":"Endpoint tidak ditemukan"}`; unauth `/api/auth/me` 200 `authenticated:false`.
- Demo flow: `POST /api/auth/demo` 200 + cookie → courses `count=6, GPA 3.73, 18 SKS` → assignments `count=24` → logout clean.
- CORS preflight from `localhost:5173` → `ACAO` echoed + `ACAC:true`. Validation `credits=-5` / missing name → 400 `{error,details}`. GPA predict `{3.5,20,3.7,20}` → `{"requiredGpa":3.9}`. Extra create/delete course 201/200 (temp DB).
- Web `/` and `/gpa` 200 (SPA fallback). Via-Vite `/api/health` 502 expected (proxy targets :3001, smoke API was :8765) — not a bug.
- ⚠️ Anomaly flagged: `scope=current` briefly returned count=1/GPA 0 right after creating a label-less course, then stabilized 6/3.73 after deletion — possible backend semantics quirk worth a follow-up test.
- Teardown verified: both servers killed, ports free.
- → [runtime-smoke.md](runtime-smoke.md)

### 2.4 Static / security / config audit — 0 Critical, 0 High, 3 Medium, 5 Low, 6 Info
- **M-1 Stale lockfile:** `npm audit` 4 moderate (esbuild GHSA-67mh-4wv8-2f99 via orphan `drizzle-kit`); `package-lock.json:16-34` still locks a removed Hono/Drizzle stack absent from current `package.json`s. Live vite esbuild 0.28.2 is safe — regenerate lockfile.
- **M-2 `.env` never loaded:** README says `cp .env.example .env` but there is zero `load_dotenv`/dotenv use; process-env only, so edited `.env` is silently ignored.
- **M-3 Plaintext tokens at rest:** `users.scele_token` (`db.py:72`) + `lms_connections.token` (`db.py:56`) store live SCELE tokens unencrypted in local SQLite (correctly gitignored/untracked).
- Low: intentional public demo creds `demo.ilkom/demo123` (isolated owner); 27× `except Exception` mostly swallowing to `[]/None/pass` (worst `scele_adapter.py` ×14); unpinned Python deps, no lockfile; undocumented env vars `WEB_URL`, `HOST`, `DDP_NO_VENV_REEXEC`; 500 handler returns `str(exc)` (`main.py:134`).
- Clean: TODO/FIXME/HACK **0**, `console.*` **0**, TS `any`/`@ts-ignore` **0**, Python `print(` in `app/` **0**, no AKIA/private-key/api-key leaks; session cookie HttpOnly/SameSite=Lax/Secure-on-https. Frontend uses zero `VITE_*` env (relative `/api` + hardcoded proxy `vite.config.ts:29`). TS↔PY GPA/rubric constants program-identical (35 weights/IDs); only NaN-guard + banker-rounding edge diffs.
- → [static-audit.md](static-audit.md)

---

## 3. The real Fasilkom UI student environment (Part 2 — deep research)

Grounded primarily in **Peraturan Rektor UI 1/2024**, Wiki PA Fasilkom, course.csui.dev (CourseViz), and live probes of scele/sso/slcm hosts. Full citations in the three research reports.

### 3.1 Systems a student actually lives in
- **SSO UI CAS** (`sso.ui.ac.id/cas2`) — single sign-on front door. **SIAK-NG** — IRS/KRS filling, PA approval, grades. **SCELE** (`scele.cs.ui.ac.id`, Moodle) — materi, pre-class quiz, tugas/lab submission, announcements, per-component grades. **SIasisten** — lab/PBQ data (login SSO UI/NPM). **SLCM** (`slcm.ui.ac.id`, Keycloak) — newer academic portal appearing on Fasilkom pages. App integrates SSO + SCELE only; SIasisten is a blind spot.
- Money/admin: **UKT** (formerly BOP; PR 2/2025, SK 297/2026 — ILKOM Rp500rb–14,6jt in 9 groups), herregistrasi each semester before IRS approval completes.

### 3.2 The rules that govern a student's life (PR 1/2024)
- **Jatah SKS by previous semester IPS (Pasal 19(2)):** <2,00→12 · 2,00–2,49→15 · 2,50–2,99→18 · 3,00–3,49→21 · ≥3,50→24. Basis = last *final, Aktif* semester, excluding Semester Antara (Pasal 18(2)). Caps: Sem 1–2 max 20 SKS wajib; Semester Antara max 9; over-jatah only via PA→Wadek (or max-24 permit if threatened with Putus Studi).
- **"Sodok" is not a regulation term** — it never appears in PR 1/2024. Real sodok = take a higher-semester course early if prerequisites passed (min C), total ≤ jatah, offered that semester, PA-approved (Pasal 20). Only explicit block: Tugas Akhir after all wajib courses done (Pasal 34(1)).
- **No "probasi":** instead cumulative passed-credit floors ≥C — end of Sem 2/4/6/8/10 must have ≥24/48/72/96/120 SKS or **Putus Studi** (Pasal 56). Max study 14 semesters, designed 8, min load 144 SKS (Pasal 24/26). Lulus minimal = C (Pasal 38(12)); retake uses latest grade (Pasal 40–41); codes BS/I/T exist in the regulation.
- **IRS cycle:** fill IRS (may precede payment) → PA approves → "Menunggu Konfirmasi Pembayaran" → "Disetujui" after UKT paid → add/drop window via Wadek for changes/over-load. Cuti max 2 semesters total, and under the 2024 frame cuti *counts* as study period (Pasal 51). No registration 2 consecutive semesters → auto-exit.
- **Grading (Pasal 38(11)–(13)):** letters A, A-, B+, B, B-, C+, C, D, E = 4.00/3.70/3.30/3.00/2.70/2.30/2.00/1.00/0; thresholds 85/80/75/70/65/60/55/40/0. IP/IPK = SKS-weighted mean (Pasal 41). Assessment form/weights are set per-course by BRP (Pasal 37(4)) — **there is no universal weight table**.
- **Curriculum:** all three prodi (ILKOM 32 wajib+38 pilihan; SI 32+28; KA 31+15 per CourseViz) target 144 SKS/8 sem. **ILKOM Sem-1 verified identical in 3 sources = 18 SKS packet:** CSGE601020 DDP1 (4), CSGE601012 Kalkulus 1 (3), CSGE601010 Matdis 1 (3), CSCM601150 PSD (4), UIGE600004 Agama (2), UIGE600003 B.Inggris (2). Note CSGE601011 is **Matdis 2**, not Kalkulus. KP requires ≥100 SKS (KA: 97); TA follows MPPI/BS track.

### 3.3 Student journey & pain points
Maba orientation (ARUNG/DDP-0) → herregistrasi → S1 fixed packet via SIAK → daily SCELE pre-class quizzes + lab reports (SIasisten) → UTS/UAS → IPS lands → jatah for next IRS → PA approval → sodok decisions advised by kakak tingkat → KP → TA → graduate at IPK ≥2,00. Sharpest pains: quiz-before-class deadlines discovered too late, jatah-vs-evaluasi squeeze (retake C→D erases a pass), prereq blindness across prodi in SIAK, and IRS-season sodok spreadsheet folklore.

---

## 4. App vs reality — consolidated match/mismatch table

38-row SCELE/BRP table + curriculum/akademik checks collapse to:

### ✅ MATCH (trustworthy backbone)
| Area | App | Reality |
|---|---|---|
| Letter scale, points, thresholds (incl. wide D band 40–<55) | `gpa.py:11-45`, `gpa.ts:1-37` | PR 1/2024 Pasal 38 — **exact** |
| Jatah SKS tier table 12/15/18/21/24 | `curriculum.ts` tiers | Pasal 19(2) — **exact** |
| SSO CAS flow (cas2 form, lt/execution fields, INVALID_TICKET XML, core attrs nama/npm/kd_org) | `sso_ui.py:346-416` | Live `sso.ui.ac.id/cas2` — **exact** |
| SCELE flow (token mint `login/token.php`, WS `server.php`, grade items, local accounts) | `scele_adapter.py:20,735-741,888-895` | Live Moodle + scele-cli/Sceless — **exact** |
| ILKOM Sem-1 backend demo (6 MK / 18 SKS / IP 3.73) | `demo_account.py` | 3-source verified packet — **correct** |
| Course counts vs CourseViz (ILKOM 32+38, SI 32+28, KA 31+15); 144 SKS target; pass letters A–C | `curriculum.ts`, README | CourseViz / PR Pasal 24, 38 — **match** |

### ❌ CONFIRMED MISMATCH / GAP
| # | Issue | Evidence |
|---|---|---|
| 1 | **Frontend demo data wrong:** `demo-semester1.ts` uses Kalkulus `CSGE601011` (actually Matdis 2), MPKT `UIGE600001` 4 SKS in Sem-1 replacing Agama, Inggris `UIGE600002`, total **20 SKS** (that's SI/KA's packet) — inherited by `preview-dashboard.ts`/`preview-all-time.ts`. Two demos collide in the first minute. | R3 + R4 |
| 2 | **IPS basis wrong:** app computes "IPS" from *current*-semester courses (`curriculum.tsx:392-406`); regulation requires last *final* semester. Default null→21 SKS also violates the Sem 1–2 max-20 cap. | `curriculum.ts:2929` vs Pasal 18–19 |
| 3 | **No PA/payment/add-drop lifecycle, no Putus Studi warnings** (24/48/72/96/120 floors), no BS/I/T codes, no retake-latest-grade rule, no minimum-pass (C) gate. Semester clamped 1–8 (`schemas.py le=8`) erases Sem 9–14 & max-14 reality. TA prereq modeled as MPPI only, vs "all wajib first" (Pasal 34). | R1, R2 |
| 4 | **No calendar/reminders/PWA:** no IRS countdown, herregistrasi or add/drop dates, no H-1 quiz/lab push — only <48h badges when the app is opened (`assignments.tsx:221`). `slcm.md:94,129-130` already mapped this (Tier 1) but it is unimplemented (grep SLCM/jadwal/presensi in web src = 0). | R4 |
| 5 | **Numbers unlabeled by source:** no "Resmi SLCM vs Estimasi SCELE" badge (proposed `slcm.md:125-127`); jatah derived from app's own estimated IPS instead of official `batas_sks`. | R4 |
| 6 | **DDP1 preset sums to 105%** then capped at 100 (`rubric.py:393`); demo-account rubrics differ from presets for the same 4 courses (+5% Keaktifan everywhere). | R2 |
| 7 | **SIasisten blind spot:** lab data lives there; app has zero integration. Soft-prereq "(lunak)" courses transcribed but locked anyway. SI Sem-8 should be TA-individu *or* kelompok; KA catalog adds non-official Komas. | R2, R3 |

### ❓ UNVERIFIED (presented as fact in-app, no public basis found)
- Sodok blocked for Sem ≥6 (`NO_SODOK_MIN_SEMESTER`, `curriculum.ts:45`) and Gasal/Genap parity from the 8th digit of the course code (`curriculum.ts:2968-2993`) — absent from PR 1/2024 & Wiki PA; official parity is faculty scheduling. README presents both under "Aturan Akademik UI & Fasilkom" (`README.md:46`).
- All 8 BRP rubric preset weights/frequencies, multi-part exam combining, sub-item aggregation — BRP weights are per-course (Pasal 37(4)) and no public Fasilkom table was findable; `projected/accumulated/maxScoreCap` are app forecasting concepts, not UI/Moodle concepts. CAS attrs `peran_user/fakultas` unobserved in any public client; production `/cas` callback registration unproven (app targets cas2 dev).
- Exact Gasal/Genap/IRS dates, KTM, "BAAK" naming — calendar PDF is image-only; `academic.ui.ac.id` did not resolve during research (possible migration to SLCM).

**Persona verdict (maba Sem-1, week 2): trust 2–3/5.** Strongest features: curriculum DAG + sodok planner (4/5 — exactly how kakak tingkat think at IRS time), assignments page's three-status model mirroring SCELE reality, BRP rubric inspector + target-IPK calculator for post-UTS anxiety. Biggest trust-breaker: asking for the SSO password in a third-party app, plus demo weights that are all-perfect 84–94.

---

## 5. Prioritized recommendations (no code changed in this pass)

**P0 — correctness/trust**
1. Fix frontend demo data to the verified 18-SKS packet (Kalkulus `CSGE601012`, Agama `UIGE600004`, Inggris `UIGE600003`); delete the 20-SKS collision; unify preview + backend demo.
2. Compute jatah SKS from *last final* IPS; enforce Sem 1–2 ≤20 cap; label every grade number "Resmi/Estimasi" with source.
3. Either source or soften the Sem≥6 sodok block + digit-8 parity claims in UI/README ("kebijakan planning app" vs "aturan resmi").
4. Load `.env` (add `python-dotenv` wiring) or fix README; regenerate `package-lock.json`; encrypt-at-rest or OS-keychain the SCELE token (M-1…M-3).

**P1 — student-life completeness**
5. Academic calendar: IRS window, herregistrasi, add/drop, UTS/UAS periods with countdowns (the `slcm.md` Tier-1 spec).
6. H-1 reminders (PWA push / at minimum notification permission + manifest) for pre-class quiz & lab deadlines; SIasisten link/deep-link for lab grades.
7. Model PA approval + payment status + Wadek add/drop; Putus Studi floor warnings (24/48/72/96/120); pass-gate C and retake-latest-grade in GPA engine; extend semester model 9–14.
8. Normalize DDP1 preset to 100% BRP weights or label it explicitly as local estimate; make demo rubrics identical to presets.

**P2 — polish**
9. Follow-up test for the `scope=current` flicker anomaly; log instead of swallowing the worst `except Exception` sites (`scele_adapter.py`, `courses.py:49,60`); pin Python deps with a lockfile; document `WEB_URL`/`HOST` env vars; stop returning `str(exc)` in 500s.
10. TS NaN-guard parity in `resolveCourseGrade` (`gpa.ts:65,74`) and half-rounding parity vs Python.

---

## 6. Report index

| Report | Contents |
|---|---|
| [backend-pytest.md](backend-pytest.md) | 16/16 pytest + compileall |
| [frontend-build.md](frontend-build.md) | typecheck + Vite build + bundle table |
| [runtime-smoke.md](runtime-smoke.md) | 14/14 live API + Vite dev smoke |
| [static-audit.md](static-audit.md) | Security/config/deps audit (0C/0H/3M/5L/6I) |
| [research-akademik-sistem.md](research-akademik-sistem.md) | SIAK/IRS/sodok/jatah/UKT rules (PR 1/2024) + app §5 mismatches |
| [research-scele-brp-grading.md](research-scele-brp-grading.md) | SCELE/SSO/BRP verification, 38-row match table |
| [research-kurikulum-journey.md](research-kurikulum-journey.md) | Per-prodi curriculum, Sem-1 packet, journey & pains |
| [persona-student-evaluation.md](persona-student-evaluation.md) | Maba Sem-1 persona: feature verdicts, first-5-minutes, top-10 recs |

**Method caveats:** `web_search` returned 429 and `web_fetch` was provider-misconfigured for the research agents; evidence was gathered by direct fetch of official hosts (ui.ac.id PDFs, scele/sso/slcm, course.csui.dev) and independent public clients. Anything not directly sourced is labeled UNVERIFIED above rather than asserted. `course.cs.ui.ac.id` (cited by older docs) no longer resolves; the live catalog is course.csui.dev, which the README correctly cites.
