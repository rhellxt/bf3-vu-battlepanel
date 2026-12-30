"""VU-Loading mod configuration reader/writer (ext/Shared/config.lua)."""

from __future__ import annotations

import logging
import os
from pathlib import Path
import re

logger = logging.getLogger("bf3panel.vu_loading")

VU_LOADING_CDN_BASE = "https://cdn.jsdelivr.net/gh/kaloczikvn/VU-Loading-Images@master"

_BLOCK_COMMENT_RE = re.compile(r"--\[\[.*?\]\]", re.DOTALL)
_LINE_COMMENT_RE = re.compile(r"--[^\n]*")
_LUA_STRING_RE = re.compile(r'"((?:[^"\\]|\\.)*)"|\'((?:[^\'\\]|\\.)*)\'')
_MAP_ENTRY_RE = re.compile(r'\[\s*"((?:[^"\\]|\\.)*)"\s*\]\s*=\s*\{(.*?)\}', re.DOTALL)


def resolve_vu_loading_config_path(startup_txt_path: str) -> Path | None:
    """Resolve Mods/VU-Loading/ext/Shared/config.lua (or legacy ext/Server/config.lua)."""
    if not startup_txt_path:
        return None
    admin_dir = Path(startup_txt_path).parent
    mod_dir = admin_dir / "Mods" / "VU-Loading"
    if not mod_dir.is_dir():
        return None
    shared_cfg = mod_dir / "ext" / "Shared" / "config.lua"
    if shared_cfg.is_file() or shared_cfg.parent.is_dir():
        return shared_cfg
    legacy_cfg = mod_dir / "ext" / "Server" / "config.lua"
    if legacy_cfg.is_file() or legacy_cfg.parent.is_dir():
        return legacy_cfg
    return shared_cfg


def _unescape_lua_string(raw: str) -> str:
    return (
        raw.replace('\\"', '"')
        .replace("\\'", "'")
        .replace("\\n", " ")
        .replace("\\r", "")
        .replace("\\\\", "\\")
    )


def _escape_lua_string(raw: str) -> str:
    clean = str(raw).replace("\r", " ").replace("\n", " ").strip()
    return clean.replace("\\", "\\\\").replace('"', '\\"')


def _extract_brace_block(text: str, key: str) -> str:
    match = re.search(rf"\b{re.escape(key)}\s*=\s*\{{", text)
    if not match:
        return ""
    start = match.end()
    depth = 1
    in_quote: str | None = None
    escaped = False
    for idx in range(start, len(text)):
        ch = text[idx]
        if in_quote:
            if escaped:
                escaped = False
            elif ch == "\\":
                escaped = True
            elif ch == in_quote:
                in_quote = None
            continue
        if ch in ('"', "'"):
            in_quote = ch
        elif ch == "{":
            depth += 1
        elif ch == "}":
            depth -= 1
            if depth == 0:
                return text[start:idx]
    return ""


def parse_vu_loading_config(raw: str) -> tuple[list[str], dict[str, list[str]]]:
    """Parse CONFIG.RULES and CONFIG.MAPS from VU-Loading's config.lua."""
    cleaned = _BLOCK_COMMENT_RE.sub("", raw)
    # Strip line comments outside strings by removing comments line-by-line safely
    stripped_lines: list[str] = []
    for line in cleaned.splitlines():
        in_quote: str | None = None
        escaped = False
        cut = len(line)
        for i, ch in enumerate(line):
            if in_quote:
                if escaped:
                    escaped = False
                elif ch == "\\":
                    escaped = True
                elif ch == in_quote:
                    in_quote = None
                continue
            if ch in ('"', "'"):
                in_quote = ch
            elif ch == "-" and i + 1 < len(line) and line[i + 1] == "-":
                cut = i
                break
        stripped_lines.append(line[:cut])
    no_comments = "\n".join(stripped_lines)

    rules_block = _extract_brace_block(no_comments, "RULES")
    rules: list[str] = []
    for m in _LUA_STRING_RE.finditer(rules_block):
        val = _unescape_lua_string(m.group(1) if m.group(1) is not None else m.group(2)).strip()
        if val:
            rules.append(val)

    maps_block = _extract_brace_block(no_comments, "MAPS")
    maps: dict[str, list[str]] = {}
    for m in _MAP_ENTRY_RE.finditer(maps_block):
        map_key = _unescape_lua_string(m.group(1)).strip()
        urls_raw = m.group(2)
        urls: list[str] = []
        for um in _LUA_STRING_RE.finditer(urls_raw):
            url = _unescape_lua_string(um.group(1) if um.group(1) is not None else um.group(2)).strip()
            if url:
                urls.append(url)
        if map_key and urls:
            maps[map_key] = urls

    return rules, maps


def render_vu_loading_config(rules: list[str], maps: dict[str, list[str]]) -> str:
    """Render a valid VU-Loading config.lua file."""
    lines = ["CONFIG = {", "    RULES = {"]
    for rule in rules:
        clean = _escape_lua_string(rule)
        if clean:
            lines.append(f'        "{clean}",')
    lines.append("    },")
    lines.append("    MAPS = {")
    for map_id in sorted(maps.keys()):
        urls = [u.strip() for u in maps[map_id] if u and u.strip()]
        if not urls:
            continue
        safe_key = _escape_lua_string(map_id)
        lines.append(f'        ["{safe_key}"] = {{')
        for url in urls:
            lines.append(f'            "{_escape_lua_string(url)}",')
        lines.append("        },")
    lines.append("    },")
    lines.append("}")
    return "\n".join(lines) + "\n"


def read_vu_loading_config(startup_txt_path: str) -> tuple[bool, list[str], dict[str, list[str]]]:
    """Read rules and custom map images from VU-Loading config.lua on disk."""
    cfg_path = resolve_vu_loading_config_path(startup_txt_path)
    if cfg_path is None or not cfg_path.is_file():
        return False, [], {}
    try:
        raw = cfg_path.read_text(encoding="utf-8", errors="replace")
        rules, maps = parse_vu_loading_config(raw)
        return True, rules, maps
    except OSError as exc:
        logger.warning("Failed to read VU-Loading config at %s: %s", cfg_path, exc)
        return False, [], {}


def write_vu_loading_config(
    startup_txt_path: str,
    rules: list[str],
    maps: dict[str, list[str]],
) -> bool:
    """Atomically write VU-Loading config.lua on disk."""
    cfg_path = resolve_vu_loading_config_path(startup_txt_path)
    if cfg_path is None:
        return False
    try:
        cfg_path.parent.mkdir(parents=True, exist_ok=True)
        orig_mode = cfg_path.stat().st_mode & 0o777 if cfg_path.is_file() else 0o664
        content = render_vu_loading_config(rules, maps)
        tmp_path = cfg_path.with_suffix(".lua.tmp")
        tmp_path.write_text(content, encoding="utf-8")
        try:
            os.chmod(tmp_path, orig_mode)
        except OSError:
            pass
        os.replace(tmp_path, cfg_path)
        return True
    except OSError as exc:
        logger.warning("Failed to write VU-Loading config at %s: %s", cfg_path, exc)
        return False
