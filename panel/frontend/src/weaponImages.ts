/**
 * Maps canonical BF3 / Venice Unleashed weapon, gadget, explosive, melee, and vehicle IDs
 * (and common display names) to locally hosted Battlelog transparent PNG renders in /weapons/.
 */

const WEAPON_IMAGE_BY_ID: Record<string, string> = {
  // Assault Rifles
  m16a4: 'm16a4.png',
  m16a3: 'm16a4.png',
  aek971: 'aek971.png',
  ak74m: 'ak74m_american.png',
  an94: 'an94.png',
  f2000: 'f2000.png',
  famas: 'xp1_famas.png',
  g3a3: 'g3.png',
  kh2002: 'kh2002.png',
  l85a2: 'xp1_l85a2.png',
  m416: 'm416.png',
  'scar-l': 'xp2_scarl.png',
  steyraug: 'xp2_steyraug.png',
  // Carbines
  a91: 'a91.png',
  acr: 'xp2_acr.png',
  aks74u: 'aks74u_american.png',
  g36c: 'g36c.png',
  hk53: 'xp1_hk53.png',
  m4a1: 'm4a1.png',
  m4: 'm4a1.png',
  mtar21: 'xp2_mtar.png',
  qa95: 'xp1_qbz95b.png',
  'scar-h': 'scarh.png',
  sg553lb: 'sg553lb.png',
  // LMGs
  l86: 'xp2_l86.png',
  lsat: 'xp2_lsat.png',
  m240: 'm240.png',
  m249: 'm249.png',
  m27iar: 'm27_russian.png',
  m60: 'm60.png',
  mg36: 'xp1_mg36.png',
  pecheneg: 'pecheneg.png',
  'qbb-95': 'xp1_qbb95.png',
  'rpk-74m': 'rpk_american.png',
  type88: 'type88.png',
  // Sniper Rifles
  jng90: 'xp2_jng90.png',
  l96: 'xp1_l96.png',
  m39ebr: 'm39.png',
  m40a5: 'm40a5.png',
  m417: 'xp2_hk417.png',
  m98b: 'm98b.png',
  mk11: 'mk11_russian.png',
  'qbu-88': 'xp1_qbu88.png',
  sks: 'sks.png',
  sv98: 'sv98.png',
  svd: 'svd_american.png',
  // PDWs
  asval: 'asval.png',
  mp7: 'mp7.png',
  p90: 'p90.png',
  'pdw-r': 'magpul.png',
  'pp-19': 'xp1_pp19.png',
  pp2000: 'pp2000.png',
  ump45: 'ump.png',
  mp5k: 'xp2_mp5k.png',
  // Shotguns
  '870': 'remington870.png',
  'dao-12': 'dao12.png',
  jackhammer: 'xp1_jackhammer.png',
  m1014: 'm1014.png',
  spas12: 'xp2_spas12.png',
  saiga20k: 'saiga12.png',
  'usas-12': 'usas12.png',
  // Sidearms
  glock17: 'glock17.png',
  glock18: 'glock18.png',
  m1911: 'm1911.png',
  m9: 'm9.png',
  m93r: 'm93r.png',
  mp412rex: 'mp412rex.png',
  mp443: 'mp443_grach.png',
  taurus44: 'taurus44.png',
  // Explosives, Launchers & Gadgets
  c4: 'c4.png',
  claymore: 'claymore.png',
  fgm148: 'fgm148.png',
  fim92: 'fim92a_stinger.png',
  igla: 'sa18igla.png',
  m15: 'mine.png',
  m26mass: 'm26mass.png',
  m320: 'm320.png',
  m67: 'm67grenade.png',
  rpg7: 'rpg7.png',
  smaw: 'smaw.png',
  mortar: 'mortar.png',
  defib: 'defib.png',
  repairtool: 'repairtool.png',
  crossbow: 'xp4_crossbowkobra.png',
  eodbot: 'eod.png',
  mav: 'mav.png',
  // Melee
  knife: 'combatknife.png',
  knife_razorblade: 'combatknife.png',
  melee: 'combatknife.png',
  // Vehicles — MBTs & TDs
  m1abrams: 'm1a2.png',
  t90: 't90.png',
  'm1128-stryker': 'm1128.png',
  '2s25_sprut-sd': 'sprutsd.png',
  // Vehicles — IFVs & Amphibious
  lav25: 'lav-25.png',
  bmp2: 'bmp2.png',
  btr90: 'btr90.png',
  'aav-7a1': 'aav.png',
  // Vehicles — Mobile AA & Artillery
  lav_ad: 'lav-ad.png',
  '9k22_tunguska_m': 'tunguska.png',
  humvee_asrad: 'humvee_asrad.png',
  vodnikphoenix: 'vodnikaa.png',
  himars: 'himars.png',
  star_1466: 'bm23.png',
  // Vehicles — Helicopters
  ah1z: 'ah1z.png',
  mi28: 'mi28.png',
  ah6_littlebird: 'ah6.png',
  'z-11w': 'z11.png',
  venom: 'venom.png',
  'ka-60': 'ka60.png',
  // Vehicles — Jets & Gunship
  f16: 'f18.png',
  'su-35bm flanker-e': 'su35.png',
  a10_thunderbolt: 'a10.png',
  'su-25tm': 'su39.png',
  f35b: 'f35.png',
  ac130: 'gunship.png',
  // Vehicles — Transport, Light Vehicles & Boats
  humveearmored: 'humvee.png',
  'gaz-3937_vodnik': 'vodnik.png',
  growleritv: 'growler.png',
  'vdv buggy': 'vdv.png',
  dpv: 'dpv.png',
  quadbike: 'quadbike.png',
  klr650: 'klr650.png',
  rhib: 'rhib.png',
  technicaltruck: 'xp4_humvee.png',
  vanmodified: 'xp4_van.png',
  vodnikmodified_v2: 'xp4_vodnik.png',
  skidloader: 'skidloader.png',
  // Stationary Weapons
  tow2: 'tow.png',
  kornet: 'kornet.png',
  'centurion_c-ram': 'centurion.png',
  'pantsir-s1': 'pantsir.png',
}

// Compact alphanumeric lookup for display names and legacy weapon IDs
const WEAPON_IMAGE_COMPACT: Record<string, string> = (() => {
  const map: Record<string, string> = {}
  for (const [key, file] of Object.entries(WEAPON_IMAGE_BY_ID)) {
    map[key.replace(/[^a-z0-9]/g, '')] = file
  }
  const extraAliases: Record<string, string> = {
    auga3: 'xp2_steyraug.png',
    acwr: 'xp2_acr.png',
    g53: 'xp1_hk53.png',
    qbz95b: 'xp1_qbz95b.png',
    sg553: 'sg553lb.png',
    l86a2: 'xp2_l86.png',
    m240b: 'm240.png',
    m60e4: 'm60.png',
    pkppecheneg: 'pecheneg.png',
    type88lmg: 'type88.png',
    m39emr: 'm39.png',
    mk11mod0: 'mk11_russian.png',
    m5k: 'xp2_mp5k.png',
    '870mcs': 'remington870.png',
    mk3a1: 'xp1_jackhammer.png',
    saiga12k: 'saiga12.png',
    siaga20k: 'saiga12.png',
    an94abakan: 'an94.png',
    g17c: 'glock17.png',
    g18: 'glock18.png',
    '93r': 'm93r.png',
    '44magnum': 'taurus44.png',
    c4explosives: 'c4.png',
    m18claymore: 'claymore.png',
    fgm148javelin: 'fgm148.png',
    fim92stinger: 'fim92a_stinger.png',
    sa18igla: 'sa18igla.png',
    m15atmine: 'mine.png',
    m320grenadelauncher: 'm320.png',
    m67fraggrenade: 'm67grenade.png',
    rpg7v2: 'rpg7.png',
    m224mortar: 'mortar.png',
    defibrillator: 'defib.png',
    xbow: 'xp4_crossbowkobra.png',
    combatknife: 'combatknife.png',
    acb90knife: 'combatknife.png',
    t90a: 't90.png',
    bmp2m: 'bmp2.png',
    aav7a1amtrac: 'aav.png',
    hmmwvasrad: 'humvee_asrad.png',
    vodnikaa: 'vodnikaa.png',
    m142himars: 'himars.png',
    bm23: 'bm23.png',
    ah1zviper: 'ah1z.png',
    mi28havoc: 'mi28.png',
    ah6jlittlebird: 'ah6.png',
    uh1yvenom: 'venom.png',
    ka60kasatka: 'ka60.png',
    fa18esuperhornet: 'f18.png',
    su25tmfrogfoot: 'su39.png',
    f35: 'f35.png',
    ac130gunship: 'gunship.png',
    m1114hmmwv: 'humvee.png',
    dirtbike: 'klr650.png',
    rhibboat: 'rhib.png',
    rhino: 'xp4_van.png',
    barsuk: 'xp4_vodnik.png',
    m220tow: 'tow.png',
    '9m133kornet': 'kornet.png',
  }
  return { ...map, ...extraAliases }
})()

export function getWeaponImageUrl(weaponId?: string | null, weaponName?: string | null): string | null {
  for (const raw of [weaponId, weaponName]) {
    if (!raw) continue
    const trimmed = raw.trim().toLowerCase()
    if (!trimmed) continue
    const direct = WEAPON_IMAGE_BY_ID[trimmed]
    if (direct) return `/weapons/${direct}`
    const compact = trimmed.replace(/[^a-z0-9]/g, '')
    const hit = WEAPON_IMAGE_COMPACT[compact]
    if (hit) return `/weapons/${hit}`
  }
  return null
}
