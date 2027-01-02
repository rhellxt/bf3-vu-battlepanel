"""Battle Report builder and optional BattlePanelTelemetry VU mod RCON bridge."""

from __future__ import annotations

import json
import logging
from typing import Any

from .db import RankingStore
from .maps_catalog import gamemode_display_name, map_display_name, squad_display_name
from .rcon import FrostbiteRconClient, RconError
from .weapons_catalog import normalize_weapon

logger = logging.getLogger("bf3panel.reports")


def fetch_vu_round_telemetry(
    rcon: FrostbiteRconClient | None,
    mode: str = "last",
) -> dict[str, dict[str, Any]] | None:
    """Query optional `BattlePanelTelemetry` VU mod via `bp.roundStats`.

    Returns a lowercase-name-keyed dict when the mod is active, or None if the mod
    is not installed or RCON fails (graceful fallback to pure RCON reports).
    """
    if rcon is None:
        return None
    try:
        resp = rcon.execute("bp.roundStats", mode)
    except RconError:
        return None
    except Exception as exc:  # pragma: no cover - defensive guard
        logger.debug("Optional bp.roundStats query failed: %s", exc)
        return None

    if not resp or resp[0] != "OK" or len(resp) < 2:
        return None

    try:
        parsed = json.loads(resp[1])
    except (TypeError, ValueError):
        return None

    if not isinstance(parsed, dict):
        return None

    raw_players = parsed.get("players")
    if not isinstance(raw_players, dict):
        return {}

    normalized: dict[str, dict[str, Any]] = {}
    for name, stats in raw_players.items():
        if isinstance(name, str) and isinstance(stats, dict):
            clean_name = name.strip()
            if not clean_name:
                continue
            entry = dict(stats)
            entry.setdefault("name", clean_name)
            normalized[clean_name.lower()] = entry
    return normalized


def _is_bot_name(name: str, bot_prefixes: tuple[str, ...] | list[str]) -> bool:
    lower = name.strip().lower()
    if not lower:
        return True
    return any(lower.startswith(prefix) for prefix in bot_prefixes)


def _extract_normalized_vehicles(raw_vehicles: Any) -> dict[str, dict[str, Any]]:
    """Normalize a player's `vehicles` map from `bp.roundStats`."""
    if not isinstance(raw_vehicles, dict) or not raw_vehicles:
        return {}
    result: dict[str, dict[str, Any]] = {}
    for raw_v_code, raw_v_stat in raw_vehicles.items():
        if not isinstance(raw_v_code, str) or not raw_v_code.strip():
            continue
        if isinstance(raw_v_stat, dict):
            vk = max(0, int(raw_v_stat.get("kills", 0) or 0))
            vhs = max(0, int(raw_v_stat.get("headshots", 0) or 0))
            vpvp = max(0, int(raw_v_stat.get("pvp_kills", 0) or 0))
            vpvp_hs = max(0, int(raw_v_stat.get("pvp_headshots", 0) or 0))
            vbot = max(0, int(raw_v_stat.get("bot_kills", 0) or 0))
        elif isinstance(raw_v_stat, (int, float)):
            vk = max(0, int(raw_v_stat))
            vhs = 0
            vpvp = 0
            vpvp_hs = 0
            vbot = vk
        else:
            continue
        if vk <= 0:
            continue
        vid, vname, vcat = normalize_weapon(raw_v_code)
        if vcat == "Other":
            vcat = "Vehicle"
        bucket = result.setdefault(
            vid,
            {
                "weapon_id": vid,
                "weapon_name": vname,
                "category": vcat,
                "kills": 0,
                "headshots": 0,
                "pvp_kills": 0,
                "pvp_headshots": 0,
                "bot_kills": 0,
            },
        )
        bucket["kills"] += vk
        bucket["headshots"] += vhs
        bucket["pvp_kills"] += vpvp
        bucket["pvp_headshots"] += vpvp_hs
        bucket["bot_kills"] += vbot
    return result


def _extract_normalized_accuracy(raw_accuracy: Any) -> dict[str, dict[str, int]]:
    """Normalize a player's `weapon_accuracy` map from `bp.roundStats`."""
    if not isinstance(raw_accuracy, dict) or not raw_accuracy:
        return {}
    result: dict[str, dict[str, int]] = {}
    for raw_w_code, raw_acc in raw_accuracy.items():
        if not isinstance(raw_w_code, str) or not raw_w_code.strip() or not isinstance(raw_acc, dict):
            continue
        shots = max(0, int(raw_acc.get("shots", 0) or 0))
        pvp_hits = max(0, int(raw_acc.get("pvp_hits", 0) or 0))
        bot_hits = max(0, int(raw_acc.get("bot_hits", 0) or 0))
        if shots == 0 and pvp_hits == 0 and bot_hits == 0:
            continue
        wid, _, _ = normalize_weapon(raw_w_code)
        acc_bucket = result.setdefault(
            wid,
            {"shots": 0, "pvp_hits": 0, "bot_hits": 0},
        )
        acc_bucket["shots"] += shots
        acc_bucket["pvp_hits"] += pvp_hits
        acc_bucket["bot_hits"] += bot_hits
    return result


def compute_vu_telemetry_deltas(
    vu_telemetry: dict[str, dict[str, Any]],
    synced_vehicles: dict[str, dict[str, dict[str, int]]],
    synced_accuracy: dict[str, dict[str, dict[str, int]]],
    bot_prefixes: tuple[str, ...] | list[str] = (),
) -> tuple[
    list[tuple[str, dict[str, dict[str, int]]]],
    list[tuple[str, dict[str, dict[str, int]]]],
]:
    """Compute incremental vehicle-kill and weapon-accuracy deltas from live `bp.roundStats`.

    Mutates `synced_vehicles` and `synced_accuracy` in-place to record the cumulative
    high-water marks already persisted for the current round, preventing duplicate counts
    when subsequent live syncs or the round-over report run.
    """
    vehicle_deltas: list[tuple[str, dict[str, dict[str, int]]]] = []
    accuracy_deltas: list[tuple[str, dict[str, dict[str, int]]]] = []

    for p_key, vt in vu_telemetry.items():
        if not isinstance(vt, dict):
            continue
        player_name = str(vt.get("name") or p_key).strip()
        if _is_bot_name(player_name, bot_prefixes):
            continue
        norm_key = player_name.lower()

        norm_vehicles = _extract_normalized_vehicles(vt.get("vehicles"))
        if norm_vehicles:
            prev_v_map = synced_vehicles.setdefault(norm_key, {})
            player_v_delta: dict[str, dict[str, int]] = {}
            for vid, cur in norm_vehicles.items():
                prev = prev_v_map.get(vid) or {}
                prev_pvp = int(prev.get("pvp_kills", 0))
                prev_pvp_hs = int(prev.get("pvp_headshots", 0))
                prev_bot = int(prev.get("bot_kills", 0))
                cur_pvp = int(cur["pvp_kills"])
                cur_pvp_hs = int(cur["pvp_headshots"])
                cur_bot = int(cur["bot_kills"])
                # Detect silent round reset when currentRound counters dropped below baseline
                if cur_pvp < prev_pvp or cur_bot < prev_bot:
                    prev_pvp = 0
                    prev_pvp_hs = 0
                    prev_bot = 0
                d_pvp = max(0, cur_pvp - prev_pvp)
                d_pvp_hs = max(0, cur_pvp_hs - prev_pvp_hs)
                d_bot = max(0, cur_bot - prev_bot)
                if d_pvp > 0 or d_bot > 0:
                    player_v_delta[vid] = {
                        "kills": d_pvp + d_bot,
                        "pvp_kills": d_pvp,
                        "pvp_headshots": d_pvp_hs,
                        "bot_kills": d_bot,
                    }
                prev_v_map[vid] = {
                    "kills": cur_pvp + cur_bot,
                    "pvp_kills": cur_pvp,
                    "pvp_headshots": cur_pvp_hs,
                    "bot_kills": cur_bot,
                }
            if player_v_delta:
                vehicle_deltas.append((player_name, player_v_delta))

        norm_acc = _extract_normalized_accuracy(vt.get("weapon_accuracy"))
        if norm_acc:
            prev_acc_map = synced_accuracy.setdefault(norm_key, {})
            player_acc_delta: dict[str, dict[str, int]] = {}
            for wid, cur in norm_acc.items():
                prev = prev_acc_map.get(wid) or {}
                prev_shots = int(prev.get("shots", 0))
                prev_pvp_hits = int(prev.get("pvp_hits", 0))
                prev_bot_hits = int(prev.get("bot_hits", 0))
                cur_shots = int(cur["shots"])
                cur_pvp_hits = int(cur["pvp_hits"])
                cur_bot_hits = int(cur["bot_hits"])
                if cur_shots < prev_shots or cur_pvp_hits < prev_pvp_hits or cur_bot_hits < prev_bot_hits:
                    prev_shots = 0
                    prev_pvp_hits = 0
                    prev_bot_hits = 0
                d_shots = max(0, cur_shots - prev_shots)
                d_pvp_hits = max(0, cur_pvp_hits - prev_pvp_hits)
                d_bot_hits = max(0, cur_bot_hits - prev_bot_hits)
                if d_shots > 0 or d_pvp_hits > 0 or d_bot_hits > 0:
                    player_acc_delta[wid] = {
                        "shots": d_shots,
                        "pvp_hits": d_pvp_hits,
                        "bot_hits": d_bot_hits,
                    }
                prev_acc_map[wid] = {
                    "shots": cur_shots,
                    "pvp_hits": cur_pvp_hits,
                    "bot_hits": cur_bot_hits,
                }
            if player_acc_delta:
                accuracy_deltas.append((player_name, player_acc_delta))

    return vehicle_deltas, accuracy_deltas


def build_and_save_battle_report(
    *,
    store: RankingStore,
    map_id: str,
    gamemode: str,
    duration_seconds: int,
    winning_team: int,
    us_tickets: int,
    ru_tickets: int,
    human_players: list[dict[str, Any]],
    bot_count: int = 0,
    round_kill_stats: dict[str, dict[str, Any]] | None = None,
    round_weapons: dict[str, dict[str, Any]] | None = None,
    round_rivalries: list[dict[str, Any]] | None = None,
    vu_telemetry: dict[str, dict[str, Any]] | None = None,
    dedupe_window_seconds: int = 90,
    bot_prefixes: tuple[str, ...] | list[str] = (),
    already_synced_vehicles: dict[str, dict[str, dict[str, int]]] | None = None,
    already_synced_accuracy: dict[str, dict[str, dict[str, int]]] | None = None,
) -> int | None:
    """Assemble and persist a Battle Report.

    Returns None if no human players participated, if no human had any score/combat
    activity (e.g. warmup or initial map restart when joining an empty server), or if
    a report for the same map/mode was already persisted within `dedupe_window_seconds`.
    """
    if not human_players:
        return None

    kill_stats = round_kill_stats or {}
    weapons_map = round_weapons or {}
    has_vu_mod = vu_telemetry is not None
    vu_map = vu_telemetry or {}

    enriched: list[dict[str, Any]] = []
    longest_kill_best: dict[str, Any] | None = None
    longest_hs_best: dict[str, Any] | None = None
    pvp_longest_kill_best: dict[str, Any] | None = None
    pvp_longest_hs_best: dict[str, Any] | None = None
    round_vehicle_totals: dict[str, dict[str, Any]] = {}
    per_player_vehicles: list[tuple[str, dict[str, dict[str, int]]]] = []
    per_player_weapon_accuracy: list[tuple[str, dict[str, dict[str, int]]]] = []
    seen_human_keys: set[str] = set()

    for p in human_players:
        name = str(p.get("name") or "").strip()
        if not name:
            continue
        key = name.lower()
        seen_human_keys.add(key)
        ks = kill_stats.get(key) or {}
        vt = vu_map.get(key) or {}

        player_acc_map = _extract_normalized_accuracy(vt.get("weapon_accuracy"))
        if player_acc_map:
            per_player_weapon_accuracy.append((name, player_acc_map))

        player_vehicle_kills = 0
        player_top_vehicle_name = ""
        player_top_vehicle_kills = 0
        player_pvp_vehicle_kills = 0
        player_pvp_top_vehicle_name = ""
        player_pvp_top_vehicle_kills = 0
        norm_vehicles = _extract_normalized_vehicles(vt.get("vehicles"))
        if norm_vehicles:
            player_v_map: dict[str, dict[str, int]] = {}
            for vid, vinfo in norm_vehicles.items():
                vk = int(vinfo["kills"])
                vhs = int(vinfo["headshots"])
                vpvp = int(vinfo["pvp_kills"])
                vpvp_hs = int(vinfo["pvp_headshots"])
                vbot = int(vinfo["bot_kills"])
                vname = str(vinfo["weapon_name"])
                vcat = str(vinfo["category"])
                player_vehicle_kills += vk
                if vk > player_top_vehicle_kills:
                    player_top_vehicle_kills = vk
                    player_top_vehicle_name = vname
                if vpvp > 0:
                    player_pvp_vehicle_kills += vpvp
                    if vpvp > player_pvp_top_vehicle_kills:
                        player_pvp_top_vehicle_kills = vpvp
                        player_pvp_top_vehicle_name = vname
                bucket = round_vehicle_totals.setdefault(
                    vid,
                    {
                        "weapon_id": vid,
                        "weapon_name": vname,
                        "category": vcat,
                        "kills": 0,
                        "headshots": 0,
                    },
                )
                bucket["kills"] += vk
                bucket["headshots"] += vhs

                player_v_map[vid] = {
                    "kills": vk,
                    "pvp_kills": vpvp,
                    "pvp_headshots": vpvp_hs,
                    "bot_kills": vbot,
                }
            if player_v_map:
                per_player_vehicles.append((name, player_v_map))

        team_id = int(p.get("team_id", 0))
        squad_id = int(p.get("squad_id", 0))
        longest_m = max(0, int(vt.get("longest_kill_m", 0) or 0))
        if longest_m > 0:
            raw_wpn = str(vt.get("longest_kill_weapon") or "")
            _, wpn_name, _ = normalize_weapon(raw_wpn) if raw_wpn else ("", "", "")
            if longest_kill_best is None or longest_m > longest_kill_best["distance_m"]:
                longest_kill_best = {
                    "name": name,
                    "distance_m": longest_m,
                    "weapon_name": wpn_name or raw_wpn,
                    "victim": str(vt.get("longest_kill_victim") or ""),
                }

        longest_hs_m = max(0, int(vt.get("longest_hs_m", 0) or 0))
        if longest_hs_m > 0:
            raw_hs_wpn = str(vt.get("longest_hs_weapon") or "")
            _, hs_wpn_name, _ = normalize_weapon(raw_hs_wpn) if raw_hs_wpn else ("", "", "")
            if longest_hs_best is None or longest_hs_m > longest_hs_best["distance_m"]:
                longest_hs_best = {
                    "name": name,
                    "distance_m": longest_hs_m,
                    "weapon_name": hs_wpn_name or raw_hs_wpn,
                    "victim": str(vt.get("longest_hs_victim") or ""),
                }

        pvp_longest_m = max(0, int(vt.get("pvp_longest_kill_m", 0) or 0))
        if pvp_longest_m > 0:
            raw_pvp_wpn = str(vt.get("pvp_longest_kill_weapon") or "")
            _, pvp_wpn_name, _ = normalize_weapon(raw_pvp_wpn) if raw_pvp_wpn else ("", "", "")
            if pvp_longest_kill_best is None or pvp_longest_m > pvp_longest_kill_best["distance_m"]:
                pvp_longest_kill_best = {
                    "name": name,
                    "distance_m": pvp_longest_m,
                    "weapon_name": pvp_wpn_name or raw_pvp_wpn,
                    "victim": str(vt.get("pvp_longest_kill_victim") or ""),
                }

        pvp_longest_hs_m = max(0, int(vt.get("pvp_longest_hs_m", 0) or 0))
        if pvp_longest_hs_m > 0:
            raw_pvp_hs_wpn = str(vt.get("pvp_longest_hs_weapon") or "")
            _, pvp_hs_wpn_name, _ = normalize_weapon(raw_pvp_hs_wpn) if raw_pvp_hs_wpn else ("", "", "")
            if pvp_longest_hs_best is None or pvp_longest_hs_m > pvp_longest_hs_best["distance_m"]:
                pvp_longest_hs_best = {
                    "name": name,
                    "distance_m": pvp_longest_hs_m,
                    "weapon_name": pvp_hs_wpn_name or raw_pvp_hs_wpn,
                    "victim": str(vt.get("pvp_longest_hs_victim") or ""),
                }

        best_multikill = max(
            int(ks.get("best_multikill", 0) or 0),
            max(0, int(vt.get("best_multikill", 0) or 0)),
        )
        pvp_best_multikill = max(
            int(ks.get("pvp_best_multikill", 0) or 0),
            max(0, int(vt.get("pvp_best_multikill", 0) or 0)),
        )

        enriched.append(
            {
                "name": name,
                "team_id": team_id,
                "squad_id": squad_id,
                "squad_name": str(p.get("squad_name") or squad_display_name(squad_id)),
                "kills": int(p.get("kills", 0)),
                "deaths": int(p.get("deaths", 0)),
                "pvp_kills": int(ks.get("pvp_kills", 0) or 0),
                "pvp_deaths": int(ks.get("pvp_deaths", 0) or 0),
                "score": int(p.get("score", 0)),
                "ping": int(p.get("ping", 0)),
                "headshots": int(ks.get("headshots", 0)),
                "best_streak": int(ks.get("best_streak", 0)),
                "melee_kills": int(ks.get("melee_kills", 0)),
                "pvp_melee_kills": int(ks.get("pvp_melee_kills", 0) or 0),
                "explosive_kills": int(ks.get("explosive_kills", 0)),
                "pvp_explosive_kills": int(ks.get("pvp_explosive_kills", 0) or 0),
                "best_multikill": best_multikill,
                "pvp_best_multikill": pvp_best_multikill,
                "revives": max(0, int(vt.get("revives", 0) or 0)),
                "pvp_revives": max(0, int(vt.get("pvp_revives", 0) or 0)),
                "roadkills": max(0, int(vt.get("roadkills", 0) or 0)),
                "pvp_roadkills": max(0, int(vt.get("pvp_roadkills", 0) or 0)),
                "longest_kill_m": longest_m,
                "pvp_longest_kill_m": pvp_longest_m,
                "longest_hs_m": longest_hs_m,
                "pvp_longest_hs_m": pvp_longest_hs_m,
                "vehicle_victim_kills": max(0, int(vt.get("vehicle_victim_kills", 0) or 0)),
                "pvp_vehicle_victim_kills": max(0, int(vt.get("pvp_vehicle_victim_kills", 0) or 0)),
                "vehicle_kills": player_vehicle_kills,
                "pvp_vehicle_kills": player_pvp_vehicle_kills,
                "top_vehicle_name": player_top_vehicle_name,
                "pvp_top_vehicle_name": player_pvp_top_vehicle_name,
                "objectives": max(0, int(vt.get("objectives", 0) or 0)),
                "kit": str(vt.get("kit") or ""),
            }
        )

    if not enriched:
        return None

    # Include vehicle kills & accuracy from human players who disconnected before round end
    for v_key, vt in vu_map.items():
        if v_key in seen_human_keys or not isinstance(vt, dict):
            continue
        disc_name = str(vt.get("name") or v_key).strip()
        if _is_bot_name(disc_name, bot_prefixes):
            continue
        disc_acc = _extract_normalized_accuracy(vt.get("weapon_accuracy"))
        if disc_acc:
            per_player_weapon_accuracy.append((disc_name, disc_acc))
        disc_vehicles = _extract_normalized_vehicles(vt.get("vehicles"))
        if disc_vehicles:
            disc_v_map: dict[str, dict[str, int]] = {}
            for vid, vinfo in disc_vehicles.items():
                vk = int(vinfo["kills"])
                vhs = int(vinfo["headshots"])
                bucket = round_vehicle_totals.setdefault(
                    vid,
                    {
                        "weapon_id": vid,
                        "weapon_name": str(vinfo["weapon_name"]),
                        "category": str(vinfo["category"]),
                        "kills": 0,
                        "headshots": 0,
                    },
                )
                bucket["kills"] += vk
                bucket["headshots"] += vhs
                disc_v_map[vid] = {
                    "kills": vk,
                    "pvp_kills": int(vinfo["pvp_kills"]),
                    "pvp_headshots": int(vinfo["pvp_headshots"]),
                    "bot_kills": int(vinfo["bot_kills"]),
                }
            if disc_v_map:
                per_player_vehicles.append((disc_name, disc_v_map))

    has_human_activity = any(
        p["score"] > 0 or p["kills"] > 0 or p["deaths"] > 0 or p["revives"] > 0
        for p in enriched
    )
    if not has_human_activity:
        logger.info(
            "Skipping Battle Report for %s / %s: no human score or combat activity (warmup/restart)",
            map_id or "Unknown",
            gamemode or "Unknown",
        )
        return None

    resolved_map_id = map_id or "Unknown"
    resolved_gamemode = gamemode or "Unknown"
    if store.has_recent_battle_report(
        resolved_map_id,
        resolved_gamemode,
        within_seconds=dedupe_window_seconds,
    ):
        logger.info(
            "Skipping duplicate Battle Report for %s / %s (already saved within %ds)",
            resolved_map_id,
            resolved_gamemode,
            dedupe_window_seconds,
        )
        return None

    us_players = sorted(
        [p for p in enriched if p["team_id"] == 1],
        key=lambda x: (-x["score"], -x["kills"], x["name"]),
    )
    ru_players = sorted(
        [p for p in enriched if p["team_id"] == 2],
        key=lambda x: (-x["score"], -x["kills"], x["name"]),
    )
    unassigned = sorted(
        [p for p in enriched if p["team_id"] not in (1, 2)],
        key=lambda x: (-x["score"], -x["kills"], x["name"]),
    )

    resolved_winner = int(winning_team)
    if resolved_winner not in (1, 2):
        if us_tickets > ru_tickets:
            resolved_winner = 1
        elif ru_tickets > us_tickets:
            resolved_winner = 2
        else:
            resolved_winner = 0

    mvp_player = max(enriched, key=lambda x: (x["score"], x["kills"], -x["deaths"]))
    top_killer_player = max(enriched, key=lambda x: (x["kills"], -x["deaths"], x["score"]))
    top_hs_player = max(enriched, key=lambda x: (x["headshots"], x["kills"]))
    best_streak_player = max(enriched, key=lambda x: (x["best_streak"], x["kills"]))
    top_reviver_player = max(enriched, key=lambda x: (x["revives"], x["score"]))
    top_multikill_player = max(enriched, key=lambda x: (x["best_multikill"], x["kills"]))
    top_vehicle_ace = max(enriched, key=lambda x: (x["vehicle_kills"], x["score"]))
    top_anti_vehicle = max(enriched, key=lambda x: (x["vehicle_victim_kills"], x["score"]))
    top_explosives = max(enriched, key=lambda x: (x["explosive_kills"], x["score"]))
    top_melee = max(enriched, key=lambda x: (x["melee_kills"], x["score"]))
    top_roadkills = max(enriched, key=lambda x: (x["roadkills"], x["score"]))
    top_objectives = max(enriched, key=lambda x: (x["objectives"], x["score"]))

    kd_candidates = [p for p in enriched if p["kills"] >= 3]
    best_kd_player = (
        max(
            kd_candidates,
            key=lambda x: (x["kills"] / max(1, x["deaths"]), x["kills"], x["score"]),
        )
        if kd_candidates
        else None
    )

    survivor_candidates = [p for p in enriched if p["kills"] >= 5]
    survivor_player = (
        min(
            survivor_candidates,
            key=lambda x: (x["deaths"], -x["kills"], -x["score"]),
        )
        if survivor_candidates and (len(enriched) >= 2 or min(p["deaths"] for p in survivor_candidates) <= 3)
        else None
    )

    nemesis_best: dict[str, Any] | None = None
    if round_rivalries:
        best_rv = max(round_rivalries, key=lambda r: int(r.get("kills", 0) or 0))
        if int(best_rv.get("kills", 0) or 0) >= 2:
            nemesis_best = {
                "killer": str(best_rv.get("killer") or ""),
                "victim": str(best_rv.get("victim") or ""),
                "kills": int(best_rv["kills"]),
            }

    highlights: dict[str, Any] = {
        "mvp": {
            "name": mvp_player["name"],
            "score": mvp_player["score"],
            "kills": mvp_player["kills"],
            "deaths": mvp_player["deaths"],
            "team_id": mvp_player["team_id"],
        },
        "top_killer": (
            {
                "name": top_killer_player["name"],
                "kills": top_killer_player["kills"],
                "deaths": top_killer_player["deaths"],
                "team_id": top_killer_player["team_id"],
            }
            if top_killer_player["kills"] > 0
            else None
        ),
        "best_kd": (
            {
                "name": best_kd_player["name"],
                "kd": round(best_kd_player["kills"] / max(1, best_kd_player["deaths"]), 2),
                "kills": best_kd_player["kills"],
                "deaths": best_kd_player["deaths"],
            }
            if best_kd_player is not None
            else None
        ),
        "top_headshots": (
            {
                "name": top_hs_player["name"],
                "headshots": top_hs_player["headshots"],
            }
            if top_hs_player["headshots"] > 0
            else None
        ),
        "best_streak": (
            {
                "name": best_streak_player["name"],
                "streak": best_streak_player["best_streak"],
            }
            if best_streak_player["best_streak"] >= 2
            else None
        ),
        "multi_kill": (
            {
                "name": top_multikill_player["name"],
                "count": top_multikill_player["best_multikill"],
            }
            if top_multikill_player["best_multikill"] >= 2
            else None
        ),
        "top_reviver": (
            {
                "name": top_reviver_player["name"],
                "revives": top_reviver_player["revives"],
            }
            if top_reviver_player["revives"] > 0
            else None
        ),
        "longest_kill": longest_kill_best,
        "longest_headshot": longest_hs_best,
        "pvp_longest_kill": pvp_longest_kill_best,
        "pvp_longest_headshot": pvp_longest_hs_best,
        "vehicle_ace": (
            {
                "name": top_vehicle_ace["name"],
                "kills": top_vehicle_ace["vehicle_kills"],
                "vehicle_name": top_vehicle_ace["top_vehicle_name"],
            }
            if top_vehicle_ace["vehicle_kills"] > 0
            else None
        ),
        "anti_vehicle": (
            {
                "name": top_anti_vehicle["name"],
                "kills": top_anti_vehicle["vehicle_victim_kills"],
            }
            if top_anti_vehicle["vehicle_victim_kills"] > 0
            else None
        ),
        "explosives_master": (
            {
                "name": top_explosives["name"],
                "kills": top_explosives["explosive_kills"],
            }
            if top_explosives["explosive_kills"] > 0
            else None
        ),
        "melee_king": (
            {
                "name": top_melee["name"],
                "kills": top_melee["melee_kills"],
            }
            if top_melee["melee_kills"] > 0
            else None
        ),
        "roadkills": (
            {
                "name": top_roadkills["name"],
                "kills": top_roadkills["roadkills"],
            }
            if top_roadkills["roadkills"] > 0
            else None
        ),
        "nemesis": nemesis_best,
        "objective_hero": (
            {
                "name": top_objectives["name"],
                "objectives": top_objectives["objectives"],
            }
            if top_objectives["objectives"] > 0
            else None
        ),
        "survivor": (
            {
                "name": survivor_player["name"],
                "deaths": survivor_player["deaths"],
                "kills": survivor_player["kills"],
            }
            if survivor_player is not None
            else None
        ),
    }

    # Merge RCON round weapons with individualized VU vehicle telemetry
    merged_weapons: dict[str, dict[str, Any]] = {}
    for raw_w in weapons_map.values():
        wid, wname, wcat = normalize_weapon(str(raw_w.get("weapon_id") or raw_w.get("weapon_name") or ""))
        bucket = merged_weapons.setdefault(
            wid,
            {
                "weapon_id": wid,
                "weapon_name": wname,
                "category": wcat,
                "kills": 0,
                "headshots": 0,
            },
        )
        bucket["kills"] += max(0, int(raw_w.get("kills", 0) or 0))
        bucket["headshots"] += max(0, int(raw_w.get("headshots", 0) or 0))

    if round_vehicle_totals:
        total_vehicle_kills = sum(int(v["kills"]) for v in round_vehicle_totals.values())
        total_vehicle_hs = sum(int(v["headshots"]) for v in round_vehicle_totals.values())

        for vid, vstat in round_vehicle_totals.items():
            bucket = merged_weapons.setdefault(
                vid,
                {
                    "weapon_id": vid,
                    "weapon_name": vstat["weapon_name"],
                    "category": vstat["category"],
                    "kills": 0,
                    "headshots": 0,
                },
            )
            bucket["kills"] += int(vstat["kills"])
            bucket["headshots"] += int(vstat["headshots"])

        # Deduct individualized vehicle kills from generic RCON "Death" / "RoadKill" buckets
        rem_kills = total_vehicle_kills
        rem_hs = total_vehicle_hs
        for generic_key in ("Death", "RoadKill"):
            if rem_kills <= 0:
                break
            g_bucket = merged_weapons.get(generic_key)
            if not g_bucket:
                continue
            deduct_k = min(int(g_bucket["kills"]), rem_kills)
            deduct_hs = min(int(g_bucket["headshots"]), rem_hs)
            g_bucket["kills"] -= deduct_k
            g_bucket["headshots"] = min(g_bucket["kills"], max(0, g_bucket["headshots"] - deduct_hs))
            rem_kills -= deduct_k
            rem_hs -= deduct_hs
            if g_bucket["kills"] <= 0:
                merged_weapons.pop(generic_key, None)

        # If any generic "Death" kills remain after subtracting all vehicle kills, label as Environment
        if "Death" in merged_weapons:
            leftover = merged_weapons.pop("Death")
            env_bucket = merged_weapons.setdefault(
                "Environment",
                {
                    "weapon_id": "Environment",
                    "weapon_name": "Environment",
                    "category": "Environment",
                    "kills": 0,
                    "headshots": 0,
                },
            )
            env_bucket["kills"] += int(leftover["kills"])
            env_bucket["headshots"] += int(leftover["headshots"])

    top_weapons = sorted(
        merged_weapons.values(),
        key=lambda w: (-int(w.get("kills", 0)), -int(w.get("headshots", 0)), str(w.get("weapon_name", ""))),
    )[:8]

    report_payload = {
        "players": {
            "us": us_players,
            "ru": ru_players,
            "unassigned": unassigned,
        },
        "highlights": highlights,
        "top_weapons": top_weapons,
    }

    # Reconcile per-player vehicle kills and weapon accuracy in persistent player_weapon_stats (Player Dossier)
    # Subtract any deltas already persisted during live mid-round syncs to prevent double counting.
    synced_v = already_synced_vehicles or {}
    for player_name, v_map in per_player_vehicles:
        p_synced = synced_v.get(player_name.lower()) or {}
        if not p_synced:
            store.reconcile_player_vehicle_kills(player_name, v_map)
            continue
        rem_v_map: dict[str, dict[str, int]] = {}
        for vid, stat in v_map.items():
            prev = p_synced.get(vid) or {}
            d_pvp = max(0, int(stat.get("pvp_kills", 0)) - int(prev.get("pvp_kills", 0)))
            d_pvp_hs = max(0, int(stat.get("pvp_headshots", 0)) - int(prev.get("pvp_headshots", 0)))
            d_bot = max(0, int(stat.get("bot_kills", 0)) - int(prev.get("bot_kills", 0)))
            if d_pvp > 0 or d_bot > 0:
                rem_v_map[vid] = {
                    "kills": d_pvp + d_bot,
                    "pvp_kills": d_pvp,
                    "pvp_headshots": d_pvp_hs,
                    "bot_kills": d_bot,
                }
        if rem_v_map:
            store.reconcile_player_vehicle_kills(player_name, rem_v_map)

    synced_acc = already_synced_accuracy or {}
    for player_name, acc_map in per_player_weapon_accuracy:
        p_synced = synced_acc.get(player_name.lower()) or {}
        if not p_synced:
            store.add_player_weapon_accuracy(player_name, acc_map)
            continue
        rem_acc_map: dict[str, dict[str, int]] = {}
        for wid, stat in acc_map.items():
            prev = p_synced.get(wid) or {}
            d_shots = max(0, int(stat.get("shots", 0)) - int(prev.get("shots", 0)))
            d_pvp_hits = max(0, int(stat.get("pvp_hits", 0)) - int(prev.get("pvp_hits", 0)))
            d_bot_hits = max(0, int(stat.get("bot_hits", 0)) - int(prev.get("bot_hits", 0)))
            if d_shots > 0 or d_pvp_hits > 0 or d_bot_hits > 0:
                rem_acc_map[wid] = {
                    "shots": d_shots,
                    "pvp_hits": d_pvp_hits,
                    "bot_hits": d_bot_hits,
                }
        if rem_acc_map:
            store.add_player_weapon_accuracy(player_name, rem_acc_map)

    telemetry_source = "rcon+vu_mod" if has_vu_mod else "rcon"
    return store.save_battle_report(
        map_id=resolved_map_id,
        map_name=map_display_name(map_id) if map_id else "Unknown",
        gamemode=resolved_gamemode,
        gamemode_label=gamemode_display_name(gamemode) if gamemode else "Unknown",
        duration_seconds=duration_seconds,
        winning_team=resolved_winner,
        us_tickets=us_tickets,
        ru_tickets=ru_tickets,
        human_count=len(enriched),
        bot_count=bot_count,
        mvp_name=mvp_player["name"],
        mvp_score=mvp_player["score"],
        telemetry_source=telemetry_source,
        report_payload=report_payload,
    )
