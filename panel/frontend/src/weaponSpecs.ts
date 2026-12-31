import type { Locale } from './i18n'

export interface WeaponSpec {
  origin: string
  manufacturer?: string
  caliber: string
  rpm?: string
  velocity?: string
  mag?: string
  crew?: string
  topSpeed?: string
  engine?: string
  weight?: string
  rolePt?: string
  roleEn?: string
  summaryPt: string
  summaryEn: string
}

const SPECS_BY_ID: Record<string, WeaponSpec> = {
  // ── Assault Rifles ────────────────────────────────────────────────────────
  aek971: {
    origin: 'Rússia / URSS',
    manufacturer: 'Kovrov Mechanical Plant (KMZ / ZiD)',
    caliber: '5,45×39mm',
    rpm: '900 RPM',
    velocity: '880 m/s',
    mag: '30 + 1',
    summaryPt:
      'Fuzil de assalto russo com sistema de recuo balanceado (BARS) desenvolvido em Kovrov para o Projeto Abakan. Um contrapeso sincronizado anula o impulso do ferrolho, elevando a estabilidade em fogo automático a 900 RPM.',
    summaryEn:
      'Russian assault rifle featuring a balanced automatic recoil system (BARS) built in Kovrov for Project Abakan, using a counter-mass to stabilize full-auto fire at 900 RPM.',
  },
  m16a4: {
    origin: 'EUA',
    manufacturer: 'Colt Defense / FN Manufacturing',
    caliber: '5,56×45mm NATO',
    rpm: '800 RPM',
    velocity: '948 m/s',
    mag: '30 + 1',
    summaryPt:
      'Quarta geração do fuzil padrão das forças armadas americanas, adotado pelo USMC com trilhos Picatinny removíveis e seletor de rajada de 3 tiros. Reconhecido pela ergonomia, precisão e versatilidade operacional.',
    summaryEn:
      'Fourth-generation US service rifle adopted by the USMC with Picatinny rails and 3-round burst fire, renowned for ergonomics, accuracy, and reliability.',
  },
  m16a3: {
    origin: 'EUA',
    manufacturer: 'Colt Defense / FN Manufacturing',
    caliber: '5,56×45mm NATO',
    rpm: '800 RPM',
    velocity: '948 m/s',
    mag: '30 + 1',
    summaryPt:
      'Variante totalmente automática do M16A2 adotada por unidades navais dos EUA (Seabees e forças de segurança da Marinha), combinando alta cadência e controle estável em fogo sustentado.',
    summaryEn:
      'Full-auto variant of the M16A2 adopted by US Navy units, pairing high rate of fire with controllable sustained fire.',
  },
  ak74m: {
    origin: 'Rússia',
    manufacturer: 'Izhmash (Kalashnikov Concern)',
    caliber: '5,45×39mm',
    rpm: '650 RPM',
    velocity: '900 m/s',
    mag: '30 + 1',
    summaryPt:
      'Fuzil padrão modernizado do Exército Russo desde 1991, com coronha rebatível em polímero e trilho lateral para miras ópticas. Famoso pela robustez extrema e confiabilidade em ambientes hostis.',
    summaryEn:
      'Modernized standard-issue Russian service rifle since 1991 featuring a folding polymer stock, side optic rail, and legendary rugged reliability.',
  },
  an94: {
    origin: 'Rússia',
    manufacturer: 'Izhmash',
    caliber: '5,45×39mm',
    rpm: '600 / 1200 RPM (2-burst)',
    velocity: '900 m/s',
    mag: '30 + 1',
    summaryPt:
      'Vencedor do Projeto Abakan, utiliza mecanismo de cano recuante com polia que dispara rajadas de 2 tiros em altíssima cadência antes do recuo atingir o ombro, aumentando a probabilidade de impacto em alvos protegidos.',
    summaryEn:
      'Winner of Project Abakan, employing a reciprocating barrel and pulley mechanism to fire a hyper-burst of two rounds before recoil reaches the shooter.',
  },
  f2000: {
    origin: 'Bélgica',
    manufacturer: 'FN Herstal',
    caliber: '5,56×45mm NATO',
    rpm: '850 RPM',
    velocity: '900 m/s',
    mag: '30 + 1',
    summaryPt:
      'Fuzil bullpup modular e totalmente ambidestro da FN Herstal com sistema exclusivo de ejeção frontal dos estojos. Empregado por forças especiais e unidades de combate urbano em diversos países.',
    summaryEn:
      'Modular, fully ambidextrous Belgian bullpup by FN Herstal featuring forward brass ejection for compact urban and special-operations combat.',
  },
  famas: {
    origin: 'França',
    manufacturer: 'MAS (Manufacture d’Armes de Saint-Étienne)',
    caliber: '5,56×45mm NATO',
    rpm: '1000 RPM',
    velocity: '925 m/s',
    mag: '25 + 1',
    summaryPt:
      'Fuzil bullpup francês apelidado de "Le Clairon", adotado pelo Exército da França em 1978. Opera por recuo retardado por alavanca e destaca-se pela cadência muito elevada em combate aproximado.',
    summaryEn:
      'French bullpup nicknamed "Le Clairon", adopted in 1978 with lever-delayed blowback operation and an exceptionally high cyclic rate of fire.',
  },
  g3a3: {
    origin: 'Alemanha',
    manufacturer: 'Heckler & Koch',
    caliber: '7,62×51mm NATO',
    rpm: '550 RPM',
    velocity: '800 m/s',
    mag: '20 + 1',
    summaryPt:
      'Fuzil de batalha clássico da Heckler & Koch em calibre 7,62×51mm NATO com ação de recuo retardado por roletes. Empregado por dezenas de exércitos pelo mundo pela potência e alcance efetivo.',
    summaryEn:
      'Classic Heckler & Koch roller-delayed blowback battle rifle chambered in 7.62×51mm NATO, fielded worldwide for its long-range stopping power.',
  },
  kh2002: {
    origin: 'Irã',
    manufacturer: 'Defense Industries Organization (DIO)',
    caliber: '5,56×45mm NATO',
    rpm: '800 RPM (3-burst)',
    velocity: '900 m/s',
    mag: '30 + 1',
    summaryPt:
      'Fuzil bullpup iraniano "Khaybar" derivado do sistema DIO S-5.56, construído em polímero com alça de transporte integrada e foco em precisão em médias distâncias.',
    summaryEn:
      'Iranian "Khaybar" polymer bullpup assault rifle derived from the S-5.56 platform, built for compact handling and mid-range accuracy.',
  },
  l85a2: {
    origin: 'Reino Unido',
    manufacturer: 'Royal Enfield / Heckler & Koch',
    caliber: '5,56×45mm NATO',
    rpm: '650 RPM',
    velocity: '940 m/s',
    mag: '30 + 1',
    summaryPt:
      'Fuzil bullpup padrão das Forças Armadas Britânicas (família SA80), profundamente modernizado pela Heckler & Koch em 2000 para máxima confiabilidade e precisão em disparos sustentados.',
    summaryEn:
      'Standard British Armed Forces bullpup (SA80 family), thoroughly modernized by Heckler & Koch for high reliability and sustained accuracy.',
  },
  m416: {
    origin: 'Alemanha',
    manufacturer: 'Heckler & Koch',
    caliber: '5,56×45mm NATO',
    rpm: '750 RPM',
    velocity: '880 m/s',
    mag: '30 + 1',
    summaryPt:
      'Baseado no HK416, combina a ergonomia da plataforma AR-15 com sistema de pistão a gás de curso curto herdado do G36, oferecendo altíssima confiabilidade sob areia, água e fogo intenso.',
    summaryEn:
      'Based on the HK416, combining AR-15 ergonomics with a G36-derived short-stroke gas piston for superior reliability in harsh conditions.',
  },
  'scar-l': {
    origin: 'Bélgica / EUA',
    manufacturer: 'FN Herstal',
    caliber: '5,56×45mm NATO',
    rpm: '620 RPM',
    velocity: '870 m/s',
    mag: '30 + 1',
    summaryPt:
      'Versão leve (Mk 16) da família FN SCAR desenvolvida para o Comando de Operações Especiais dos EUA (SOCOM), com canos intercambiáveis, coronha rebatível e alta precisão no primeiro disparo.',
    summaryEn:
      'Light (Mk 16) variant of the FN SCAR developed for US SOCOM with quick-change barrels, folding stock, and crisp first-shot accuracy.',
  },
  steyraug: {
    origin: 'Áustria',
    manufacturer: 'Steyr Mannlicher',
    caliber: '5,56×45mm NATO',
    rpm: '700 RPM',
    velocity: '970 m/s',
    mag: '30 + 1',
    summaryPt:
      'Fuzil bullpup austríaco pioneiro em polímero e modularidade (AUG A3), adotado por exércitos como Áustria e Austrália. Seu cano longo em corpo compacto garante altíssima velocidade inicial do projétil.',
    summaryEn:
      'Pioneering Austrian polymer bullpup (AUG A3) adopted by Austria and Australia, pairing a compact frame with a long barrel for very high muzzle velocity.',
  },

  // ── Carbines ──────────────────────────────────────────────────────────────
  m4a1: {
    origin: 'EUA',
    manufacturer: 'Colt Defense / FN Manufacturing',
    caliber: '5,56×45mm NATO',
    rpm: '800 RPM',
    velocity: '880 m/s',
    mag: '30 + 1',
    summaryPt:
      'Carabina padrão das forças armadas e operações especiais dos EUA, derivada do M16 com cano mais curto (14,5") e coronha telescópica para combate urbano e operações embarcadas.',
    summaryEn:
      'Standard US military and special-operations carbine derived from the M16 with a compact 14.5-inch barrel and collapsible stock.',
  },
  m4: {
    origin: 'EUA',
    manufacturer: 'Colt Defense',
    caliber: '5,56×45mm NATO',
    rpm: '800 RPM (3-burst)',
    velocity: '880 m/s',
    mag: '30 + 1',
    summaryPt:
      'Versão original da carabina M4 com seletor de rajada controlada de 3 tiros, desenvolvida para equilibrar cadência, economia de munição e precisão em médias distâncias.',
    summaryEn:
      'Original 3-round burst variant of the M4 carbine developed to balance cyclic fire rate, ammo conservation, and mid-range accuracy.',
  },
  a91: {
    origin: 'Rússia',
    manufacturer: 'KBP Instrument Design Bureau',
    caliber: '5,56×45mm NATO / 5,45×39mm',
    rpm: '800 RPM',
    velocity: '880 m/s',
    mag: '30 + 1',
    summaryPt:
      'Carabina bullpup russa compacta desenvolvida em Tula nos anos 1990 com ejeção frontal e lança-granadas de 40mm integrado sob o cano, projetada para forças especiais e combate aproximado.',
    summaryEn:
      'Compact Russian bullpup carbine developed by KBP Tula in the 1990s with forward ejection and an integral 40mm grenade launcher for special forces.',
  },
  acr: {
    origin: 'EUA',
    manufacturer: 'Magpul / Bushmaster / Remington',
    caliber: '6,5mm Grendel / 5,56×45mm',
    rpm: '850 RPM',
    velocity: '850 m/s',
    mag: '26 + 1',
    summaryPt:
      'Adaptive Combat Rifle (originalmente Magpul Masada), fuzil modular com troca rápida de calibre e cano sem ferramentas, ergonomia ambidestra e recuo vertical muito controlado.',
    summaryEn:
      'Adaptive Combat Rifle (originally Magpul Masada) featuring tool-free barrel/caliber swaps, ambidextrous controls, and low vertical recoil.',
  },
  aks74u: {
    origin: 'URSS / Rússia',
    manufacturer: 'Tula Arms Plant (TOZ)',
    caliber: '5,45×39mm',
    rpm: '650 RPM',
    velocity: '735 m/s',
    mag: '30 + 1',
    summaryPt:
      'Versão ultracurta do AK-74 desenvolvida nos anos 1970 para tripulações de blindados, pilotos, forças especiais e tropas aerotransportadas soviéticas.',
    summaryEn:
      'Shortened AK-74 developed in the 1970s for armored vehicle crews, aircrews, special forces, and Soviet airborne troops.',
  },
  g36c: {
    origin: 'Alemanha',
    manufacturer: 'Heckler & Koch',
    caliber: '5,56×45mm NATO',
    rpm: '750 RPM',
    velocity: '850 m/s',
    mag: '30 + 1',
    summaryPt:
      'Variante ultracompacta ("Compact") da família G36 em polímero reforçado com fibra de carbono, amplamente adotada por unidades antiterrorismo e forças policiais táticas.',
    summaryEn:
      'Ultra-compact ("Compact") variant of the polymer G36 family widely adopted by counter-terrorism and tactical law-enforcement units.',
  },
  hk53: {
    origin: 'Alemanha',
    manufacturer: 'Heckler & Koch',
    caliber: '5,56×45mm NATO',
    rpm: '750 RPM',
    velocity: '750 m/s',
    mag: '30 + 1',
    summaryPt:
      'Carabina compacta da família HK33/MP5 em calibre 5,56mm com recuo retardado por roletes, unindo o porte reduzido de uma submetralhadora à balística de fuzil.',
    summaryEn:
      'Compact roller-delayed 5.56mm carbine bridging the size of an MP5 submachine gun with rifle-caliber ballistics.',
  },
  mtar21: {
    origin: 'Israel',
    manufacturer: 'Israel Weapon Industries (IWI)',
    caliber: '5,56×45mm NATO',
    rpm: '900 RPM',
    velocity: '870 m/s',
    mag: '30 + 1',
    summaryPt:
      'Micro-Tavor (X95) bullpup das Forças de Defesa de Israel, desenvolvido especificamente para forças especiais e combate em ambientes confinados graças ao comprimento reduzido e alta cadência.',
    summaryEn:
      'Israeli Micro-Tavor (X95) bullpup fielded by the IDF for special forces and close-quarters combat with a compact footprint and 900 RPM fire rate.',
  },
  qa95: {
    origin: 'China',
    manufacturer: 'Norinco (Arsenal 296)',
    caliber: '5,8×42mm',
    rpm: '650 RPM',
    velocity: '790 m/s',
    mag: '30 + 1',
    summaryPt:
      'Versão carabina encurtada (QBZ-95B) do fuzil padrão bullpup do Exército de Libertação Popular da China, projetada para tripulações de blindados, marinha e operações especiais.',
    summaryEn:
      'Shortened carbine variant (QBZ-95B) of China’s PLA standard-issue bullpup rifle, issued to vehicle crews, naval personnel, and special forces.',
  },
  'scar-h': {
    origin: 'Bélgica / EUA',
    manufacturer: 'FN Herstal',
    caliber: '7,62×51mm NATO',
    rpm: '600 RPM',
    velocity: '714 m/s',
    mag: '20 + 1',
    summaryPt:
      'Versão pesada (Mk 17) da família FN SCAR em calibre 7,62×51mm NATO, adotada pelo US SOCOM pela combinação de alto poder de penetração, precisão e confiabilidade.',
    summaryEn:
      'Heavy (Mk 17) 7.62×51mm NATO variant of the FN SCAR adopted by US SOCOM for superior penetration, accuracy, and reliability.',
  },
  sg553lb: {
    origin: 'Suíça',
    manufacturer: 'Swiss Arms (SIG Sauer)',
    caliber: '5,56×45mm NATO',
    rpm: '700 RPM',
    velocity: '850 m/s',
    mag: '30 + 1',
    summaryPt:
      'Carabina suíça de alta precisão evoluída do SG 552 Commando com pistão a gás de curso longo, amplamente utilizada por forças especiais europeias.',
    summaryEn:
      'Swiss long-stroke gas-piston carbine evolved from the SG 552 Commando, favored by European special operations forces.',
  },

  // ── LMGs ──────────────────────────────────────────────────────────────────
  m249: {
    origin: 'Bélgica / EUA',
    manufacturer: 'FN Herstal / FN Manufacturing',
    caliber: '5,56×45mm NATO',
    rpm: '800 RPM',
    velocity: '915 m/s',
    mag: '100 / 200',
    summaryPt:
      'Metralhadora leve SAW (Squad Automatic Weapon) adotada pelo Exército e Marines dos EUA em 1984, baseada na FN Minimi belga. Aceita tanto fitas de munição quanto carregadores STANAG para apoio de fogo contínuo de esquadrão.',
    summaryEn:
      'US Squad Automatic Weapon adopted in 1984 based on the Belgian FN Minimi, feeding from either disintegrating belts or STANAG magazines for sustained squad fire support.',
  },
  type88: {
    origin: 'China',
    manufacturer: 'Norinco (China North Industries)',
    caliber: '5,8×42mm',
    rpm: '650 RPM',
    velocity: '895 m/s',
    mag: '100 / 200',
    summaryPt:
      'Metralhadora leve chinesa QJY-88 (Type 88) alimentada por fita, desenvolvida nos anos 1980 para substituir as antigas Type 67 no Exército de Libertação Popular da China, usando a munição padrão chinesa 5,8×42mm.',
    summaryEn:
      'Belt-fed Chinese QJY-88 (Type 88) general-purpose light machine gun developed by Norinco to standardize PLA squad support around the 5.8×42mm cartridge.',
  },
  pecheneg: {
    origin: 'Rússia',
    manufacturer: 'TsNIITochMash / ZiD (Degtyarev Plant)',
    caliber: '7,62×54mmR',
    rpm: '600 RPM',
    velocity: '825 m/s',
    mag: '100 / 200',
    summaryPt:
      'Metralhadora média russa PKP Pecheneg (6P41), evolução do lendário PKM com cano fixo de refrigeração a ar forçado que dispensa troca de cano sob fogo sustentado. Empregada pelo Exército Russo e forças Spetsnaz.',
    summaryEn:
      'Russian PKP Pecheneg (6P41) general-purpose machine gun evolving the PKM with a forced-air-cooled barrel capable of sustained fire without barrel swaps.',
  },
  m240: {
    origin: 'Bélgica / EUA',
    manufacturer: 'FN Herstal / FN Manufacturing',
    caliber: '7,62×51mm NATO',
    rpm: '650 RPM',
    velocity: '853 m/s',
    mag: '100 / 200',
    summaryPt:
      'Versão norte-americana da metralhadora média belga FN MAG (M240B), adotada pelo Exército e Marines dos EUA desde os anos 1970 pela confiabilidade extrema sob areia, lama e fogo prolongado em 7,62mm.',
    summaryEn:
      'US military designation for the Belgian FN MAG medium machine gun (M240B), prized since the 1970s for unmatched reliability in harsh environments.',
  },
  m60: {
    origin: 'EUA',
    manufacturer: 'Saco Defense / U.S. Ordnance',
    caliber: '7,62×51mm NATO',
    rpm: '580 RPM',
    velocity: '853 m/s',
    mag: '100 / 200',
    summaryPt:
      'Versão modernizada (M60E4 / Mk 43) da icônica metralhadora média americana adotada em 1957 e apelidada de "The Pig". Mais leve e com trilhos modernos, foi utilizada por unidades de operações especiais como os Navy SEALs.',
    summaryEn:
      'Modernized M60E4 (Mk 43) variant of the iconic 1957 US medium machine gun nicknamed "The Pig", updated with lighter ergonomics for special operations.',
  },
  m27iar: {
    origin: 'Alemanha / EUA',
    manufacturer: 'Heckler & Koch',
    caliber: '5,56×45mm NATO',
    rpm: '750 RPM',
    velocity: '880 m/s',
    mag: '45 + 1',
    summaryPt:
      'Infantry Automatic Rifle desenvolvido pela Heckler & Koch a partir do HK416 com cano pesado flutuante. Adotado pelo Corpo de Fuzileiros Navais dos EUA em 2010 para substituir parcialmente a M249 com maior mobilidade e precisão.',
    summaryEn:
      'HK416-derived Infantry Automatic Rifle with a heavy free-floating barrel adopted by the USMC in 2010 to combine automatic-rifle fire support with carbine mobility.',
  },
  'rpk-74m': {
    origin: 'Rússia',
    manufacturer: 'Molot-Oruzhie (Vyatskiye Polyany)',
    caliber: '5,45×39mm',
    rpm: '600 RPM',
    velocity: '960 m/s',
    mag: '45 + 1',
    summaryPt:
      'Metralhadora leve de esquadrão russa derivada do AK-74M com receptor reforçado, cano longo e pesado, bipé integrado e coronha rebatível em polímero, compartilhando carregadores com os fuzis de assalto do esquadrão.',
    summaryEn:
      'Russian squad automatic weapon derived from the AK-74M with a reinforced receiver, heavy long barrel, integrated bipod, and folding polymer stock.',
  },
  l86: {
    origin: 'Reino Unido',
    manufacturer: 'Royal Enfield / Heckler & Koch',
    caliber: '5,56×45mm NATO',
    rpm: '750 RPM',
    velocity: '970 m/s',
    mag: '45 + 1',
    summaryPt:
      'Versão de apoio leve (Light Support Weapon) da família britânica SA80 com cano estendido de 646 mm e bipé integrado. Devido à altíssima precisão, passou a ser empregada também como arma de atirador designado pelo Exército Britânico.',
    summaryEn:
      'Light Support Weapon variant of the British SA80 family with an extended 646 mm barrel and bipod, frequently employed for precision squad support.',
  },
  lsat: {
    origin: 'EUA',
    manufacturer: 'AAI Corporation / Textron Systems',
    caliber: '5,56mm Cased Telescoped',
    rpm: '650 RPM',
    velocity: '900 m/s',
    mag: '100 / 200',
    summaryPt:
      'Metralhadora leve experimental do programa Lightweight Small Arms Technologies do Exército dos EUA, projetada para munição telescopada em polímero que reduz em cerca de 40% o peso da arma e da munição.',
    summaryEn:
      'Experimental US Army Lightweight Small Arms Technologies machine gun firing polymer cased-telescoped ammunition to cut system weight by ~40%.',
  },
  mg36: {
    origin: 'Alemanha',
    manufacturer: 'Heckler & Koch',
    caliber: '5,56×45mm NATO',
    rpm: '750 RPM',
    velocity: '920 m/s',
    mag: '50 + 1',
    summaryPt:
      'Variante de apoio leve da família alemã HK G36 equipada com cano pesado reforçado para resistência ao calor, bipé e carregador de alta capacidade para fogo automático sustentado.',
    summaryEn:
      'Light support variant of the German HK G36 featuring a heavy heat-resistant barrel, bipod, and high-capacity magazines for sustained automatic fire.',
  },
  'qbb-95': {
    origin: 'China',
    manufacturer: 'Norinco (Arsenal 296)',
    caliber: '5,8×42mm',
    rpm: '650 RPM',
    velocity: '970 m/s',
    mag: '75 + 1',
    summaryPt:
      'Metralhadora leve bullpup da família chinesa Type 95 com cano mais longo e pesado, bipé e carregador tipo tambor de 75 cartuchos, servindo como arma automática de esquadrão do Exército de Libertação Popular.',
    summaryEn:
      'Bullpup squad automatic weapon of China’s Type 95 family featuring a heavy barrel, bipod, and 75-round drum magazine for PLA infantry squads.',
  },

  // ── Sniper Rifles ─────────────────────────────────────────────────────────
  m98b: {
    origin: 'EUA',
    manufacturer: 'Barrett Firearms Manufacturing',
    caliber: '.338 Lapua Magnum',
    rpm: '41 RPM (Ferrolho)',
    velocity: '945 m/s',
    mag: '5 + 1',
    summaryPt:
      'Fuzil de precisão de ferrolho Barrett em calibre .338 Lapua Magnum, projetado para engajamentos antipessoal e antimaterial de altíssima precisão acima de 1.500 metros.',
    summaryEn:
      'Barrett bolt-action precision rifle chambered in .338 Lapua Magnum, engineered for extreme long-range accuracy beyond 1,500 meters.',
  },
  m40a5: {
    origin: 'EUA',
    manufacturer: 'USMC Precision Weapons Section / Remington',
    caliber: '7,62×51mm NATO',
    rpm: '55 RPM (Ferrolho)',
    velocity: '777 m/s',
    mag: '10 + 1',
    summaryPt:
      'Fuzil de precisão de ferrolho montado artesanalmente pelos armeiros do Corpo de Fuzileiros Navais dos EUA sobre ação Remington 700, com coronha McMillan e carregador destacável.',
    summaryEn:
      'Hand-built USMC bolt-action sniper rifle on a Remington 700 action with a McMillan stock and detachable box magazine.',
  },
  l96: {
    origin: 'Reino Unido',
    manufacturer: 'Accuracy International',
    caliber: '7,62×51mm NATO',
    rpm: '48 RPM (Ferrolho)',
    velocity: '850 m/s',
    mag: '10 + 1',
    summaryPt:
      'Fuzil de precisão britânico L96A1 (família Arctic Warfare), adotado pelo Exército Britânico nos anos 1980 e reconhecido mundialmente pela precisão extrema em climas rigorosos.',
    summaryEn:
      'British Accuracy International L96A1 (Arctic Warfare family) adopted in the 1980s, renowned worldwide for extreme precision in harsh climates.',
  },
  sv98: {
    origin: 'Rússia',
    manufacturer: 'Izhmash',
    caliber: '7,62×54mmR',
    rpm: '48 RPM (Ferrolho)',
    velocity: '820 m/s',
    mag: '10 + 1',
    summaryPt:
      'Fuzil de precisão russo de ferrolho desenvolvido em Izhevsk sobre a base de rifles esportivos de competição, adotado por forças armadas e unidades antiterrorismo russas.',
    summaryEn:
      'Russian bolt-action sniper rifle derived from competition target rifles, fielded by Russian military and counter-terrorism units.',
  },
  jng90: {
    origin: 'Turquia',
    manufacturer: 'MKEK (Makina ve Kimya Endüstrisi Kurumu)',
    caliber: '7,62×51mm NATO',
    rpm: '48 RPM (Ferrolho)',
    velocity: '860 m/s',
    mag: '10 + 1',
    summaryPt:
      'Fuzil de precisão turco Bora-12 desenvolvido pela MKEK para as Forças Armadas da Turquia, destacando-se pela precisão sub-MOA e coronha totalmente ajustável.',
    summaryEn:
      'Turkish Bora-12 bolt-action sniper rifle developed by MKEK for the Turkish Armed Forces, noted for sub-MOA accuracy and an adjustable chassis.',
  },
  sks: {
    origin: 'URSS',
    manufacturer: 'Tula Arms Plant / Izhevsk',
    caliber: '7,62×39mm',
    rpm: '333 RPM (Semi-auto)',
    velocity: '735 m/s',
    mag: '20 + 1',
    summaryPt:
      'Carabina semiautomática soviética projetada por Sergei Simonov em 1945. Amplamente distribuída pelo bloco oriental e valorizada pela simplicidade mecânica e disparos rápidos.',
    summaryEn:
      'Soviet semi-automatic carbine designed by Sergei Simonov in 1945, prized globally for mechanical simplicity and rapid follow-up shots.',
  },
  m417: {
    origin: 'Alemanha',
    manufacturer: 'Heckler & Koch',
    caliber: '7,62×51mm NATO',
    rpm: '260 RPM (Semi-auto)',
    velocity: '780 m/s',
    mag: '20 + 1',
    summaryPt:
      'Fuzil de batalha e atirador designado (HK417) desenvolvido pela Heckler & Koch em calibre 7,62×51mm NATO com pistão a gás de curso curto, adotado por forças especiais da Alemanha, França, Noruega e EUA.',
    summaryEn:
      'Heckler & Koch HK417 7.62×51mm NATO battle and designated marksman rifle using a short-stroke gas piston, fielded by NATO special forces.',
  },
  mk11: {
    origin: 'EUA',
    manufacturer: "Knight's Armament Company (KAC)",
    caliber: '7,62×51mm NATO',
    rpm: '260 RPM (Semi-auto)',
    velocity: '800 m/s',
    mag: '10 + 1',
    summaryPt:
      'Fuzil semiautomático de precisão Mk 11 Mod 0 da Marinha dos EUA e Navy SEALs, baseado na plataforma SR-25 de Eugene Stoner com cano flutuante Obermeyer e trilho integrado para supressor.',
    summaryEn:
      'US Navy / SEALs Mk 11 Mod 0 semi-auto sniper rifle based on Eugene Stoner’s SR-25 platform with a free-floating barrel and quick-detach suppressor mount.',
  },
  m39ebr: {
    origin: 'EUA',
    manufacturer: 'Sage International / USMC',
    caliber: '7,62×51mm NATO',
    rpm: '260 RPM (Semi-auto)',
    velocity: '853 m/s',
    mag: '10 + 1',
    summaryPt:
      'M39 Enhanced Marksman Rifle adotado pelo Corpo de Fuzileiros Navais dos EUA em 2008, modernizando o clássico fuzil M14 em chassi tático de alumínio Sage com coronha telescópica e trilhos Picatinny.',
    summaryEn:
      'USMC M39 Enhanced Marksman Rifle modernizing the classic M14 action inside a Sage aluminum tactical chassis with collapsible stock and rails.',
  },
  svd: {
    origin: 'URSS / Rússia',
    manufacturer: 'Izhmash (Kalashnikov Concern)',
    caliber: '7,62×54mmR',
    rpm: '260 RPM (Semi-auto)',
    velocity: '830 m/s',
    mag: '10 + 1',
    summaryPt:
      'Snaiperskaya Vintovka Dragunova, projetado por Evgeny Dragunov em 1958–1963 como o primeiro fuzil semiautomático dedicado a atiradores designados de esquadrão, em serviço em mais de 30 países.',
    summaryEn:
      'Dragunov sniper rifle designed by Evgeny Dragunov (1958–1963) as the pioneer semi-automatic squad designated marksman rifle, fielded by over 30 nations.',
  },
  'qbu-88': {
    origin: 'China',
    manufacturer: 'Norinco',
    caliber: '5,8×42mm',
    rpm: '260 RPM (Semi-auto)',
    velocity: '895 m/s',
    mag: '10 + 1',
    summaryPt:
      'Fuzil semiautomático bullpup de atirador designado (Type 88 / KBU-88) adotado pelo Exército de Libertação Popular da China em 1997 para disparos de precisão até 800 metros com munição pesada 5,8mm.',
    summaryEn:
      'Chinese bullpup designated marksman rifle (Type 88) adopted by the PLA in 1997 for squad-level precision fire out to 800 meters.',
  },

  // ── PDWs ──────────────────────────────────────────────────────────────────
  asval: {
    origin: 'URSS / Rússia',
    manufacturer: 'TsNIITochMash (Tula)',
    caliber: '9×39mm Subsônico',
    rpm: '900 RPM',
    velocity: '295 m/s',
    mag: '20 / 30',
    summaryPt:
      'Avtomat Spetsialny Val, fuzil de assalto russo com supressor integral desenvolvido no fim dos anos 1980 para forças Spetsnaz e FSB. Dispara munição subsônica perfurante 9×39mm com baixíssima assinatura sonora.',
    summaryEn:
      'Integrally suppressed Russian Spetsnaz and FSB assault rifle developed in the late 1980s, firing subsonic armor-piercing 9×39mm rounds with minimal acoustic signature.',
  },
  p90: {
    origin: 'Bélgica',
    manufacturer: 'FN Herstal',
    caliber: '5,7×28mm',
    rpm: '900 RPM',
    velocity: '715 m/s',
    mag: '50 + 1',
    summaryPt:
      'Arma de defesa pessoal (PDW) bullpup projetada pela FN Herstal em 1990 para perfurar coletes balísticos a curta distância. Destaca-se pelo carregador horizontal superior de 50 cartuchos e ergonomia totalmente ambidestra.',
    summaryEn:
      'Compact bullpup personal defense weapon designed by FN Herstal in 1990 with a top-mounted 50-round magazine and armor-piercing 5.7×28mm rounds.',
  },
  mp7: {
    origin: 'Alemanha',
    manufacturer: 'Heckler & Koch',
    caliber: '4,6×30mm',
    rpm: '950 RPM',
    velocity: '735 m/s',
    mag: '20 / 40',
    summaryPt:
      'PDW alemã ultracompacta da Heckler & Koch desenvolvida para perfurar coletes balísticos leves a curta e média distância, amplamente usada por forças especiais da OTAN.',
    summaryEn:
      'Ultra-compact German H&K personal defense weapon engineered to defeat soft body armor at close-to-medium range, widely fielded by NATO special forces.',
  },
  ump45: {
    origin: 'Alemanha',
    manufacturer: 'Heckler & Koch',
    caliber: '.45 ACP',
    rpm: '600 RPM',
    velocity: '285 m/s',
    mag: '25 + 1',
    summaryPt:
      'Universal Maschinenpistole desenvolvida pela Heckler & Koch nos anos 1990 como alternativa mais leve e econômica em polímero à MP5. A versão em .45 ACP entrega forte poder de parada para forças policiais e táticas dos EUA e Europa.',
    summaryEn:
      'Polymer-bodied submachine gun developed by Heckler & Koch in the 1990s as a lighter, cost-effective successor to the MP5, chambered in heavy .45 ACP for tactical units.',
  },
  'pdw-r': {
    origin: 'EUA',
    manufacturer: 'Magpul Industries',
    caliber: '5,56×45mm NATO',
    rpm: '750 RPM',
    velocity: '750 m/s',
    mag: '20 / 30',
    summaryPt:
      'Protótipo norte-americano de defesa pessoal bullpup apresentado pela Magpul em 2006 para oferecer a potência do calibre 5,56×45mm NATO em um chassi ultracompacto compatível com carregadores STANAG.',
    summaryEn:
      'Magpul bullpup personal defense weapon prototype unveiled in 2006 to pack 5.56×45mm NATO ballistics and STANAG magazine compatibility into an SMG-sized frame.',
  },
  'pp-19': {
    origin: 'Rússia',
    manufacturer: 'Izhmash',
    caliber: '9×18mm Makarov',
    rpm: '900 RPM',
    velocity: '320 m/s',
    mag: '55 + 1',
    summaryPt:
      'Submetralhadora russa PP-19 Bizon projetada em 1993 pelos filhos de Mikhail Kalashnikov e Evgeny Dragunov para forças antiterrorismo do Ministério do Interior (MVD), famosa pelo carregador helicoidal sob o cano.',
    summaryEn:
      'Russian PP-19 Bizon SMG designed in 1993 for MVD counter-terrorist units, distinguished by its high-capacity under-barrel helical magazine.',
  },
  pp2000: {
    origin: 'Rússia',
    manufacturer: 'KBP Instrument Design Bureau',
    caliber: '9×19mm Parabellum',
    rpm: '650 RPM',
    velocity: '380 m/s',
    mag: '20 / 40',
    summaryPt:
      'Submetralhadora ultracompacta russa em polímero desenvolvida em Tula para equipes de segurança, tripulações de aeronaves e forças policiais, podendo usar um carregador reserva encaixado atrás como coronha.',
    summaryEn:
      'Ultra-compact Russian polymer PDW developed by KBP Tula for security teams and aircrews, capable of slotting a spare magazine into the rear as a shoulder stock.',
  },
  mp5k: {
    origin: 'Alemanha',
    manufacturer: 'Heckler & Koch',
    caliber: '9×19mm Parabellum',
    rpm: '900 RPM',
    velocity: '375 m/s',
    mag: '20 / 30',
    summaryPt:
      'Versão ultracurta ("Kurz") da lendária submetralhadora MP5 criada em 1976 para proteção de autoridades e operações clandestinas, com punho vertical dianteiro e ação de recuo retardado por roletes.',
    summaryEn:
      'Shortened ("Kurz") variant of the iconic roller-delayed MP5 introduced in 1976 with a vertical foregrip for VIP protection and close-quarters operations.',
  },

  // ── Shotguns ──────────────────────────────────────────────────────────────
  '870': {
    origin: 'EUA',
    manufacturer: 'Remington Arms',
    caliber: 'Calibre 12',
    rpm: 'Pump-action',
    mag: '7 + 1',
    summaryPt:
      'Remington 870 MCS (Modular Combat Shotgun), versão militar modular da espingarda pump-action mais produzida da história (desde 1950), amplamente usada por forças armadas e polícias para arrombamento e combate aproximado.',
    summaryEn:
      'Military modular variant (870 MCS) of the world’s most widely produced pump-action shotgun since 1950, trusted by military and law-enforcement agencies for breaching and CQB.',
  },
  spas12: {
    origin: 'Itália',
    manufacturer: 'Luigi Franchi S.p.A.',
    caliber: 'Calibre 12',
    rpm: 'Pump-action / Semi-auto',
    mag: '7 + 1',
    summaryPt:
      'Espingarda de combate italiana (Special Purpose Automatic Shotgun) fabricada entre 1979 e 2000 com modo duplo selecionável (semiautomático para cartuchos padrão e pump-action para munições menos letais).',
    summaryEn:
      'Italian dual-mode combat shotgun (1979–2000) switchable between semi-automatic cycling and pump-action operation for low-pressure specialty rounds.',
  },
  'dao-12': {
    origin: 'África do Sul',
    manufacturer: 'Armsel / Sentinel Arms',
    caliber: 'Calibre 12',
    rpm: '200 RPM',
    mag: '8 / 12',
    summaryPt:
      'Espingarda sul-africana Armsel Striker ("Protecta" / DAO-12) projetada nos anos 1980 com tambor giratório de 12 cartuchos para controle de distúrbios e combate em ambientes urbanos fechados.',
    summaryEn:
      'South African Armsel Striker revolving-cylinder 12-gauge combat shotgun developed in the 1980s for riot control and close-quarters urban engagements.',
  },
  m1014: {
    origin: 'Itália',
    manufacturer: 'Benelli Armi S.p.A.',
    caliber: 'Calibre 12',
    rpm: '210 RPM',
    mag: '4 / 7',
    summaryPt:
      'Espingarda semiautomática italiana Benelli M4 Super 90 adotada pelo Corpo de Fuzileiros Navais dos EUA em 1999 (M1014 Joint Service Combat Shotgun) com sistema a gás autorregulável ARGO de altíssima confiabilidade.',
    summaryEn:
      'Italian Benelli M4 Super 90 adopted by the USMC in 1999 as the M1014, featuring the self-regulating ARGO dual-piston gas system.',
  },
  saiga20k: {
    origin: 'Rússia',
    manufacturer: 'Izhmash (Kalashnikov Concern)',
    caliber: 'Calibre 12',
    rpm: '220 RPM',
    mag: '6 / 8',
    summaryPt:
      'Espingarda semiautomática russa Saiga-12K desenvolvida nos anos 1990 sobre o mecanismo de pistão a gás de curso longo do fuzil AK, com carregador destacável e coronha rebatível para forças de segurança.',
    summaryEn:
      'Russian Saiga-12K semi-automatic 12-gauge shotgun built on the Kalashnikov long-stroke gas piston action with detachable box magazines and a folding stock.',
  },
  'usas-12': {
    origin: 'Coreia do Sul',
    manufacturer: 'Daewoo Precision Industries',
    caliber: 'Calibre 12',
    rpm: '220 RPM (Auto)',
    mag: '6 / 10',
    summaryPt:
      'Espingarda de combate totalmente automática desenvolvida na Coreia do Sul nos anos 1980, operada a gás e alimentada por carregador reto ou tambor para alto volume de fogo em ambientes fechados.',
    summaryEn:
      'Gas-operated full-auto combat shotgun developed by Daewoo Precision Industries in South Korea for heavy close-quarters firepower.',
  },
  jackhammer: {
    origin: 'EUA',
    manufacturer: 'Pancor Corporation',
    caliber: 'Calibre 12',
    rpm: '220 RPM (Auto)',
    mag: '8 / 12',
    summaryPt:
      'Protótipo norte-americano de espingarda automática bullpup projetado por John Anderson em 1984 com tambor rotativo removível ("Ammo Cassette") de 10 cartuchos — apenas três protótipos reais foram construídos.',
    summaryEn:
      'Experimental US bullpup automatic shotgun designed by John Anderson in 1984 using a detachable rotating drum cassette — only three working prototypes were ever built.',
  },

  // ── Sidearms ──────────────────────────────────────────────────────────────
  taurus44: {
    origin: 'Brasil',
    manufacturer: 'Forjas Taurus S.A.',
    caliber: '.44 Magnum',
    rpm: '150 RPM',
    mag: '6',
    summaryPt:
      'Revólver brasileiro Taurus Modelo 44 em aço inoxidável de dupla ação e tambor de 6 câmaras, disparando o poderoso calibre .44 Magnum com altíssimo poder de parada.',
    summaryEn:
      'Brazilian-made Taurus Model 44 double-action stainless-steel revolver chambered in .44 Magnum with heavy stopping power.',
  },
  m1911: {
    origin: 'EUA',
    manufacturer: 'Colt Manufacturing Company',
    caliber: '.45 ACP',
    rpm: '310 RPM',
    mag: '8 + 1',
    summaryPt:
      'Projetada por John Moses Browning e adotada pelo Exército dos EUA em 1911, serviu em todas as grandes guerras do século XX e segue em uso em variantes modernizadas por unidades de operações especiais.',
    summaryEn:
      'Designed by John Moses Browning and adopted by the US Army in 1911, serving through over a century of military history and still fielded in modernized special-operations variants.',
  },
  m9: {
    origin: 'Itália / EUA',
    manufacturer: 'Beretta',
    caliber: '9×19mm Parabellum',
    rpm: '400 RPM',
    mag: '15 + 1',
    summaryPt:
      'Designação militar da italiana Beretta 92FS, adotada como pistola padrão das Forças Armadas dos EUA em 1985 para substituir a M1911, destacando-se pelo ferrolho aberto e carregador bifilar de 15 tiros.',
    summaryEn:
      'US military designation for the Italian Beretta 92FS, adopted in 1985 to replace the M1911 with an open-slide design and 15-round double-stack magazine.',
  },
  mp443: {
    origin: 'Rússia',
    manufacturer: 'Izhevsk Mechanical Plant (Baikal)',
    caliber: '9×19mm Parabellum',
    rpm: '400 RPM',
    mag: '17 + 1',
    summaryPt:
      'Pistola semiautomática russa MP-443 Grach (Pistolet Yarygina), adotada pelas Forças Armadas da Rússia em 2003 para substituir a antiga Makarov PM, com carregador de 17 cartuchos e compatibilidade com munição perfurante 7N21.',
    summaryEn:
      'Russian MP-443 Grach (Yarygin Pistol) adopted in 2003 to replace the Makarov PM, featuring a 17-round magazine and high-pressure 7N21 armor-piercing capability.',
  },
  glock17: {
    origin: 'Áustria',
    manufacturer: 'Glock Ges.m.b.H.',
    caliber: '9×19mm Parabellum',
    rpm: '400 RPM',
    mag: '17 + 1',
    summaryPt:
      'Pistola austríaca de armação em polímero adotada por forças militares e policiais em todo o mundo (variante G17C com compensador integrado no cano para reduzir a elevação no disparo).',
    summaryEn:
      'Austrian polymer-framed service pistol adopted worldwide; the compensated G17C variant vents gas upward to reduce muzzle rise.',
  },
  glock18: {
    origin: 'Áustria',
    manufacturer: 'Glock Ges.m.b.H.',
    caliber: '9×19mm Parabellum',
    rpm: '900 RPM (Auto)',
    mag: '17 + 1',
    summaryPt:
      'Variante de fogo seletivo da Glock 17 desenvolvida em 1986 a pedido da unidade antiterrorismo austríaca EKO Cobra, capaz de disparar em modo totalmente automático com seletor lateral no ferrolho.',
    summaryEn:
      'Select-fire variant of the Glock 17 developed in 1986 for Austria’s EKO Cobra counter-terrorist unit, featuring a slide-mounted full-auto selector.',
  },
  m93r: {
    origin: 'Itália',
    manufacturer: 'Beretta',
    caliber: '9×19mm Parabellum',
    rpm: '900 RPM (3-burst)',
    velocity: '380 m/s',
    mag: '20 + 1',
    summaryPt:
      'Pistola-metralhadora italiana Beretta 93R ("Raffica") desenvolvida nos anos 1970 para unidades antiterrorismo italianas (NOCS e GIS), equipada com empunhadura frontal dobrável e seletor de rajada de 3 tiros.',
    summaryEn:
      'Italian Beretta 93R ("Raffica") machine pistol built in the 1970s for Italian counter-terror units with a folding foregrip and 3-round burst selector.',
  },
  mp412rex: {
    origin: 'Rússia',
    manufacturer: 'Izhevsk Mechanical Plant (IZHMEKH)',
    caliber: '.357 Magnum',
    rpm: '180 RPM',
    mag: '6',
    summaryPt:
      'Revólver russo MP-412 REX (Revolver for Export) com armação inferior em polímero e sistema de abertura basculante (top-break) com ejetor automático, projetado nos anos 1990 para o mercado de exportação.',
    summaryEn:
      'Russian top-break .357 Magnum revolver with a polymer lower frame and automatic casing ejector designed by IZHMEKH in the 1990s.',
  },

  // ── Explosives, Launchers, Gadgets & Melee ────────────────────────────────
  m67: {
    origin: 'EUA',
    manufacturer: 'Day & Zimmermann / US Army',
    caliber: 'Granada de Fragmentação (Comp B)',
    summaryPt:
      'Granada de mão de fragmentação esférica padrão das Forças Armadas dos EUA e Canadá desde 1968, contendo 180 g de explosivo Composition B e espoleta com retardo de 4 a 5 segundos.',
    summaryEn:
      'Standard spherical fragmentation hand grenade of the US and Canadian militaries since 1968, packed with 180 g of Composition B and a 4–5 second fuse.',
  },
  c4: {
    origin: 'EUA / OTAN',
    manufacturer: 'US Army Picatinny Arsenal',
    caliber: 'Explosivo Plástico (91% RDX)',
    summaryPt:
      'Composition C-4, explosivo plástico militar de alta velocidade de detonação (~8.092 m/s), extremamente estável ao impacto e ao calor — detonando apenas mediante espoleta detonadora controlada.',
    summaryEn:
      'Composition C-4 military plastic explosive (91% RDX) with an ~8,092 m/s detonation velocity, stable against shock or fire until triggered by a blasting cap.',
  },
  claymore: {
    origin: 'EUA',
    manufacturer: 'Aerojet / Mohawk Electrical Systems',
    caliber: 'Mina Direcional Antipessoal M18A1',
    summaryPt:
      'Mina antipessoal direcional desenvolvida nos EUA nos anos 1950 que projeta 700 esferas de aço em um arco frontal de 60 graus com alcance letal de até 50 metros para defesa de perímetros.',
    summaryEn:
      'Directional anti-personnel mine developed in the 1950s that fires 700 steel balls across a 60-degree frontal arc out to 50 meters for perimeter defense.',
  },
  m15: {
    origin: 'EUA',
    manufacturer: 'US Army Ordnance',
    caliber: 'Mina Antitanque (10,3 kg Comp B)',
    summaryPt:
      'Mina antitanque pesada circular de aço adotada pelos EUA em 1953, contendo mais de 10 kg de explosivo Composition B e acionada por pressão elevada (160–340 kg) para imobilizar ou destruir blindados.',
    summaryEn:
      'Heavy circular US steel anti-tank mine adopted in 1953 carrying 10.3 kg of Composition B, triggered only by heavy vehicle pressure (160–340 kg).',
  },
  rpg7: {
    origin: 'URSS / Rússia',
    manufacturer: 'Bazalt (NPO Bazalt)',
    caliber: 'Foguete Antitanque 85mm PG-7V',
    summaryPt:
      'Lançador portátil antitanque soviético adotado em 1961 e o mais difundido da história militar. Simples, robusto e recarregável, dispara foguetes de carga oca (HEAT) ou fragmentação contra blindados e fortificações.',
    summaryEn:
      'Iconic Soviet shoulder-fired anti-tank rocket launcher adopted in 1961 — rugged, reloadable, and capable of firing HEAT or fragmentation warheads.',
  },
  smaw: {
    origin: 'EUA',
    manufacturer: 'McDonnell Douglas / Nammo Talley',
    caliber: 'Foguete 83,5mm HEDP / HEAA',
    summaryPt:
      'Mk 153 Shoulder-Launched Multipurpose Assault Weapon, adotado pelo Corpo de Fuzileiros Navais dos EUA em 1984 (derivado do B-300 israelense) para destruição de bunkers, fortificações e veículos blindados.',
    summaryEn:
      'USMC Mk 153 Shoulder-Launched Multipurpose Assault Weapon adopted in 1984 (derived from the Israeli B-300) for bunker busting and anti-armor strikes.',
  },
  fgm148: {
    origin: 'EUA',
    manufacturer: 'Raytheon / Lockheed Martin',
    caliber: 'Míssil Guiado 127mm (Tandem HEAT)',
    summaryPt:
      'Sistema antitanque portátil "dispare-e-esqueça" guiado por imagem infravermelha, em serviço desde 1996. Executa perfil de ataque superior (top-attack) para atingir a blindagem mais fina do teto de tanques modernos.',
    summaryEn:
      'Man-portable fire-and-forget imaging-infrared anti-tank missile in service since 1996, featuring a top-attack flight profile against vulnerable tank roofs.',
  },
  fim92: {
    origin: 'EUA',
    manufacturer: 'General Dynamics / Raytheon',
    caliber: 'Míssil Superfície-Ar 70mm (IR/UV)',
    summaryPt:
      'Sistema portátil de defesa aérea (MANPADS) norte-americano adotado em 1981 com guiamento infravermelho/ultravioleta passivo para abater helicópteros e aeronaves de asa fixa em baixa altitude.',
    summaryEn:
      'US man-portable air-defense system (MANPADS) adopted in 1981 using dual-band IR/UV homing to engage low-flying helicopters and fixed-wing aircraft.',
  },
  igla: {
    origin: 'URSS / Rússia',
    manufacturer: 'KBM (Kolomna)',
    caliber: 'Míssil Superfície-Ar 72mm (9K38)',
    summaryPt:
      'Sistema portátil antiaéreo russo 9K38 Igla (SA-18 Grouse pela OTAN), introduzido em 1983 com buscador infravermelho resistente a contramedidas (flares) para proteção antiaérea de tropas em movimento.',
    summaryEn:
      'Russian 9K38 Igla (NATO SA-18 Grouse) MANPADS introduced in 1983 with a flare-resistant infrared seeker for mobile infantry air defense.',
  },
  m320: {
    origin: 'Alemanha / EUA',
    manufacturer: 'Heckler & Koch',
    caliber: 'Granada 40×46mm LV',
    summaryPt:
      'Lançador de granadas 40mm de carregamento lateral desenvolvido pela Heckler & Koch para substituir o M203 no Exército dos EUA, podendo ser acoplado sob fuzis ou usado de forma independente.',
    summaryEn:
      'Side-loading 40×46mm grenade launcher designed by Heckler & Koch to replace the M203 in US Army service, usable underbarrel or standalone.',
  },
  m26mass: {
    origin: 'EUA',
    manufacturer: 'C-More Competition / Vertu Corp.',
    caliber: 'Calibre 12 (Modular)',
    summaryPt:
      'Sistema modular de espingarda de ferrolho reto (Modular Accessory Shotgun System) adotado pelo Exército dos EUA para arrombamento de portas e combate aproximado.',
    summaryEn:
      'US Army Modular Accessory Shotgun System (straight-pull bolt) designed for door breaching and close-quarters engagements.',
  },
  mortar: {
    origin: 'EUA',
    manufacturer: 'Watervliet Arsenal',
    caliber: 'Morteiro 60mm M224',
    summaryPt:
      'Morteiro leve portátil de 60mm de alma lisa adotado pelo Exército e Marines dos EUA para apoio de fogo indireto imediato em nível de companhia de infantaria.',
    summaryEn:
      'Lightweight 60mm smoothbore portable mortar fielded by the US Army and USMC for company-level indirect fire support.',
  },
  defib: {
    origin: 'EUA / Internacional',
    caliber: 'Desfibrilador Portátil de Combate',
    summaryPt:
      'Equipamento médico tático de emergência empregado por paramédicos militares em campo para reanimação cardiopulmonar sob condições de combate.',
    summaryEn:
      'Portable combat medical defibrillator carried by field medics for emergency resuscitation under battlefield conditions.',
  },
  repairtool: {
    origin: 'Internacional',
    caliber: 'Maçarico de Manutenção de Campo',
    summaryPt:
      'Ferramenta portátil de solda e corte térmico utilizada por equipes de engenharia militar para reparos emergenciais de blindagem e estruturas metálicas em campanha.',
    summaryEn:
      'Portable oxy-fuel welding and cutting torch used by military engineers for field repairs on armor and structural metal.',
  },
  crossbow: {
    origin: 'Improvisada / Tática',
    caliber: 'Virotes Táticos',
    summaryPt:
      'Besta tática improvisada de disparo silencioso, capaz de empregar virotes convencionais, de longo alcance ou com pontas especiais em operações furtivas.',
    summaryEn:
      'Silent improvised tactical crossbow capable of firing standard, balanced, or specialized utility bolts.',
  },
  eodbot: {
    origin: 'EUA',
    manufacturer: 'QinetiQ North America (TALON)',
    caliber: 'Robô Terrestre de Desarme (EOD)',
    summaryPt:
      'Robô tático sobre esteiras (inspirado no TALON/iRobot PackBot) controlado remotamente por equipes de desarme de explosivos (EOD) para inspeção e neutralização de artefatos.',
    summaryEn:
      'Remotely operated tracked Explosive Ordnance Disposal (EOD) robot modeled after military TALON/PackBot units for hazardous inspection and disposal.',
  },
  mav: {
    origin: 'EUA',
    manufacturer: 'Honeywell (RQ-16 T-Hawk)',
    caliber: 'Micro Veículo Aéreo (VTOL)',
    summaryPt:
      'Micro veículo aéreo de decolagem vertical com rotor entubado, desenvolvido pela Honeywell (RQ-16 T-Hawk) para reconhecimento tático aéreo, vigilância e detecção de emboscadas.',
    summaryEn:
      'Ducted-fan vertical takeoff Micro Air Vehicle (Honeywell RQ-16 T-Hawk) designed for tactical reconnaissance and route surveillance.',
  },
  knife: {
    origin: 'EUA / Internacional',
    caliber: 'Faca de Combate Militar',
    summaryPt:
      'Faca tática utilitária de lâmina fixa empregada por tropas de infantaria para sobrevivência em campo, corte de equipamentos e combate corpo a corpo.',
    summaryEn:
      'Fixed-blade military utility and combat knife carried by infantry for field survival and close-quarters defense.',
  },
  knife_razorblade: {
    origin: 'EUA / Tática',
    caliber: 'Lâmina Serrilhada ACB-90',
    summaryPt:
      'Faca tática de lâmina larga e dorso serrilhado projetada para operações de sobrevivência, corte de cabos e emprego em combate aproximado.',
    summaryEn:
      'Broad-blade serrated tactical knife built for field survival, utility cutting, and close-quarters combat.',
  },
  melee: {
    origin: 'Combate Corpo a Corpo',
    caliber: 'Arma Branca / Combate Aproximado',
    summaryPt:
      'Técnica e armamento de combate corpo a corpo empregados em distâncias extremas quando armas de fogo não são viáveis.',
    summaryEn:
      'Close-quarters hand-to-hand combat engagement using edged or improvised weapons.',
  },

  // ── Vehicles — Main Battle Tanks & Tank Destroyers ───────────────────────
  m1abrams: {
    origin: 'EUA',
    manufacturer: 'General Dynamics Land Systems',
    caliber: 'Canhão 120mm M256 L/44 + .50 M2HB + 7,62mm M240',
    crew: '3 (Motorista, Artilheiro, Comandante CITV)',
    topSpeed: '67 km/h (estrada) / 40 km/h (terreno)',
    engine: 'Turbina a gás Honeywell AGT1500 (1.500 hp)',
    weight: '~62.000 kg (62 t)',
    rolePt: 'Tanque Principal de Batalha (MBT)',
    roleEn: 'Main Battle Tank (MBT)',
    summaryPt:
      'Tanque principal de batalha dos EUA em serviço desde 1980, com blindagem composta Chobham, motor de turbina a gás de 1.500 hp e canhão de alma lisa de 120mm. Reconhecido pela proteção frontal e precisão em movimento.',
    summaryEn:
      'US Main Battle Tank in service since 1980, featuring Chobham composite armor, a 1,500 hp gas turbine, and a 120mm smoothbore cannon.',
  },
  t90: {
    origin: 'Rússia',
    manufacturer: 'Uralvagonzavod',
    caliber: 'Canhão 125mm 2A46M + 12,7mm Kord + 7,62mm PKT',
    crew: '3 (Motorista, Artilheiro, Comandante CITV)',
    topSpeed: '60 km/h (estrada) / 45 km/h (terreno)',
    engine: 'V12 Diesel V-92S2 (1.000 hp)',
    weight: '~46.500 kg (46,5 t)',
    rolePt: 'Tanque Principal de Batalha (MBT)',
    roleEn: 'Main Battle Tank (MBT)',
    summaryPt:
      'Tanque principal de batalha russo de perfil baixo com carregador automático e canhão de 125mm capaz de disparar projéteis APFSDS e mísseis guiados. Mais leve e compacto que o Abrams.',
    summaryEn:
      'Low-profile Russian Main Battle Tank with an autoloaded 125mm cannon capable of firing APFSDS rounds and guided missiles.',
  },
  'm1128-stryker': {
    origin: 'EUA / Canadá',
    manufacturer: 'General Dynamics Land Systems',
    caliber: 'Canhão 105mm M68A2 + Metralhadora 7,62mm',
    crew: '5 (Motorista, Artilheiro + 3 passageiros)',
    topSpeed: '96 km/h (estrada)',
    engine: 'Caterpillar C7 7.2L Turbo Diesel (350 hp)',
    weight: '~18.770 kg (18,8 t)',
    rolePt: 'Caça-Tanques / Apoio de Fogo Móvel (8×8)',
    roleEn: 'Mobile Gun System / Tank Destroyer (8×8)',
    summaryPt:
      'Versão Mobile Gun System (MGS) do blindado sobre rodas 8×8 Stryker, equipado com torre remota de 105mm para apoio direto de fogo à infantaria e destruição de fortificações com alta mobilidade estratégica.',
    summaryEn:
      '8×8 wheeled Stryker Mobile Gun System armed with a low-profile 105mm turret for rapid direct fire support and bunker busting.',
  },
  '2s25_sprut-sd': {
    origin: 'Rússia',
    manufacturer: 'Volgograd Tractor Plant (VgTZ)',
    caliber: 'Canhão 125mm 2A75 + Metralhadora 7,62mm PKT',
    crew: '5 (Motorista, Artilheiro + 3 passageiros)',
    topSpeed: '70 km/h (estrada) / 10 km/h (água)',
    engine: 'Diesel 2V-06-2S (510 hp)',
    weight: '~18.000 kg (18 t)',
    rolePt: 'Caça-Tanques Anfíbio Aerotransportável',
    roleEn: 'Amphibious Airborne Tank Destroyer',
    summaryPt:
      'Caça-tanques anfíbio russo projetado para forças aerotransportadas (VDV), combinando chassi leve de alta mobilidade com o mesmo calibre de 125mm dos tanques pesados.',
    summaryEn:
      'Russian amphibious tank destroyer designed for VDV airborne forces, pairing a lightweight chassis with MBT-grade 125mm firepower.',
  },

  // ── Vehicles — IFVs & Amphibious ─────────────────────────────────────────
  lav25: {
    origin: 'EUA / Canadá',
    manufacturer: 'General Dynamics Land Systems',
    caliber: 'Canhão Automático 25mm M242 Bushmaster + TOW + 7,62mm',
    crew: '6 (Motorista, Artilheiro + 4 passageiros)',
    topSpeed: '100 km/h (estrada) / 10 km/h (água)',
    engine: 'Detroit Diesel 6V53T V6 Turbo (275 hp)',
    weight: '~12.800 kg (12,8 t)',
    rolePt: 'Veículo Blindado de Combate de Infantaria (IFV 8×8)',
    roleEn: 'Amphibious Infantry Fighting Vehicle (8×8 IFV)',
    summaryPt:
      'Blindado anfíbio 8×8 dos Marines dos EUA equipado com canhão automático de 25mm e transporte de esquadrão. Letal contra infantaria e capaz de encarar tanques quando equipado com mísseis TOW.',
    summaryEn:
      'USMC 8×8 amphibious infantry fighting vehicle armed with a rapid 25mm Bushmaster autocannon and squad transport.',
  },
  bmp2: {
    origin: 'URSS / Rússia',
    manufacturer: 'Kurganmashzavod',
    caliber: 'Canhão Automático 30mm 2A42 + ATGM Kornet + 7,62mm',
    crew: '6 (Motorista, Artilheiro + 4 passageiros)',
    topSpeed: '65 km/h (estrada) / 7 km/h (água)',
    engine: 'UTD-20/3 V6 Diesel (300 hp)',
    weight: '~14.300 kg (14,3 t)',
    rolePt: 'Veículo Blindado de Combate de Infantaria (IFV)',
    roleEn: 'Amphibious Tracked IFV',
    summaryPt:
      'Blindado de infantaria anfíbio russo sobre esteiras com canhão automático de 30mm de alta elevação e mísseis antitanque. Excelente para apoio de infantaria em combates urbanos e travessias aquáticas.',
    summaryEn:
      'Russian tracked amphibious IFV armed with a high-elevation 30mm autocannon and anti-tank missiles.',
  },
  btr90: {
    origin: 'Rússia',
    manufacturer: 'Arzamas Machine-Building Plant (GAZ)',
    caliber: 'Canhão Automático 30mm 2A42 + ATGM + 7,62mm',
    crew: '6 (Motorista, Artilheiro + 4 passageiros)',
    topSpeed: '100 km/h (estrada) / 9 km/h (água)',
    engine: 'Turbo Diesel 2V-06-2M (510 hp)',
    weight: '~20.900 kg (20,9 t)',
    rolePt: 'Blindado Anfíbio de Infantaria sobre Rodas (8×8)',
    roleEn: 'Wheeled Amphibious IFV (8×8)',
    summaryPt:
      'Blindado russo sobre rodas 8×8 com torre derivada do BMP-2 e excelente velocidade em estrada. Combina mobilidade superior com forte poder de fogo contra infantaria e veículos leves.',
    summaryEn:
      'Fast 8×8 wheeled Russian amphibious IFV combining highway speed with heavy 30mm autocannon firepower.',
  },
  'aav-7a1': {
    origin: 'EUA',
    manufacturer: 'FMC Corporation / BAE Systems',
    caliber: 'Lançador Automático 40mm Mk 19 + .50 M2HB',
    crew: '6 (Motorista, Artilheiro + 4 passageiros)',
    topSpeed: '72 km/h (estrada) / 13 km/h (água)',
    engine: 'Cummins VT400 V8 Diesel (400 hp)',
    weight: '~29.100 kg (29,1 t)',
    rolePt: 'Veículo de Assalto Anfíbio Blindado (AMTRAC)',
    roleEn: 'Armored Amphibious Assault Vehicle (AMTRAC)',
    summaryPt:
      'Blindado anfíbio de assalto do Corpo de Fuzileiros Navais dos EUA (AAV-7A1), projetado para transportar até 21 fuzileiros de navios de desembarque até a praia sob fogo inimigo com proteção contra estilhaços e armas leves.',
    summaryEn:
      'USMC armored amphibious assault vehicle designed to ferry infantry squads from amphibious ships to shore under enemy fire.',
  },

  // ── Vehicles — Mobile AA & Artillery ─────────────────────────────────────
  lav_ad: {
    origin: 'EUA',
    manufacturer: 'General Dynamics Land Systems',
    caliber: 'Canhão Rotativo 25mm GAU-12/U + Mísseis Stinger',
    crew: '1 (Operador / Motorista)',
    topSpeed: '100 km/h (estrada) / 10 km/h (água)',
    engine: 'Detroit Diesel 6V53T V6 Turbo (275 hp)',
    weight: '~13.600 kg (13,6 t)',
    rolePt: 'Defesa Antiaérea Móvel (SPAAG 8×8)',
    roleEn: 'Mobile Air Defense (8×8 SPAAG)',
    summaryPt:
      'Variante antiaérea do LAV-25 equipada com o canhão Gatling GAU-12 de 25mm e mísseis antiaéreos. Capaz de neutralizar helicópteros, jatos e infantaria exposta em poucos segundos.',
    summaryEn:
      'Air-defense variant of the LAV-25 armed with a 25mm GAU-12 rotary cannon and surface-to-air missiles.',
  },
  '9k22_tunguska_m': {
    origin: 'URSS / Rússia',
    manufacturer: 'KBP Instrument Design Bureau / Ulyanovsk',
    caliber: '2× Canhões 30mm 2A38M + Mísseis Antiaéreos',
    crew: '1 (Operador / Motorista)',
    topSpeed: '65 km/h (estrada)',
    engine: 'V12 Multifuel V-46-6 (780 hp)',
    weight: '~35.000 kg (35 t)',
    rolePt: 'Defesa Antiaérea Móvel sobre Esteiras (SPAAG)',
    roleEn: 'Tracked Mobile Air Defense (SPAAG)',
    summaryPt:
      'Sistema antiaéreo móvel russo sobre esteiras armado com canhões duplos de 30mm de altíssima cadência e mísseis guiados 9M311, desenvolvido para acompanhar colunas blindadas e protegê-las contra aeronaves em baixa altitude.',
    summaryEn:
      'Tracked Russian mobile anti-air platform armed with twin 30mm autocannons and 9M311 missiles to escort armored columns against low-flying aircraft.',
  },
  humvee_asrad: {
    origin: 'EUA / Alemanha',
    manufacturer: 'AM General / Rheinmetall (ASRAD)',
    caliber: 'Mísseis Antiaéreos + Metralhadora 12,7mm',
    crew: '2 (Motorista + Operador AA)',
    topSpeed: '113 km/h (estrada)',
    engine: '6.5L V8 Turbo Diesel (190 hp)',
    weight: '~5.400 kg',
    rolePt: 'Utilitário Leve de Defesa Antiaérea (4×4)',
    roleEn: 'Light Mobile Air-Defense Utility (4×4)',
    summaryPt:
      'HMMWV adaptado com torre de defesa aérea de curto alcance (ASRAD) e metralhadora pesada. Alta mobilidade para emboscar helicópteros e jatos em baixa altitude.',
    summaryEn:
      'Up-armored HMMWV fitted with a short-range air-defense turret and heavy machine gun for agile anti-air ambushes.',
  },
  vodnikphoenix: {
    origin: 'Rússia',
    manufacturer: 'GAZ / Arzamas Machine-Building Plant',
    caliber: 'Canhão Antiaéreo + Mísseis Superfície-Ar',
    crew: '2 (Motorista + Operador AA)',
    topSpeed: '112 km/h (estrada)',
    engine: 'GAZ-5621 Turbo Diesel (175 hp)',
    weight: '~7.000 kg',
    rolePt: 'Utilitário Blindado Antiaéreo (4×4)',
    roleEn: 'Light Armored Anti-Air Vehicle (4×4)',
    summaryPt:
      'Versão antiaérea do utilitário blindado russo GAZ-3937 Vodnik, oferecendo cobertura móvel rápida contra ameaças aéreas de baixa altitude.',
    summaryEn:
      'Anti-air variant of the Russian GAZ-3937 Vodnik providing fast-moving protection against low-flying aircraft.',
  },
  himars: {
    origin: 'EUA',
    manufacturer: 'Lockheed Martin',
    caliber: 'Lançador Múltiplo de Foguetes 227mm (6 tubos)',
    crew: '2 (Motorista + Artilheiro)',
    topSpeed: '85 km/h (estrada)',
    engine: 'Caterpillar 3116 ATAAC 6.6L Diesel (290 hp)',
    weight: '~16.250 kg (16,2 t)',
    rolePt: 'Artilharia Móvel de Foguetes (MLRS 6×6)',
    roleEn: 'Mobile Rocket Artillery (6×6 MLRS)',
    summaryPt:
      'Sistema de artilharia de foguetes de alta mobilidade montado em caminhão tático 6×6. Permite bombardear objetivos, infantaria e blindados à longa distância com fogo indireto.',
    summaryEn:
      'High Mobility Artillery Rocket System mounted on a 6×6 tactical truck for long-range indirect rocket barrages.',
  },
  star_1466: {
    origin: 'Rússia / Polônia',
    manufacturer: 'Star / Splav (sistema BM)',
    caliber: 'Lançador Múltiplo de Foguetes (MLRS)',
    crew: '2 (Motorista + Artilheiro)',
    topSpeed: '85 km/h (estrada)',
    engine: 'MAN D0826 6.9L Turbo Diesel (220 hp)',
    weight: '~14.000 kg (14 t)',
    rolePt: 'Artilharia Móvel de Foguetes (MLRS 6×6)',
    roleEn: 'Mobile Rocket Artillery (6×6 MLRS)',
    summaryPt:
      'Caminhão tático 6×6 Star 1466 de origem polonesa adaptado como plataforma móvel de lançador múltiplo de foguetes de artilharia para saturação de áreas e apoio de fogo indireto.',
    summaryEn:
      'Polish-origin Star 1466 6×6 tactical truck adapted as a mobile multiple-launch rocket artillery platform for indirect area fire.',
  },

  // ── Vehicles — Helicopters ───────────────────────────────────────────────
  ah1z: {
    origin: 'EUA',
    manufacturer: 'Bell Helicopter',
    caliber: 'Canhão 20mm M197 + Foguetes Hydra 70mm + Mísseis AGM-114',
    crew: '2 (Piloto + Artilheiro)',
    topSpeed: '296 km/h (máx. 411 km/h)',
    engine: '2× General Electric T700-GE-401C (1.800 shp cada)',
    weight: '~5.580 kg (vazio) / 8.390 kg (máx.)',
    rolePt: 'Helicóptero de Ataque Pesado',
    roleEn: 'Twin-Engine Attack Helicopter',
    summaryPt:
      'Helicóptero de ataque Viper do Corpo de Fuzileiros Navais dos EUA. A sinergia entre piloto (foguetes/ar-ar) e artilheiro (canhão 20mm/TV missile) o torna letal contra blindados e infantaria.',
    summaryEn:
      'USMC twin-engine attack helicopter where pilot rockets and gunner 20mm cannon/TV missiles dominate armor and infantry.',
  },
  mi28: {
    origin: 'Rússia',
    manufacturer: 'Mil Moscow Helicopter Plant',
    caliber: 'Canhão 30mm 2A42 + Foguetes S-8 + Mísseis Ataka',
    crew: '2 (Piloto + Artilheiro)',
    topSpeed: '300 km/h',
    engine: '2× Klimov TV3-117VMA / VK-2500 (2.200 shp cada)',
    weight: '~8.600 kg (vazio) / 11.500 kg (máx.)',
    rolePt: 'Helicóptero de Ataque Pesado Blindado',
    roleEn: 'Heavy Armored Attack Helicopter',
    summaryPt:
      'Helicóptero de ataque russo Havoc com cabine fortemente blindada e canhão frontal de 30mm. Especializado em caça a tanques e apoio aéreo aproximado sob fogo pesado.',
    summaryEn:
      'Heavily armored Russian attack helicopter featuring a nose-mounted 30mm autocannon for anti-armor and close air support.',
  },
  ah6_littlebird: {
    origin: 'EUA',
    manufacturer: 'MD Helicopters / Boeing',
    caliber: '2× Miniguns 7,62mm M134 + Mísseis Guiados',
    crew: '4 (Piloto + Copiloto + 2 passageiros laterais)',
    topSpeed: '282 km/h',
    engine: 'Rolls-Royce T63-A-700 (650 shp)',
    weight: '~722 kg (vazio) / 1.610 kg (máx.)',
    rolePt: 'Helicóptero Leve de Reconhecimento e Ataque',
    roleEn: 'Light Scout & Attack Helicopter',
    summaryPt:
      'Helicóptero leve de reconhecimento e ataque empregado pelo 160º Regimento de Aviação de Operações Especiais dos EUA (Night Stalkers). Extremamente manobrável, equipado com miniguns gêmeas e bancos externos para inserção rápida de operadores.',
    summaryEn:
      'Ultra-agile light scout and attack helicopter operated by the US Army 160th SOAR (Night Stalkers), armed with twin 7.62mm miniguns and external troop benches.',
  },
  'z-11w': {
    origin: 'China',
    manufacturer: 'Changhe Aircraft Industries (CAIC)',
    caliber: '2× Metralhadoras / Miniguns 7,62mm + Mísseis Antitanque HJ-8',
    crew: '2 (Piloto + Copiloto) + até 4 passageiros',
    topSpeed: '278 km/h',
    engine: 'WZ-8D Turboshaft (684 shp)',
    weight: '~1.250 kg (vazio) / 2.200 kg (máx.)',
    rolePt: 'Helicóptero Leve de Reconhecimento Armado',
    roleEn: 'Light Armed Reconnaissance Helicopter',
    summaryPt:
      'Helicóptero leve militar chinês desenvolvido pela Changhe Aircraft Industries a partir do Eurocopter AS350 Écureuil. Empregado pelo Exército de Libertação Popular da China em reconhecimento armado, apoio tático aproximado e evacuação.',
    summaryEn:
      'Chinese light military utility and armed reconnaissance helicopter developed by CAIC from the Eurocopter AS350 Écureuil for PLA reconnaissance and close tactical support.',
  },
  venom: {
    origin: 'EUA',
    manufacturer: 'Bell Helicopter',
    caliber: '2× Miniguns Laterais 7,62mm M134 / .50 GAU-21',
    crew: '2 pilotos + 2 artilheiros + até 8 passageiros',
    topSpeed: '304 km/h',
    engine: '2× General Electric T700-GE-401C (1.546 shp cada)',
    weight: '~5.370 kg (vazio) / 8.390 kg (máx.)',
    rolePt: 'Helicóptero Utilitário de Transporte Tático',
    roleEn: 'Medium Utility Transport Helicopter',
    summaryPt:
      'Versão bimotora de quatro pás do lendário UH-1 Huey, operada pelo Corpo de Fuzileiros Navais dos EUA desde 2008 para transporte de tropas, evacuação médica e apoio armado lateral.',
    summaryEn:
      'Twin-engine, four-bladed evolution of the UH-1 Huey operated by the USMC since 2008 for troop transport, medevac, and armed door-gunner support.',
  },
  'ka-60': {
    origin: 'Rússia',
    manufacturer: 'Kamov',
    caliber: '2× Metralhadoras Laterais 7,62mm',
    crew: '2 pilotos + até 14 passageiros',
    topSpeed: '308 km/h',
    engine: '2× Saturn RD-600V (1.300 shp cada)',
    weight: '~3.800 kg (vazio) / 6.500 kg (máx.)',
    rolePt: 'Helicóptero de Transporte Tático e Reconhecimento',
    roleEn: 'Tactical Transport & Reconnaissance Helicopter',
    summaryPt:
      'Helicóptero médio russo "Kasatka" (Orca) desenvolvido pela Kamov com rotor de cauda entubado (Fenestron), projetado para transporte rápido de tropas aerotransportadas, reconhecimento e busca e salvamento.',
    summaryEn:
      'Russian "Kasatka" medium military helicopter developed by Kamov with a Fenestron tail rotor for airborne troop transport, reconnaissance, and search-and-rescue.',
  },

  // ── Vehicles — Jets & Gunship ────────────────────────────────────────────
  f16: {
    origin: 'EUA',
    manufacturer: 'Boeing (McDonnell Douglas)',
    caliber: 'Canhão 20mm M61A2 Vulcan + Mísseis Ar-Ar / Foguetes',
    crew: '1 (Piloto)',
    topSpeed: '1.915 km/h (Mach 1.6)',
    engine: '2× General Electric F414-GE-400 Turbofan',
    weight: '~14.550 kg (vazio) / 29.937 kg (máx.)',
    rolePt: 'Caça Multifunção de Superioridade Aérea',
    roleEn: 'Multirole Air-Superiority Fighter',
    summaryPt:
      'Caça naval multifunção bimotor operado a partir de porta-aviões pela Marinha dos EUA desde 1999. Combina alta manobrabilidade em baixas velocidades, canhão Vulcan de 20mm e ampla capacidade ar-ar e ar-solo.',
    summaryEn:
      'Carrier-based twin-engine multirole fighter operated by the US Navy since 1999, combining high-alpha maneuverability, a 20mm Vulcan cannon, and air-to-air/ground strike versatility.',
  },
  'su-35bm flanker-e': {
    origin: 'Rússia',
    manufacturer: 'Sukhoi',
    caliber: 'Canhão 30mm GSh-30-1 + Mísseis Ar-Ar / Foguetes',
    crew: '1 (Piloto)',
    topSpeed: '2.400 km/h (Mach 2.25)',
    engine: '2× Saturn AL-41F1S com empuxo vetorial',
    weight: '~19.000 kg (vazio) / 34.500 kg (máx.)',
    rolePt: 'Caça Pesado de Superioridade Aérea',
    roleEn: 'Heavy Air-Superiority Fighter',
    summaryPt:
      'Caça russo de geração 4++ com motores de empuxo vetorial e manobrabilidade extrema. Rival direto do Super Hornet pelo controle dos céus.',
    summaryEn:
      'Generation 4++ Russian air-superiority fighter with thrust-vectoring engines and extreme dogfighting agility.',
  },
  a10_thunderbolt: {
    origin: 'EUA',
    manufacturer: 'Fairchild Republic',
    caliber: 'Canhão Rotativo 30mm GAU-8/A Avenger + Mísseis Maverick',
    crew: '1 (Piloto)',
    topSpeed: '706 km/h (máx. 833 km/h)',
    engine: '2× General Electric TF34-GE-100A Turbofan',
    weight: '~11.320 kg (vazio) / 22.680 kg (máx.)',
    rolePt: 'Aeronave de Apoio Aéreo Aproximado (CAS)',
    roleEn: 'Close Air Support (CAS) Attack Jet',
    summaryPt:
      'Lendário jato "Warthog" projetado literalmente ao redor do canhão rotativo GAU-8 de 30mm e protegido por banheira de titânio. Destrói tanques pesados em uma única passagem.',
    summaryEn:
      'Legendary "Warthog" attack jet built around the 30mm GAU-8 Avenger rotary cannon, capable of shredding MBTs in a single strafing run.',
  },
  'su-25tm': {
    origin: 'Rússia',
    manufacturer: 'Sukhoi',
    caliber: 'Canhão Duplo 30mm GSh-30-2 + Foguetes / Mísseis Guiados',
    crew: '1 (Piloto)',
    topSpeed: '950 km/h',
    engine: '2× Soyuz R-195 Turbojet',
    weight: '~10.740 kg (vazio) / 21.500 kg (máx.)',
    rolePt: 'Jato de Ataque ao Solo / Antitanque (CAS)',
    roleEn: 'Close Air Support / Anti-Armor Jet',
    summaryPt:
      'Versão modernizada Su-25TM (Su-39) Frogfoot de apoio aéreo aproximado. Extremamente resistente e especializado em neutralizar colunas blindadas e veículos antiaéreos.',
    summaryEn:
      'Modernized Russian Su-25TM (Su-39) Frogfoot ground-attack jet specialized in busting armored columns.',
  },
  f35b: {
    origin: 'EUA',
    manufacturer: 'Lockheed Martin',
    caliber: 'Canhão 25mm GAU-22/A + Mísseis Ar-Ar / Ar-Solo',
    crew: '1 (Piloto)',
    topSpeed: '1.930 km/h (Mach 1.6)',
    engine: 'Pratt & Whitney F135-PW-600 (STOVL / VTOL)',
    weight: '~14.700 kg (vazio) / 27.300 kg (máx.)',
    rolePt: 'Caça Stealth STOVL / Pouso Vertical',
    roleEn: 'Stealth STOVL Multirole Fighter',
    summaryPt:
      'Caça furtivo de 5ª geração dos Marines capaz de decolagem curta e pouso vertical (VTOL), permitindo pairar sobre objetivos para apoio aéreo próximo.',
    summaryEn:
      'USMC 5th-generation stealth fighter capable of short takeoff and vertical hovering for close air support.',
  },
  ac130: {
    origin: 'EUA',
    manufacturer: 'Lockheed Martin',
    caliber: 'Canhões 25mm GAU-12 + 40mm Bofors + 105mm M102',
    crew: '13 tripulantes (pilotos, navegadores e operadores de armas)',
    topSpeed: '480 km/h',
    engine: '4× Turboélices Allison T56-A-15 (4.910 shp cada)',
    weight: '~43.000 kg (vazio) / 69.750 kg (máx.)',
    rolePt: 'Aeronave Artilhada Pesada de Apoio Aéreo',
    roleEn: 'Heavy Airborne Gunship',
    summaryPt:
      'Derivado fortemente armado do cargueiro C-130 Hercules operado pela Força Aérea dos EUA (AFSOC), equipado com sensores infravermelhos e baterias laterais de 25mm, 40mm e obus 105mm para apoio de fogo de precisão.',
    summaryEn:
      'Heavily armed C-130 Hercules derivative operated by USAF Special Operations Command, equipped with side-firing 25mm, 40mm, and 105mm cannons for sustained precision fire support.',
  },

  // ── Vehicles — Transport, Light Vehicles & Boats ─────────────────────────
  humveearmored: {
    origin: 'EUA',
    manufacturer: "AM General (blindagem O'Gara-Hess & Eisenhardt)",
    caliber: 'Metralhadora Pesada .50 M2HB (12,7×99mm)',
    crew: '4 (1 motorista + 1 artilheiro + 2 passageiros)',
    topSpeed: '125 km/h (78 mph)',
    engine: '6.5L V8 Turbo Diesel (190 hp / 515–612 N·m)',
    weight: '~5.489 kg (GVW 12.100 lb)',
    rolePt: 'Reconhecimento, patrulha armada e escolta (4×4)',
    roleEn: 'Armored Reconnaissance, Patrol & Escort (4×4)',
    summaryPt:
      'O M1114 HMMWV (Up-Armored Humvee) é a versão blindada de fábrica do utilitário militar 4×4 norte-americano, com transmissão automática de 4 marchas, tração integral permanente e metralhadora .50 protegida no teto.',
    summaryEn:
      'Factory up-armored 4×4 US military utility vehicle featuring a 6.5L V8 turbo diesel, permanent all-wheel drive, and a roof-mounted .50 cal M2HB machine gun.',
  },
  'gaz-3937_vodnik': {
    origin: 'Rússia',
    manufacturer: 'GAZ / Arzamas Machine-Building Plant',
    caliber: 'Metralhadora Pesada 12,7mm Kord / NSVT',
    crew: '4 (1 motorista + 1 artilheiro + 2 passageiros)',
    topSpeed: '112 km/h (estrada) / 5 km/h (água)',
    engine: 'GAZ-5621 Turbo Diesel (175 hp)',
    weight: '~7.000 kg (7 t)',
    rolePt: 'Transporte Blindado Anfíbio de Patrulha (4×4)',
    roleEn: 'Amphibious Armored Patrol Utility (4×4)',
    summaryPt:
      'Utilitário blindado anfíbio russo 4×4 equivalente ao M1114 HMMWV. Oferece proteção contra armas leves, tração integral de alta mobilidade e torre com metralhadora pesada no teto.',
    summaryEn:
      'Russian 4×4 amphibious armored utility vehicle (counterpart to the M1114 HMMWV) with small-arms protection and a roof-mounted heavy machine gun.',
  },
  growleritv: {
    origin: 'EUA',
    manufacturer: 'American Growler (USMC)',
    caliber: 'Metralhadora Pesada .50 M2HB (traseira)',
    crew: '3 (Motorista + Passageiro + Artilheiro)',
    topSpeed: '136 km/h (estrada)',
    engine: 'Navistar 2.8L I4 Turbo Diesel (132 hp)',
    weight: '~2.050 kg',
    rolePt: 'Veículo Tático Leve de Ataque Rápido (4×4)',
    roleEn: 'Internally Transportable Fast-Attack Vehicle (4×4)',
    summaryPt:
      'Jipe tático leve 4×4 projetado especificamente para ser transportado internamente no convertiplano V-22 Osprey do USMC, oferecendo mobilidade imediata em inserções aeromóveis e reconhecimento rápido.',
    summaryEn:
      'Lightweight 4×4 USMC fast-attack vehicle engineered to fit inside a V-22 Osprey tiltrotor for rapid airmobile insertion and reconnaissance.',
  },
  'vdv buggy': {
    origin: 'Rússia',
    manufacturer: 'Forças Aerotransportadas Russas (VDV)',
    caliber: 'Metralhadora 12,7mm Kord (frontal/traseira)',
    crew: '3 (Motorista + Passageiro + Artilheiro)',
    topSpeed: '130 km/h (estrada)',
    engine: 'V6 Gasolina / Turbo Diesel de alto torque',
    weight: '~1.900 kg',
    rolePt: 'Buggy Aerotransportável de Reconhecimento Rápido',
    roleEn: 'Airborne Fast-Attack Reconnaissance Buggy',
    summaryPt:
      'Buggy tático leve aerotransportável das Forças Aerotransportadas Russas (VDV), projetado para reconhecimento rápido, flanqueamento e incursões de alta mobilidade fora de estrada.',
    summaryEn:
      'Lightweight Russian fast-attack buggy (counterpart to the Growler ITV) built for rapid flanking and hit-and-run raids.',
  },
  dpv: {
    origin: 'EUA',
    manufacturer: 'Chenowth Racing Products',
    caliber: 'Metralhadora .50 M2HB + 7,62mm M240B',
    crew: '3 (Motorista + 2 Artilheiros)',
    topSpeed: '130 km/h (estrada)',
    engine: 'Volkswagen 2.0L Boxer refrigerado a ar (200 hp)',
    weight: '~960 kg',
    rolePt: 'Veículo de Patrulha no Deserto (Fast Attack)',
    roleEn: 'Desert Patrol Vehicle (Fast Attack)',
    summaryPt:
      'Clássico buggy Desert Patrol Vehicle usado pelos Navy SEALs na Guerra do Golfo. Ultraleve, com suspensão de longo curso e duas metralhadoras para incursões em alta velocidade.',
    summaryEn:
      'Classic Navy SEALs Desert Patrol Vehicle with long-travel off-road suspension and dual machine guns for high-speed raids.',
  },
  quadbike: {
    origin: 'EUA / Internacional',
    manufacturer: 'Polaris Defense (MV850)',
    caliber: 'Desarmado (uso de armas dos passageiros)',
    crew: '2 (Piloto + Passageiro traseiro)',
    topSpeed: '105 km/h',
    engine: '850cc Bicilíndrico 4 tempos (77 hp)',
    weight: '~380 kg',
    rolePt: 'Quadriciclo Militar de Transporte Rápido (ATV 4×4)',
    roleEn: 'Military All-Terrain Vehicle (4×4 ATV)',
    summaryPt:
      'Quadriciclo militar 4×4 de alta mobilidade projetado para transporte leve de tropas, reconhecimento em trilhas estreitas e apoio logístico em terrenos onde blindados pesados não avançam.',
    summaryEn:
      'High-mobility 4×4 military all-terrain vehicle used for rapid scouting, light troop movement, and logistics across rugged off-road terrain.',
  },
  klr650: {
    origin: 'Japão / EUA',
    manufacturer: 'Kawasaki / Hayes Diversified Technologies (M1030M1)',
    caliber: 'Desarmado (passageiro armado)',
    crew: '2 (Piloto + Passageiro)',
    topSpeed: '150 km/h',
    engine: '651cc Monocilíndrico 4 tempos (42 hp)',
    weight: '~175 kg',
    rolePt: 'Motocicleta Militar Todo-Terreno de Reconhecimento',
    roleEn: 'Military Dual-Sport Reconnaissance Dirtbike',
    summaryPt:
      'Motocicleta militar todo-terreno baseada na Kawasaki KLR650 e convertida para motor multicombustível (diesel/JP-8) pela HDT para o Corpo de Fuzileiros Navais dos EUA, usada em reconhecimento e ligação tática.',
    summaryEn:
      'Military dual-sport motorcycle based on the Kawasaki KLR650 and converted to multi-fuel diesel/JP-8 by HDT for USMC reconnaissance and dispatch duties.',
  },
  rhib: {
    origin: 'EUA',
    manufacturer: 'Willard Marine / US Navy',
    caliber: 'Metralhadora Pesada .50 M2HB na proa',
    crew: '4 (Timoneiro + Artilheiro + 2 passageiros)',
    topSpeed: '74 km/h (40 nós)',
    engine: '2× Motores Diesel Yanmar com hidrojato (470 hp)',
    weight: '~4.500 kg',
    rolePt: 'Lancha Inflável de Casco Rígido (Assalto Anfíbio)',
    roleEn: 'Rigid-Hulled Inflatable Boat (Amphibious Assault)',
    summaryPt:
      'Embarcação inflável de casco rígido e alta velocidade usada por forças navais e fuzileiros para desembarques costeiros, patrulha marítima e inserções anfíbias.',
    summaryEn:
      'Fast rigid-hulled inflatable assault boat armed with a bow-mounted .50 cal for coastal raids and amphibious landings.',
  },
  technicaltruck: {
    origin: 'Internacional',
    manufacturer: 'Picape Comercial Militarizada (4×4)',
    caliber: 'Metralhadora Pesada na caçamba',
    crew: '3 (Motorista + Passageiro + Artilheiro)',
    topSpeed: '115 km/h',
    engine: 'V6 / I4 Turbo Diesel',
    weight: '~2.200 kg',
    rolePt: 'Veículo Improvisado de Apoio Rápido (Technical)',
    roleEn: 'Improvised Light Attack Pickup (Technical)',
    summaryPt:
      'Picape civil 4×4 adaptada em conflitos assimétricos com metralhadora pesada montada na caçamba. Sem blindagem, mas econômica, fácil de manter e veloz em terreno urbano ou desértico.',
    summaryEn:
      'Civilian 4×4 pickup truck adapted in irregular warfare with a bed-mounted heavy machine gun for high mobility and low maintenance.',
  },
  vanmodified: {
    origin: 'EUA / Improvisado',
    manufacturer: 'Modificação de Campo (Van Blindada)',
    caliber: 'Metralhadora Pesada Remota .50',
    crew: '4 (Motorista + Artilheiro + 2 passageiros)',
    topSpeed: '100 km/h',
    engine: 'V8 Diesel modificado',
    weight: '~5.800 kg',
    rolePt: 'Transporte Blindado Improvisado (Gun Truck)',
    roleEn: 'Improvised Armored Transport (Gun Truck)',
    summaryPt:
      'Furgão civil reforçado em campo com chapas de aço soldadas, grades de proteção e torre armada operada internamente, no conceito histórico de "gun trucks" improvisados para escolta urbana.',
    summaryEn:
      'Civilian van field-reinforced with welded steel plates and an internally operated turret, following the military "gun truck" concept for urban convoy escort.',
  },
  vodnikmodified_v2: {
    origin: 'Rússia / Improvisado',
    manufacturer: 'GAZ (Modificação de Campo)',
    caliber: 'Lançador de Granadas 30mm AGS-30 + 12,7mm',
    crew: '4 (Motorista + 2 Artilheiros + Passageiro)',
    topSpeed: '105 km/h',
    engine: 'GAZ-5621 Turbo Diesel (175 hp)',
    weight: '~7.600 kg',
    rolePt: 'Utilitário Blindado Modificado de Apoio Urbano',
    roleEn: 'Field-Modified Armored Urban Support Vehicle',
    summaryPt:
      'GAZ-3937 Vodnik modificado em campanha com blindagem adicional improvisada e lançador automático de granadas de 30mm para combate urbano de alta intensidade.',
    summaryEn:
      'Field-upgraded GAZ-3937 Vodnik fitted with improvised armor plating and a 30mm automatic grenade launcher for high-intensity urban combat.',
  },
  skidloader: {
    origin: 'EUA',
    manufacturer: 'Bobcat / Compact Loader',
    caliber: 'Desarmado (Equipamento de Engenharia)',
    crew: '1 operador',
    topSpeed: '20 km/h',
    engine: 'Diesel 4 cilindros (60 hp)',
    weight: '~2.800 kg',
    rolePt: 'Minicarregadeira Compacta de Engenharia e Obras',
    roleEn: 'Compact Construction & Engineering Skid-Steer Loader',
    summaryPt:
      'Minicarregadeira compacta sobre rodas com direção diferencial (skid-steer), amplamente empregada em engenharia civil e militar para movimentação de terra, limpeza de entulho e logística em canteiros.',
    summaryEn:
      'Compact skid-steer utility loader widely used in civil and military engineering for earthmoving, debris clearing, and base logistics.',
  },
  civiliancar_03_vehicle: {
    origin: 'Civil',
    caliber: 'Desarmado (Transporte Civil)',
    crew: '4 ocupantes',
    topSpeed: '110 km/h',
    rolePt: 'Veículo Civil de Deslocamento',
    roleEn: 'Civilian Transport Car',
    summaryPt:
      'Automóvel civil requisitado no campo de batalha para transporte improvisado rápido.',
    summaryEn:
      'Civilian passenger car commandeered on the battlefield for improvised transport.',
  },
  deliveryvan_vehicle: {
    origin: 'Civil',
    caliber: 'Desarmado (Transporte Civil)',
    crew: '2 ocupantes',
    topSpeed: '95 km/h',
    rolePt: 'Furgão Civil',
    roleEn: 'Civilian Delivery Van',
    summaryPt:
      'Furgão comercial civil utilizado em áreas urbanas, sem blindagem ou armamento.',
    summaryEn:
      'Unarmored civilian delivery van found on urban maps.',
  },
  policevan_vehicle: {
    origin: 'Civil / Policial',
    caliber: 'Desarmado (Transporte)',
    crew: '4 ocupantes',
    topSpeed: '105 km/h',
    rolePt: 'Viatura Policial Urbana',
    roleEn: 'Urban Police Van',
    summaryPt:
      'Viatura policial civil de transporte urbano utilizada em patrulhamento e operações de segurança.',
    summaryEn:
      'Urban police van available for improvised battlefield transport.',
  },
  paris_suv: {
    origin: 'Civil',
    caliber: 'Desarmado (Transporte Civil)',
    crew: '4 ocupantes',
    topSpeed: '115 km/h',
    rolePt: 'SUV Civil',
    roleEn: 'Civilian SUV',
    summaryPt:
      'Utilitário esportivo civil utilizado para deslocamento rápido improvisado.',
    summaryEn:
      'Civilian SUV used for improvised rapid transit.',
  },

  // ── Stationary Weapons ───────────────────────────────────────────────────
  tow2: {
    origin: 'EUA',
    manufacturer: 'Hughes Aircraft / Raytheon',
    caliber: 'Míssil Antitanque Guiado 152mm BGM-71 TOW',
    crew: '1 operador',
    velocity: '278–320 m/s',
    weight: '~93 kg (sistema completo em tripé)',
    rolePt: 'Lançador Estacionário Antitanque Guiado',
    roleEn: 'Stationary Guided Anti-Tank Missile Launcher',
    summaryPt:
      'Sistema estacionário de míssil antitanque guiado por fio (SACLOS). Acompanha a mira do operador em tempo real, sendo letal contra tanques, IFVs e helicópteros em voo baixo.',
    summaryEn:
      'Wire-guided SACLOS anti-tank missile emplacement that tracks the operator’s crosshair in flight — lethal against armor and low choppers.',
  },
  kornet: {
    origin: 'Rússia',
    manufacturer: 'KBP Instrument Design Bureau',
    caliber: 'Míssil Antitanque Guiado 152mm 9M133',
    crew: '1 operador',
    velocity: '250–300 m/s',
    weight: '~64 kg (lançador + tripé + míssil)',
    rolePt: 'Lançador Estacionário Antitanque Guiado a Laser',
    roleEn: 'Stationary Laser-Guided Anti-Tank Launcher',
    summaryPt:
      'Sistema estacionário antitanque russo 9M133 Kornet guiado por feixe laser (equivalente ao M220 TOW). Capaz de penetrar blindagens pesadas e abater helicópteros descuidados.',
    summaryEn:
      'Russian 9M133 Kornet laser-guided anti-tank missile emplacement (counterpart to the M220 TOW).',
  },
  'centurion_c-ram': {
    origin: 'EUA',
    manufacturer: 'Raytheon / General Dynamics',
    caliber: 'Canhão Rotativo 20mm M61A1 Phalanx',
    rpm: '4.500 RPM',
    velocity: '1.100 m/s',
    crew: '1 operador',
    weight: '~24.000 kg (sistema estacionário)',
    rolePt: 'Defesa Antiaérea Estacionária de Base (CIWS)',
    roleEn: 'Stationary Base Air Defense (CIWS)',
    summaryPt:
      'Versão terrestre do sistema naval Phalanx CIWS (Counter-Rocket, Artillery, and Mortar), desenvolvido pelos EUA para interceptar foguetes, morteiros e ameaças aéreas de curto alcance em bases avançadas.',
    summaryEn:
      'Land-based version of the naval Phalanx CIWS (Counter-Rocket, Artillery, and Mortar) protecting forward operating bases against incoming projectiles and low-flying aircraft.',
  },
  'pantsir-s1': {
    origin: 'Rússia',
    manufacturer: 'KBP Instrument Design Bureau',
    caliber: '2× Canhões Duplos 30mm 2A38M',
    rpm: '2.500 RPM (combinado)',
    velocity: '960 m/s',
    crew: '1 operador',
    weight: '~20.000 kg (módulo estacionário)',
    rolePt: 'Defesa Antiaérea Estacionária de Base',
    roleEn: 'Stationary Base Air Defense',
    summaryPt:
      'Torre antiaérea estacionária russa posicionada para defender a base principal contra aeronaves inimigas com rajadas concentradas de 30mm.',
    summaryEn:
      'Russian stationary anti-air emplacement defending main bases against hostile aircraft with rapid 30mm fire.',
  },
}

const CATEGORY_FALLBACK: Record<string, WeaponSpec> = {
  'Assault Rifle': {
    origin: 'Militar',
    caliber: '5,56mm / 5,45mm',
    summaryPt: 'Fuzil de assalto militar de fogo seletivo para combates em curta e média distância.',
    summaryEn: 'Select-fire military assault rifle designed for close-to-medium range engagements.',
  },
  Carbine: {
    origin: 'Militar',
    caliber: '5,56mm / 5,45mm',
    summaryPt: 'Carabina militar compacta com cano encurtado, combinando mobilidade e poder de fogo.',
    summaryEn: 'Compact shortened-barrel military carbine balancing mobility and firepower.',
  },
  LMG: {
    origin: 'Militar',
    caliber: '5,56mm / 7,62mm',
    summaryPt: 'Metralhadora leve projetada para fogo sustentado e supressão de infantaria.',
    summaryEn: 'Light machine gun designed for sustained fire and infantry suppression.',
  },
  'Sniper Rifle': {
    origin: 'Militar',
    caliber: '7,62mm / .338',
    summaryPt: 'Fuzil de precisão desenvolvido para engajamentos cirúrgicos a longas distâncias.',
    summaryEn: 'Precision rifle built for accurate long-range engagements.',
  },
  PDW: {
    origin: 'Militar',
    caliber: '9mm / 5,7mm / 4,6mm',
    summaryPt: 'Arma de defesa pessoal compacta de alta cadência para combate aproximado.',
    summaryEn: 'Compact high-RPM personal defense weapon for close-quarters combat.',
  },
  Shotgun: {
    origin: 'Militar',
    caliber: 'Calibre 12',
    summaryPt: 'Espingarda tática calibre 12 com alto poder de parada em curtas distâncias.',
    summaryEn: 'Tactical 12-gauge shotgun with high stopping power at close range.',
  },
  Sidearm: {
    origin: 'Militar',
    caliber: '9mm / .45 / Magnum',
    summaryPt: 'Arma curta secundária de porte militar para defesa pessoal e combate aproximado.',
    summaryEn: 'Military sidearm carried for personal defense and close-quarters engagements.',
  },
  Vehicle: {
    origin: 'Veículo Militar',
    caliber: 'Armamento Veicular',
    summaryPt: 'Veículo militar de combate, reconhecimento ou transporte tático.',
    summaryEn: 'Military combat, reconnaissance, or tactical transport vehicle.',
  },
  Stationary: {
    origin: 'Defesa Estacionária',
    caliber: 'Armamento Fixo',
    summaryPt: 'Armamento estacionário posicionado para defesa perimetral e negação de área.',
    summaryEn: 'Emplaced stationary weapon positioned for perimeter defense and area denial.',
  },
  Explosive: {
    origin: 'Explosivo Militar',
    caliber: 'Carga Explosiva',
    summaryPt: 'Armamento explosivo para demolição, controle de área e combate antiveículo.',
    summaryEn: 'Explosive ordnance for demolition, area denial, and anti-armor combat.',
  },
  Launcher: {
    origin: 'Lançador Pesado',
    caliber: 'Foguete / Míssil',
    summaryPt: 'Lançador portátil antiveículo ou antiaéreo de infantaria.',
    summaryEn: 'Man-portable infantry anti-armor or anti-air launcher.',
  },
  Gadget: {
    origin: 'Equipamento Tático',
    caliber: 'Equipamento Militar',
    summaryPt: 'Equipamento especializado de engenharia, medicina ou reconhecimento em campo.',
    summaryEn: 'Specialized field engineering, medical, or reconnaissance equipment.',
  },
  Melee: {
    origin: 'Corpo a Corpo',
    caliber: 'Lâmina Tática',
    summaryPt: 'Armamento de combate corpo a corpo empregado em distâncias curtas.',
    summaryEn: 'Close-quarters edged combat weapon.',
  },
}

export function getWeaponSpec(
  weaponId: string,
  category: string,
  locale: Locale,
): {
  origin: string
  manufacturer?: string
  caliber: string
  rpm?: string
  velocity?: string
  mag?: string
  crew?: string
  topSpeed?: string
  engine?: string
  weight?: string
  role?: string
  summary: string
} {
  const key = weaponId.trim().toLowerCase()
  const found = SPECS_BY_ID[key] ?? CATEGORY_FALLBACK[category] ?? {
    origin: 'Arsenal Militar',
    caliber: category,
    summaryPt: 'Armamento militar registrado nas estatísticas oficiais do servidor.',
    summaryEn: 'Military armament recorded in the server combat statistics.',
  }
  return {
    origin: found.origin,
    manufacturer: found.manufacturer,
    caliber: found.caliber,
    rpm: found.rpm,
    velocity: found.velocity,
    mag: found.mag,
    crew: found.crew,
    topSpeed: found.topSpeed,
    engine: found.engine,
    weight: found.weight,
    role: locale === 'pt-BR' ? found.rolePt : found.roleEn,
    summary: locale === 'pt-BR' ? found.summaryPt : found.summaryEn,
  }
}
