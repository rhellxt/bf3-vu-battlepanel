import type { Locale } from './i18n'

export interface WeaponSpec {
  origin: string
  caliber: string
  rpm?: string
  velocity?: string
  mag?: string
  summaryPt: string
  summaryEn: string
}

const SPECS_BY_ID: Record<string, WeaponSpec> = {
  // ── Assault Rifles ────────────────────────────────────────────────────────
  aek971: {
    origin: 'Rússia / URSS',
    caliber: '5,45×39mm',
    rpm: '900 RPM',
    velocity: '880 m/s',
    mag: '30 + 1',
    summaryPt:
      'Fuzil de assalto russo com sistema de recuo balanceado (BARS) desenvolvido em Kovrov para o Projeto Abakan. No BF3, domina combates de curta e média distância graças à altíssima cadência.',
    summaryEn:
      'Russian assault rifle featuring a balanced automatic recoil system (BARS) built in Kovrov for Project Abakan. Dominates close-to-medium range fights in BF3 with its blistering 900 RPM fire rate.',
  },
  m16a4: {
    origin: 'EUA',
    caliber: '5,56×45mm NATO',
    rpm: '800 RPM',
    velocity: '948 m/s',
    mag: '30 + 1',
    summaryPt:
      'Ícone das forças armadas americanas, famoso pela ergonomia, recarga ultrarrápida e recuo previsível. Versátil em praticamente qualquer mapa e distância no BF3.',
    summaryEn:
      'Iconic US service rifle renowned for crisp ergonomics, blazing reload speed, and controllable recoil. Widely considered the ultimate all-rounder in BF3.',
  },
  m16a3: {
    origin: 'EUA',
    caliber: '5,56×45mm NATO',
    rpm: '800 RPM',
    velocity: '948 m/s',
    mag: '30 + 1',
    summaryPt:
      'Variante totalmente automática do M16A4 adotada pela Marinha dos EUA. Combina cadência elevada, recarga rápida e excelente controle em rajadas.',
    summaryEn:
      'Full-auto variant of the M16A4 adopted by the US Navy. Combines high rate of fire, fast reload, and effortless burst control.',
  },
  ak74m: {
    origin: 'Rússia',
    caliber: '5,45×39mm',
    rpm: '650 RPM',
    velocity: '900 m/s',
    mag: '30 + 1',
    summaryPt:
      'Fuzil padrão modernizado do exército russo, derivado do lendário AK-47. Cadência moderada compensada por ótimo controle de recuo e precisão em médias distâncias.',
    summaryEn:
      'Modernized standard-issue Russian service rifle. Moderate fire rate compensated by low recoil and steady accuracy at medium range.',
  },
  an94: {
    origin: 'Rússia',
    caliber: '5,45×39mm',
    rpm: '600 / 1200 RPM (2-burst)',
    velocity: '900 m/s',
    mag: '30 + 1',
    summaryPt:
      'Vencedor do Projeto Abakan, usa mecanismo de cano móvel que dispara rajadas de 2 tiros a ~1200 RPM antes do recuo chegar ao ombro. Letal em médias e longas distâncias.',
    summaryEn:
      'Winner of Project Abakan, featuring a hyper-burst 2-round mechanism at ~1200 RPM that lands two bullets virtually on the same spot.',
  },
  f2000: {
    origin: 'Bélgica',
    caliber: '5,56×45mm NATO',
    rpm: '850 RPM',
    velocity: '900 m/s',
    mag: '30 + 1',
    summaryPt:
      'Fuzil bullpup futurista da FN Herstal com ejeção frontal. Destaca-se pela excelente precisão em movimento (hipfire) e alta cadência em combates fechados.',
    summaryEn:
      'Futuristic Belgian bullpup by FN Herstal with forward brass ejection. Excels at close-quarters combat with tight moving accuracy and 850 RPM.',
  },
  famas: {
    origin: 'França',
    caliber: '5,56×45mm NATO',
    rpm: '1000 RPM',
    velocity: '925 m/s',
    mag: '25 + 1',
    summaryPt:
      'Bullpup francês conhecido como "Le Clairon". Possui a maior cadência entre os fuzis de assalto do BF3 (1000 RPM), compensada por carregador menor e recarga mais longa.',
    summaryEn:
      'French bullpup nicknamed "Le Clairon". Boasts the fastest fire rate of any BF3 assault rifle (1000 RPM), balanced by a 25-round magazine.',
  },
  g3a3: {
    origin: 'Alemanha',
    caliber: '7,62×51mm NATO',
    rpm: '550 RPM',
    velocity: '800 m/s',
    mag: '20 + 1',
    summaryPt:
      'Fuzil de batalha clássico da Heckler & Koch em calibre pesado 7,62mm. Dispara mais devagar, mas entrega o maior dano por projétil da categoria.',
    summaryEn:
      'Classic Heckler & Koch battle rifle firing heavy 7.62mm NATO rounds. Slower cycling rate offset by devastating per-shot damage at range.',
  },
  kh2002: {
    origin: 'Irã',
    caliber: '5,56×45mm NATO',
    rpm: '800 RPM (3-burst)',
    velocity: '900 m/s',
    mag: '30 + 1',
    summaryPt:
      'Fuzil bullpup com foco exclusivo em rajadas de 3 tiros. Muito preciso em médias distâncias com recuo lateral mínimo.',
    summaryEn:
      'Iranian bullpup restricted to 3-round burst fire. Delivers razor-sharp mid-range precision with minimal horizontal drift.',
  },
  l85a2: {
    origin: 'Reino Unido',
    caliber: '5,56×45mm NATO',
    rpm: '650 RPM',
    velocity: '940 m/s',
    mag: '30 + 1',
    summaryPt:
      'Fuzil bullpup padrão das forças britânicas, revisado pela H&K. Um dos fuzis mais precisos e estáveis do BF3 para disparos sustentados.',
    summaryEn:
      'Standard British bullpup refined by H&K. One of the most accurate and stable assault rifles in BF3 for sustained fire.',
  },
  m416: {
    origin: 'Alemanha / EUA',
    caliber: '5,56×45mm NATO',
    rpm: '750 RPM',
    velocity: '880 m/s',
    mag: '30 + 1',
    summaryPt:
      'Baseado no HK416 com pistão a gás de curso curto. Equilíbrio exemplar entre cadência, recuo suave e recarga rápida.',
    summaryEn:
      'Based on the short-stroke gas-piston HK416. Offers an exemplary balance of fire rate, gentle recoil, and snappy reloads.',
  },
  'scar-l': {
    origin: 'Bélgica / EUA',
    caliber: '5,56×45mm NATO',
    rpm: '620 RPM',
    velocity: '870 m/s',
    mag: '30 + 1',
    summaryPt:
      'Versão leve da família FN SCAR desenvolvida para operações especiais (SOCOM). Excelente precisão no primeiro tiro e controle em longas distâncias.',
    summaryEn:
      'Light variant of the FN SCAR developed for US SOCOM. Stands out for pinpoint first-shot accuracy and long-range control.',
  },
  steyraug: {
    origin: 'Áustria',
    caliber: '5,56×45mm NATO',
    rpm: '700 RPM',
    velocity: '970 m/s',
    mag: '30 + 1',
    summaryPt:
      'Bullpup austríaco icônico com uma das maiores velocidades de projétil do jogo, facilitando tiros em alvos em movimento.',
    summaryEn:
      'Iconic Austrian bullpup boasting one of the highest muzzle velocities in BF3, making leading moving targets effortless.',
  },

  // ── Carbines ──────────────────────────────────────────────────────────────
  m4a1: {
    origin: 'EUA',
    caliber: '5,56×45mm NATO',
    rpm: '800 RPM',
    velocity: '880 m/s',
    mag: '30 + 1',
    summaryPt:
      'Carabina compacta padrão dos Engenheiros US. Combina 800 RPM com recarga ágil e excelente controle em curta e média distância.',
    summaryEn:
      'Compact US Engineer workhorse combining 800 RPM with crisp reloads and dependable close-to-mid performance.',
  },
  m4: {
    origin: 'EUA',
    caliber: '5,56×45mm NATO',
    rpm: '800 RPM (3-burst)',
    velocity: '880 m/s',
    mag: '30 + 1',
    summaryPt:
      'Versão com rajada de 3 tiros da carabina M4, priorizando controle de precisão em médias distâncias.',
    summaryEn:
      'Three-round burst variant of the M4 carbine tailored for controlled mid-range engagements.',
  },
  a91: {
    origin: 'Rússia',
    caliber: '5,56×45mm / 5,45mm',
    rpm: '800 RPM',
    velocity: '880 m/s',
    mag: '30 + 1',
    summaryPt:
      'Carabina bullpup russa compacta com excelente precisão no tiro livre (hipfire) e alta cadência para invasão de objetivos.',
    summaryEn:
      'Compact Russian bullpup carbine offering superior hipfire accuracy and rapid 800 RPM close-quarters firepower.',
  },
  acr: {
    origin: 'EUA',
    caliber: '6,5mm Grendel',
    rpm: '850 RPM',
    velocity: '850 m/s',
    mag: '26 + 1',
    summaryPt:
      'Carabina modular adaptativa com cadência muito alta e baixíssimo recuo vertical, excelente em rajadas médias.',
    summaryEn:
      'Modular adaptive carbine pairing 850 RPM with low vertical recoil for crisp medium-range bursts.',
  },
  aks74u: {
    origin: 'URSS / Rússia',
    caliber: '5,45×39mm',
    rpm: '650 RPM',
    velocity: '735 m/s',
    mag: '30 + 1',
    summaryPt:
      'Versão encurtada do AK-74 projetada para tripulações de blindados e paraquedistas. Estável e confiável.',
    summaryEn:
      'Shortened AK-74 designed for vehicle crews and airborne troops. Steady recoil and dependable handling.',
  },
  g36c: {
    origin: 'Alemanha',
    caliber: '5,56×45mm NATO',
    rpm: '750 RPM',
    velocity: '850 m/s',
    mag: '30 + 1',
    summaryPt:
      'Carabina compacta da H&K em polímero. Equilibrada, com modo rajada de 2 tiros e recarga rápida.',
    summaryEn:
      'Polymer compact carbine by H&K. Well-balanced with a crisp 2-round burst mode and quick reloads.',
  },
  hk53: {
    origin: 'Alemanha',
    caliber: '5,56×45mm NATO',
    rpm: '750 RPM',
    velocity: '750 m/s',
    mag: '30 + 1',
    summaryPt:
      'Versão compacta da família G3/MP5 em calibre 5,56mm. Estável e versátil em combates urbanos.',
    summaryEn:
      'Compact 5.56mm cousin of the MP5 and G3. Smooth handling and reliable urban combat performance.',
  },
  mtar21: {
    origin: 'Israel',
    caliber: '5,56×45mm NATO',
    rpm: '900 RPM',
    velocity: '870 m/s',
    mag: '30 + 1',
    summaryPt:
      'Micro-Tavor israelense bullpup com impressionantes 900 RPM — uma das carabinas mais letais em combate corpo a corpo.',
    summaryEn:
      'Israeli Micro-Tavor bullpup firing at a fierce 900 RPM — one of the deadliest CQB carbines in BF3.',
  },
  qa95: {
    origin: 'China',
    caliber: '5,8×42mm',
    rpm: '650 RPM',
    velocity: '790 m/s',
    mag: '30 + 1',
    summaryPt:
      'Carabina bullpup chinesa com boa precisão em movimento e recuo controlado.',
    summaryEn:
      'Chinese bullpup carbine offering solid moving accuracy and mild recoil.',
  },
  'scar-h': {
    origin: 'Bélgica / EUA',
    caliber: '7,62×51mm NATO',
    rpm: '600 RPM',
    velocity: '714 m/s',
    mag: '20 + 1',
    summaryPt:
      'Carabina pesada em 7,62mm com dano superior por projétil, premiando jogadores com boa pontaria.',
    summaryEn:
      'Heavy 7.62mm carbine delivering superior per-bullet damage for accurate shooters.',
  },
  sg553lb: {
    origin: 'Suíça',
    caliber: '5,56×45mm NATO',
    rpm: '700 RPM',
    velocity: '850 m/s',
    mag: '30 + 1',
    summaryPt:
      'Carabina suíça de precisão SIG SG 553 com recuo muito equilibrado e ótima versatilidade.',
    summaryEn:
      'Swiss SIG SG 553 precision carbine with balanced recoil and reliable all-range handling.',
  },

  // ── LMGs ──────────────────────────────────────────────────────────────────
  m249: {
    origin: 'Bélgica / EUA',
    caliber: '5,56×45mm NATO',
    rpm: '800 RPM',
    velocity: '915 m/s',
    mag: '100 / 200',
    summaryPt:
      'Metralhadora leve SAW (Squad Automatic Weapon) baseada na FN Minimi. Cadência altíssima de 800 RPM e fita de até 200 projéteis para fogo de supressão intenso.',
    summaryEn:
      'Squad Automatic Weapon based on the FN Minimi. Blistering 800 RPM and up to 200-round belts for relentless suppression.',
  },
  type88: {
    origin: 'China',
    caliber: '5,8×42mm',
    rpm: '650 RPM',
    velocity: '895 m/s',
    mag: '100 / 200',
    summaryPt:
      'Metralhadora leve chinesa QJY-88 alimentada por fita. Cadência cadenciada e estável, ideal para segurar corredores com bipé.',
    summaryEn:
      'Belt-fed Chinese QJY-88 light machine gun. Steady fire rate ideal for locking down lanes with a bipod.',
  },
  pecheneg: {
    origin: 'Rússia',
    caliber: '7,62×54mmR',
    rpm: '600 RPM',
    velocity: '825 m/s',
    mag: '100 / 200',
    summaryPt:
      'Evolução do PKM russo com cano refrigerado a ar forçado. Dano pesado em 7,62mm capaz de derrubar esquadrões inteiros em segundos.',
    summaryEn:
      'Upgraded Russian PKM with forced-air cooling. Heavy 7.62mm punch capable of wiping squads in seconds.',
  },
  m240: {
    origin: 'Bélgica / EUA',
    caliber: '7,62×51mm NATO',
    rpm: '650 RPM',
    velocity: '853 m/s',
    mag: '100 / 200',
    summaryPt:
      'Metralhadora média padrão dos Marines (FN MAG). Combina alto dano por tiro com cadência respeitável de 650 RPM.',
    summaryEn:
      'USMC medium machine gun (FN MAG). Pairs heavy 7.62mm stopping power with a formidable 650 RPM.',
  },
  m60: {
    origin: 'EUA',
    caliber: '7,62×51mm NATO',
    rpm: '580 RPM',
    velocity: '853 m/s',
    mag: '100 / 200',
    summaryPt:
      'Lendária metralhadora "The Pig" modernizada. Cadência mais baixa, mas cada disparo tem alto impacto e supressão pesada.',
    summaryEn:
      'Modernized "The Pig" machine gun. Slower cadence offset by heavy per-round impact and suppression.',
  },
  m27iar: {
    origin: 'Alemanha / EUA',
    caliber: '5,56×45mm NATO',
    rpm: '750 RPM',
    velocity: '880 m/s',
    mag: '45 + 1',
    summaryPt:
      'Rifle automático de infantaria baseado no HK416. Funciona quase como um fuzil de assalto com carregador estendido e recarga muito rápida.',
    summaryEn:
      'Infantry Automatic Rifle derived from the HK416. Handles like an assault rifle with extended mags and fast reloads.',
  },
  'rpk-74m': {
    origin: 'Rússia',
    caliber: '5,45×39mm',
    rpm: '600 RPM',
    velocity: '960 m/s',
    mag: '45 + 1',
    summaryPt:
      'Metralhadora leve derivada do AK-74M com cano pesado. Extremamente estável e com recarga ágil por carregador.',
    summaryEn:
      'Heavy-barrel AK-74M derivative. Extremely controllable with swift magazine reloads.',
  },
  l86: {
    origin: 'Reino Unido',
    caliber: '5,56×45mm NATO',
    rpm: '750 RPM',
    velocity: '970 m/s',
    mag: '45 + 1',
    summaryPt:
      'Versão de apoio leve do L85 britânico. Excelente precisão em movimento e altíssima velocidade inicial.',
    summaryEn:
      'British L85 light support variant with top-tier muzzle velocity and crisp mobile accuracy.',
  },
  lsat: {
    origin: 'EUA',
    caliber: '5,56mm Cased Telescoped',
    rpm: '650 RPM',
    velocity: '900 m/s',
    mag: '100 / 200',
    summaryPt:
      'Metralhadora experimental leve com munição telescopada. Ótima estabilidade e recuo fácil de controlar.',
    summaryEn:
      'Experimental lightweight LMG using cased telescoped ammunition. Smooth recoil and steady sustained fire.',
  },
  mg36: {
    origin: 'Alemanha',
    caliber: '5,56×45mm NATO',
    rpm: '750 RPM',
    velocity: '920 m/s',
    mag: '50 + 1',
    summaryPt:
      'Variante de apoio do G36 com carregador de alta capacidade e mobilidade próxima à de um fuzil.',
    summaryEn:
      'Support variant of the G36 pairing high-capacity magazines with rifle-like mobility.',
  },
  'qbb-95': {
    origin: 'China',
    caliber: '5,8×42mm',
    rpm: '650 RPM',
    velocity: '970 m/s',
    mag: '75 + 1',
    summaryPt:
      'Metralhadora bullpup chinesa com tambor de 75 tiros e excelente controle em deslocamento.',
    summaryEn:
      'Chinese bullpup LMG with a 75-round drum and steady on-the-move accuracy.',
  },

  // ── Sniper Rifles ─────────────────────────────────────────────────────────
  m98b: {
    origin: 'EUA',
    caliber: '.338 Lapua Magnum',
    rpm: '41 RPM (Ferrolho)',
    velocity: '945 m/s',
    mag: '5 + 1',
    summaryPt:
      'Fuzil de precisão Barrett em calibre .338 Lapua Magnum. Possui a maior velocidade de projétil e menor queda balística do BF3 — a rainha dos headshots de longa distância.',
    summaryEn:
      'Barrett .338 Lapua Magnum bolt-action rifle. Highest bullet velocity and flattest trajectory in BF3 — king of long-range headshots.',
  },
  m40a5: {
    origin: 'EUA',
    caliber: '7,62×51mm NATO',
    rpm: '55 RPM (Ferrolho)',
    velocity: '777 m/s',
    mag: '10 + 1',
    summaryPt:
      'Fuzil de ferrolho dos atiradores de elite dos Marines. Cicla o ferrolho mais rápido que qualquer outro sniper, ideal para recon agressivo.',
    summaryEn:
      'USMC bolt-action sniper rifle with the fastest bolt cycle in BF3, prized by aggressive Recon players.',
  },
  l96: {
    origin: 'Reino Unido',
    caliber: '7,62×51mm NATO',
    rpm: '48 RPM (Ferrolho)',
    velocity: '850 m/s',
    mag: '10 + 1',
    summaryPt:
      'Accuracy International L96 britânico, famoso por recordes reais de tiro a longa distância. Equilíbrio excelente entre velocidade e cadência.',
    summaryEn:
      'British Accuracy International L96 famed for real-world distance records. Great balance of velocity and bolt speed.',
  },
  sv98: {
    origin: 'Rússia',
    caliber: '7,62×54mmR',
    rpm: '48 RPM (Ferrolho)',
    velocity: '820 m/s',
    mag: '10 + 1',
    summaryPt:
      'Fuzil de precisão russo de ferrolho com carregador de 10 tiros e ótimo desempenho em médias distâncias.',
    summaryEn:
      'Russian bolt-action sniper with a 10-round magazine and strong mid-range versatility.',
  },
  jng90: {
    origin: 'Turquia',
    caliber: '7,62×51mm NATO',
    rpm: '48 RPM (Ferrolho)',
    velocity: '860 m/s',
    mag: '10 + 1',
    summaryPt:
      'Fuzil de precisão turco Bora-12 com alta velocidade de projétil, excelente alternativa intermediária entre o M40A5 e o M98B.',
    summaryEn:
      'Turkish Bora-12 bolt-action rifle with high bullet velocity, bridging the gap between the M40A5 and M98B.',
  },
  sks: {
    origin: 'URSS',
    caliber: '7,62×39mm',
    rpm: '333 RPM (Semi-auto)',
    velocity: '735 m/s',
    mag: '20 + 1',
    summaryPt:
      'Carabina semiautomática soviética com carregador de 20 tiros e disparo ultrarrápido, excelente para recon de médio alcance.',
    summaryEn:
      'Soviet semi-auto carbine with a 20-round mag and rapid follow-up shots for aggressive mid-range Recon.',
  },
  m417: {
    origin: 'Alemanha',
    caliber: '7,62×51mm NATO',
    rpm: '260 RPM (Semi-auto)',
    velocity: '780 m/s',
    mag: '20 + 1',
    summaryPt:
      'Versão DMR em 7,62mm do HK416. Carregador generoso de 20 tiros e alto poder de parada.',
    summaryEn:
      '7.62mm marksman variant of the HK416 with a 20-round magazine and heavy stopping power.',
  },
  mk11: {
    origin: 'EUA',
    caliber: '7,62×51mm NATO',
    rpm: '260 RPM (Semi-auto)',
    velocity: '800 m/s',
    mag: '10 + 1',
    summaryPt:
      'Fuzil de atirador designado (DMR) da Marinha dos EUA baseado na plataforma SR-25.',
    summaryEn:
      'US Navy Designated Marksman Rifle based on the Knight’s Armament SR-25.',
  },
  m39ebr: {
    origin: 'EUA',
    caliber: '7,62×51mm NATO',
    rpm: '260 RPM (Semi-auto)',
    velocity: '853 m/s',
    mag: '10 + 1',
    summaryPt:
      'M14 modernizado em chassi tático Enhanced Battle Rifle com alta velocidade de projétil.',
    summaryEn:
      'Modernized M14 in an Enhanced Battle Rifle chassis delivering high bullet velocity.',
  },
  svd: {
    origin: 'URSS / Rússia',
    caliber: '7,62×54mmR',
    rpm: '260 RPM (Semi-auto)',
    velocity: '830 m/s',
    mag: '10 + 1',
    summaryPt:
      'Clássico Dragunov soviético projetado para dar suporte de precisão imediato ao esquadrão.',
    summaryEn:
      'Classic Soviet Dragunov marksman rifle built for rapid squad-level precision support.',
  },
  'qbu-88': {
    origin: 'China',
    caliber: '5,8×42mm',
    rpm: '260 RPM (Semi-auto)',
    velocity: '895 m/s',
    mag: '10 + 1',
    summaryPt:
      'DMR bullpup chinês com excelente precisão em movimento e projéteis rápidos.',
    summaryEn:
      'Chinese bullpup DMR offering crisp moving accuracy and fast muzzle velocity.',
  },

  // ── PDWs ──────────────────────────────────────────────────────────────────
  asval: {
    origin: 'URSS / Rússia',
    caliber: '9×39mm Subsônico',
    rpm: '900 RPM',
    velocity: '295 m/s',
    mag: '20 / 30',
    summaryPt:
      'Fuzil silencioso russo das forças Spetsnaz com supressor integrado. 900 RPM e zero dispersão no primeiro tiro, letal em flanqueamentos.',
    summaryEn:
      'Integrally suppressed Russian Spetsnaz rifle firing 9×39mm armor-piercing rounds at 900 RPM.',
  },
  p90: {
    origin: 'Bélgica',
    caliber: '5,7×28mm',
    rpm: '900 RPM',
    velocity: '715 m/s',
    mag: '50 + 1',
    summaryPt:
      'Submetralhadora FN P90 com carregador superior transparente de 50 tiros e 900 RPM — perfeita para limpar salas sem recarregar.',
    summaryEn:
      'FN P90 personal defense weapon with a 50-round top-mounted magazine and 900 RPM room-clearing firepower.',
  },
  mp7: {
    origin: 'Alemanha',
    caliber: '4,6×30mm',
    rpm: '950 RPM',
    velocity: '735 m/s',
    mag: '20 / 40',
    summaryPt:
      'PDW alemã ultracompacta da H&K com cadência feroz de 950 RPM e excelente tiro livre.',
    summaryEn:
      'Ultra-compact German H&K PDW firing at a blazing 950 RPM with tight hipfire.',
  },
  ump45: {
    origin: 'Alemanha',
    caliber: '.45 ACP',
    rpm: '600 RPM',
    velocity: '285 m/s',
    mag: '25 + 1',
    summaryPt:
      'Submetralhadora em calibre pesado .45 ACP com alto dano em curta distância e recuo dócil.',
    summaryEn:
      'Heavy .45 ACP submachine gun packing strong close-range stopping power and tame recoil.',
  },
  'pdw-r': {
    origin: 'EUA',
    caliber: '5,56×45mm NATO',
    rpm: '750 RPM',
    velocity: '750 m/s',
    mag: '20 / 30',
    summaryPt:
      'Protótipo bullpup da Magpul combinando tamanho de SMG com munição de fuzil 5,56mm.',
    summaryEn:
      'Magpul bullpup prototype packing 5.56mm rifle rounds into an SMG-sized frame.',
  },
  'pp-19': {
    origin: 'Rússia',
    caliber: '9×18mm Makarov',
    rpm: '900 RPM',
    velocity: '320 m/s',
    mag: '55 + 1',
    summaryPt:
      'Bizon russa com carregador helicoidal de 55 projéteis sob o cano e 900 RPM.',
    summaryEn:
      'Russian Bizon SMG with a 55-round helical under-barrel magazine and 900 RPM.',
  },
  pp2000: {
    origin: 'Rússia',
    caliber: '9×19mm Parabellum',
    rpm: '650 RPM',
    velocity: '380 m/s',
    mag: '20 / 40',
    summaryPt:
      'PDW russa minimalista muito estável e fácil de controlar em rajadas longas.',
    summaryEn:
      'Minimalist Russian PDW with smooth, controllable recoil during sustained bursts.',
  },
  mp5k: {
    origin: 'Alemanha',
    caliber: '9×19mm Parabellum',
    rpm: '900 RPM',
    velocity: '375 m/s',
    mag: '20 / 30',
    summaryPt:
      'Versão ultracompacta da lendária MP5 ("Kurz") com 900 RPM para combate extremo a curta distância.',
    summaryEn:
      'Ultra-compact "Kurz" MP5 firing 900 RPM for intense close-quarters battles.',
  },

  // ── Shotguns ──────────────────────────────────────────────────────────────
  '870': {
    origin: 'EUA',
    caliber: 'Calibre 12',
    rpm: 'Pump-action',
    mag: '7 + 1',
    summaryPt:
      'Espingarda Remington 870 pump-action clássica. Um disparo certeiro em curta distância elimina instantaneamente.',
    summaryEn:
      'Classic Remington 870 pump-action shotgun delivering devastating one-shot stopping power up close.',
  },
  spas12: {
    origin: 'Itália',
    caliber: 'Calibre 12',
    rpm: 'Pump-action',
    mag: '7 + 1',
    summaryPt:
      'Icônica espingarda italiana Franchi SPAS-12, famosa pela alta letalidade tanto com chumbo quanto com balote (slug).',
    summaryEn:
      'Iconic Italian Franchi SPAS-12 renowned for lethal buckshot and slug performance.',
  },
  'dao-12': {
    origin: 'África do Sul',
    caliber: 'Calibre 12',
    rpm: '200 RPM',
    mag: '8 / 12',
    summaryPt:
      'Espingarda semiautomática de tambor giratório com grande capacidade para dominar corredores.',
    summaryEn:
      'Revolving-cylinder semi-auto shotgun with generous capacity for corridor control.',
  },
  m1014: {
    origin: 'Itália',
    caliber: 'Calibre 12',
    rpm: '210 RPM',
    mag: '4 / 7',
    summaryPt:
      'Benelli M4 semiautomática adotada pelos Marines dos EUA pela confiabilidade e disparos rápidos.',
    summaryEn:
      'USMC Benelli M4 semi-auto shotgun prized for rapid follow-up shots.',
  },
  saiga20k: {
    origin: 'Rússia',
    caliber: 'Calibre 12',
    rpm: '220 RPM',
    mag: '6 / 8',
    summaryPt:
      'Espingarda semiautomática russa baseada na plataforma Kalashnikov com recarga rápida por carregador.',
    summaryEn:
      'Kalashnikov-based semi-auto shotgun with swift box-magazine reloads.',
  },
  'usas-12': {
    origin: 'Coreia do Sul',
    caliber: 'Calibre 12',
    rpm: '220 RPM (Auto)',
    mag: '6 / 10',
    summaryPt:
      'Espingarda totalmente automática de alto poder destrutivo em mapas fechados como Metro e Ziba Tower.',
    summaryEn:
      'Full-auto combat shotgun built for brutal close-quarters dominance.',
  },
  jackhammer: {
    origin: 'EUA',
    caliber: 'Calibre 12',
    rpm: '220 RPM (Auto)',
    mag: '8 / 12',
    summaryPt:
      'Protótipo bullpup automático Pancor Jackhammer com grande capacidade de cartuchos.',
    summaryEn:
      'Pancor Jackhammer automatic bullpup shotgun prototype with generous shell capacity.',
  },

  // ── Sidearms ──────────────────────────────────────────────────────────────
  taurus44: {
    origin: 'Brasil',
    caliber: '.44 Magnum',
    rpm: '150 RPM',
    mag: '6',
    summaryPt:
      'Revólver brasileiro Taurus em poderoso calibre .44 Magnum. Um único headshot derruba o alvo instantaneamente em curta e média distância.',
    summaryEn:
      'Brazilian-made Taurus .44 Magnum revolver. Capable of devastating one-shot headshots at close-to-medium range.',
  },
  m1911: {
    origin: 'EUA',
    caliber: '.45 ACP',
    rpm: '310 RPM',
    mag: '8 + 1',
    summaryPt:
      'Clássica pistola Colt 1911 em serviço há mais de um século. Alto dano por tiro em .45 ACP.',
    summaryEn:
      'Timeless Colt 1911 in .45 ACP delivering reliable heavy stopping power.',
  },
  m9: {
    origin: 'Itália / EUA',
    caliber: '9×19mm Parabellum',
    rpm: '400 RPM',
    mag: '15 + 1',
    summaryPt:
      'Beretta 92FS padrão das forças americanas com carregador de 15 tiros e ótima precisão.',
    summaryEn:
      'Standard US Beretta 92FS sidearm with a 15-round magazine and crisp accuracy.',
  },
  mp443: {
    origin: 'Rússia',
    caliber: '9×19mm Parabellum',
    rpm: '400 RPM',
    mag: '17 + 1',
    summaryPt:
      'Pistola padrão russa Grach com carregador generoso de 17 tiros e cadência rápida.',
    summaryEn:
      'Russian Grach service pistol featuring a generous 17-round magazine.',
  },
  glock17: {
    origin: 'Áustria',
    caliber: '9×19mm Parabellum',
    rpm: '400 RPM',
    mag: '17 + 1',
    summaryPt:
      'Pistola austríaca de polímero famosa pela precisão no tiro livre e mira laser integrada.',
    summaryEn:
      'Austrian polymer sidearm prized for tight hipfire and integrated laser sight.',
  },
  glock18: {
    origin: 'Áustria',
    caliber: '9×19mm Parabellum',
    rpm: '900 RPM (Auto)',
    mag: '17 + 1',
    summaryPt:
      'Pistola automática com impressionantes 900 RPM — uma mini-SMG no coldre para emergências.',
    summaryEn:
      'Select-fire machine pistol firing 900 RPM — a pocket SMG for emergencies.',
  },
  m93r: {
    origin: 'Itália',
    caliber: '9×19mm Parabellum',
    rpm: '900 RPM (3-burst)',
    velocity: '380 m/s',
    mag: '20 + 1',
    summaryPt:
      'Beretta 93R de rajada de 3 tiros, favorita como arma secundária de alta letalidade em curta distância.',
    summaryEn:
      'Three-round burst Beretta 93R, a lethal backup weapon in tight quarters.',
  },
  mp412rex: {
    origin: 'Rússia',
    caliber: '.357 Magnum',
    rpm: '180 RPM',
    mag: '6',
    summaryPt:
      'Revólver russo de abertura rápida (top-break) com alto poder de parada e recarga ágil.',
    summaryEn:
      'Russian top-break .357 Magnum revolver with quick reload and heavy punch.',
  },

  // ── Explosives, Launchers, Gadgets & Melee ────────────────────────────────
  m67: {
    origin: 'EUA',
    caliber: 'Granada de Fragmentação',
    summaryPt:
      'Granada de mão padrão de fragmentação com raio letal amplo — essencial para limpar posições fortificadas e corredores.',
    summaryEn:
      'Standard fragmentation hand grenade with wide lethal blast radius for clearing fortified positions.',
  },
  c4: {
    origin: 'EUA / OTAN',
    caliber: 'Explosivo Plástico',
    summaryPt:
      'Carga explosiva detonada remotamente. Capaz de destruir tanques pesados com 2 ou 3 cargas bem posicionadas.',
    summaryEn:
      'Remotely detonated plastic explosive capable of obliterating heavy armor with 2–3 charges.',
  },
  claymore: {
    origin: 'EUA',
    caliber: 'Mina Antipessoal M18A1',
    summaryPt:
      'Mina direcional detonada por aproximação para proteger flancos e objetivos.',
    summaryEn:
      'Directional proximity mine designed to guard flanks and objectives.',
  },
  m15: {
    origin: 'EUA',
    caliber: 'Mina Antitanque',
    summaryPt:
      'Mina pesada sensível à pressão capaz de destruir blindados instantaneamente em rotas estratégicas.',
    summaryEn:
      'Heavy pressure-activated anti-tank mine capable of instantly destroying enemy armor.',
  },
  rpg7: {
    origin: 'URSS / Rússia',
    caliber: 'Ogiva 85mm',
    summaryPt:
      'Lançador antitanque icônico das forças russas. Letal contra blindados, helicópteros baixos e estruturas.',
    summaryEn:
      'Iconic Russian anti-armor rocket launcher lethal against tanks, low-flying choppers, and cover.',
  },
  smaw: {
    origin: 'EUA',
    caliber: 'Ogiva 83mm',
    summaryPt:
      'Lançador de assalto dos Marines (Mk 153 SMAW) para destruição de blindados e fortificações.',
    summaryEn:
      'USMC Mk 153 Shoulder-Launched Multipurpose Assault Weapon for armor and bunker busting.',
  },
  fgm148: {
    origin: 'EUA',
    caliber: 'Míssil Guiado 127mm',
    summaryPt:
      'Míssil antitanque guiado "dispare-e-esqueça" com ataque superior devastador quando combinado com SOFLAM.',
    summaryEn:
      'Fire-and-forget guided anti-tank missile with devastating top-down strikes when paired with SOFLAM.',
  },
  fim92: {
    origin: 'EUA',
    caliber: 'Míssil Antiaéreo IR',
    summaryPt:
      'Lançador portátil superfície-ar guiado por calor para abater helicópteros e jatos.',
    summaryEn:
      'Man-portable infrared homing surface-to-air missile for countering helicopters and jets.',
  },
  igla: {
    origin: 'Rússia',
    caliber: 'Míssil Antiaéreo IR',
    summaryPt:
      'Sistema antiaéreo portátil russo SA-18 Igla para negar superioridade aérea inimiga.',
    summaryEn:
      'Russian SA-18 Igla man-portable air-defense system to deny enemy air superiority.',
  },
  m320: {
    origin: 'Alemanha / EUA',
    caliber: 'Granada 40mm',
    summaryPt:
      'Lançador de granadas 40mm versátil (HE, fumaça, buckshot ou LVG) usado pela classe Assault.',
    summaryEn:
      'Versatile 40mm grenade launcher (HE, smoke, buckshot, LVG) fielded by Assault.',
  },
  m26mass: {
    origin: 'EUA',
    caliber: 'Calibre 12 (Modular)',
    summaryPt:
      'Espingarda modular acoplável sob o cano ou independente, ideal como arma secundária de curta distância.',
    summaryEn:
      'Modular underbarrel or standalone 12-gauge shotgun system for close-range encounters.',
  },
  mortar: {
    origin: 'EUA',
    caliber: 'Morteiro 60mm',
    summaryPt:
      'Morteiro portátil M224 de tiro indireto para bombardear posições inimigas à distância.',
    summaryEn:
      'Portable M224 60mm indirect-fire mortar for bombarding enemy positions from afar.',
  },
  defib: {
    origin: 'Médico / Assault',
    caliber: 'Choque Elétrico',
    summaryPt:
      'Ferramenta vital para reanimar aliados caídos — e humilhar inimigos distraídos em combate corpo a corpo.',
    summaryEn:
      'Essential tool for reviving fallen teammates — and humiliating unsuspecting enemies up close.',
  },
  repairtool: {
    origin: 'Engenheiro',
    caliber: 'Maçarico Tático',
    summaryPt:
      'Conserta blindados aliados sob fogo e desmancha veículos inimigos (ou soldados) à queima-roupa.',
    summaryEn:
      'Repairs friendly armor under fire and torches enemy vehicles — or infantry — at point-blank range.',
  },
  crossbow: {
    origin: 'Aftermath / Improvisada',
    caliber: 'Virote Tático',
    summaryPt:
      'Besta silenciosa com múltiplos tipos de virote (padrão, explosivo, balanceado e sensor).',
    summaryEn:
      'Silent tactical crossbow supporting standard, explosive, balanced, and scan bolts.',
  },
  eodbot: {
    origin: 'Engenheiro',
    caliber: 'Robô Remoto',
    summaryPt:
      'Robô terrestre controlado remotamente para armar/desarmar M-COMs, reparar tanques e surpreender inimigos.',
    summaryEn:
      'Remotely operated ground robot for arming M-COMs, repairing armor, and ambushing infantry.',
  },
  mav: {
    origin: 'Recon',
    caliber: 'Drone de Reconhecimento',
    summaryPt:
      'Micro veículo aéreo para detectar inimigos, destruir gadgets com pulso EMP e dar visão tática ao time.',
    summaryEn:
      'Micro Air Vehicle for spotting enemies, disabling enemy gadgets with EMP, and guiding the team.',
  },
  knife: {
    origin: 'Combate Corpo a Corpo',
    caliber: 'Lâmina Tática',
    summaryPt:
      'Faca de combate padrão para eliminações silenciosas e coleta de Dog Tags inimigas.',
    summaryEn:
      'Standard combat knife for silent takedowns and collecting enemy Dog Tags.',
  },
  knife_razorblade: {
    origin: 'Premium / Combate',
    caliber: 'Lâmina ACB-90',
    summaryPt:
      'Faca tática ACB-90 com lâmina serrilhada para eliminações silenciosas e coleta de Dog Tags.',
    summaryEn:
      'Serrated ACB-90 tactical knife for silent takedowns and collecting enemy Dog Tags.',
  },

  // ── Vehicles ──────────────────────────────────────────────────────────────
  m1abrams: {
    origin: 'EUA',
    caliber: 'Canhão 120mm L/44 + .50',
    summaryPt:
      'Tanque principal de batalha dos EUA com blindagem composta Chobham e motor de turbina a gás. Espinha dorsal das ofensivas blindadas.',
    summaryEn:
      'US Main Battle Tank featuring Chobham composite armor and a 120mm smoothbore cannon.',
  },
  t90: {
    origin: 'Rússia',
    caliber: 'Canhão 125mm + Metralhadora',
    summaryPt:
      'Tanque principal de batalha russo com perfil baixo, alta mobilidade e canhão de 125mm devastador.',
    summaryEn:
      'Russian Main Battle Tank combining a low silhouette, high agility, and a devastating 125mm gun.',
  },
  lav25: {
    origin: 'EUA',
    caliber: 'Canhão Automático 25mm',
    summaryPt:
      'Veículo de combate de infantaria anfíbio 8×8 com canhão automático de 25mm e transporte de esquadrão.',
    summaryEn:
      'Amphibious 8×8 infantry fighting vehicle armed with a rapid 25mm autocannon and squad transport.',
  },
  bmp2: {
    origin: 'Rússia',
    caliber: 'Canhão Automático 30mm',
    summaryPt:
      'Blindado de infantaria anfíbio russo com canhão de 30mm letal contra infantaria e veículos leves.',
    summaryEn:
      'Russian amphibious IFV with a 30mm autocannon lethal against infantry and light armor.',
  },
  btr90: {
    origin: 'Rússia',
    caliber: 'Canhão Automático 30mm',
    summaryPt:
      'Blindado anfíbio russo sobre rodas 8×8 com alta velocidade em estrada e forte poder de fogo.',
    summaryEn:
      'Fast 8×8 wheeled Russian amphibious IFV combining road speed with heavy 30mm firepower.',
  },
  'aav-7a1': {
    origin: 'EUA',
    caliber: 'Lançador 40mm + .50',
    summaryPt:
      'Blindado anfíbio AMTRAC extremamente resistente que funciona como ponto de respawn móvel para o time.',
    summaryEn:
      'Heavily armored amphibious AMTRAC doubling as a mobile team spawn point.',
  },
  lav_ad: {
    origin: 'EUA',
    caliber: 'Gatling 25mm GAU-12',
    summaryPt:
      'Blindado antiaéreo móvel capaz de triturar helicópteros, jatos e infantaria em segundos.',
    summaryEn:
      'Mobile anti-air vehicle capable of shredding helicopters, jets, and infantry in seconds.',
  },
  '9k22_tunguska_m': {
    origin: 'Rússia',
    caliber: 'Canhões Duplos 30mm',
    summaryPt:
      'Sistema antiaéreo móvel russo sobre esteiras com canhões duplos de 30mm de altíssima cadência.',
    summaryEn:
      'Tracked Russian mobile anti-air system armed with twin high-velocity 30mm autocannons.',
  },
  ah1z: {
    origin: 'EUA',
    caliber: 'Canhão 20mm + Foguetes 70mm',
    summaryPt:
      'Helicóptero de ataque Viper dos Marines com piloto e artilheiro, letal contra blindados e infantaria.',
    summaryEn:
      'USMC AH-1Z Viper attack helicopter with pilot/gunner synergy lethal against armor and infantry.',
  },
  mi28: {
    origin: 'Rússia',
    caliber: 'Canhão 30mm + Foguetes',
    summaryPt:
      'Helicóptero de ataque russo Havoc fortemente blindado com canhão frontal de 30mm.',
    summaryEn:
      'Heavily armored Russian Mi-28 Havoc attack helicopter equipped with a nose-mounted 30mm cannon.',
  },
  ah6_littlebird: {
    origin: 'EUA',
    caliber: 'Miniguns Duplas 7,62mm',
    summaryPt:
      'Helicóptero de reconhecimento ultramano­brável com miniguns gêmeas e espaço para engenheiros reparando em voo.',
    summaryEn:
      'Ultra-agile scout helicopter with twin miniguns and side seats for mid-air engineer repairs.',
  },
  'z-11w': {
    origin: 'China / Rússia',
    caliber: 'Miniguns Duplas 7,62mm',
    summaryPt:
      'Helicóptero leve de reconhecimento ágil para apoio próximo de infantaria e transporte rápido.',
    summaryEn:
      'Agile light scout helicopter for close infantry support and rapid flanking.',
  },
  venom: {
    origin: 'EUA',
    caliber: 'Miniguns Laterais',
    summaryPt:
      'Helicóptero de transporte UH-1Y Venom que serve como ponto de respawn aéreo com duas miniguns laterais.',
    summaryEn:
      'UH-1Y Venom transport helicopter serving as an airborne spawn platform with twin door miniguns.',
  },
  'ka-60': {
    origin: 'Rússia',
    caliber: 'Miniguns Laterais',
    summaryPt:
      'Helicóptero de transporte russo Kasatka com alta mobilidade e poder de supressão lateral.',
    summaryEn:
      'Russian Ka-60 Kasatka transport chopper with high agility and twin door miniguns.',
  },
  f16: {
    origin: 'EUA',
    caliber: 'Canhão Vulcan 20mm + Mísseis',
    summaryPt:
      'Caça de superioridade aérea F/A-18E Super Hornet projetado para dogfights e domínio dos céus.',
    summaryEn:
      'F/A-18E Super Hornet air-superiority fighter built for dogfights and sky dominance.',
  },
  'su-35bm flanker-e': {
    origin: 'Rússia',
    caliber: 'Canhão 30mm + Mísseis',
    summaryPt:
      'Caça russo Su-35BM Flanker-E de altíssima manobrabilidade para combate aéreo.',
    summaryEn:
      'Highly maneuverable Russian Su-35BM Flanker-E air-superiority fighter.',
  },
  a10_thunderbolt: {
    origin: 'EUA',
    caliber: 'Canhão GAU-8 30mm',
    summaryPt:
      'Jato de ataque ao solo "Warthog" construído ao redor do lendário canhão rotativo GAU-8 de 30mm.',
    summaryEn:
      'Ground-attack "Warthog" jet built around the legendary 30mm GAU-8 Avenger rotary cannon.',
  },
  'su-25tm': {
    origin: 'Rússia',
    caliber: 'Canhão 30mm + Foguetes',
    summaryPt:
      'Jato russo de ataque ao solo Frogfoot especializado em destruir tanques e colunas blindadas.',
    summaryEn:
      'Russian Su-25TM Frogfoot close-air-support jet specialized in busting enemy armor.',
  },
  f35b: {
    origin: 'EUA',
    caliber: 'Canhão 25mm + VTOL',
    summaryPt:
      'Caça stealth de decolagem e pouso vertical (VTOL) capaz de pairar para apoio aéreo próximo.',
    summaryEn:
      'Stealth VTOL fighter capable of hovering for close air support.',
  },
  ac130: {
    origin: 'EUA',
    caliber: 'Canhões 25mm / 40mm / 105mm',
    summaryPt:
      'Aeronave artilhada pesada AC-130 que circula o campo de batalha oferecendo fogo massivo de cima.',
    summaryEn:
      'Heavy AC-130 gunship circling the battlefield to rain massive cannon fire from above.',
  },
}

const CATEGORY_FALLBACK: Record<string, WeaponSpec> = {
  'Assault Rifle': {
    origin: 'BF3 Arsenal',
    caliber: '5,56mm / 5,45mm',
    summaryPt: 'Fuzil de assalto versátil da classe Assault para combates em curta e média distância.',
    summaryEn: 'Versatile Assault class rifle suited for close-to-medium range combat.',
  },
  Carbine: {
    origin: 'BF3 Arsenal',
    caliber: '5,56mm / 5,45mm',
    summaryPt: 'Carabina compacta da classe Engineer, combinando mobilidade e poder de fogo.',
    summaryEn: 'Compact Engineer class carbine balancing mobility and firepower.',
  },
  LMG: {
    origin: 'BF3 Arsenal',
    caliber: '5,56mm / 7,62mm',
    summaryPt: 'Metralhadora leve da classe Support feita para fogo sustentado e supressão.',
    summaryEn: 'Support class light machine gun built for sustained fire and suppression.',
  },
  'Sniper Rifle': {
    origin: 'BF3 Arsenal',
    caliber: '7,62mm / .338',
    summaryPt: 'Fuzil de precisão da classe Recon para eliminações cirúrgicas à longa distância.',
    summaryEn: 'Recon class precision rifle built for long-range eliminations.',
  },
  PDW: {
    origin: 'BF3 Arsenal',
    caliber: '9mm / 5,7mm / 4,6mm',
    summaryPt: 'Arma de defesa pessoal compacta de alta cadência para combate aproximado.',
    summaryEn: 'Compact high-RPM personal defense weapon for close-quarters combat.',
  },
  Shotgun: {
    origin: 'BF3 Arsenal',
    caliber: 'Calibre 12',
    summaryPt: 'Espingarda tática com poder de parada avassalador em curtas distâncias.',
    summaryEn: 'Tactical 12-gauge shotgun with devastating close-range stopping power.',
  },
  Sidearm: {
    origin: 'BF3 Arsenal',
    caliber: '9mm / .45 / Magnum',
    summaryPt: 'Arma secundária confiável para finalizações rápidas quando o carregador principal acaba.',
    summaryEn: 'Reliable backup sidearm for quick finishers when your primary runs dry.',
  },
  Vehicle: {
    origin: 'BF3 Veículo Militar',
    caliber: 'Armamento Veicular',
    summaryPt: 'Veículo militar de combate ou transporte tático presente nos campos de batalha do BF3.',
    summaryEn: 'Military combat or tactical transport vehicle deployed across BF3 battlefields.',
  },
  Stationary: {
    origin: 'Defesa Estacionária',
    caliber: 'Armamento Fixo',
    summaryPt: 'Armamento estacionário posicionado para defesa de base e negação de área.',
    summaryEn: 'Emplaced stationary weapon positioned for base defense and area denial.',
  },
  Explosive: {
    origin: 'Explosivo Tático',
    caliber: 'Carga Explosiva',
    summaryPt: 'Armamento explosivo para controle de área, destruição de cobertura e combate antiveículo.',
    summaryEn: 'Explosive ordnance for area denial, cover destruction, and anti-armor combat.',
  },
  Launcher: {
    origin: 'Lançador Pesado',
    caliber: 'Foguete / Míssil',
    summaryPt: 'Lançador antiveículo ou antiaéreo essencial para a classe Engineer.',
    summaryEn: 'Anti-armor or anti-air launcher essential to the Engineer class.',
  },
  Gadget: {
    origin: 'Equipamento Tático',
    caliber: 'Gadget de Classe',
    summaryPt: 'Equipamento especializado de suporte tático no campo de batalha.',
    summaryEn: 'Specialized tactical support equipment on the battlefield.',
  },
  Melee: {
    origin: 'Corpo a Corpo',
    caliber: 'Lâmina Tática',
    summaryPt: 'Eliminação silenciosa corpo a corpo com coleta de Dog Tag.',
    summaryEn: 'Silent close-quarters takedown with Dog Tag collection.',
  },
}

export function getWeaponSpec(
  weaponId: string,
  category: string,
  locale: Locale,
): {
  origin: string
  caliber: string
  rpm?: string
  velocity?: string
  mag?: string
  summary: string
} {
  const key = weaponId.trim().toLowerCase()
  const found = SPECS_BY_ID[key] ?? CATEGORY_FALLBACK[category] ?? {
    origin: 'Battlefield 3',
    caliber: category,
    summaryPt: 'Armamento registrado nas estatísticas oficiais do servidor.',
    summaryEn: 'Weapon recorded in the server combat statistics.',
  }
  return {
    origin: found.origin,
    caliber: found.caliber,
    rpm: found.rpm,
    velocity: found.velocity,
    mag: found.mag,
    summary: locale === 'pt-BR' ? found.summaryPt : found.summaryEn,
  }
}
