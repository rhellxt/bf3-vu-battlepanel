"""Optional synchronization of RCON vars.*/vu.* changes to BF3 Startup.txt."""

from __future__ import annotations

import logging
import os
from pathlib import Path

logger = logging.getLogger("bf3panel.startup_sync")

BLOCKED_KEYS = {"admin.password"}
ALWAYS_QUOTED_KEYS = {
    "vu.serverbanner",
    "vars.servername",
    "vars.servermessage",
    "vars.serverdescription",
}


def _format_startup_line(key: str, value: str) -> str:
    clean = str(value).replace("\r", " ").replace("\n", " ")
    if clean == "" or key.lower() in ALWAYS_QUOTED_KEYS or any(ch.isspace() for ch in clean):
        escaped = clean.replace('"', '\\"')
        return f'{key} "{escaped}"'
    return f"{key} {clean}"


def sync_startup_vars(startup_path: str, updates: dict[str, str]) -> bool:
    """Update or append vars.*/vu.* directives in Startup.txt if configured and writable.

    Never modifies `admin.password`. Returns True if the file was updated.
    """
    if not startup_path or not updates:
        return False

    path = Path(startup_path)
    if not path.is_file():
        logger.warning("STARTUP_TXT_PATH does not exist or is not a file: %s", startup_path)
        return False

    safe_updates = {
        k.strip(): str(v)
        for k, v in updates.items()
        if k.strip() and k.strip().lower() not in BLOCKED_KEYS
    }
    if not safe_updates:
        return False

    lower_map = {k.lower(): (k, v) for k, v in safe_updates.items()}
    seen: set[str] = set()

    try:
        raw_lines = path.read_text(encoding="utf-8", errors="replace").splitlines()
        out_lines: list[str] = []
        for line in raw_lines:
            stripped = line.strip()
            if not stripped or stripped.startswith("#"):
                out_lines.append(line)
                continue
            token = stripped.split(None, 1)[0].lower()
            if token in lower_map:
                orig_key, val = lower_map[token]
                out_lines.append(_format_startup_line(orig_key, val))
                seen.add(token)
            else:
                out_lines.append(line)

        for token, (orig_key, val) in lower_map.items():
            if token not in seen:
                out_lines.append(_format_startup_line(orig_key, val))

        orig_mode = path.stat().st_mode & 0o777
        tmp_path = path.with_suffix(path.suffix + ".tmp")
        tmp_path.write_text("\n".join(out_lines) + "\n", encoding="utf-8")
        try:
            os.chmod(tmp_path, orig_mode)
        except OSError:
            pass
        os.replace(tmp_path, path)
        return True
    except OSError as exc:
        logger.warning("Failed to sync Startup.txt at %s: %s", startup_path, exc)
        return False
