// highclear v12.18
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
  { idx:  0, ch: 1, theme: 'green', style: 'clear', styleTag: '기본 클리어형', icon: '🏺', short: '이집트 오픈', city: '이집트 · 카이로', name: '1. 카이로 이집트 챌린지', rival: '오마르', diff: 'easy', spd: 0.38, react: 0.44, err: 0.74, reachMul: 0.75, hitWindow: 1.12, missSmash: 0.40, paceSlow: 1.20, smashProb: 0.05, cornerAim: 0.24, jumpProb: 0.00, pts: 7, reward: 120, intro: '"배드민턴 월드 투어의 첫 발! 가볍게 클리어로 풀어볼까요?"', winQuote: '"기본기가 정말 탄탄하시네요!"', desc: '입문 · 월드 투어 데뷔전, 여유로운 클리어 랠리' },
  { idx:  1, ch: 1, theme: 'green', style: 'defense', styleTag: '안정 수비형', icon: '🦁', short: '아프리칸 컵', city: '남아공 · 케이프타운', name: '2. 케이프타운 아프리칸 컵', rival: '타보', diff: 'easy', spd: 0.40, react: 0.43, err: 0.70, reachMul: 0.77, hitWindow: 1.11, missSmash: 0.38, paceSlow: 1.19, smashProb: 0.07, cornerAim: 0.28, jumpProb: 0.00, pts: 7, reward: 130, intro: '"내 하이클리어 수비는 쉽게 안 뚫릴 걸요?"', winQuote: '"끝까지 밀어붙이는 힘이 대단하군요!"', desc: '입문 · 안정적인 수비를 뚫고 첫 트로피에 도전' },
  { idx:  2, ch: 1, theme: 'green', style: 'corner', styleTag: '좌우 코너형', icon: '🏝️', short: '모리셔스 오픈', city: '모리셔스', name: '3. 포트루이스 모리셔스 오픈', rival: '줄리앙', diff: 'easy', spd: 0.42, react: 0.41, err: 0.67, reachMul: 0.78, hitWindow: 1.10, missSmash: 0.36, paceSlow: 1.18, smashProb: 0.09, cornerAim: 0.30, jumpProb: 0.00, pts: 7, reward: 150, intro: '"좌우 코너로 흔들릴 준비 되셨나요?"', winQuote: '"풋워크가 정말 빠르시네요!"', desc: '초급 · 좌우 코스 공략에 맞서는 아일랜드 오픈' },
  { idx:  3, ch: 1, theme: 'green', style: 'net', styleTag: '헤어핀 감각형', icon: '🥝', short: '뉴질랜드 오픈', city: '뉴질랜드 · 오클랜드', name: '4. 오클랜드 뉴질랜드 오픈', rival: '에밀리', diff: 'easy', spd: 0.44, react: 0.40, err: 0.65, reachMul: 0.79, hitWindow: 1.09, missSmash: 0.35, paceSlow: 1.17, smashProb: 0.11, cornerAim: 0.33, jumpProb: 0.02, pts: 7, reward: 170, intro: '"네트 앞 헤어핀 승부, 자신 있나요?"', winQuote: '"네트 앞 싸움에서 완패했습니다!"', desc: '초급 · 네트 앞 헤어핀·드롭에 푸시로 응수' },
  { idx:  4, ch: 1, theme: 'green', style: 'drive', styleTag: '빠른 드라이브', icon: '🦘', short: '멜버른 클래식', city: '호주 · 멜버른', name: '5. 멜버른 빅토리아 클래식', rival: '리암', diff: 'easy', spd: 0.46, react: 0.39, err: 0.62, reachMul: 0.80, hitWindow: 1.08, missSmash: 0.33, paceSlow: 1.16, smashProb: 0.14, cornerAim: 0.36, jumpProb: 0.04, pts: 7, reward: 190, intro: '"빠른 드라이브 템포를 따라와 보세요!"', winQuote: '"드라이브 반응 속도가 훌륭하군요!"', desc: '초중급 · 공수 전환이 빠른 호주 투어 대결' },
  { idx:  5, ch: 1, theme: 'green', style: 'iron', styleTag: '끈질긴 수비형', icon: '⛵', short: '시드니 오픈', city: '호주 · 시드니', name: '6. 시드니 호주 오픈 슈퍼300', rival: '클로이', diff: 'easy', spd: 0.48, react: 0.38, err: 0.60, reachMul: 0.80, hitWindow: 1.08, missSmash: 0.31, paceSlow: 1.15, smashProb: 0.16, cornerAim: 0.38, jumpProb: 0.06, pts: 7, reward: 220, intro: '"오세아니아의 관문, 쉽게 통과할 순 없을 거예요!"', winQuote: '"대륙 투어를 정복할 실력이시네요!"', desc: '초중급 · 아프리카·오세아니아 최종 관문 결전' },
  { idx:  6, ch: 2, theme: 'green', style: 'net', styleTag: '네트 속공형', icon: '🦙', short: '페루 오픈', city: '페루 · 리마', name: '7. 리마 페루 인터내셔널', rival: '디에고', diff: 'normal', spd: 0.50, react: 0.37, err: 0.58, reachMul: 0.81, hitWindow: 1.07, missSmash: 0.29, paceSlow: 1.14, smashProb: 0.18, cornerAim: 0.40, jumpProb: 0.08, pts: 7, reward: 250, intro: '"남미 특유의 감각적인 네트 플레이를 받아보세요!"', winQuote: '"예측을 뛰어넘는 풋워크네요!"', desc: '중급 · 아메리카 투어 개막, 감각적인 네트전' },
  { idx:  7, ch: 2, theme: 'green', style: 'stamina', styleTag: '고지대 체력형', icon: '🌵', short: '멕시코 컵', city: '멕시코', name: '8. 멕시코시티 고지대 컵', rival: '마테오', diff: 'normal', spd: 0.52, react: 0.36, err: 0.55, reachMul: 0.82, hitWindow: 1.06, missSmash: 0.28, paceSlow: 1.13, smashProb: 0.20, cornerAim: 0.43, jumpProb: 0.11, pts: 7, reward: 280, intro: '"고지대의 빠른 셔틀과 끝없는 랠리를 버텨보시죠!"', winQuote: '"체력과 집중력이 대단합니다!"', desc: '중급 · 고지대 고속 셔틀 적응과 지구력 대결' },
  { idx:  8, ch: 2, theme: 'blue', style: 'jumpsmash', styleTag: '탄력 점프형', icon: '🏖️', short: '브라질 팬암', city: '브라질 · 리우', name: '9. 리우 브라질 팬암 오픈', rival: '가브리엘', diff: 'normal', spd: 0.53, react: 0.35, err: 0.53, reachMul: 0.83, hitWindow: 1.05, missSmash: 0.26, paceSlow: 1.12, smashProb: 0.23, cornerAim: 0.45, jumpProb: 0.13, pts: 11, reward: 310, intro: '"리우의 리듬처럼 탄력 넘치는 점프 스매시 갑니다!"', winQuote: '"리듬을 완전히 장악당했군요!"', desc: '중급 · 탄력 넘치는 점프 스매시와 다이빙 수비' },
  { idx:  9, ch: 2, theme: 'blue', style: 'corner', styleTag: '정밀 컨트롤형', icon: '🍁', short: '캐나다 오픈', city: '캐나다 · 토론토', name: '10. 토론토 캐나다 오픈 슈퍼500', rival: '미셸 리', diff: 'normal', spd: 0.55, react: 0.34, err: 0.51, reachMul: 0.84, hitWindow: 1.04, missSmash: 0.24, paceSlow: 1.12, smashProb: 0.25, cornerAim: 0.47, jumpProb: 0.16, pts: 11, reward: 340, intro: '"코트 네 구석을 빈틈없이 찔러드리겠습니다."', winQuote: '"코트 커버력이 정말 뛰어나시네요!"', desc: '중상급 · 정교한 4코너 배분과 완급 조절 대결' },
  { idx: 10, ch: 2, theme: 'blue', style: 'drive', styleTag: '초고속 플랫형', icon: '🌴', short: 'US 오픈', city: '미국 · LA', name: '11. LA US 오픈 슈퍼300', rival: '제이슨 킴', diff: 'normal', spd: 0.57, react: 0.33, err: 0.49, reachMul: 0.84, hitWindow: 1.03, missSmash: 0.23, paceSlow: 1.11, smashProb: 0.27, cornerAim: 0.49, jumpProb: 0.18, pts: 11, reward: 370, intro: '"숨 돌릴 틈 없는 플랫 드라이브 연타입니다!"', winQuote: '"반응 속도가 대단하네요!"', desc: '중상급 · 쉴 새 없이 몰아치는 플랫 드라이브 난타' },
  { idx: 11, ch: 2, theme: 'blue', style: 'smash', styleTag: '헤비 스매셔', icon: '🗽', short: '뉴욕 챌린지', city: '미국 · 뉴욕', name: '12. 뉴욕 매디슨 챌린지 결승', rival: '브라이언', diff: 'normal', spd: 0.59, react: 0.32, err: 0.47, reachMul: 0.85, hitWindow: 1.02, missSmash: 0.21, paceSlow: 1.10, smashProb: 0.30, cornerAim: 0.51, jumpProb: 0.21, pts: 11, reward: 410, intro: '"뉴욕의 밤, 강력한 스매시로 승부하자!"', winQuote: '"아메리카 대륙의 진정한 챔피언이시군요!"', desc: '상급 · 아메리카 최종 보스, 파워 스매시 대결' },
  { idx: 12, ch: 3, theme: 'blue', style: 'smash', styleTag: '공격적 압박형', icon: '💃', short: '스페인 마스터', city: '스페인 · 마드리드', name: '13. 마드리드 스페인 마스터즈', rival: '카롤리나', diff: 'normal', spd: 0.60, react: 0.31, err: 0.45, reachMul: 0.86, hitWindow: 1.01, missSmash: 0.20, paceSlow: 1.09, smashProb: 0.32, cornerAim: 0.53, jumpProb: 0.23, pts: 11, reward: 450, intro: '"공격이 최선의 수비! 첫 랠리부터 몰아붙입니다!"', winQuote: '"강한 압박을 이겨내셨군요!"', desc: '상급 · 유럽 투어 개막전, 빠른 템포의 공격전' },
  { idx: 13, ch: 3, theme: 'blue', style: 'defense', styleTag: '정교한 리시브형', icon: '🏰', short: '독일 오픈', city: '독일 · 뮐하임', name: '14. 뮐하임 독일 오픈 슈퍼300', rival: '막스 베버', diff: 'normal', spd: 0.62, react: 0.30, err: 0.43, reachMul: 0.87, hitWindow: 1.00, missSmash: 0.19, paceSlow: 1.08, smashProb: 0.34, cornerAim: 0.55, jumpProb: 0.26, pts: 11, reward: 480, intro: '"기계처럼 정확한 수비와 코스 배분을 보여주죠."', winQuote: '"빈틈을 파고드는 눈이 날카롭네요!"', desc: '상급 · 빈틈없는 수비를 뚫는 정밀 랠리전' },
  { idx: 14, ch: 3, theme: 'blue', style: 'corner', styleTag: '높은 타점 코스', icon: '🏔️', short: '스위스 오픈', city: '스위스 · 바젤', name: '15. 바젤 스위스 오픈 슈퍼300', rival: '루카스', diff: 'normal', spd: 0.64, react: 0.29, err: 0.41, reachMul: 0.87, hitWindow: 1.00, missSmash: 0.17, paceSlow: 1.07, smashProb: 0.37, cornerAim: 0.58, jumpProb: 0.29, pts: 11, reward: 520, intro: '"알프스처럼 높은 타점에서 내려꽂아 드립니다!"', winQuote: '"높은 타점도 완벽히 대처하시네요!"', desc: '고수 · 장신 선수의 높은 각도 스매시·드롭 공략' },
  { idx: 15, ch: 3, theme: 'blue', style: 'drive', styleTag: '고속 카운터형', icon: '🗼', short: '프렌치 오픈', city: '프랑스 · 파리', name: '16. 파리 프렌치 오픈 슈퍼750', rival: '레오 모로', diff: 'hard', spd: 0.66, react: 0.28, err: 0.39, reachMul: 0.88, hitWindow: 0.99, missSmash: 0.16, paceSlow: 1.06, smashProb: 0.39, cornerAim: 0.60, jumpProb: 0.31, pts: 11, reward: 560, intro: '"파리의 코트에서 우아하고 빠른 카운터를 맛보시죠."', winQuote: '"정말 멋진 경기였습니다, 브라보!"', desc: '고수 · 파리 슈퍼750, 숨 막히는 카운터 드라이브' },
  { idx: 16, ch: 3, theme: 'blue', style: 'power', styleTag: '북유럽 파워형', icon: '🦢', short: '덴마크 오픈', city: '덴마크 · 오덴세', name: '17. 오덴세 덴마크 오픈 슈퍼750', rival: '안데르스', diff: 'hard', spd: 0.67, react: 0.27, err: 0.37, reachMul: 0.89, hitWindow: 0.98, missSmash: 0.15, paceSlow: 1.05, smashProb: 0.41, cornerAim: 0.62, jumpProb: 0.34, pts: 11, reward: 600, intro: '"북유럽 파워 배드민턴의 진수를 보여주마!"', winQuote: '"북유럽 파워를 정면으로 돌파하다니!"', desc: '고수 · 유럽 최강국 덴마크 홈 코트 파워 승부' },
  { idx: 17, ch: 3, theme: 'gold', style: 'feint', styleTag: '클래식 변칙형', icon: '👑', short: '전영 오픈', city: '영국 · 버밍엄', name: '18. 버밍엄 전영 오픈 (ALL ENGLAND)', rival: '로열 킹', diff: 'hard', spd: 0.69, react: 0.26, err: 0.35, reachMul: 0.89, hitWindow: 0.97, missSmash: 0.13, paceSlow: 1.04, smashProb: 0.44, cornerAim: 0.64, jumpProb: 0.37, pts: 11, reward: 640, intro: '"100년 전통 로열 코트, 쉽게 내줄 수 없지."', winQuote: '"전영 오픈의 왕좌를 차지하셨군요!"', desc: '월드급 · 유럽 최종 보스, 세계 최고 권위 전영 오픈' },
  { idx: 18, ch: 4, theme: 'blue', style: 'net', styleTag: '변칙 헤어핀형', icon: '🌴', short: '하노이 오픈', city: '베트남 · 하노이', name: '19. 하노이 인터내셔널 챌린지', rival: '응우옌 민', diff: 'hard', spd: 0.71, react: 0.25, err: 0.33, reachMul: 0.90, hitWindow: 0.96, missSmash: 0.12, paceSlow: 1.03, smashProb: 0.46, cornerAim: 0.65, jumpProb: 0.40, pts: 11, reward: 680, intro: '"배드민턴 강국 동남아의 손목 스냅을 맛보세요!"', winQuote: '"네트 앞 반응 속도가 대단하네요!"', desc: '월드급 · 배드민턴 성지 동남아 투어 첫 관문' },
  { idx: 19, ch: 4, theme: 'blue', style: 'corner', styleTag: '대각 코스형', icon: '🛕', short: '방콕 마스터즈', city: '태국 · 방콕', name: '20. 방콕 타일랜드 오픈 슈퍼500', rival: '솜차이', diff: 'hard', spd: 0.72, react: 0.24, err: 0.32, reachMul: 0.91, hitWindow: 0.95, missSmash: 0.11, paceSlow: 1.02, smashProb: 0.49, cornerAim: 0.67, jumpProb: 0.42, pts: 11, reward: 720, intro: '"방콕의 열기 속에서 대각선 공략을 버텨보세요!"', winQuote: '"코트 장악력이 놀랍습니다!"', desc: '월드급 · 대각 드롭과 클리어가 교차하는 전술전' },
  { idx: 20, ch: 4, theme: 'blue', style: 'drive', styleTag: '드리븐 속공형', icon: '🦁', short: '싱가포르 오픈', city: '싱가포르', name: '21. 싱가포르 오픈 슈퍼750', rival: '탄 웨이', diff: 'hard', spd: 0.74, react: 0.23, err: 0.30, reachMul: 0.91, hitWindow: 0.94, missSmash: 0.10, paceSlow: 1.01, smashProb: 0.51, cornerAim: 0.69, jumpProb: 0.45, pts: 11, reward: 770, intro: '"실내 고속 셔틀 스피드를 따라올 수 있을까요?"', winQuote: '"속공 대응이 완벽하시네요!"', desc: '월드급 · 빠른 실내 코트 초고속 드라이브 난타전' },
  { idx: 21, ch: 4, theme: 'blue', style: 'smash', styleTag: '강스매시 공격형', icon: '🕌', short: '인디아 오픈', city: '인도 · 뉴델리', name: '22. 뉴델리 인디아 오픈 슈퍼750', rival: '아르준', diff: 'hard', spd: 0.76, react: 0.22, err: 0.28, reachMul: 0.92, hitWindow: 0.93, missSmash: 0.09, paceSlow: 1.00, smashProb: 0.54, cornerAim: 0.71, jumpProb: 0.48, pts: 11, reward: 810, intro: '"강력한 점프 스매시로 끝내주겠습니다!"', winQuote: '"내 스매시를 다 받아내다니!"', desc: '월드급 · 묵직한 강스매시를 카운터로 받아치는 승부' },
  { idx: 22, ch: 4, theme: 'gold', style: 'feint', styleTag: '손목 디셉션형', icon: '🗼', short: '말레이 오픈', city: '말레이시아', name: '23. 쿠알라룸푸르 말레이시아 슈퍼1000', rival: '리 쯔웨이', diff: 'hard', spd: 0.77, react: 0.21, err: 0.26, reachMul: 0.92, hitWindow: 0.93, missSmash: 0.08, paceSlow: 0.99, smashProb: 0.56, cornerAim: 0.73, jumpProb: 0.51, pts: 11, reward: 860, intro: '"어디로 날아갈지 끝까지 눈을 떼지 마세요."', winQuote: '"페이크에 전혀 속지 않으시군요!"', desc: '마스터 · 슈퍼1000 쿠알라룸푸르 디셉션 명승부' },
  { idx: 23, ch: 4, theme: 'gold', style: 'jumpsmash', styleTag: '폭발 점프스매시', icon: '🌋', short: '인도네시아', city: '인도네시아', name: '24. 자카르타 이스토라 세나얀 결전', rival: '안토니 진', diff: 'hard', spd: 0.79, react: 0.21, err: 0.24, reachMul: 0.93, hitWindow: 0.92, missSmash: 0.07, paceSlow: 0.98, smashProb: 0.58, cornerAim: 0.75, jumpProb: 0.54, pts: 11, reward: 900, intro: '"이스토라 만원 관중의 함성 속에서 버텨보시죠!"', winQuote: '"이스토라를 정복한 진정한 실력자시군요!"', desc: '마스터 · 배드민턴 성지 동남아 최종 보스 결전' },
  { idx: 24, ch: 5, theme: 'blue', style: 'feint', styleTag: '천재 디셉션형', icon: '🏮', short: '타이베이 오픈', city: '대만 · 타이베이', name: '25. 타이베이 오픈 슈퍼500', rival: '린 웨이', diff: 'hard', spd: 0.80, react: 0.20, err: 0.23, reachMul: 0.94, hitWindow: 0.91, missSmash: 0.06, paceSlow: 0.97, smashProb: 0.61, cornerAim: 0.77, jumpProb: 0.57, pts: 11, reward: 950, intro: '"동아시아 최강 무대에 온 걸 환영합니다!"', winQuote: '"예측을 완전히 깨부수시네요!"', desc: '마스터 · 최강 동아시아 투어 개막, 정교한 디셉션' },
  { idx: 25, ch: 5, theme: 'blue', style: 'drive', styleTag: '초고속 연타형', icon: '🏙️', short: '홍콩 오픈', city: '홍콩', name: '26. 홍콩 오픈 슈퍼500', rival: '웡 카이', diff: 'hard', spd: 0.82, react: 0.19, err: 0.21, reachMul: 0.94, hitWindow: 0.90, missSmash: 0.05, paceSlow: 0.96, smashProb: 0.63, cornerAim: 0.79, jumpProb: 0.60, pts: 11, reward: 1000, intro: '"숨 쉴 틈 없는 동아시아 고속 연타를 받아보시죠!"', winQuote: '"스피드 싸움에서 밀리다니..."', desc: '마스터 · 눈 깜짝할 새 오가는 드라이브 난타전' },
  { idx: 26, ch: 5, theme: 'gold', style: 'iron', styleTag: '무결점 풋워크', icon: '🌸', short: '재팬 오픈', city: '일본 · 도쿄', name: '27. 도쿄 재팬 오픈 슈퍼750', rival: '사토 켄', diff: 'hard', spd: 0.84, react: 0.18, err: 0.19, reachMul: 0.95, hitWindow: 0.89, missSmash: 0.04, paceSlow: 0.95, smashProb: 0.66, cornerAim: 0.81, jumpProb: 0.63, pts: 11, reward: 1040, intro: '"포기하지 않는 풋워크로 끝까지 받아내겠습니다!"', winQuote: '"완벽한 드리븐·코너 공략에 두 손 들었습니다!"', desc: '마스터 · 철벽 일본 수비벽을 뚫는 극한 랠리전' },
  { idx: 27, ch: 5, theme: 'gold', style: 'stamina', styleTag: '만리장성 압박형', icon: '🐉', short: '차이나 마스터', city: '중국 · 선전', name: '28. 선전 차이나 마스터즈 슈퍼750', rival: '천 롱위', diff: 'hard', spd: 0.85, react: 0.17, err: 0.17, reachMul: 0.95, hitWindow: 0.88, missSmash: 0.04, paceSlow: 0.95, smashProb: 0.68, cornerAim: 0.83, jumpProb: 0.66, pts: 11, reward: 1090, intro: '"끝없는 랠리 체력전, 버틸 수 있겠나?"', winQuote: '"체력과 정신력이 세계 최고 수준이군!"', desc: '레전드 · 중국 특유의 묵직한 랠리 압박전' },
  { idx: 28, ch: 5, theme: 'gold', style: 'power', styleTag: '슈퍼1000 보스', icon: '🏯', short: '차이나 슈퍼1000', city: '중국 · 베이징', name: '29. 베이징 차이나 오픈 슈퍼1000', rival: '리 천', diff: 'hard', spd: 0.87, react: 0.16, err: 0.16, reachMul: 0.96, hitWindow: 0.87, missSmash: 0.03, paceSlow: 0.94, smashProb: 0.71, cornerAim: 0.84, jumpProb: 0.69, pts: 11, reward: 1140, intro: '"세계 최강의 파워와 압박을 온몸으로 느껴봐라!"', winQuote: '"만리장성을 정면으로 돌파하다니!"', desc: '레전드 · 차이나 오픈 슈퍼1000 결승 빅매치' },
  { idx: 29, ch: 5, theme: 'gold', style: 'jumpsmash', styleTag: '대한민국 에이스', icon: '🇰🇷', short: '코리아 오픈', city: '한국 · 서울', name: '30. 서울 코리아 오픈 슈퍼500 결승', rival: '최국대', diff: 'hard', spd: 0.88, react: 0.15, err: 0.14, reachMul: 0.97, hitWindow: 0.86, missSmash: 0.02, paceSlow: 0.93, smashProb: 0.73, cornerAim: 0.86, jumpProb: 0.72, pts: 11, reward: 1190, intro: '"홈 팬들 앞에서 대한민국 국가대표 에이스와 붙어봅시다!"', winQuote: '"이제 세계 최강 월드 파이널로 갈 자격이 충분합니다!"', desc: '레전드 · 동아시아 최종 보스, 홈 코트 코리아 오픈 결승' },
  { idx: 30, ch: 6, theme: 'gold', style: 'power', styleTag: '초고속 스매셔', icon: '🏜️', short: '두바이 파이널', city: 'UAE · 두바이', name: '31. 두바이 월드 마스터즈', rival: '카림 알리', diff: 'hard', spd: 0.90, react: 0.14, err: 0.12, reachMul: 0.97, hitWindow: 0.85, missSmash: 0.02, paceSlow: 0.92, smashProb: 0.76, cornerAim: 0.88, jumpProb: 0.75, pts: 11, reward: 1240, intro: '"전 세계 최상위 8인만 모인 무대, 버틸 수 있겠나?"', winQuote: '"진정한 월드 클래스의 품격이군요!"', desc: '레전드 · 월드 투어 파이널 개막, 최정상급 파워전' },
  { idx: 31, ch: 6, theme: 'gold', style: 'jumpsmash', styleTag: '이스토라 킹', icon: '🔥', short: '자카르타 리턴', city: '인도네시아 · 자카르타', name: '32. 인도네시아 슈퍼1000 리턴매치', rival: '진팅 프로', diff: 'hard', spd: 0.92, react: 0.13, err: 0.11, reachMul: 0.98, hitWindow: 0.85, missSmash: 0.01, paceSlow: 0.91, smashProb: 0.78, cornerAim: 0.90, jumpProb: 0.78, pts: 11, reward: 1290, intro: '"지난번과는 차원이 다른 스피드를 보여주마!"', winQuote: '"완벽하게 한 수 위였어!"', desc: '레전드 · 동남아 최강자와의 월드 파이널 리벤지' },
  { idx: 32, ch: 6, theme: 'gold', style: 'iron', styleTag: '무결점 수비왕', icon: '🎌', short: '도쿄 파이널', city: '일본 · 도쿄', name: '33. 도쿄 월드 슈퍼 파이널', rival: '모모타 프로', diff: 'hard', spd: 0.93, react: 0.13, err: 0.09, reachMul: 0.98, hitWindow: 0.84, missSmash: 0.01, paceSlow: 0.90, smashProb: 0.81, cornerAim: 0.92, jumpProb: 0.81, pts: 11, reward: 1340, intro: '"단 하나의 실수도 허용하지 않는 수비를 보여주마!"', winQuote: '"완벽한 공략 앞에 두 손 들었습니다!"', desc: '레전드 · 무결점 수비벽을 뚫는 극한의 집중력전' },
  { idx: 33, ch: 6, theme: 'gold', style: 'power', styleTag: '세계선수권 챔프', icon: '❄️', short: '세계선수권 4강', city: '덴마크 · 코펜하겐', name: '34. 코펜하겐 세계선수권 결승', rival: '빅터 노르드', diff: 'hard', spd: 0.95, react: 0.12, err: 0.07, reachMul: 0.99, hitWindow: 0.83, missSmash: 0.00, paceSlow: 0.89, smashProb: 0.83, cornerAim: 0.93, jumpProb: 0.84, pts: 11, reward: 1390, intro: '"세계 최강의 타구 속도를 정면으로 버텨봐!"', winQuote: '"믿을 수 없는 반응 속도와 승부욕이군!"', desc: '레전드 · 유럽 최강 세계선수권자와의 초고속 결전' },
  { idx: 34, ch: 6, theme: 'gold', style: 'feint', styleTag: '올림픽 국대 에이스', icon: '🇰🇷', short: '서울 올림픽', city: '한국 · 서울', name: '35. 서울 올림픽공원 그랜드 4강', rival: '안 에이스', diff: 'hard', spd: 0.96, react: 0.11, err: 0.06, reachMul: 0.99, hitWindow: 0.82, missSmash: 0.00, paceSlow: 0.88, smashProb: 0.86, cornerAim: 0.95, jumpProb: 0.87, pts: 11, reward: 1450, intro: '"대한민국 배드민턴의 자존심을 걸고 전력을 다하겠습니다!"', winQuote: '"당신이야말로 세계 최고의 에이스입니다!"', desc: '레전드 · 서울 올림픽공원, 천재 올라운더와의 명승부' },
  { idx: 35, ch: 6, theme: 'gold', style: 'legend', styleTag: '전설 월드챔프', icon: '🏆', short: '월드 파이널', city: '세계 랭킹 1위', name: '36. BWF 월드 투어 파이널 그랜드 결승', rival: '월드 챔프', diff: 'hard', spd: 0.98, react: 0.10, err: 0.04, reachMul: 1.00, hitWindow: 0.81, missSmash: 0.00, paceSlow: 0.87, smashProb: 0.88, cornerAim: 0.97, jumpProb: 0.90, pts: 11, reward: 1500, intro: '"왕좌는 단 하나. 전 세계의 모든 기술을 쏟아부어 승부하자!"', winQuote: '"당신이 진정한 배드민턴 세계 챔피언입니다!"', desc: '그랜드 레전드 · 36개 투어의 대미를 장식하는 세계 최종 결승!' },
];


export const CHAR_PRESETS = {
  taeo:    { id: 'taeo',    modelKey: 'male',    name: '태오', isFemale: false, hair: 0xf97316, skin: 0xffd4b2, defTop: 0xffffff, defSleeve: 0xf8fafc, defShorts: 0x1e293b, defShoe: 0x2563eb, defBand: 0x1d4ed8, defTrim: 0xf97316, borderCls: 'bg-sky-500/35 border-sky-400' },
  taehee:  { id: 'taehee',  modelKey: 'female',  name: '태희', isFemale: true,  hair: 0xf43f5e, skin: 0xffdcc4, defTop: 0xffffff, defSleeve: 0x0f172a, defShorts: 0x1e293b, defShoe: 0xf43f5e, defBand: 0xf8fafc, defTrim: 0xfacc15, borderCls: 'bg-rose-500/35 border-rose-400' },
  sijun:   { id: 'sijun',   modelKey: 'male2',   name: '시준', isFemale: false, hair: 0x262930, skin: 0xf4c4a2, defTop: 0xffffff, defSleeve: 0xf8fafc, defShorts: 0x1e293b, defShoe: 0x0ea5e9, defBand: 0x0f172a, defTrim: 0x38bdf8, borderCls: 'bg-indigo-500/35 border-indigo-400' },
  siyeon:  { id: 'siyeon',  modelKey: 'female2', name: '시연', isFemale: true,  hair: 0x24262e, skin: 0xf6cab0, defTop: 0xffffff, defSleeve: 0x0f172a, defShorts: 0x1e293b, defShoe: 0xec4899, defBand: 0xf8fafc, defTrim: 0xf472b6, borderCls: 'bg-fuchsia-500/35 border-fuchsia-400' },
  minjun:  { id: 'taeo',    modelKey: 'male',    name: '태오', isFemale: false, hair: 0xf97316, skin: 0xffd4b2, defTop: 0xffffff, defSleeve: 0xf8fafc, defShorts: 0x1d4ed8, defShoe: 0x2563eb, defBand: 0x1d4ed8, defTrim: 0xf97316, borderCls: 'bg-sky-500/35 border-sky-400' },
  seoyeon: { id: 'taehee',  modelKey: 'female',  name: '태희', isFemale: true,  hair: 0xf43f5e, skin: 0xffdcc4, defTop: 0xffffff, defSleeve: 0x0f172a, defShorts: 0x1e293b, defShoe: 0xf43f5e, defBand: 0xf8fafc, defTrim: 0xfacc15, borderCls: 'bg-rose-500/35 border-rose-400' },
  jia:     { id: 'taehee',  modelKey: 'female',  name: '태희', isFemale: true,  hair: 0x1e293b, skin: 0xffe0cc, defTop: 0xf97316, defSleeve: 0xf8fafc, defShorts: 0x0f172a, defShoe: 0xf97316, defBand: 0xf97316, defTrim: 0xfacc15, borderCls: 'bg-orange-500/35 border-orange-400' },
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
  character: [
    // 임시 무료 이벤트 기간 (추후 price 복구 가능: 1500 / 1500 / 2000 / 2000)
    { id: 'taeo',   brand: 'FREE',    name: '태오 (남)', price: 0, isFemale: false, modelKey: 'male',    c1: '#f97316', c2: '#38bdf8', c3: '#1e3a8a', desc: '오리지널 남성 캐릭터 · 파워 스매시 폼' },
    { id: 'taehee', brand: 'FREE',    name: '태희 (여)', price: 0, isFemale: true,  modelKey: 'female',  c1: '#f43f5e', c2: '#fb7185', c3: '#881337', desc: '오리지널 여성 캐릭터 · 풋워크 런지 폼' },
    { id: 'sijun',  brand: 'NEW',     name: '시준 (남)', price: 0, isFemale: false, modelKey: 'male2',   c1: '#334155', c2: '#38bdf8', c3: '#0f172a', desc: '신규 에이스 남성 캐릭터 · 깔끔한 흑발 스포티 폼' },
    { id: 'siyeon', brand: 'NEW',     name: '시연 (여)', price: 0, isFemale: true,  modelKey: 'female2', c1: '#334155', c2: '#ec4899', c3: '#1e1b4b', desc: '신규 에이스 여성 캐릭터 · 날렵한 포니테일 폼' },
  ],
  outfit: [
    { id: 'default',        brand: 'BASIC',    wear: 'plain',           wearLabel: '👕 기본복',      name: '기본 무지 화이트티 & 블랙 쇼츠',     price: 0,    c1: '#ffffff', c2: '#111827', c3: '#e2e8f0', top: 0xffffff, sleeve: 0xffffff, shorts: 0x111827, trim: 0xe2e8f0 },
    { id: 'kor_red',        brand: 'STRIDER',  wear: 'grad_red',        wearLabel: '🏆 클래식',      name: '스트라이더 ST-10 레드 그라데이션',    price: 350,  c1: '#111827', c2: '#dc2626', c3: '#f8fafc', top: 0x111827, sleeve: 0x111827, shorts: 0x0f172a, trim: 0xef4444 },
    { id: 'cyber_neon',     brand: 'VECTRA',   wear: 'game',            wearLabel: '🏆 클래식',      name: '벡트라 드래곤파이어 II 프로 게임웨어', price: 550,  c1: '#7e22ce', c2: '#06b6d4', c3: '#a3e635', top: 0x7e22ce, sleeve: 0x06b6d4, shorts: 0x1e1b4b, trim: 0xa3e635 },
    { id: 'ynx_all_blk',    brand: 'AEROX',    wear: 'ynx_all_black',   wearLabel: '🏆 2026 신상',   name: '에어록스 TS-57 올블랙 프로',         price: 900,  c1: '#151619', c2: '#27272a', c3: '#f8fafc', top: 0x151619, sleeve: 0x151619, shorts: 0x151619, trim: 0xf8fafc },
    { id: 'ynx_teal_grad',  brand: 'AEROX',    wear: 'ynx_teal_lime',   wearLabel: '🏆 2026 신상',   name: '에어록스 TS-20 딥틸·라임 그라데이션', price: 1100, c1: '#17363d', c2: '#f8fafc', c3: '#a3e635', top: 0x17363d, sleeve: 0x17363d, shorts: 0x151619, trim: 0xa3e635 },
    { id: 'emerald_pro',    brand: 'AEROX',    wear: 'ynx_pink_stripe', wearLabel: '🏆 2026 신상',   name: '에어록스 TS-16 화이트·핑크 스트라이프', price: 1250, c1: '#f8fafc', c2: '#ec4899', c3: '#1e294b', top: 0xf8fafc, sleeve: 0xf8fafc, shorts: 0x1e294b, trim: 0x0d9488 },
    { id: 'ynx_sleeveless', brand: 'AEROX',    wear: 'ynx_sleeveless',  wearLabel: '🏆 2026 민소매', name: '에어록스 TR-02 미드나잇 블랙 민소매',  price: 1400, c1: '#161e2e', c2: '#f8fafc', c3: '#cbd5e1', top: 0x161e2e, sleeve: 0x161e2e, shorts: 0x161e2e, trim: 0xf8fafc },
    { id: 'royal_gold',     brand: 'AEROX',    wear: 'ynx_blk_cyan',    wearLabel: '🏆 2026 프로',   name: '에어록스 TS-11 블랙·아이스민트 글로우', price: 1600, c1: '#141519', c2: '#5eead4', c3: '#f472b6', top: 0x141519, sleeve: 0x141519, shorts: 0x141519, trim: 0xf8fafc },
    { id: 'ynx_hangul_char',brand: 'AEROX',    wear: 'ynx_hangul_char', wearLabel: '🏆 한글에디션',  name: '에어록스 264 한글에디션 다크차콜',    price: 1800, c1: '#2f323a', c2: '#f8fafc', c3: '#ec4899', top: 0x2f323a, sleeve: 0x2f323a, shorts: 0x3f432e, trim: 0xf8fafc },
    { id: 'story_kor_pro',  brand: 'STORY 18★',wear: 'pro_kor',         wearLabel: '🏆 스토리 한정', name: '국가대표 스페셜 에디션 (18★)',        price: 0, storyOnly: true, c1: '#1d2d4e', c2: '#7f1d2e', c3: '#f8fafc', top: 0x1d2d4e, sleeve: 0x1d2d4e, shorts: 0x182542, trim: 0xf8fafc },
    { id: 'ynx_kor_orange', brand: 'STORY 36★',wear: 'ynx_kor_orange',  wearLabel: '🏆 스토리 한정', name: '에어록스 20939 국대 코랄 오렌지 (36★)',price: 0, storyOnly: true, c1: '#f66343', c2: '#f1f5f9', c3: '#ffffff', top: 0xf66343, sleeve: 0xf66343, shorts: 0xf05a3a, trim: 0xf1f5f9 },
    { id: 'ynx_kor_lavender',brand:'STORY 72★',wear: 'ynx_kor_lavender',wearLabel: '🏆 스토리 한정', name: '에어록스 20950 국대 라벤더 민소매 (72★)',price: 0, storyOnly: true, c1: '#e8e2f2', c2: '#6d72c3', c3: '#1e2a54', top: 0xe8e2f2, sleeve: 0xe8e2f2, shorts: 0xe8e2f2, trim: 0x1e2a54 },
    { id: 'ynx_kor_wht',    brand: 'STORY 90★',wear: 'ynx_korea_269',   wearLabel: '🏆 스토리 한정', name: '에어록스 KR-26 코리아컬렉션 (90★)',    price: 0, storyOnly: true, c1: '#f8fafc', c2: '#18181b', c3: '#ef4444', top: 0xf8fafc, sleeve: 0x4f46e5, shorts: 0xf8fafc, trim: 0xef4444 },
  ],
  shoe: [
    { id: 'default',      brand: 'BASIC',  style: 'plain',      name: '기본 무지 화이트 운동화',         price: 0,    c1: '#f8fafc', c2: '#e2e8f0', c3: '#cbd5e1', color: 0xf8fafc },
    { id: 'ynx_65z3_bl',  brand: 'AEROX',  style: 'aerus_navy', name: '에어록스 에어러스 Z 네이비블루',   price: 650,  c1: '#16449c', c2: '#0e245c', c3: '#f8fafc', color: 0x16449c },
    { id: 'ynx_65z4',     brand: 'AEROX',  style: 'dial88_wy',  name: '에어록스 88 다이얼 D3 화이트·옐로우', price: 850,  c1: '#f8fafc', c2: '#facc15', c3: '#64748b', color: 0xf8fafc },
    { id: 'crimson_fire', brand: 'AEROX',  style: 'ray2_blk',   name: '에어록스 스트라이더 레이2 블랙·레드', price: 750,  c1: '#1c1e22', c2: '#ef4444', c3: '#f8fafc', color: 0x1c1e22 },
    { id: 'lime_volt',    brand: 'AEROX',  style: 'elz3_cyan',  name: '에어록스 이클립션 Z3 블랙·시안퍼플', price: 1150, c1: '#18191d', c2: '#06b6d4', c3: '#8b5cf6', color: 0x18191d },
    { id: 'gold_24k',     brand: 'AEROX',  style: 'elz3_coral', name: '에어록스 이클립션 Z3 블랙·코랄',    price: 1150, c1: '#18191d', c2: '#f97316', c3: '#e17a7a', color: 0x18191d },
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
  stencil: [
    { id: 'none',     brand: 'BASIC',   name: '기본 무지 거트',       price: 0,   c1: '#f8fafc', c2: '#cbd5e1', ink: null,      sym: '—' },
    { id: 'heart',    brand: 'STENCIL', name: '♡ 하트 스텐실',       price: 250, c1: '#ef4444', c2: '#fca5a5', ink: '#ef4444', sym: '♡' },
    { id: 'spade',    brand: 'STENCIL', name: '♤ 스페이드 스텐실',    price: 250, c1: '#1e293b', c2: '#64748b', ink: '#0f172a', sym: '♤' },
    { id: 'clover',   brand: 'STENCIL', name: '♧ 클로버 스텐실',      price: 250, c1: '#16a34a', c2: '#86efac', ink: '#16a34a', sym: '♧' },
    { id: 'v_mark',   brand: 'STENCIL', name: 'V 빅토리 스텐실',      price: 300, c1: '#2563eb', c2: '#93c5fd', ink: '#2563eb', sym: 'V' },
    { id: 'pro_twin', brand: 'PRO INK', name: '▲▲ 프로 트윈 마크',   price: 450, c1: '#e11d48', c2: '#fda4af', ink: '#e11d48', sym: '▲▲' },
    { id: 'shuttle',  brand: 'PRO INK', name: '🏸 셔틀콕 스텐실',     price: 400, c1: '#0284c7', c2: '#7dd3fc', ink: '#0284c7', sym: '🏸' },
    { id: 'bolt',     brand: 'PRO INK', name: '⚡ 라이트닝 스텐실',   price: 500, c1: '#f59e0b', c2: '#fde047', ink: '#f59e0b', sym: '⚡' },
  ],
  grip: [
    { id: 'default', brand: 'BASIC',      name: '기본 라켓 그립',   price: 0,   c1: '#cbd5e1', c2: '#475569', gripHex: null },
    { id: 'white',   brand: 'SUPER GRAP', name: '퓨어 화이트 그립', price: 200, c1: '#f8fafc', c2: '#cbd5e1', gripHex: 0xf8fafc },
    { id: 'yellow',  brand: 'SUPER GRAP', name: '네온 옐로우 그립', price: 250, c1: '#fde047', c2: '#eab308', gripHex: 0xfde047 },
    { id: 'pink',    brand: 'SUPER GRAP', name: '핫 핑크 그립',     price: 250, c1: '#f43f5e', c2: '#be123c', gripHex: 0xf43f5e },
    { id: 'mint',    brand: 'SUPER GRAP', name: '민트 그린 그립',   price: 250, c1: '#34d399', c2: '#059669', gripHex: 0x34d399 },
    { id: 'sky',     brand: 'SUPER GRAP', name: '스카이 블루 그립', price: 250, c1: '#38bdf8', c2: '#0284c7', gripHex: 0x38bdf8 },
    { id: 'purple',  brand: 'SUPER GRAP', name: '로열 퍼플 그립',   price: 300, c1: '#a855f7', c2: '#6b21a8', gripHex: 0xa855f7 },
    { id: 'orange',  brand: 'SUPER GRAP', name: '코랄 오렌지 그립', price: 300, c1: '#fb923c', c2: '#ea580c', gripHex: 0xfb923c },
    { id: 'black',   brand: 'PRO GRAP',   name: '딥 블랙 그립',     price: 300, c1: '#1e293b', c2: '#020617', gripHex: 0x1e293b },
    { id: 'gold',    brand: 'PRO GRAP',   name: '24K 골드 그립',    price: 450, c1: '#facc15', c2: '#b45309', gripHex: 0xfacc15 },
  ],
  fx: [
    { id: 'default', brand: 'BASIC',     name: '기본 스파크 이펙트',         price: 0,   c1: '#38bdf8', c2: '#facc15', desc: '깔끔한 기본 타격 스파크' },
    { id: 'flame',   brand: 'EFFECT',    name: '🔥 파이어 스매시 이펙트',     price: 900, c1: '#f97316', c2: '#ef4444', desc: '강렬한 주황·레드 불꽃 궤적 & 스파크' },
    { id: 'ice',     brand: 'EFFECT',    name: '❄️ 프로스트 아이스 이펙트',   price: 950, c1: '#7dd3fc', c2: '#e0f2fe', desc: '시원한 빙결 크리스탈 궤적 & 스파크' },
    { id: 'emerald', brand: 'EFFECT',    name: '🍃 에메랄드 질풍 이펙트',     price: 1000, c1: '#34d399', c2: '#a7f3d0', desc: '청량한 에메랄드 바람 스파크' },
    { id: 'neon',    brand: 'STORY 54★',   name: '⚡ 사이버 네온 레전드 (54★)', price: 0, storyOnly: true, c1: '#22d3ee', c2: '#c084fc', desc: '스토리 누적 54★ 해금 · 1.5배 타격 + ⚡ 득점 시 네온 빛기둥 피니시!' },
    { id: 'gold',    brand: 'STORY 108★',   name: '👑 황금 불꽃 레전드 (108★)',   price: 0, storyOnly: true, c1: '#fde047', c2: '#f59e0b', desc: '스토리 108★ 올클리어 해금 · 1.8배 타격 + 👑 득점 시 황금 빛기둥·왕관 피니시!' },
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
