// High Clear Static Game Data (Rackets, Characters, Story Stages, Shop Items, Rank Tiers, Academy)

export const RACKETS = {
  starter: {
    id: 'starter', short: '기본라켓', name: '딥블루 입문 라켓', balance: '⚖️ 입문 밸런스', tagline: '기본형 6/6/6 · 딥블루 프레임 & 오렌지-옐로우 거트',
    pwr: 6, ctrl: 6, spd: 6, powerMul: 0.96, ctrlMul: 0.98, speedMul: 0.97,
    frameColor: 0x1e3a8a, accentColor: 0x38bdf8, shaftColor: 0x172554, gripColor: 0xfacc15,
    swatch: 'from-blue-900 via-blue-700 to-amber-400',
  },
  bs12: {
    id: 'bs12', short: '블소12', name: '벡트라 블레이드소드 12 프로', balance: '⚖️ 이븐밸런스', tagline: '균형형 8/8/8 · 딥블루 올라운드',
    pwr: 8, ctrl: 8, spd: 8, powerMul: 1.01, ctrlMul: 1.02, speedMul: 1.01,
    frameColor: 0x1e3a8a, accentColor: 0x60a5fa, shaftColor: 0x172554, gripColor: 0xfacc15,
    swatch: 'from-blue-900 via-blue-600 to-sky-400',
  },
  arc11pro: {
    id: 'arc11pro', short: '아크11P', name: '에어록스 아크블레이드 11 프로', balance: '⚖️ 이븐밸런스', tagline: '컨트롤 특화 · 넓은 정타 스윗스팟',
    pwr: 7, ctrl: 10, spd: 7, powerMul: 0.98, ctrlMul: 1.08, speedMul: 0.98,
    frameColor: 0x334155, accentColor: 0xe11d48, shaftColor: 0x1e293b, gripColor: 0xf8fafc,
    swatch: 'from-slate-500 via-rose-600 to-slate-900',
  },
  ax77pro: {
    id: 'ax77pro', short: '77프로', name: '에어록스 아스트라 77 프로', balance: '🔥 헤드헤비', tagline: '소프트 헤드헤비 · 하이오렌지 올라운드 공격',
    pwr: 9, ctrl: 8, spd: 7, powerMul: 1.05, ctrlMul: 1.02, speedMul: 0.97,
    frameColor: 0xf97316, accentColor: 0x111827, shaftColor: 0x18181b, gripColor: 0xf8fafc,
    swatch: 'from-orange-500 via-slate-900 to-slate-300',
  },
  ax88dpro: {
    id: 'ax88dpro', short: '88D프로', name: '에어록스 아스트라 88D 프로', balance: '🔥 헤드헤비', tagline: '후위 강타 특화 · 블랙×실버·블루',
    pwr: 9, ctrl: 7, spd: 8, powerMul: 1.06, ctrlMul: 0.98, speedMul: 1.01,
    frameColor: 0x0f172a, accentColor: 0x38bdf8, shaftColor: 0x1e293b, gripColor: 0xf8fafc,
    swatch: 'from-slate-950 via-sky-500 to-slate-300',
  },
  nf700pro: {
    id: 'nf700pro', short: '700프로', name: '에어록스 나노블래스트 700 프로', balance: '⚡ 헤드라이트', tagline: '미드나잇 퍼플 · 경쾌한 기동·안정감',
    pwr: 7, ctrl: 8, spd: 9, powerMul: 0.97, ctrlMul: 1.02, speedMul: 1.05,
    frameColor: 0x3b0764, accentColor: 0x38bdf8, shaftColor: 0x1e1b4b, gripColor: 0xf8fafc,
    swatch: 'from-purple-900 via-indigo-800 to-sky-400',
  },
  ars100x: {
    id: 'ars100x', short: '100X울트라', name: '벡트라 오라스피드 100X 울트라', balance: '⚡ 헤드라이트', tagline: '공격적 스피드 · 날카로운 드라이브',
    pwr: 8, ctrl: 7, spd: 9, powerMul: 1.01, ctrlMul: 0.98, speedMul: 1.05,
    frameColor: 0xf8fafc, accentColor: 0x2dd4bf, shaftColor: 0x334155, gripColor: 0xfacc15,
    swatch: 'from-slate-100 via-teal-300 to-amber-300',
  },
  ax100zz: {
    id: 'ax100zz', short: '100ZZ', name: '에어록스 아스트라 100ZZ', balance: '🔥 헤드헤비', tagline: '극강 헤드헤비 · 묵직한 단식 스매시',
    pwr: 10, ctrl: 7, spd: 7, powerMul: 1.08, ctrlMul: 0.98, speedMul: 0.98,
    frameColor: 0x991b1b, accentColor: 0x1e3a8a, shaftColor: 0x111827, gripColor: 0xfacc15,
    swatch: 'from-red-700 via-rose-600 to-blue-950',
  },
  ryuga2p: {
    id: 'ryuga2p', short: '드파2P', name: '벡트라 드래곤파이어 2 프로', balance: '🔥 헤드헤비', tagline: '하이리스크 파워 · 한 방 스매시',
    pwr: 10, ctrl: 6, spd: 8, powerMul: 1.08, ctrlMul: 0.95, speedMul: 1.01,
    frameColor: 0x18181b, accentColor: 0xa855f7, shaftColor: 0x3b0764, gripColor: 0xe879f9,
    swatch: 'from-purple-600 via-fuchsia-500 to-zinc-950',
  },
  nf1000z: {
    id: 'nf1000z', short: '1000Z', name: '에어록스 나노블래스트 1000Z', balance: '⚡ 헤드라이트', tagline: '라이트닝 옐로우 · 초고속 드라이브',
    pwr: 7, ctrl: 7, spd: 10, powerMul: 0.98, ctrlMul: 0.98, speedMul: 1.08,
    frameColor: 0xfacc15, accentColor: 0x0f172a, shaftColor: 0x111827, gripColor: 0x0f172a,
    swatch: 'from-yellow-400 via-amber-400 to-slate-950',
  },
  axforce100: {
    id: 'axforce100', short: '액포100', name: '타이탄 액스포스 100', balance: '🔥 헤드헤비', tagline: '스피드 헤드헤비 · 빠른 연타 공격',
    pwr: 9, ctrl: 7, spd: 8, powerMul: 1.05, ctrlMul: 0.98, speedMul: 1.01,
    frameColor: 0x111827, accentColor: 0xd97706, shaftColor: 0x18181b, gripColor: 0xfacc15,
    swatch: 'from-amber-500 via-yellow-600 to-zinc-950',
  },
  dragon_gold: {
    id: 'dragon_gold', short: '드래곤G', name: '드래곤 24K 골드 에디션', balance: '🔥 헤드헤비', tagline: '한정판 골드 · 균형 공격형 (24P 공정)',
    pwr: 9, ctrl: 8, spd: 7, powerMul: 1.05, ctrlMul: 1.02, speedMul: 0.97,
    frameColor: 0xfacc15, accentColor: 0xe11d48, shaftColor: 0xd97706, gripColor: 0xfef08a,
    swatch: 'from-yellow-300 via-amber-400 to-rose-600',
  },
};


export const STORY_STAGES = [
  // Chapter 1: Local & National Amateur (Green Court — welcoming curve to master basics & Net Push)
  { idx: 0,  ch: 1, theme: 'green', style: 'clear',     styleTag: '기본 클리어형',   icon: '🏟️', short: '동네 친선전', name: '1. 동네 체육관 친선전',         rival: '김동네',    diff: 'easy',   spd: 0.40, react: 0.42, err: 0.72, reachMul: 0.76, hitWindow: 1.10, missSmash: 0.38, paceSlow: 1.18, smashProb: 0.06, cornerAim: 0.25, jumpProb: 0.00, pts: 7,  reward: 120,  intro: '"가볍게 몸부터 풀어볼까요? 길게 클리어 갑니다!"', winQuote: '"와, 기본기가 탄탄하시네요!"', desc: '입문 · 서브를 받아주며 재미있게 랠리하는 첫 데뷔전' },
  { idx: 1,  ch: 1, theme: 'green', style: 'defense',   styleTag: '안정 수비형',     icon: '🏘️', short: '구청장기',    name: '2. 구청장기 배드민턴 대회',      rival: '최동호',    diff: 'easy',   spd: 0.44, react: 0.38, err: 0.62, reachMul: 0.80, hitWindow: 1.07, missSmash: 0.32, paceSlow: 1.14, smashProb: 0.11, cornerAim: 0.34, jumpProb: 0.04, pts: 7,  reward: 160,  intro: '"내 하이클리어 수비는 쉽게 안 뚫릴 걸요?"', winQuote: '"끝까지 밀어붙이는 힘이 대단하군요!"', desc: '초급 · 안정적인 수비를 뚫고 첫 구청장기 트로피에 도전' },
  { idx: 2,  ch: 1, theme: 'green', style: 'corner',    styleTag: '좌우 코너형',     icon: '🎖️', short: '시·도 대회',  name: '3. 시·도 동호인 대회',           rival: '이클럽',    diff: 'easy',   spd: 0.49, react: 0.34, err: 0.54, reachMul: 0.83, hitWindow: 1.04, missSmash: 0.26, paceSlow: 1.10, smashProb: 0.18, cornerAim: 0.48, jumpProb: 0.10, pts: 7,  reward: 210,  intro: '"좌우 코너로 흔들릴 준비 되셨나요?"', winQuote: '"풋워크가 정말 빠르시네요!"', desc: '초중급 · 좌우 코스 공략에 맞서는 시·도 토너먼트' },
  { idx: 3,  ch: 1, theme: 'green', style: 'net',       styleTag: '헤어핀 집요형',   icon: '🏅', short: '전국 동호인', name: '4. 전국 동호인 최강전',          rival: '박에이스',  diff: 'normal', spd: 0.54, react: 0.30, err: 0.45, reachMul: 0.86, hitWindow: 1.01, missSmash: 0.20, paceSlow: 1.07, smashProb: 0.24, cornerAim: 0.56, jumpProb: 0.16, pts: 7,  reward: 280,  intro: '"네트 앞 헤어핀 승부, 자신 있나요?"', winQuote: '"네트 앞 싸움에서 완패했습니다!"', desc: '중수 · 네트 앞 헤어핀·드롭에 네트 푸시로 응수하세요' },
  // Chapter 2: Elite & International Tour (Blue Court — Driven Clear & Counter Drive battles!)
  { idx: 4,  ch: 2, theme: 'blue',  style: 'drive',     styleTag: '드리븐·드라이브', icon: '🏫', short: '대학 선수권', name: '5. 대학 연맹 선수권',            rival: '한대학',    diff: 'normal', spd: 0.59, react: 0.27, err: 0.38, reachMul: 0.89, hitWindow: 0.99, missSmash: 0.15, paceSlow: 1.04, smashProb: 0.34, cornerAim: 0.64, jumpProb: 0.24, pts: 11, reward: 340,  intro: '"빠른 드라이브와 드리븐 클리어 속도를 따라와 보세요!"', winQuote: '"스피드 싸움에서 밀리다니..."', desc: '엘리트 입문 · 눈 깜짝할 새 오가는 드라이브·드리븐 난타전' },
  { idx: 5,  ch: 2, theme: 'blue',  style: 'smash',     styleTag: '강스매시 공격형', icon: '🇰🇷', short: '전국체전',    name: '6. 전국체육대회 (전국체전)',     rival: '정실업',    diff: 'normal', spd: 0.64, react: 0.24, err: 0.32, reachMul: 0.91, hitWindow: 0.96, missSmash: 0.12, paceSlow: 1.01, smashProb: 0.48, cornerAim: 0.70, jumpProb: 0.36, pts: 11, reward: 420,  intro: '"실업팀 강스매시, 카운터로 받아칠 수 있겠나?"', winQuote: '"실업팀 레벨을 넘어서셨군요!"', desc: '실업팀 · 강스매시를 퍼펙트 카운터 드라이브로 받아쳐 보세요' },
  { idx: 6,  ch: 2, theme: 'blue',  style: 'jumpsmash', styleTag: '점프 스매시형',   icon: '🔥', short: '코리아 오픈', name: '7. 코리아 오픈 (슈퍼500)',       rival: '최국대',    diff: 'normal', spd: 0.70, react: 0.21, err: 0.26, reachMul: 0.93, hitWindow: 0.93, missSmash: 0.08, paceSlow: 0.98, smashProb: 0.58, cornerAim: 0.76, jumpProb: 0.52, pts: 11, reward: 520,  intro: '"홈 팬들 앞에서 점프 스매시 꽂아드립니다!"', winQuote: '"진짜 국가대표 에이스가 탄생했군요!"', desc: '국가대표 · 홈 관중 앞에서 펼치는 국제 슈퍼500 오픈전' },
  { idx: 7,  ch: 2, theme: 'blue',  style: 'iron',      styleTag: '철벽 풋워크형',   icon: '🌸', short: '재팬 오픈',   name: '8. 재팬 오픈 (슈퍼750)',         rival: '사토 켄',   diff: 'hard',   spd: 0.76, react: 0.19, err: 0.21, reachMul: 0.95, hitWindow: 0.90, missSmash: 0.06, paceSlow: 0.96, smashProb: 0.54, cornerAim: 0.82, jumpProb: 0.48, pts: 11, reward: 620,  intro: '"포기하지 않는 풋워크로 끝까지 받아내겠습니다!"', winQuote: '"완벽한 드리븐·코너 공략에 두 손 들었습니다!"', desc: '슈퍼750 · 철벽 수비벽을 드리븐 클리어와 페인트로 흔드세요' },
  // Chapter 3: World Legend (Gold-Crimson Arena — Full-arsenal World Tour Bosses!)
  { idx: 8,  ch: 3, theme: 'gold',  style: 'stamina',   styleTag: '긴 랠리 압박형',  icon: '🌏', short: '아시안게임',  name: '9. 아시안게임 결승전',           rival: '리 천',     diff: 'hard',   spd: 0.82, react: 0.17, err: 0.16, reachMul: 0.96, hitWindow: 0.88, missSmash: 0.04, paceSlow: 0.94, smashProb: 0.64, cornerAim: 0.86, jumpProb: 0.60, pts: 11, reward: 750,  intro: '"끝없는 랠리 체력전, 버틸 수 있겠나?"', winQuote: '"아시아 최강의 자리를 넘겨주마."', desc: '아시아 톱 · 아시아 최강자와의 금메달 결정전' },
  { idx: 9,  ch: 3, theme: 'gold',  style: 'feint',     styleTag: '페인트 변칙형',   icon: '👑', short: '전영 오픈',   name: '10. 전영 오픈 (ROYAL OPEN)',     rival: '로열 킹',   diff: 'hard',   spd: 0.87, react: 0.15, err: 0.13, reachMul: 0.98, hitWindow: 0.86, missSmash: 0.02, paceSlow: 0.92, smashProb: 0.70, cornerAim: 0.90, jumpProb: 0.68, pts: 11, reward: 900,  intro: '"예측할 수 없는 변칙 페인트와 드리븐을 보여주지."', winQuote: '"로열 코트의 새로운 주인이시군요!"', desc: '월드 투어 · 세계 최고 권위 대회 4강 변칙 승부' },
  { idx: 10, ch: 3, theme: 'gold',  style: 'power',     styleTag: '초고속 파워형',   icon: '🏆', short: '투어 파이널', name: '11. 월드 투어 파이널',           rival: '빅터 노르드',diff: 'hard',  spd: 0.92, react: 0.13, err: 0.10, reachMul: 0.99, hitWindow: 0.84, missSmash: 0.01, paceSlow: 0.90, smashProb: 0.80, cornerAim: 0.93, jumpProb: 0.80, pts: 11, reward: 1050, intro: '"세계 최강의 타구 속도를 버텨봐!"', winQuote: '"믿을 수 없는 반응 속도군!"', desc: '왕중왕전 · 세계 랭킹 최상위 8인만 출전하는 결승 무대' },
  { idx: 11, ch: 3, theme: 'gold',  style: 'legend',    styleTag: '전설 올라운더',   icon: '🥇', short: '올림픽 결승', name: '12. 올림픽 결승전 (FINAL GOLD)', rival: '월드 챔프', diff: 'hard',   spd: 0.96, react: 0.11, err: 0.08, reachMul: 1.00, hitWindow: 0.82, missSmash: 0.00, paceSlow: 0.88, smashProb: 0.84, cornerAim: 0.95, jumpProb: 0.86, pts: 11, reward: 1400, intro: '"금메달은 단 하나. 모든 기술을 쏟아부어 승부하자!"', winQuote: '"당신이 진정한 배드민턴 세계 챔피언입니다!"', desc: '전설 · 세계 정상을 가리는 올림픽 금메달 최종 결승!' },
];


export const CHAR_PRESETS = {
  taeo:    { id: 'taeo',    name: '태오', isFemale: false, hair: 0xf97316, skin: 0xffd4b2, defTop: 0xffffff, defSleeve: 0xf8fafc, defShorts: 0x1e293b, defShoe: 0x2563eb, defBand: 0x1d4ed8, defTrim: 0xf97316, borderCls: 'bg-sky-500/35 border-sky-400' },
  taehee:  { id: 'taehee',  name: '태희', isFemale: true,  hair: 0xf43f5e, skin: 0xffdcc4, defTop: 0xffffff, defSleeve: 0x0f172a, defShorts: 0x1e293b, defShoe: 0xf43f5e, defBand: 0xf8fafc, defTrim: 0xfacc15, borderCls: 'bg-rose-500/35 border-rose-400' },
  minjun:  { id: 'minjun',  name: '태오', isFemale: false, hair: 0xf97316, skin: 0xffd4b2, defTop: 0xffffff, defSleeve: 0xf8fafc, defShorts: 0x1d4ed8, defShoe: 0x2563eb, defBand: 0x1d4ed8, defTrim: 0xf97316, borderCls: 'bg-sky-500/35 border-sky-400' },
  seoyeon: { id: 'seoyeon', name: '태희', isFemale: true,  hair: 0xf43f5e, skin: 0xffdcc4, defTop: 0xffffff, defSleeve: 0x0f172a, defShorts: 0x1e293b, defShoe: 0xf43f5e, defBand: 0xf8fafc, defTrim: 0xfacc15, borderCls: 'bg-rose-500/35 border-rose-400' },
  jia:     { id: 'jia',     name: '태희', isFemale: true,  hair: 0x1e293b, skin: 0xffe0cc, defTop: 0xf97316, defSleeve: 0xf8fafc, defShorts: 0x0f172a, defShoe: 0xf97316, defBand: 0xf97316, defTrim: 0xfacc15, borderCls: 'bg-orange-500/35 border-orange-400' },
};

export const SKIN_PALETTES = [
  { id: 'orig',    name: '오리지널 피부', hex: '#f4c7a3', warm: null, isOriginal: true },
  { id: 'ivory',   name: '밝은 아이보리', hex: '#ffe3ce', warm: [255, 227, 206] },
  { id: 'peach',   name: '생기 피치',     hex: '#ffd3b0', warm: [255, 211, 176] },
  { id: 'apricot', name: '내추럴 살구',   hex: '#f5be95', warm: [245, 190, 149] },
  { id: 'honey',   name: '허니 베이지',   hex: '#e2a474', warm: [226, 164, 116] },
  { id: 'tan',     name: '스포티 브론즈', hex: '#c58354', warm: [197, 131, 84]  },
  { id: 'cocoa',   name: '딥 코코아',     hex: '#9a613c', warm: [154, 97, 60]   },
];

export const HAIR_PALETTES = [
  { id: 'orig',   name: '오리지널',     hex: '#f97316', c1: null,      c2: null,      isOriginal: true },
  { id: 'black',  name: '내추럴 블랙',  hex: '#1e2430', c1: '#1e2430', c2: '#475569' },
  { id: 'brown',  name: '초코 브라운',  hex: '#6d3f26', c1: '#6d3f26', c2: '#b07848' },
  { id: 'orange', name: '선셋 오렌지',  hex: '#f97316', c1: '#f97316', c2: '#fdba74' },
  { id: 'rose',   name: '로즈 체리',    hex: '#e11d48', c1: '#e11d48', c2: '#fda4af' },
  { id: 'gold',   name: '골드 블론드',  hex: '#eab308', c1: '#eab308', c2: '#fef08a' },
  { id: 'ash',    name: '애쉬 실버',    hex: '#cbd5e1', c1: '#cbd5e1', c2: '#f8fafc' },
  { id: 'blue',   name: '딥 블루',      hex: '#2563eb', c1: '#2563eb', c2: '#60a5fa' },
];


export const SHOP_ITEMS = {
  outfit: [
    { id: 'default',        brand: 'BASIC',    wear: 'plain',      wearLabel: '👕 기본복',   name: '기본 무지 화이트티 & 블랙 쇼츠',  price: 0,   c1: '#ffffff', c2: '#111827', c3: '#e2e8f0', top: 0xffffff, sleeve: 0xffffff, shorts: 0x111827, trim: 0xe2e8f0 },
    { id: 'kor_red',        brand: 'STRIDER',    wear: 'grad_red',   wearLabel: '🏆 게임웨어', name: '스트라이더 ST-10 레드 그라데이션',   price: 450, c1: '#111827', c2: '#dc2626', c3: '#f8fafc', top: 0x111827, sleeve: 0x111827, shorts: 0x0f172a, trim: 0xef4444 },
    { id: 'ynx_kor_wht',    brand: 'AEROX',    wear: 'sidemesh',   wearLabel: '🏆 게임웨어', name: '에어록스 KR-26 국대 네이비·민트',  price: 600, c1: '#163a6b', c2: '#a7f3d0', c3: '#f8fafc', top: 0x163a6b, sleeve: 0x163a6b, shorts: 0xa7f3d0, trim: 0xa7f3d0 },
    { id: 'ynx_peach',      brand: 'AEROX',    wear: 'sidemesh',   wearLabel: '🏆 게임웨어', name: '에어록스 KR-26 국대 피치·핑크',    price: 650, c1: '#fcd5ce', c2: '#f4a8b8', c3: '#1e293b', top: 0xfcd5ce, sleeve: 0xfcd5ce, shorts: 0xe69db3, trim: 0xf4a8b8 },
    { id: 'emerald_pro',    brand: 'VECTRA',   wear: 'grad_pink',  wearLabel: '🏆 게임웨어', name: '벡트라 핑크·블랙 그라데이션',      price: 850, c1: '#f8fafc', c2: '#ec4899', c3: '#18181b', top: 0xf8fafc, sleeve: 0xf8fafc, shorts: 0x1e293b, trim: 0xec4899 },
    { id: 'royal_gold',     brand: 'AEROX',    wear: 'black_flare',wearLabel: '🏆 게임웨어', name: '에어록스 AX-26 블랙·마젠타',       price: 1150, c1: '#111827', c2: '#f8fafc', c3: '#ec4899', top: 0x111827, sleeve: 0x111827, shorts: 0xf8fafc, trim: 0xeab308 },
    { id: 'cyber_neon',     brand: 'VECTRA',   wear: 'game',       wearLabel: '🏆 게임웨어', name: '벡트라 드래곤파이어 II 프로 게임웨어',     price: 1900, c1: '#7e22ce', c2: '#06b6d4', c3: '#a3e635', top: 0x7e22ce, sleeve: 0x06b6d4, shorts: 0x1e1b4b, trim: 0xa3e635 },
    { id: 'cas_ynx_cream',  brand: 'AEROX',    wear: 'cas_court',  wearLabel: '👕 캐주얼',   name: '에어록스 AX-25 코트 백프린트 티',  price: 550, c1: '#f8fafc', c2: '#10b981', c3: '#2563eb', top: 0xf8fafc, sleeve: 0xf8fafc, shorts: 0x0f172a, trim: 0x2563eb },
    { id: 'cas_vic_mint',   brand: 'TECHPRO', wear: 'cas_mascot', wearLabel: '👕 캐주얼',   name: '테크프로 25SS 스카이 캐릭터 티',price: 700, c1: '#dbeafe', c2: '#1e3a8a', c3: '#f59e0b', top: 0xdbeafe, sleeve: 0xdbeafe, shorts: 0x1e293b, trim: 0x1e3a8a },
    { id: 'cas_vic_over',   brand: 'VECTRA',   wear: 'casual',     wearLabel: '👕 캐주얼',   name: '벡트라 GAME ROUTINE 오버핏 티',   price: 800, c1: '#334155', c2: '#e2e8f0', c3: '#c084fc', top: 0x334155, sleeve: 0x334155, shorts: 0x0f172a, trim: 0xc084fc },
    { id: 'cas_ynx_anorak', brand: 'AEROX',    wear: 'anorak',     wearLabel: '🧥 아노락',   name: '에어록스 26 하프집 아노락 웜업',   price: 1100, c1: '#1e3a8a', c2: '#f8fafc', c3: '#f97316', top: 0x1e3a8a, sleeve: 0xf8fafc, shorts: 0x0f172a, trim: 0xf97316 },
    { id: 'story_kor_pro',  brand: 'STORY 12★',wear: 'pro_kor',    wearLabel: '🏆 스토리 한정', name: '국가대표 스페셜 에디션 (12★)', price: 0, storyOnly: true, c1: '#1d2d4e', c2: '#7f1d2e', c3: '#f8fafc', top: 0x1d2d4e, sleeve: 0x1d2d4e, shorts: 0x182542, trim: 0xf8fafc },
    { id: 'story_olympic_gold', brand: 'STORY 36★', wear: 'black_flare', wearLabel: '👑 스토리 한정', name: '올림픽 골드 챔피언 (36★)', price: 0, storyOnly: true, c1: '#111827', c2: '#fde047', c3: '#f59e0b', top: 0x111827, sleeve: 0xfacc15, shorts: 0x111827, trim: 0xfde047 },
    { id: 'street_denim_wht',   brand: 'STREET',   wear: 'casual',      wearLabel: '👖 캐주얼 의류', name: '와이드 중청 데님 & 화이트 오버핏 티', price: 850, longPants: true, pantsStyle: 'denim',   c1: '#f8fafc', c2: '#3b6ea5', c3: '#f59e0b', top: 0xf8fafc, sleeve: 0xf8fafc, shorts: 0x3b6ea5, trim: 0xd97706 },
    { id: 'street_denim_blk',   brand: 'STREET',   wear: 'sweatshirt',  wearLabel: '👖 캐주얼 의류', name: '흑청 데님 & 네이비 크루넥 맨투맨',   price: 950, longPants: true, longSleeve: true, pantsStyle: 'denim',   c1: '#1e3a5f', c2: '#27272a', c3: '#e2e8f0', top: 0x1e3a5f, sleeve: 0x1e3a5f, shorts: 0x27272a, trim: 0x334155 },
    { id: 'street_melange_set', brand: 'ATHLEISURE',wear: 'hoodie',     wearLabel: '🧥 멜란지 셋업', name: '멜란지 그레이 후드 츄리닝 셋업',     price: 1100, longPants: true, longSleeve: true, pantsStyle: 'melange', c1: '#cbd5e1', c2: '#94a3b8', c3: '#f8fafc', top: 0xcbd5e1, sleeve: 0xcbd5e1, shorts: 0xb8c2cc, trim: 0x94a3b8 },
    { id: 'street_cream_jogger',brand: 'ATHLEISURE',wear: 'sweatshirt', wearLabel: '🧥 애슬레저',    name: '오트밀 크림 맨투맨 & 차콜 조거 셋업', price: 1000, longPants: true, longSleeve: true, pantsStyle: 'melange', c1: '#f5f0e6', c2: '#334155', c3: '#1e293b', top: 0xf5f0e6, sleeve: 0xf5f0e6, shorts: 0x334155, trim: 0x1e293b },
    { id: 'street_track_navy',  brand: 'RETRO',    wear: 'track',       wearLabel: '🏃 트랙 츄리닝', name: '레트로 네이비 2줄 트랙 셋업',        price: 1150, longPants: true, longSleeve: true, pantsStyle: 'track',   c1: '#0f172a', c2: '#f8fafc', c3: '#38bdf8', top: 0x0f172a, sleeve: 0x0f172a, shorts: 0x0f172a, trim: 0xf8fafc },
  ],
  shoe: [
    { id: 'default',      brand: 'BASIC',  name: '기본 무지 화이트 운동화', price: 0,   c1: '#f8fafc', c2: '#e2e8f0', c3: '#cbd5e1', color: 0xf8fafc },
    { id: 'ynx_65z4',     brand: 'AEROX',  name: '에어록스 65X4 화이트·오렌지', price: 450, c1: '#f8fafc', c2: '#f97316', c3: '#d97706', color: 0xf8fafc },
    { id: 'ynx_65z3_bl',  brand: 'AEROX',  name: '에어록스 65X3 오션블루',    price: 700, c1: '#0284c7', c2: '#38bdf8', c3: '#f8fafc', color: 0x0284c7 },
    { id: 'lime_volt',    brand: 'VECTRA', name: '벡트라 A970 니트로 라임',   price: 950, c1: '#84cc16', c2: '#111827', c3: '#fde047', color: 0x84cc16 },
    { id: 'crimson_fire', brand: 'AEROX',  name: '에어록스 캐스케이드 프로 레드',   price: 1250, c1: '#ef4444', c2: '#18181b', c3: '#facc15', color: 0xef4444 },
    { id: 'gold_24k',     brand: 'VECTRA', name: '벡트라 V9200 24K 골드',    price: 1800, c1: '#facc15', c2: '#18181b', c3: '#f8fafc', color: 0xfacc15 },
  ],
  racket: [
    { id: 'starter',     brand: 'BASIC',  name: '기본 입문 라켓 (무지)',       price: 0,   c1: '#475569', c2: '#e2e8f0', c3: '#334155' },
    { id: 'bs12',        brand: 'VECTRA', name: '벡트라 블레이드소드 12 프로', price: 350, c1: '#1d4ed8', c2: '#f8fafc', c3: '#facc15' },
    { id: 'arc11pro',    brand: 'AEROX',  name: '에어록스 아크블레이드 11 프로', price: 400, c1: '#334155', c2: '#e11d48', c3: '#f8fafc' },
    { id: 'ax77pro',     brand: 'AEROX',  name: '에어록스 아스트라 77 프로', price: 600, c1: '#f97316', c2: '#111827', c3: '#f8fafc' },
    { id: 'ax88dpro',    brand: 'AEROX',  name: '에어록스 아스트라 88D 프로', price: 800, c1: '#0f172a', c2: '#38bdf8', c3: '#cbd5e1' },
    { id: 'nf700pro',    brand: 'AEROX',  name: '에어록스 나노블래스트 700 프로', price: 900, c1: '#3b0764', c2: '#38bdf8', c3: '#f8fafc' },
    { id: 'ars100x',     brand: 'VECTRA', name: '벡트라 오라스피드 100X',   price: 1050, c1: '#f8fafc', c2: '#2dd4bf', c3: '#facc15' },
    { id: 'ax100zz',     brand: 'AEROX',  name: '에어록스 아스트라 100ZZ',  price: 1300, c1: '#991b1b', c2: '#f8fafc', c3: '#1e3a8a' },
    { id: 'ryuga2p',     brand: 'VECTRA', name: '벡트라 드래곤파이어 2 프로', price: 1550, c1: '#18181b', c2: '#a855f7', c3: '#e879f9' },
    { id: 'nf1000z',     brand: 'AEROX',  name: '에어록스 나노블래스트 1000Z',  price: 1850, c1: '#facc15', c2: '#0f172a', c3: '#fde047' },
    { id: 'dragon_gold', brand: 'LIMIT',  name: '드래곤 24K 골드 에디션',   price: 2700, c1: '#facc15', c2: '#e11d48', c3: '#fef08a' },
  ],
  acc: [
    { id: 'no_band',      brand: 'FREE',   hbStyle: 'off',     name: '미착용 (밴드 없음)',         price: 0,   c1: '#64748b', c2: '#94a3b8', c3: '#334155' },
    { id: 'none',         brand: 'TEAM',   hbStyle: 'pro',     name: '와이드 팀 스포츠 밴드',      price: 200, c1: '#2563eb', c2: '#f8fafc', c3: '#0f172a' },
    { id: 'wide_blk',     brand: 'PRO',    hbStyle: 'solid',   name: '와이드 블랙 스포츠 밴드',     price: 300, c1: '#18181b', c2: '#3f3f46', c3: '#09090b' },
    { id: 'wide_beige',   brand: 'STYLE',  hbStyle: 'ribbed',  name: '와이드 베이지 골지 밴드',     price: 400, c1: '#d6bc99', c2: '#b69772', c3: '#e8d5bb' },
    { id: 'wide_melange', brand: 'PRO',    hbStyle: 'melange', name: '쿨링 멜란지 그레이 밴드',     price: 450, c1: '#52525b', c2: '#e4e4e7', c3: '#18181b' },
    { id: 'kor_band',     brand: 'AEROX',  hbStyle: 'pro',     name: '에어록스 국대 와이드 레드',   price: 550, c1: '#dc2626', c2: '#ffffff', c3: '#111827' },
    { id: 'shades',       brand: 'PRO',    hbStyle: 'shades',  name: '프로 미러 스포츠 고글',       price: 650, c1: '#06b6d4', c2: '#0f172a', c3: '#38bdf8' },
    { id: 'gold_band',    brand: 'VECTRA', hbStyle: 'pro',     name: '벡트라 골드 와이드 밴드',     price: 1050, c1: '#18181b', c2: '#facc15', c3: '#d97706' },
    { id: 'crown',        brand: 'CHAMP',  hbStyle: 'crown',   name: '챔피언 황금 왕관',           price: 2700, c1: '#facc15', c2: '#f59e0b', c3: '#e11d48' },
  ],
  sleeve: [
    { id: 'none',       brand: 'FREE',     name: '미착용 (맨팔)',               price: 0,   c1: '#64748b', c2: '#94a3b8', c3: '#334155', color: null },
    { id: 'blk_pro',    brand: 'Z-GUARD',    name: '지-가드 암 슬리브 (블랙)',      price: 450, c1: '#111827', c2: '#38bdf8', c3: '#020617', color: 0x111827 },
    { id: 'wht_cool',   brand: 'Z-GUARD',    name: '지-가드 암 슬리브 (네이비)',    price: 550, c1: '#1e3a8a', c2: '#93c5fd', c3: '#0f172a', color: 0x1e3a8a },
    { id: 'red_kor',    brand: 'ENERCORE', name: '에너코어 C75 블랙 암 슬리브',  price: 800, c1: '#0f172a', c2: '#ef4444', c3: '#020617', color: 0x0f172a },
    { id: 'neon_cyan',  brand: 'ENERCORE', name: '에너코어 C75 화이트 암 슬리브',price: 950, c1: '#f8fafc', c2: '#334155', c3: '#cbd5e1', color: 0xf8fafc },
    { id: 'gold_slv',   brand: 'ENERCORE', name: '에너코어 C75 24K 골드 에디션',price: 1500, c1: '#facc15', c2: '#111827', c3: '#b45309', color: 0xfacc15 },
  ],
  legsleeve: [
    { id: 'none',      brand: 'FREE',     name: '미착용 (맨다리)',              price: 0,   c1: '#64748b', c2: '#94a3b8', c3: '#334155', color: null,     accent: null,     style: 'none' },
    { id: 'calf_blk',  brand: 'Z-GUARD',    name: '지-가드 카프 슬리브 프로', price: 500, c1: '#111827', c2: '#38bdf8', c3: '#020617', color: 0x111827, accent: 0x38bdf8, style: 'calf' },
    { id: 'calf_wht',  brand: 'Z-GUARD',    name: '지-가드 카프 슬리브 (네이비)',   price: 600, c1: '#1e3a8a', c2: '#e2e8f0', c3: '#0f172a', color: 0x1e3a8a, accent: 0xe2e8f0, style: 'calf' },
    { id: 'knee_pro',  brand: 'Z-GUARD',    name: '지-가드 ZG-MOTION 무릎 보호대', price: 800, c1: '#111827', c2: '#ef4444', c3: '#020617', color: 0x111827, accent: 0xef4444, style: 'knee' },
    { id: 'full_red',  brand: 'ENERCORE', name: '에너코어 C75 니·레그 슬리브',   price: 1100, c1: '#0f172a', c2: '#ef4444', c3: '#020617', color: 0x0f172a, accent: 0xef4444, style: 'full' },
    { id: 'full_gold', brand: 'ENERCORE', name: '에너코어 C75 화이트·골드 리미티드', price: 1550, c1: '#f8fafc', c2: '#eab308', c3: '#cbd5e1', color: 0xf8fafc, accent: 0xeab308, style: 'full' },
  ],
  wrist: [
    { id: 'none',       brand: 'FREE',     name: '미착용 (맨손목)',             price: 0,   c1: '#64748b', c2: '#94a3b8', c3: '#334155', color: null },
    { id: 'default',    brand: 'TEAM',     name: '팀 스포츠 손목 아대',         price: 150, c1: '#2563eb', c2: '#f8fafc', c3: '#1e3a8a', color: null },
    { id: 'ynx_wht',    brand: 'Z-GUARD',    name: '지-가드 울트라씬 리스트',     price: 350, c1: '#f8fafc', c2: '#1e3a8a', c3: '#cbd5e1', color: 0xf8fafc },
    { id: 'vic_lime',   brand: 'Z-GUARD',    name: '지-가드 리스트밴드 프로',       price: 550, c1: '#111827', c2: '#84cc16', c3: '#020617', color: 0x111827 },
    { id: 'red_tape',   brand: 'ENERCORE', name: '에너코어 C75 손목 테이핑',     price: 700, c1: '#e11d48', c2: '#facc15', c3: '#881337', color: 0xe11d48 },
    { id: 'gold_wb',    brand: 'ENERCORE', name: '에너코어 24K 골드 리스트',     price: 1150, c1: '#facc15', c2: '#111827', c3: '#b45309', color: 0xfacc15 },
  ],
  hair: [
    { id: 'twoblock', brand: 'BASIC', name: '오리지널 기본 컬러',       price: 0,   isOriginal: true, c1: '#f97316', c2: '#fbbf24', c3: '#9a3412' },
    { id: 'ponytail', brand: 'BASIC', name: '오리지널 로즈 컬러',       price: 0,   isOriginal: true, c1: '#f43f5e', c2: '#fda4af', c3: '#881337' },
    { id: 'comma',    brand: 'COLOR', name: '시크 내추럴 블랙 염색',    price: 300, c1: '#1c1f26', c2: '#475569', c3: '#09090b' },
    { id: 'bob',      brand: 'COLOR', name: '다크 초코 브라운 염색',    price: 350, c1: '#5c341d', c2: '#a16207', c3: '#3b1d0e' },
    { id: 'wolf',     brand: 'COLOR', name: '애쉬 실버 그레이 염색',    price: 500, c1: '#cbd5e1', c2: '#f8fafc', c3: '#64748b' },
    { id: 'leaf',     brand: 'COLOR', name: '코발트 오션 블루 염색',    price: 500, c1: '#2563eb', c2: '#60a5fa', c3: '#1e3a8a' },
    { id: 'guile',    brand: 'COLOR', name: '24K 골드 블론드 염색',     price: 550, c1: '#eab308', c2: '#fef08a', c3: '#a16207' },
    { id: 'hippie',   brand: 'COLOR', name: '체리 와인 버건디 염색',    price: 550, c1: '#be123c', c2: '#fb7185', c3: '#881337' },
    { id: 'hime',     brand: 'COLOR', name: '라벤더 퍼플 애쉬 염색',    price: 600, c1: '#9333ea', c2: '#d8b4fe', c3: '#581c87' },
    { id: 'pomade',   brand: 'COLOR', name: '에메랄드 민트 염색',       price: 600, c1: '#10b981', c2: '#6ee7b7', c3: '#065f46' },
    { id: 'bald',     brand: 'COLOR', name: '플래티넘 스노우 화이트',   price: 650, c1: '#f1f5f9', c2: '#ffffff', c3: '#cbd5e1' },
  ],
  fx: [
    { id: 'default', brand: 'BASIC',     name: '기본 스파크 이펙트',         price: 0,   c1: '#38bdf8', c2: '#facc15', desc: '깔끔한 기본 타격 스파크' },
    { id: 'flame',   brand: 'EFFECT',    name: '🔥 파이어 스매시 이펙트',     price: 900, c1: '#f97316', c2: '#ef4444', desc: '강렬한 주황·레드 불꽃 궤적 & 스파크' },
    { id: 'ice',     brand: 'EFFECT',    name: '❄️ 프로스트 아이스 이펙트',   price: 950, c1: '#7dd3fc', c2: '#e0f2fe', desc: '시원한 빙결 크리스탈 궤적 & 스파크' },
    { id: 'emerald', brand: 'EFFECT',    name: '🍃 에메랄드 질풍 이펙트',     price: 1000, c1: '#34d399', c2: '#a7f3d0', desc: '청량한 에메랄드 바람 스파크' },
    { id: 'neon',    brand: 'TEST 1P',   name: '⚡ 사이버 네온 레전드 (테스트 1P)', price: 1,   storyOnly: false, c1: '#22d3ee', c2: '#c084fc', desc: '테스트용 1P 임시 개방 · 1.5배 타격 + ⚡ 득점 시 네온 빛기둥 피니시!' },
    { id: 'gold',    brand: 'TEST 1P',   name: '👑 황금 불꽃 레전드 (테스트 1P)',   price: 1,   storyOnly: false, c1: '#fde047', c2: '#f59e0b', desc: '테스트용 1P 임시 개방 · 1.8배 타격 + 👑 득점 시 황금 빛기둥·왕관 피니시!' },
  ],
};


export const RANK_TIERS = [
  { idx: 0,  min: 0,    next: 100,   name: '지역 E조', short: '지역 E', group: 'local',    letter: 'E',   c1: '#94a3b8', c2: '#475569', rim: '#cbd5e1', txt: '#f8fafc' },
  { idx: 1,  min: 100,  next: 200,   name: '지역 D조', short: '지역 D', group: 'local',    letter: 'D',   c1: '#d97706', c2: '#78350f', rim: '#fcd34d', txt: '#fef3c7' },
  { idx: 2,  min: 200,  next: 300,   name: '지역 C조', short: '지역 C', group: 'local',    letter: 'C',   c1: '#e2e8f0', c2: '#64748b', rim: '#ffffff', txt: '#0f172a' },
  { idx: 3,  min: 300,  next: 400,   name: '지역 B조', short: '지역 B', group: 'local',    letter: 'B',   c1: '#34d399', c2: '#065f46', rim: '#a7f3d0', txt: '#ecfdf5' },
  { idx: 4,  min: 400,  next: 500,   name: '지역 A조', short: '지역 A', group: 'local',    letter: 'A',   c1: '#38bdf8', c2: '#1d4ed8', rim: '#bae6fd', txt: '#f0f9ff' },
  { idx: 5,  min: 500,  next: 600,   name: '전국 E조', short: '전국 E', group: 'national', letter: 'E',   c1: '#fb923c', c2: '#9a3412', rim: '#fed7aa', txt: '#fff7ed' },
  { idx: 6,  min: 600,  next: 700,   name: '전국 D조', short: '전국 D', group: 'national', letter: 'D',   c1: '#facc15', c2: '#a16207', rim: '#fef08a', txt: '#422006' },
  { idx: 7,  min: 700,  next: 800,   name: '전국 C조', short: '전국 C', group: 'national', letter: 'C',   c1: '#22d3ee', c2: '#0e7490', rim: '#a5f3fc', txt: '#ecfeff' },
  { idx: 8,  min: 800,  next: 900,   name: '전국 B조', short: '전국 B', group: 'national', letter: 'B',   c1: '#a78bfa', c2: '#5b21b6', rim: '#ddd6fe', txt: '#f5f3ff' },
  { idx: 9,  min: 900,  next: 1000,  name: '전국 A조', short: '전국 A', group: 'national', letter: 'A',   c1: '#fb7185', c2: '#9f1239', rim: '#fecdd3', txt: '#fff1f2' },
  { idx: 10, min: 1000, next: 1100,  name: '준자강',   short: '준자강', group: 'semipro',  letter: '준',  c1: '#e879f9', c2: '#6d28d9', rim: '#f5d0fe', txt: '#ffffff' },
  { idx: 11, min: 1100, next: 99999, name: '자강',     short: '자강',   group: 'pro',      letter: '자강',c1: '#fde047', c2: '#dc2626', rim: '#fef08a', txt: '#ffffff' },
];


export const ACADEMY_LESSONS = [
  {
    id: 'footwork', title: '1. 기본 풋워크 & 홈 복귀', goal: 4, defaultDir: 'center',
    desc: '초록 목표(좌전위→중앙→우후위→중앙)를 차례대로 밟으며 중앙 복귀 감각을 익히세요!',
    tip: '💡 기초 핵심: 발 속도보다 치고 즉시 중앙(홈 포지션)으로 돌아오는 습관이 먼저입니다.',
  },
  {
    id: 'clear', title: '2. 하이 클리어 [기초]', goal: 3, defaultDir: 'center',
    desc: '중앙으로 일정하게 오는 공을 ☁️ 클리어(G)로 타이밍 맞춰 3번 넘겨보세요!',
    tip: '💡 기초 핵심: 방향은 신경 쓰지 말고, 노란 타이밍에 머리 앞쪽에서 길게 치는 감각에 집중하세요.',
  },
  {
    id: 'drop', title: '3. 컷 드롭 [기초]', goal: 3, defaultDir: 'center',
    desc: '중앙으로 오는 공을 🍃 드롭(H)으로 네트 바로 뒤에 3번 부드럽게 떨어뜨리세요!',
    tip: '💡 기초 핵심: 클리어와 같은 타이밍으로 들어가 부드럽게 톡 끊어 넘기는 느낌을 익히세요.',
  },
  {
    id: 'smash', title: '4. 점프 스매시 [기초]', goal: 3, defaultDir: 'center',
    desc: '높게 뜬 찬스볼에 맞춰 ⬆ 점프(Space) 후 공중에서 🔥 스매시(F)로 3번 꽂아 넣으세요!',
    tip: '💡 기초 핵심: 공이 최고점에서 떨어지기 직전 점프해서 때리면 300km/h+ 강스매시가 터집니다.',
  },
  {
    id: 'feint', title: '5. 속임수 페인트 [기초]', goal: 2, defaultDir: 'center',
    desc: '점프 중 🍃 드롭 또는 지상에서 🍃 드롭 길게(PC E키)로 2번 속여 넘기세요!',
    tip: '💡 기초 핵심: 강스매시 자세로 속인 뒤 네트 앞에 뚝 떨어뜨리는 고급 기술입니다.',
  },
  {
    id: 'drivenClear', title: '6. 드리븐 클리어 [기초]', goal: 2, defaultDir: 'center',
    desc: '☁️ 클리어 버튼을 0.2초 살짝 길게(PC R키) 눌러 낮고 빠른 드리븐 클리어를 2번 보내세요!',
    tip: '💡 기초 핵심: 버튼이 파랗게 빛나며 [💨 드리븐!]으로 바뀌면 발동 준비 완료! 상대 머리 위로 빠르게 꽂힙니다.',
  },
  {
    id: 'course', title: '7. [심화] 좌·중·우 코스 공략', goal: 3, defaultDir: 'center',
    courses: [{ name: '왼쪽 코스', x: -1.75, z: -4.85 }, { name: '가운데 코스', x: 0, z: -5.15 }, { name: '오른쪽 코스', x: 1.75, z: -4.85 }],
    desc: '이제 방향키로 조준해 원하는 샷으로 상대 코트 노란 타깃(좌→중→우)을 3번 맞히세요!',
    tip: '💡 심화 핵심: 타격 순간 방향키를 왼쪽·가운데·오른쪽으로 누르면 원하는 코너로 꺾입니다.',
  },
  {
    id: 'multi', title: '8. [실전] 끝선 6코너 & 홈 복귀', goal: 5, defaultDir: 'edge',
    desc: '머신이 아웃라인 끝선까지 보내는 공을 5번 인(IN)으로 받아내고 즉시 중앙 복귀하세요!',
    tip: '💡 실전 핵심: 코너로 이동해 치자마자 파란 홈 포지션 원으로 돌아와 다음 공을 준비하세요.',
  },
];


export const FOOTWORK_TARGETS = [
  { x: -1.85, z: 1.75 },
  { x: 0.0,   z: 3.35 },
  { x: 1.95,  z: 5.55 },
  { x: 0.0,   z: 3.35 },
];

export const ACHIEVEMENT_TITLES = [
  { id: 'rookie',          name: '🏸 신입 동호인',       desc: '하이클리어 첫 입문 기본 칭호',           stat: 'always',    target: 1,  cls: 'bg-slate-800/90 border-slate-500/70 text-slate-200' },
  { id: 'smash_king',      name: '🔥 스매시 폭격기',     desc: '누적 스매시 20회 성공',                 stat: 'smashes',   target: 20, cls: 'bg-amber-500/25 border-amber-400 text-amber-200' },
  { id: 'perfect_machine', name: '⚡ 퍼펙트 머신',       desc: '누적 퍼펙트 타이밍 15회 성공',          stat: 'perfects',  target: 15, cls: 'bg-sky-500/25 border-sky-400 text-sky-200' },
  { id: 'net_killer',      name: '💥 네트 킬러',         desc: '헤어핀·드롭에 네트 푸시 5회 성공',      stat: 'netPushes', target: 5,  cls: 'bg-rose-500/25 border-rose-400 text-rose-200' },
  { id: 'counter_master',  name: '🛡️ 카운터 장인',       desc: '강스매시 카운터 드라이브 5회 성공',     stat: 'counters',  target: 5,  cls: 'bg-cyan-500/25 border-cyan-400 text-cyan-200' },
  { id: 'deuce_clutch',    name: '👑 듀스 승부사',       desc: '듀스 접전 경기 1회 승리',               stat: 'deuceWins', target: 1,  cls: 'bg-violet-500/25 border-violet-400 text-violet-200' },
  { id: 'rally_wall',      name: '🧱 철벽 랠리왕',       desc: '한 랠리 12회 이상 연속 주고받기',       stat: 'maxRally',  target: 12, cls: 'bg-emerald-500/25 border-emerald-400 text-emerald-200' },
  { id: 'story_champ',     name: '🏆 하이클리어 레전드', desc: '스토리 투어 별 24★ 이상 달성',          stat: 'storyStars',target: 24, cls: 'bg-gradient-to-r from-amber-500/35 to-yellow-400/30 border-yellow-300 text-yellow-200' },
];
