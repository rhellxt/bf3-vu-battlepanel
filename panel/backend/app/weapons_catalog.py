"""BF3 / Venice Unleashed weapon and vehicle code normalization catalog."""

from __future__ import annotations

# Maps normalized short weapon/vehicle IDs to (display_name, category)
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
    "Glock17": ("M17 / G17C", "Sidearm"),
    "Glock18": ("G18", "Sidearm"),
    "M1911": ("M1911", "Sidearm"),
    "M9": ("M9", "Sidearm"),
    "M93R": ("93R", "Sidearm"),
    "MP412Rex": ("MP412 REX", "Sidearm"),
    "MP443": ("MP443", "Sidearm"),
    "Taurus44": (".44 Magnum", "Sidearm"),
    # Explosives & Gadgets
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
    # Melee & Misc
    "Knife": ("Combat Knife", "Melee"),
    "Knife_RazorBlade": ("ACB-90 Knife", "Melee"),
    "Melee": ("Melee / Dogtag", "Melee"),
    "RoadKill": ("Roadkill", "Vehicle"),
    "Death": ("Environment / Vehicle", "Other"),
    "Suicide": ("Suicide", "Other"),
}

_LOWER_LOOKUP: dict[str, tuple[str, str, str]] = {
    k.lower(): (k, v[0], v[1]) for k, v in WEAPON_CATALOG.items()
}

_COMPACT_LOOKUP: dict[str, tuple[str, str, str]] = {
    k.lower().replace("-", "").replace(" ", ""): (k, v[0], v[1])
    for k, v in WEAPON_CATALOG.items()
}


def normalize_weapon(raw_code: str) -> tuple[str, str, str]:
    """Normalize Frostbite weapon/vehicle code into (weapon_id, display_name, category)."""
    raw = (raw_code or "").strip()
    if not raw:
        return ("Unknown", "Unknown", "Other")

    # Strip Frostbite path segments like "Weapons/M16A4/M16A4" or "Gameplay/Vehicles/M1Abrams/M1Abrams"
    parts = [p for p in raw.replace("\\", "/").split("/") if p]
    is_vehicle = any(p.lower() == "vehicles" for p in parts)
    leaf = parts[-1] if parts else raw
    # Remove common suffix tags like "_SP", "_MP", "_Silenced"
    clean_leaf = leaf.replace("_", " ").strip()

    hit = (
        _LOWER_LOOKUP.get(leaf.lower())
        or _LOWER_LOOKUP.get(raw.lower())
        or _COMPACT_LOOKUP.get(leaf.lower().replace("-", "").replace(" ", ""))
    )
    if hit:
        return hit

    # Try matching prefix before underscore (e.g. "M1911_Lit" -> "M1911")
    base = leaf.split("_", 1)[0]
    hit_base = _LOWER_LOOKUP.get(base.lower()) or _COMPACT_LOOKUP.get(
        base.lower().replace("-", "").replace(" ", "")
    )
    if hit_base:
        return hit_base

    category = "Vehicle" if is_vehicle else "Other"
    if "knife" in leaf.lower() or "melee" in leaf.lower():
        category = "Melee"
    return (leaf, clean_leaf or leaf, category)
