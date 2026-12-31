"""BF3 / Venice Unleashed weapon, gadget, and vehicle code normalization catalog."""

from __future__ import annotations

import re

# Canonical weapon/vehicle ID -> (display_name, category)
WEAPON_CATALOG: dict[str, tuple[str, str]] = {
    # Assault Rifles
    "M16A4": ("M16A3 / M16A4", "Assault Rifle"),
    "M16A3": ("M16A3", "Assault Rifle"),
    "AEK971": ("AEK-971", "Assault Rifle"),
    "AK74M": ("AK-74M", "Assault Rifle"),
    "AN94": ("AN-94", "Assault Rifle"),
    "F2000": ("F2000", "Assault Rifle"),
    "FAMAS": ("FAMAS", "Assault Rifle"),
    "G3A3": ("G3A3", "Assault Rifle"),
    "KH2002": ("KH2002", "Assault Rifle"),
    "L85A2": ("L85A2", "Assault Rifle"),
    "M416": ("M416", "Assault Rifle"),
    "SCAR-L": ("SCAR-L", "Assault Rifle"),
    "SteyrAug": ("AUG A3", "Assault Rifle"),
    # Carbines
    "A91": ("A-91", "Carbine"),
    "ACR": ("ACW-R", "Carbine"),
    "AKS74u": ("AKS-74u", "Carbine"),
    "G36C": ("G36C", "Carbine"),
    "HK53": ("G53", "Carbine"),
    "M4A1": ("M4A1", "Carbine"),
    "M4": ("M4", "Carbine"),
    "MTAR21": ("MTAR-21", "Carbine"),
    "QA95": ("QBZ-95B", "Carbine"),
    "SCAR-H": ("SCAR-H", "Carbine"),
    "SG553LB": ("SG553", "Carbine"),
    # LMGs
    "L86": ("L86A2", "LMG"),
    "LSAT": ("LSAT", "LMG"),
    "M240": ("M240B", "LMG"),
    "M249": ("M249", "LMG"),
    "M27IAR": ("M27 IAR", "LMG"),
    "M60": ("M60E4", "LMG"),
    "MG36": ("MG36", "LMG"),
    "Pecheneg": ("PKP Pecheneg", "LMG"),
    "QBB-95": ("QBB-95", "LMG"),
    "RPK-74M": ("RPK-74M", "LMG"),
    "Type88": ("Type 88 LMG", "LMG"),
    # Sniper Rifles
    "JNG90": ("JNG-90", "Sniper Rifle"),
    "L96": ("L96", "Sniper Rifle"),
    "M39EBR": ("M39 EMR", "Sniper Rifle"),
    "M40A5": ("M40A5", "Sniper Rifle"),
    "M417": ("M417", "Sniper Rifle"),
    "M98B": ("M98B", "Sniper Rifle"),
    "MK11": ("MK11 MOD 0", "Sniper Rifle"),
    "QBU-88": ("QBU-88", "Sniper Rifle"),
    "SKS": ("SKS", "Sniper Rifle"),
    "SV98": ("SV98", "Sniper Rifle"),
    "SVD": ("SVD", "Sniper Rifle"),
    # PDWs
    "ASVal": ("AS VAL", "PDW"),
    "MP7": ("MP7", "PDW"),
    "P90": ("P90", "PDW"),
    "PDW-R": ("PDW-R", "PDW"),
    "PP-19": ("PP-19", "PDW"),
    "PP2000": ("PP-2000", "PDW"),
    "UMP45": ("UMP-45", "PDW"),
    "MP5K": ("M5K", "PDW"),
    # Shotguns
    "870": ("870MCS", "Shotgun"),
    "DAO-12": ("DAO-12", "Shotgun"),
    "Jackhammer": ("MK3A1", "Shotgun"),
    "M1014": ("M1014", "Shotgun"),
    "SPAS12": ("SPAS-12", "Shotgun"),
    "Saiga20K": ("SAIGA 12K", "Shotgun"),
    "USAS-12": ("USAS-12", "Shotgun"),
    # Sidearms
    "Glock17": ("G17C", "Sidearm"),
    "Glock18": ("G18", "Sidearm"),
    "M1911": ("M1911", "Sidearm"),
    "M9": ("M9", "Sidearm"),
    "M93R": ("93R", "Sidearm"),
    "MP412Rex": ("MP412 REX", "Sidearm"),
    "MP443": ("MP443", "Sidearm"),
    "Taurus44": (".44 Magnum", "Sidearm"),
    # Explosives, Launchers & Gadgets
    "C4": ("C4 Explosives", "Explosive"),
    "Claymore": ("M18 Claymore", "Explosive"),
    "FGM148": ("FGM-148 Javelin", "Launcher"),
    "FIM92": ("FIM-92 Stinger", "Launcher"),
    "IGLA": ("SA-18 IGLA", "Launcher"),
    "M15": ("M15 AT Mine", "Explosive"),
    "M26Mass": ("M26 MASS", "Gadget"),
    "M320": ("M320 Grenade Launcher", "Explosive"),
    "M67": ("M67 Frag Grenade", "Explosive"),
    "RPG7": ("RPG-7V2", "Launcher"),
    "SMAW": ("SMAW", "Launcher"),
    "Mortar": ("M224 Mortar", "Gadget"),
    "Defib": ("Defibrillator", "Gadget"),
    "RepairTool": ("Repair Tool", "Gadget"),
    "Crossbow": ("XBow", "Gadget"),
    "EODBot": ("EOD Bot", "Gadget"),
    "MAV": ("MAV", "Gadget"),
    # Melee
    "Knife": ("Combat Knife", "Melee"),
    "Knife_RazorBlade": ("ACB-90 Knife", "Melee"),
    "Melee": ("Melee / Dogtag", "Melee"),
    # Vehicles — Main Battle Tanks & Tank Destroyers
    "M1Abrams": ("M1 Abrams", "Vehicle"),
    "T90": ("T-90A", "Vehicle"),
    "M1128-Stryker": ("M1128 Stryker", "Vehicle"),
    "2S25_SPRUT-SD": ("2S25 Sprut-SD", "Vehicle"),
    # Vehicles — IFVs & Amphibious
    "LAV25": ("LAV-25", "Vehicle"),
    "BMP2": ("BMP-2M", "Vehicle"),
    "BTR90": ("BTR-90", "Vehicle"),
    "AAV-7A1": ("AAV-7A1 AMTRAC", "Vehicle"),
    # Vehicles — Mobile AA & Artillery
    "LAV_AD": ("LAV-AD", "Vehicle"),
    "9K22_Tunguska_M": ("9K22 Tunguska-M", "Vehicle"),
    "Humvee_ASRAD": ("HMMWV ASRAD", "Vehicle"),
    "VodnikPhoenix": ("Vodnik AA", "Vehicle"),
    "HIMARS": ("M142 HIMARS", "Vehicle"),
    "STAR_1466": ("BM-23", "Vehicle"),
    # Vehicles — Helicopters
    "AH1Z": ("AH-1Z Viper", "Vehicle"),
    "Mi28": ("Mi-28 Havoc", "Vehicle"),
    "AH6_Littlebird": ("AH-6J Little Bird", "Vehicle"),
    "Z-11w": ("Z-11W", "Vehicle"),
    "Venom": ("UH-1Y Venom", "Vehicle"),
    "Ka-60": ("Ka-60 Kasatka", "Vehicle"),
    # Vehicles — Jets & Gunship
    "F16": ("F/A-18E Super Hornet", "Vehicle"),
    "Su-35BM Flanker-E": ("Su-35BM Flanker-E", "Vehicle"),
    "A10_THUNDERBOLT": ("A-10 Thunderbolt", "Vehicle"),
    "Su-25TM": ("Su-25TM Frogfoot", "Vehicle"),
    "F35B": ("F-35", "Vehicle"),
    "AC130": ("AC-130 Gunship", "Vehicle"),
    # Vehicles — Transport, Light Vehicles & Boats
    "HumveeArmored": ("M1114 HMMWV", "Vehicle"),
    "GAZ-3937_Vodnik": ("GAZ-3937 Vodnik", "Vehicle"),
    "GrowlerITV": ("Growler ITV", "Vehicle"),
    "VDV Buggy": ("VDV Buggy", "Vehicle"),
    "DPV": ("DPV", "Vehicle"),
    "QuadBike": ("Quad Bike", "Vehicle"),
    "KLR650": ("Dirtbike", "Vehicle"),
    "RHIB": ("RHIB Boat", "Vehicle"),
    "TechnicalTruck": ("Technical Truck", "Vehicle"),
    "VanModified": ("Rhino", "Vehicle"),
    "VodnikModified_V2": ("Barsuk", "Vehicle"),
    "SkidLoader": ("Skid Loader", "Vehicle"),
    "CivilianCar_03_Vehicle": ("Civilian Car", "Vehicle"),
    "DeliveryVan_Vehicle": ("Delivery Van", "Vehicle"),
    "PoliceVan_Vehicle": ("Police Van", "Vehicle"),
    "Paris_SUV": ("SUV", "Vehicle"),
    # Stationary Weapons
    "TOW2": ("M220 TOW", "Stationary"),
    "Kornet": ("9M133 Kornet", "Stationary"),
    "Centurion_C-RAM": ("Centurion C-RAM", "Stationary"),
    "Pantsir-S1": ("Pantsir-S1", "Stationary"),
    # Misc / Environment
    "RoadKill": ("Roadkill", "Vehicle"),
    "DamageArea": ("Environment / Fire", "Environment"),
    "Environment": ("Environment", "Environment"),
    "Death": ("Environment / Vehicle", "Other"),
    "Suicide": ("Suicide", "Other"),
}

# Maps Frostbite / Procon / VU alternate codes and variants -> canonical WEAPON_CATALOG key
WEAPON_ALIASES: dict[str, str] = {
    # Assault Rifles
    "M16_Burst": "M16A4",
    "M16": "M16A4",
    "AK74": "AK74M",
    "AN-94": "AN94",
    "AN-94 Abakan": "AN94",
    "AN94 Abakan": "AN94",
    "AUGA3": "SteyrAug",
    "AUG A3": "SteyrAug",
    "AUG": "SteyrAug",
    # Carbines
    "ACW-R": "ACR",
    "ACWR": "ACR",
    "G53": "HK53",
    "MTAR": "MTAR21",
    "QBZ-95B": "QA95",
    "QBZ95B": "QA95",
    "SG553": "SG553LB",
    # LMGs
    "L86A2": "L86",
    "M240B": "M240",
    "M27": "M27IAR",
    "M60E4": "M60",
    "Peceheneg": "Pecheneg",  # DICE typo in BF3 camo asset paths
    "PKP": "Pecheneg",
    "PKP Pecheneg": "Pecheneg",
    "RPK": "RPK-74M",
    "Type88LMG": "Type88",
    # Sniper Rifles
    "M39EMR": "M39EBR",
    "M39 EMR": "M39EBR",
    "HK417": "M417",
    "Model98B": "M98B",
    "Model_98B": "M98B",
    "Model 98B": "M98B",
    "MK11 MOD 0": "MK11",
    "MK11MOD0": "MK11",
    "QBU-88_Sniper": "QBU-88",
    # PDWs
    "MagpulPDR": "PDW-R",
    "M5K": "MP5K",
    # Shotguns
    "870MCS": "870",
    "870 MCS": "870",
    "Remington870": "870",
    "Remington870MCS": "870",
    "MK3A1": "Jackhammer",
    "SAIGA 12K": "Saiga20K",
    "SAIGA12K": "Saiga20K",
    "Saiga_20K": "Saiga20K",
    "Siaga20k": "Saiga20K",  # DICE typo in BF3 Frostbite weapon code
    "Siaga20K": "Saiga20K",
    "Siaga_20k": "Saiga20K",
    # Sidearms
    "G17C": "Glock17",
    "Glock17C": "Glock17",
    "G18": "Glock18",
    "M1911_S-TAC": "M1911",
    "M1911STAC": "M1911",
    "93R": "M93R",
    "MP412": "MP412Rex",
    "MP412 REX": "MP412Rex",
    "Taurus .44": "Taurus44",
    "Taurus.44": "Taurus44",
    ".44 Magnum": "Taurus44",
    "44Magnum": "Taurus44",
    # Explosives, Launchers & Gadgets
    "C4 Explosives": "C4",
    "M18 Claymore": "Claymore",
    "M18Claymore": "Claymore",
    "Javelin": "FGM148",
    "FGM-148 Javelin": "FGM148",
    "FIM92A": "FIM92",
    "Stinger": "FIM92",
    "FIM-92 Stinger": "FIM92",
    "Sa18IGLA": "IGLA",
    "SA-18 IGLA": "IGLA",
    "M15 AT Mine": "M15",
    "M15ATMine": "M15",
    "AT Mine": "M15",
    "M26": "M26Mass",
    "M26 MASS": "M26Mass",
    "M320_HE": "M320",
    "M320_LVG": "M320",
    "M320_SMK": "M320",
    "M320_SHG": "M320",
    "M320_Buck": "M320",
    "M320 Grenade Launcher": "M320",
    "M67 Frag": "M67",
    "M67 Frag Grenade": "M67",
    "RPG-7": "RPG7",
    "RPG-7V2": "RPG7",
    "RPG7V2": "RPG7",
    "M224": "Mortar",
    "M224 Mortar": "Mortar",
    "Defibrillator": "Defib",
    "Repair Tool": "RepairTool",
    "XBow": "Crossbow",
    "XP4_Crossbow_Prototype": "Crossbow",
    "Crossbow_Scoped_Cobra": "Crossbow",
    "Crossbow_Scoped_RifleScope": "Crossbow",
    "EOD Bot": "EODBot",
    # Melee
    "Knife_Razor": "Knife_RazorBlade",
    "ACB-90": "Knife_RazorBlade",
    "ACB-90 Knife": "Knife_RazorBlade",
    "Combat Knife": "Knife",
    # Vehicles — variants & map-specific blueprints
    "M1A2": "M1Abrams",
    "M1Abrams_AI_SP007": "M1Abrams",
    "M1Abrams_SP007": "M1Abrams",
    "M1Abrams_SP_Rail": "M1Abrams",
    "T-90A": "T90",
    "T90_SP007": "T90",
    "T90_T55_SP007": "T90",
    "M1128": "M1128-Stryker",
    "SPRUT-SD": "2S25_SPRUT-SD",
    "LAV-25": "LAV25",
    "LAV25_AI": "LAV25",
    "LAV25_Paradrop": "LAV25",
    "BMP-2M": "BMP2",
    "BMP2_SP007": "BMP2",
    "BTR-90": "BTR90",
    "AMTRAC": "AAV-7A1",
    "LAV-AD": "LAV_AD",
    "9K22_Tunguska_M_AI": "9K22_Tunguska_M",
    "Tunguska": "9K22_Tunguska_M",
    "M142": "HIMARS",
    "BM-23": "STAR_1466",
    "AH-1Z": "AH1Z",
    "AH1Z_coop": "AH1Z",
    "Mi-28": "Mi28",
    "AH6_Littlebird_EQ": "AH6_Littlebird",
    "AH-6J": "AH6_Littlebird",
    "Wz11_SP_Paris": "Z-11w",
    "Z-11W": "Z-11w",
    "Venom_coop": "Venom",
    "UH-1Y": "Venom",
    "F18_Wingman": "F16",
    "FA18": "F16",
    "F/A-18E": "F16",
    "Su35": "Su-35BM Flanker-E",
    "Su37": "Su-35BM Flanker-E",
    "Su-37": "Su-35BM Flanker-E",
    "A10_THUNDERBOLT_spjet": "A10_THUNDERBOLT",
    "A-10": "A10_THUNDERBOLT",
    "Su25": "Su-25TM",
    "F-35": "F35B",
    "C130": "AC130",
    "Humvee": "HumveeArmored",
    "HumveeArmored_hmg": "HumveeArmored",
    "HMMWV": "HumveeArmored",
    "Vodnik": "GAZ-3937_Vodnik",
    "GrowlerITV_Valley": "GrowlerITV",
    "TechnicalTruck_Restricted": "TechnicalTruck",
    "CivilianCar_03_Vehicle_SPJet": "CivilianCar_03_Vehicle",
    "Paris_SUV_Coop": "Paris_SUV",
    "Sniper_SUV": "Paris_SUV",
    "Villa_SUV": "Paris_SUV",
    # Stationary
    "TOW": "TOW2",
    "M220TOW": "TOW2",
    "KornetLauncher": "Kornet",
    "CRAM": "Centurion_C-RAM",
    "Centurion_CRAM": "Centurion_C-RAM",
    "Pantsir": "Pantsir-S1",
    # Misc
    "SoldierCollision": "RoadKill",
}

_XP_PREFIX_RE = re.compile(r"^(?:xp\d+|u)_", re.IGNORECASE)


def _compact_key(value: str) -> str:
    return re.sub(r"[^a-z0-9]", "", value.lower())


def _build_lookups() -> tuple[dict[str, tuple[str, str, str]], dict[str, tuple[str, str, str]]]:
    lower_map: dict[str, tuple[str, str, str]] = {}
    compact_map: dict[str, tuple[str, str, str]] = {}

    for canonical_id, (display_name, category) in WEAPON_CATALOG.items():
        entry = (canonical_id, display_name, category)
        lower_map[canonical_id.lower()] = entry
        compact_map[_compact_key(canonical_id)] = entry
        lower_map[display_name.lower()] = entry
        compact_map[_compact_key(display_name)] = entry

    for alias, canonical_id in WEAPON_ALIASES.items():
        if canonical_id not in WEAPON_CATALOG:
            continue
        display_name, category = WEAPON_CATALOG[canonical_id]
        entry = (canonical_id, display_name, category)
        lower_map.setdefault(alias.lower(), entry)
        compact_map.setdefault(_compact_key(alias), entry)

    return lower_map, compact_map


_LOWER_LOOKUP, _COMPACT_LOOKUP = _build_lookups()


def _lookup_candidate(token: str) -> tuple[str, str, str] | None:
    if not token:
        return None
    low = token.lower()
    hit = _LOWER_LOOKUP.get(low) or _COMPACT_LOOKUP.get(_compact_key(token))
    if hit:
        return hit

    # Strip Frostbite unlock/DLC prefixes like "U_M98B", "XP1_FAMAS", "XP2_HK417"
    stripped = _XP_PREFIX_RE.sub("", token)
    if stripped and stripped != token:
        hit = _LOWER_LOOKUP.get(stripped.lower()) or _COMPACT_LOOKUP.get(_compact_key(stripped))
        if hit:
            return hit

    # Try base before underscore (e.g. "M1911_Lit", "Taurus44_Scoped", "U_DAO-12_Slug")
    base = (stripped or token).split("_", 1)[0]
    if base and base != token:
        hit = _LOWER_LOOKUP.get(base.lower()) or _COMPACT_LOOKUP.get(_compact_key(base))
        if hit:
            return hit

    return None


def normalize_weapon(raw_code: str) -> tuple[str, str, str]:
    """Normalize Frostbite weapon/vehicle code into (weapon_id, display_name, category)."""
    raw = (raw_code or "").strip()
    if not raw:
        return ("Unknown", "Unknown", "Other")

    # Strip Frostbite path segments like "Weapons/Model98B/U_M98B" or "Gameplay/Vehicles/M1Abrams/M1Abrams"
    parts = [p for p in raw.replace("\\", "/").split("/") if p]
    is_vehicle = any(p.lower() == "vehicles" for p in parts)
    leaf = parts[-1] if parts else raw
    clean_leaf = leaf.replace("_", " ").strip()

    # Check leaf, full raw string, and parent folder (e.g. "Model98B" in "Weapons/Model98B/U_M98B")
    candidates = [leaf, raw]
    if len(parts) >= 2:
        candidates.append(parts[-2])

    for cand in candidates:
        hit = _lookup_candidate(cand)
        if hit:
            return hit

    category = "Vehicle" if is_vehicle else "Other"
    if "knife" in leaf.lower() or "melee" in leaf.lower():
        category = "Melee"
    return (leaf, clean_leaf or leaf, category)
