"""Cross-platform FastAPI launcher for SceleFlow API."""

from __future__ import annotations

import os
import subprocess
import sys
from pathlib import Path

API_DIR = Path(__file__).resolve().parent


def _find_venv_python() -> Path | None:
    venv_dir = API_DIR / ".venv"
    candidates = [
        venv_dir / "Scripts" / "python.exe",
        venv_dir / "bin" / "python",
        venv_dir / "bin" / "python3",
    ]
    for candidate in candidates:
        if candidate.is_file():
            return candidate
    return None


def _maybe_reexec_into_venv() -> None:
    if os.environ.get("DDP_NO_VENV_REEXEC") == "1":
        return
    venv_python = _find_venv_python()
    if venv_python is None:
        return
    try:
        current = Path(sys.executable).resolve()
        target = venv_python.resolve()
    except OSError:
        return
    if current == target:
        return
    env = os.environ.copy()
    env["DDP_NO_VENV_REEXEC"] = "1"
    proc = subprocess.run([str(target), str(Path(__file__).resolve()), *sys.argv[1:]], env=env)
    raise SystemExit(proc.returncode)


def _parse_port(raw: str | None, default: int = 3001) -> int:
    if not raw:
        return default
    try:
        port = int(raw.strip())
        if 1 <= port <= 65535:
            return port
    except ValueError:
        pass
    return default


def _load_dotenv() -> None:
    """Load repo-root .env (see .env.example) without overriding real env vars."""
    try:
        from dotenv import find_dotenv, load_dotenv

        load_dotenv(find_dotenv(usecwd=False) or None, override=False)
    except ImportError:  # pragma: no cover - dotenv is a declared dependency
        pass


def main() -> None:
    _maybe_reexec_into_venv()
    _load_dotenv()

    if str(API_DIR) not in sys.path:
        sys.path.insert(0, str(API_DIR))
    os.chdir(API_DIR)

    args = sys.argv[1:]
    reload_enabled = "--reload" in args
    host = os.environ.get("HOST", "0.0.0.0")
    port = _parse_port(os.environ.get("PORT"), default=3001)

    for idx, arg in enumerate(args):
        if arg == "--port" and idx + 1 < len(args):
            port = _parse_port(args[idx + 1], default=port)
        elif arg.startswith("--port="):
            port = _parse_port(arg.split("=", 1)[1], default=port)
        elif arg == "--host" and idx + 1 < len(args):
            host = args[idx + 1]
        elif arg.startswith("--host="):
            host = arg.split("=", 1)[1]

    import uvicorn

    uvicorn.run(
        "app.main:app",
        host=host,
        port=port,
        reload=reload_enabled,
    )


if __name__ == "__main__":
    main()
