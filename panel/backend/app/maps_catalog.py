"""BF3 map catalog, gamemode labels, and squad names."""

from __future__ import annotations

MAP_NAMES: dict[str, str] = {
    # Base game
    "MP_001": "Grand Bazaar",
    "MP_003": "Tehran Highway",
    "MP_007": "Caspian Border",
    "MP_011": "Seine Crossing",
    "MP_012": "Operation Firestorm",
    "MP_013": "Damavand Peak",
    "MP_017": "Noshahr Canals",
    "MP_018": "Kharg Island",
    "MP_Subway": "Operation Metro",
    # Back to Karkand (XP1)
    "XP1_001": "Strike at Karkand",
    "XP1_002": "Gulf of Oman",
    "XP1_003": "Sharqi Peninsula",
    "XP1_004": "Wake Island",
    # Close Quarters (XP2)
    "XP2_Factory": "Scrapmetal",
    "XP2_Office": "Operation 925",
    "XP2_Palace": "Donya Fortress",
    "XP2_Skybar": "Ziba Tower",
    # Armored Kill (XP3)
    "XP3_Alborz": "Alborz Mountains",
    "XP3_Desert": "Bandar Desert",
    "XP3_Shield": "Armored Shield",
    "XP3_Valley": "Death Valley",
    # Aftermath (XP4)
    "XP4_FD": "Markaz Monolith",
    "XP4_Parl": "Azadi Palace",
    "XP4_Quake": "Epicenter",
    "XP4_Rubble": "Talah Market",
    # End Game (XP5)
    "XP5_001": "Operation Riverside",
    "XP5_002": "Nebandan Flats",
    "XP5_003": "Kiasar Railroad",
    "XP5_004": "Sabalan Pipeline",
}

GAMEMODE_LABELS: dict[str, str] = {
    "ConquestLarge0": "Conquest Large",
    "ConquestSmall0": "Conquest Small",
    "ConquestAssaultLarge0": "Conquest Assault Large",
    "ConquestAssaultSmall0": "Conquest Assault Small",
    "ConquestAssaultSmall1": "Conquest Assault",
    "RushLarge0": "Rush",
    "SquadRush0": "Squad Rush",
    "TeamDeathMatch0": "TDM",
    "TeamDeathMatchC0": "TDM Close Quarters",
    "SquadDeathMatch0": "Squad Deathmatch",
    "Domination0": "Conquest Domination",
    "GunMaster0": "Gun Master",
    "TankSuperiority0": "Tank Superiority",
    "Scavenger0": "Scavenger",
    "CaptureTheFlag0": "Capture the Flag",
    "AirSuperiority0": "Air Superiority",
}

GAMEMODE_GROUP_ORDER: list[str] = [
    "ConquestSmall0",
    "ConquestLarge0",
    "RushLarge0",
    "TeamDeathMatch0",
]

SQUAD_NAMES: dict[int, str] = {
    0: "Sem Esquadrão",
    1: "Squad Alpha",
    2: "Squad Bravo",
    3: "Squad Charlie",
    4: "Squad Delta",
    5: "Squad Echo",
    6: "Squad Foxtrot",
    7: "Squad Golf",
    8: "Squad Hotel",
}


def map_display_name(map_id: str) -> str:
    return MAP_NAMES.get(map_id, map_id)


def gamemode_display_name(mode_id: str) -> str:
    return GAMEMODE_LABELS.get(mode_id, mode_id)


def squad_display_name(squad_id: int) -> str:
    return SQUAD_NAMES.get(squad_id, f"Squad {squad_id}")


_BASE_MODES: tuple[str, ...] = (
    "ConquestLarge0",
    "ConquestSmall0",
    "RushLarge0",
    "SquadRush0",
    "TeamDeathMatch0",
    "TeamDeathMatchC0",
    "SquadDeathMatch0",
)

_B2K_ASSAULT_MODES: tuple[str, ...] = (
    "ConquestAssaultLarge0",
    "ConquestAssaultSmall0",
    "ConquestAssaultSmall1",
    "RushLarge0",
    "SquadRush0",
    "TeamDeathMatch0",
    "TeamDeathMatchC0",
    "SquadDeathMatch0",
)

_CQ_MODES: tuple[str, ...] = (
    "Domination0",
    "GunMaster0",
    "TeamDeathMatchC0",
    "SquadDeathMatch0",
)

_AK_MODES: tuple[str, ...] = (
    "ConquestLarge0",
    "ConquestSmall0",
    "RushLarge0",
    "SquadRush0",
    "TeamDeathMatch0",
    "TeamDeathMatchC0",
    "SquadDeathMatch0",
    "TankSuperiority0",
)

_AM_MODES: tuple[str, ...] = (
    "ConquestLarge0",
    "ConquestSmall0",
    "RushLarge0",
    "SquadRush0",
    "TeamDeathMatch0",
    "TeamDeathMatchC0",
    "SquadDeathMatch0",
    "Scavenger0",
    "GunMaster0",
)

_EG_MODES: tuple[str, ...] = (
    "ConquestLarge0",
    "ConquestSmall0",
    "RushLarge0",
    "SquadRush0",
    "TeamDeathMatch0",
    "TeamDeathMatchC0",
    "SquadDeathMatch0",
    "CaptureTheFlag0",
)

MAP_SUPPORTED_MODES: dict[str, tuple[str, ...]] = {
    # Base game
    "MP_001": _BASE_MODES,
    "MP_003": _BASE_MODES,
    "MP_007": _BASE_MODES,
    "MP_011": _BASE_MODES,
    "MP_012": _BASE_MODES,
    "MP_013": _BASE_MODES,
    "MP_017": _BASE_MODES,
    "MP_018": _BASE_MODES,
    "MP_Subway": _BASE_MODES,
    # Back to Karkand (XP1)
    "XP1_001": _B2K_ASSAULT_MODES,
    "XP1_002": ("ConquestLarge0", "ConquestSmall0", *_B2K_ASSAULT_MODES),
    "XP1_003": _B2K_ASSAULT_MODES,
    "XP1_004": _B2K_ASSAULT_MODES,
    # Close Quarters (XP2)
    "XP2_Factory": _CQ_MODES,
    "XP2_Office": _CQ_MODES,
    "XP2_Palace": _CQ_MODES,
    "XP2_Skybar": _CQ_MODES,
    # Armored Kill (XP3)
    "XP3_Alborz": _AK_MODES,
    "XP3_Desert": _AK_MODES,
    "XP3_Shield": _AK_MODES,
    "XP3_Valley": _AK_MODES,
    # Aftermath (XP4)
    "XP4_FD": _AM_MODES,
    "XP4_Parl": _AM_MODES,
    "XP4_Quake": _AM_MODES,
    "XP4_Rubble": _AM_MODES,
    # End Game (XP5)
    "XP5_001": (*_EG_MODES, "AirSuperiority0"),
    "XP5_002": (*_EG_MODES, "AirSuperiority0"),
    "XP5_003": (*_EG_MODES, "AirSuperiority0"),
    "XP5_004": _EG_MODES,
}


def is_valid_map_mode(map_id: str, gamemode: str) -> bool:
    supported = MAP_SUPPORTED_MODES.get(map_id)
    if supported is None:
        return True  # allow custom/modded map IDs outside catalog
    return gamemode in supported


def build_maps_catalog() -> dict[str, list[dict[str, object]]]:
    maps = [
        {
            "id": mid,
            "name": mname,
            "modes": list(MAP_SUPPORTED_MODES.get(mid, tuple(GAMEMODE_LABELS.keys()))),
        }
        for mid, mname in MAP_NAMES.items()
    ]
    gamemodes = [
        {
            "id": gid,
            "label": glabel,
            "maps": [mid for mid in MAP_NAMES if gid in MAP_SUPPORTED_MODES.get(mid, ())],
        }
        for gid, glabel in GAMEMODE_LABELS.items()
    ]
    return {"maps": maps, "gamemodes": gamemodes}
