# Backend Pytest Report — SceleFlow `apps/api`

- **Project:** `C:\Users\lenovo\Downloads\project_ddp`
- **Scope:** Full backend test suite in `apps/api` (FastAPI). No source code edited.
- **Verdict:** **PASS**
- **Tests collected:** 16
- **Passed:** 16
- **Failed:** 0
- **Errors:** 0
- **Skipped:** 0
- **pytest-reported duration:** `2.73s` (summary line below)
- **Wall-clock elapsed (PowerShell stopwatch):** `5.78s`
- **Pytest exit code:** `0`
- **Compileall exit code:** `0`

## Commands run

All pytest / compileall commands run via `pwsh` with `workdir=apps/api`
(`C:\Users\lenovo\Downloads\project_ddp\apps\api`).

### Binary check

```powershell
Test-Path ".venv\Scripts\pytest.exe"   # True
Test-Path ".venv\Scripts\pytest"       # False (no-extension form; .exe is the Windows binary)
Test-Path ".venv\Scripts\python.exe"   # True
```

`apps/api/package.json`:

```json
{
  "name": "@ddp/api",
  "version": "0.1.0",
  "private": true,
  "scripts": {
    "dev": "python run.py --reload",
    "start": "python run.py",
    "test": ".\\.venv\\Scripts\\pytest",
    "typecheck": "python -m compileall -q app run.py"
  }
}
```

The preferred binary exists as `.venv\Scripts\pytest.exe`; it was used directly.
The `python -m pytest` fallback was not needed.

### 1. Full suite (`-q`, first run)

```powershell
.\.venv\Scripts\pytest.exe -q
```

Exit code: `0`

Verbatim output:

```text
................                                                         [100%]
============================== warnings summary ===============================
.venv\Lib\site-packages\fastapi\testclient.py:1
  C:\Users\lenovo\Downloads\project_ddp\apps\api\.venv\Lib\site-packages\fastapi\testclient.py:1: StarletteDeprecationWarning: Using `httpx` with `starlette.testclient` is deprecated; install `httpx2` instead.
    from starlette.testclient import TestClient as TestClient  # noqa

tests/test_api.py::test_cas_xml_parsing_variants
tests/test_api.py::test_auth_and_lms_routes
tests/test_api.py::test_curriculum_plan_sqlite_persistence_and_isolation
  C:\Users\lenovo\Downloads\project_ddp\apps\api\app\services\sso_ui.py:237: DeprecationWarning: Testing an element's truth value will always return True in future versions.  Use specific 'len(elem)' or 'elem is not None' test instead.
    _find_first_by_local_name(success_elem, "attributes") or success_elem

-- Docs: https://docs.pytest.org/en/stable/how-to/capture-warnings.html
16 passed, 4 warnings in 2.73s
```

Summary line verbatim:

```text
16 passed, 4 warnings in 2.73s
```

Pip output fields appended by the harness script:

```text
PYTEST_EXIT_CODE=0
ELAPSED_SECONDS=5.78
```

No failures, so no failure rerun / traceback capture was required
(step conditional on failures).

### 2. Compile check

```powershell
.\.venv\Scripts\python.exe -m compileall -q app run.py
```

Exit code: `0`. No stdout/stderr output (quiet mode, no errors).

```text
COMPILEALL_EXIT_CODE=0
```

### 3. Collection inventory (confirmation)

```powershell
.\.venv\Scripts\pytest.exe --collect-only -q
```

Exit code: `0`

Verbatim summary line:

```text
16 tests collected in 0.77s
```

## Test inventory by file

Only one project test file exists (excluding `.venv`):

| File | Test count |
| --- | --- |
| `apps/api/tests/test_api.py` | 16 |
| **Total** | **16** |

Count confirmed three ways, all agreeing at 16: (a) `pytest -q` result,
(b) `pytest --collect-only -q`, (c) grep for `^def test_` in `tests/test_api.py`.

Test names (in collection order, with source line in `test_api.py`):

| # | Test | Line |
| --- | --- | --- |
| 1 | `test_resolve_database_path_variants` | 127 |
| 2 | `test_db_schema_auto_migration_and_scele_token_backfill` | 140 |
| 3 | `test_gpa_conversions_summary_and_prediction` | 241 |
| 4 | `test_rubric_presets_subitems_partial_grading_and_hydration` | 281 |
| 5 | `test_matdis1_preset_practice_filtering_and_single_item_exam_hydration` | 378 |
| 6 | `test_pydantic_camelcase_schemas_and_validators` | 449 |
| 7 | `test_resolve_ui_org_and_sso_helpers` | 520 |
| 8 | `test_cas_xml_parsing_variants` | 551 |
| 9 | `test_scele_helper_functions` | 616 |
| 10 | `test_scele_adapter_with_mock_transport` | 655 |
| 11 | `test_health_docs_and_error_parity` | 833 |
| 12 | `test_courses_crud_rubric_and_gpa_predict` | 850 |
| 13 | `test_assignments_crud_and_filters` | 952 |
| 14 | `test_auth_and_lms_routes` | 1002 |
| 15 | `test_demo_account_login_isolation_and_gpa` | 1158 |
| 16 | `test_curriculum_plan_sqlite_persistence_and_isolation` | 1273 |

## Failures / tracebacks

None. All 16 tests passed on the first run; there are no failure tracebacks to report.

## Warnings (non-failing)

4 warnings, all deprecations:

1. `StarletteDeprecationWarning` — `fastapi/testclient.py:1`:
   "Using `httpx` with `starlette.testclient` is deprecated; install `httpx2` instead."
2. `DeprecationWarning` — `app/services/sso_ui.py:237` (in
   `test_cas_xml_parsing_variants`, `test_auth_and_lms_routes`,
   `test_curriculum_plan_sqlite_persistence_and_isolation`):
   "Testing an element's truth value will always return True in future versions.
   Use specific 'len(elem)' or 'elem is not None' test instead."
   Code: `_find_first_by_local_name(success_elem, "attributes") or success_elem`

These do not affect the PASS verdict but the `sso_ui.py:237` truthiness
check is a latent bug risk under a future lxml/ElementTree version.

## Verdict

**PASS** — 16/16 tests passed, 0 failed / 0 errors / 0 skipped,
pytest exit code 0, and `python -m compileall -q app run.py` exit code 0.
