// One special shot per character model. Target depth, flight time and net clearance replace the normal shot's values.
export const SUPERS = {
  male:    { name: '불꽃 스매시',   icon: '🔥', color: '#fb923c', tail: 0xdc2626, shot: 'smash', depth: 5.3, flight: 0.34 },
  female:  { name: '회오리 드롭',   icon: '🌪️', color: '#f472b6', tail: 0xa21caf, shot: 'feint', depth: 1.05, flight: 0.80, clearance: 0.16, stun: 0.42 },
  male2:   { name: '번개 드라이브', icon: '⚡', color: '#fde047', tail: 0x2563eb, shot: 'drive', depth: 6.1, flight: 0.36, clearance: 0.20 },
  female2: { name: '파도 클리어',   icon: '🌊', color: '#22d3ee', tail: 0x1d4ed8, shot: 'clear', depth: 6.3, flight: 0.86, clearance: 1.9, drain: 45 },
};
export const ENERGY_MAX = 100;
const BY_GRADE = { perfect: 14, great: 8, good: 4, weak: 1, bad: 0 };
export function energyFor(grade, rallyCount, dived) {
  return (BY_GRADE[grade] || 0) + (rallyCount >= 8 ? 3 : 0) + (dived ? 10 : 0);
}
