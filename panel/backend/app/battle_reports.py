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
            normalized[name.strip().lower()] = stats
    return normalized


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

    for p in human_players:
        name = str(p.get("name") or "").strip()
        if not name:
            continue
        key = name.lower()
        ks = kill_stats.get(key) or {}
        vt = vu_map.get(key) or {}

        raw_vehicles = vt.get("vehicles")
        raw_accuracy = vt.get("weapon_accuracy")
        if isinstance(raw_accuracy, dict) and raw_accuracy:
            player_acc_map: dict[str, dict[str, int]] = {}
            for raw_w_code, raw_acc in raw_accuracy.items():
                if not isinstance(raw_w_code, str) or not raw_w_code.strip() or not isinstance(raw_acc, dict):
                    continue
                shots = max(0, int(raw_acc.get("shots", 0) or 0))
                pvp_hits = max(0, int(raw_acc.get("pvp_hits", 0) or 0))
                bot_hits = max(0, int(raw_acc.get("bot_hits", 0) or 0))
                if shots == 0 and pvp_hits == 0 and bot_hits == 0:
                    continue
                wid, _, _ = normalize_weapon(raw_w_code)
                acc_bucket = player_acc_map.setdefault(
                    wid,
                    {"shots": 0, "pvp_hits": 0, "bot_hits": 0},
                )
                acc_bucket["shots"] += shots
                acc_bucket["pvp_hits"] += pvp_hits
                acc_bucket["bot_hits"] += bot_hits
            if player_acc_map:
                per_player_weapon_accuracy.append((name, player_acc_map))
        player_vehicle_kills = 0
        player_top_vehicle_name = ""
        player_top_vehicle_kills = 0
        player_pvp_vehicle_kills = 0
        player_pvp_top_vehicle_name = ""
        player_pvp_top_vehicle_kills = 0
        if isinstance(raw_vehicles, dict) and raw_vehicles:
            player_v_map: dict[str, dict[str, int]] = {}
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

                p_bucket = player_v_map.setdefault(
                    vid,
                    {"kills": 0, "pvp_kills": 0, "pvp_headshots": 0, "bot_kills": 0},
                )
                p_bucket["kills"] += vk
                p_bucket["pvp_kills"] += vpvp
                p_bucket["pvp_headshots"] += vpvp_hs
                p_bucket["bot_kills"] += vbot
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

    # Also reconcile per-player vehicle kills and weapon accuracy in persistent player_weapon_stats (Player Dossier)
    for player_name, v_map in per_player_vehicles:
        store.reconcile_player_vehicle_kills(player_name, v_map)
    for player_name, acc_map in per_player_weapon_accuracy:
        store.add_player_weapon_accuracy(player_name, acc_map)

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
