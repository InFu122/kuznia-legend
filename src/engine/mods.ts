import { B, CODEX_PCT, MOUNTS, PETS, TECH, TECH_IDS, capTrait, clanBonus, companionMult, petAwakenValue, petAwakened, petTrait2Value, petTraitValue, type MountTrait, type PetTrait } from '../data';
import type { GameState, Mods } from './types';

export const techLvl = (s: GameState, id: keyof GameState['tech']['lv']) => s.tech.lv[id] ?? 0;
/** Trwające badanie jako „id:poziom” (pomoc klanu i przyspieszenie reklamą liczą się osobno dla każdego badania). */
export const techKey = (s: Pick<GameState, 'tech'>) => (s.tech.cur ? `${s.tech.cur.id}:${(s.tech.lv[s.tech.cur.id] ?? 0) + 1}` : '');

const emptyMods = (): Mods => ({
  revive: 0, dbl: 0, dodge: 0, critd: 0, jumpRel: 0, saveOre: 0, forgeTime: 0, forgeCost: 0, autoSpeed: 0, dmgPct: 0, hpPct: 0, crit: 0, bossPct: 0,
  goldPct: 0, extraOre: 0, offlineMin: 0, rarePct: 0, spd: 0, ls: 0, regen: 0, eldmg: 0,
  eggPct: 0, hatchTime: 0, compPct: 0, compCost: 0,
  runeCost: 0, abyssPct: 0, keys: 0, bossLoot: 0, eggUp: 0,
});

/** Zsumowane efekty zbadanych technologii. */
export function techMods(s: GameState): Mods {
  const m = emptyMods();
  for (const id of TECH_IDS) { const T = TECH[id], v = techLvl(s, id) * T.per; m[T.eff] += v; if (T.eff2) m[T.eff2] += v; }
  return m;
}

/** Siła cechy wybranego chowańca (z poziomem i gwiazdkami). */
export function petTrait(s: GameState): { trait: (typeof PETS)[keyof typeof PETS]['trait']; v: number } | null {
  const id = s.petSel;
  const c = id ? s.pets[id] : null;
  if (!id || !c) return null;
  const k = 1 + techMods(s).compPct / 100; // Więź
  return { trait: PETS[id].trait, v: capTrait(PETS[id].trait, Math.round(petTraitValue(id, c.lvl, c.stars) * k * 10) / 10) };
}

/** Druga cecha wybranego chowańca (z Więzią), jeśli ją ma. */
export function petTrait2(s: GameState): { trait: PetTrait; v: number } | null {
  const id = s.petSel;
  const c = id ? s.pets[id] : null;
  const t2 = id ? PETS[id].trait2 : undefined;
  if (!id || !c || !t2) return null;
  const k = 1 + techMods(s).compPct / 100;
  return { trait: t2, v: capTrait(t2, Math.round(petTrait2Value(id, c.lvl, c.stars) * k * 10) / 10) };
}

/** Cecha Przebudzenia wybranego chowańca (z Więzią), jeśli ma komplet gwiazdek. */
export function petAwaken(s: GameState): { trait: PetTrait; v: number } | null {
  const id = s.petSel;
  const c = id ? s.pets[id] : null;
  const aw = id ? PETS[id].aw : undefined;
  if (!id || !c || !aw || !petAwakened(id, c.stars)) return null;
  const k = 1 + techMods(s).compPct / 100;
  return { trait: aw, v: capTrait(aw, Math.round(petAwakenValue(id, c.lvl) * k * 10) / 10) };
}

/** Premie wierzchowca: +% obrażeń i zdrowia oraz jego cecha. */
export function mountBonus(s: GameState): { dmg: number; hp: number; trait: MountTrait | null; v: number } {
  const id = s.mountSel;
  const c = id ? s.mounts[id] : null;
  if (!id || !c) return { dmg: 0, hp: 0, trait: null, v: 0 };
  const k = companionMult(c.lvl, c.stars) * (1 + techMods(s).compPct / 100); // Więź
  const M = MOUNTS[id];
  return { dmg: Math.round(M.dmg * k * 10) / 10, hp: Math.round(M.hp * k * 10) / 10, trait: M.trait, v: Math.round(M.tv * k * 10) / 10 };
}

/** Wszystkie premie: technologie + cecha chowańca + wierzchowiec + poziom klanu. */
export function allMods(s: GameState): Mods {
  const m = techMods(s);
  const t = petTrait(s);
  if (t) m[t.trait] += t.v;
  const t2 = petTrait2(s);
  if (t2) m[t2.trait] += t2.v;
  const aw = petAwaken(s);
  if (aw) m[aw.trait] += aw.v;
  const mb = mountBonus(s);
  m.dmgPct += mb.dmg;
  m.hpPct += mb.hp;
  if (mb.trait) m[mb.trait] += mb.v;
  for (const [k, v] of Object.entries(clanBonus(s.clanLvl || 0))) m[k as keyof Mods] += v ?? 0;
  // Kolekcja Kowala: każdy odkryty model +0,05% obrażeń i zdrowia
  const codex = Math.min(Array.isArray(s.codex) ? s.codex.length : 0, 400) * CODEX_PCT;
  m.dmgPct += codex;
  m.hpPct += codex;
  // Dziedzictwo: Gwiazdy Mistrza
  const stars = Math.max(0, s.legacy?.stars || 0);
  m.dmgPct += stars * B.LEGACY_STAR_PCT;
  m.goldPct += stars * B.LEGACY_STAR_PCT;
  return m;
}
