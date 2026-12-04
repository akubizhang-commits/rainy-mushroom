import {applyEquipmentSkillLevels} from './TowerEquipmentSkillLevels.js'
import { primaryAttributes } from './TowerCharacterStats.js'
import { DEFAULT_CLASS_ID, classProfile, isPlayableClass } from './TowerClassProfiles.js'
import { VITALITY_HP } from './TowerEquipmentBases.js'
import { regenerationAmount, maximumRegenerationAmount } from './TowerAttributeRules.js'
import { breakthroughReady } from './TowerBreakthrough.js'
import {freshMixedDraw,validMixedDraw,applyMixedDraw} from './TowerMixedDraw.js'
import { forgingQuote, forgingRecipe, rollForgedGear, equipmentSellPrice, dismantleMaterials } from './TowerForging.js'
import { materialDrops, materialSummary, rareForgeDrops } from './TowerMaterialLoot.js'
import { cultivationPillAllowance, freshCultivationPillUses, cultivationStockQuote, cultivationUseQuote } from './TowerPills.js'
import { alchemyQuote } from './TowerAlchemy.js'
import { OPEN_EQUIPMENT_TIERS, canUseEquipmentTier, canUseEquipment, isStarterEquipment } from './TowerEquipmentTiers.js'
import { validateMonsterMechanicsProgress } from './TowerMonsterMechanics.js'
import {STONE_CAP, STONE_STARTER, STONE_DRAW_COST, STONE_VALUES, DIANJUAN_STARTER, FIRST_CLEAR_REWARDS, FIRST_CLEAR_MATERIALS, legacyRewardToStones, spiritStoneLootSummary} from './TowerEconomy.js'
// The sole permanent-state authority for the tower alpha. The host supplies
// storage and UTC milliseconds; combat owns and validates its complete snapshot.
import { checksum } from './Checksum.js'
import { pendingCoreValue, collectedMaterials, validPickupProgress } from './TowerPickups.js'
import { cultivationAt, cultivationLevelXp, cultivationXpCap, useZhujiPill, freshPills, CAMP_PILLS, TOWER_XP_CAP, TOWER_RESOURCE_CAP } from './TowerProfile.js'
import {SPIRIT_RULES,validSpiritProgress} from './TowerSpirit.js'
import { ECONOMY } from './TowerContent.js'
import { TowerRun, validateTowerSnapshot, stats as combatStats } from './TowerRun.js'
import { CRAFTING_COSTS, EQUIPMENT_CAPACITY, craftingQuality, forgeCost } from './TowerCrafting.js'
import { createBasicEquipment, rollEquipment, validateEquipment, equipmentName, armorModifiers } from './TowerEquipment.js'
import { WEAPONS, createIronWeapon, rollWeapon, validateWeapon, weaponName } from './TowerWeapons.js'
import {
  GROWTH_SKILLS, GROWTH_EVOLUTIONS, GROWTH_RESEARCH, giftSkills, tutorialProgress, growthSummary, rankCap, skillRequirement, decreaseSkillQuote,
} from './TowerGrowth.js'

export const TOWER_CAMPAIGN_KEY = 'xianxia.sect-tower.campaign.v1'
export const PLAYTEST_STONE_CAP = Number.MAX_SAFE_INTEGER
export const PLAYTEST_RESOURCE_AMOUNT = 99_999
export const PLAYTEST_STONE_AMOUNT = 999
const FORMAT = 'xianxia-sect-tower-campaign'
// Floor-four early elite HP changed; old in-battle snapshots use the previous budget.
// Boss-support ordering and floor-seven opening change authored unit IDs.
// Eleven-family roster replaces authored identities while preserving rank budgets.
// Floor-three first elite now uses the early-wave HP budget.
// Weapon affixes, action reservations and per-cast attack samples changed.
// Armor intrinsic dual defenses replace percentage reduction affixes.
// Removed forging wishes and their saved counters.
// Fixed per-second regeneration replaces armor trigger histories and affixes.
// Spirit's foundation-stage gate invalidates earlier learned-rank saves.
// Orbit swords now start at foundation peak; reset earlier orbit investments.
// Class identity and explicit birth vitality replace the shared 100/100 baseline.
// Three independent moon skills replace the former rank-dependent arc shape.
// Revised sword-qi learning phases invalidate earlier rank investments.
// Elite rank budgets and mechanic damage changed; discard obsolete battle snapshots.
// Reduced cross/sancai prices reset prior allocations under the development save policy.
// 86：2026-11-06 御剑术等级开放节奏与多项功法数值调整，旧档按开发期约定重置本模式。
// 87：2026-11-06 悟道点改为每级1点＋突破筑基／金丹各3点，特殊功法每级1点；旧档重置本模式。
// 90：2026-11-09 青莲剑阵改为3秒三轮判定、不限目标，战斗快照中的青莲zone结构与伤害含义变化；旧档按开发期约定重置本模式。
// 91：2026-11-09 蚀骨剑意、逐月斩、双月斩、剑破虚空、周天剑域、一剑开天的可学等级与等级段调整，旧投入可能早于新开放等级；旧档按开发期约定重置本模式。
// 93：2026-11-09 三才剑阵6秒6击、青莲剑阵持续4秒、四象一阶需求27级，战斗快照中的剑阵zone结构变化；旧档按开发期约定重置本模式。
// 94：2026-11-09 惊鸿剑出剑时序改为显形停顿0.35秒后穿刺（首刺0.18→0.43秒），战斗快照中的惊鸿剑zone时序变化；旧档按开发期约定重置本模式。
// 96：2026-11-14 青莲剑阵重做为九天雷火剑阵（8雷剑+停顿+合围+地火共14次判定、持续2.1秒；尚未提交，2026-11-29地火伤害并入同一版本），战斗快照中的qinglian zone结构变化；旧档按开发期约定重置本模式。
// 97：2026-11-29 修复“存档无法读写”：96 号在未提交期间先后存过北斗七星（8次判定）和九天雷火（10次）的qinglian zone，现为14次（含地火），旧96档进行中的战斗快照校验失败、整档只读；升号让旧档按开发期约定重置本模式。
// 98：2026-12 修复“存档无法读写”：一剑开天、四象剑阵、万剑归宗改为与基础功法各自施放，战斗快照要求进化各自的冷却键；97 号进行中的战斗快照没有这些键，校验失败、整档只读。升号让旧档按开发期约定重置本模式。
const SCHEMA = 98
const UINT32_MAX = 0xffffffff
const copy = value => JSON.parse(JSON.stringify(value))
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value)
const integer = (value, max = Number.MAX_SAFE_INTEGER) =>
  Number.isSafeInteger(value) && value >= 0 && value <= max
const own = (value, key) => typeof key === 'string' && Object.prototype.hasOwnProperty.call(value, key)
const fail = reason => ({ ok: false, reason })
const terminal = phase => ['won', 'lost', 'abandoned'].includes(phase)
const growthById = Object.fromEntries(GROWTH_SKILLS.map(skill => [skill.id, skill]))
const growthEvolutionById = Object.fromEntries(GROWTH_EVOLUTIONS.map(evolution => [evolution.id, evolution]))
const bookIds = new Set([
  ...GROWTH_SKILLS.filter(skill => skill.special).map(skill => skill.id),
  ...GROWTH_EVOLUTIONS.map(evolution => evolution.id),
])

function freeze(value) {
  if (object(value) || Array.isArray(value)) {
    Object.values(value).forEach(freeze)
    Object.freeze(value)
  }
  return value
}

export { WEAPONS }

export function weaponBonus(quality, refine) {
  if (!integer(quality, 4) || quality < 1 || !integer(refine, 4)) {
    throw new RangeError('Invalid tower weapon')
  }
  return Math.min(0.3, (quality * 6 + refine * 1.5) / 100)
}

export function combatLoadout(state) {
  // Empty equipment slots retain the existing neutral combat baseline. The
  // persistent IDs stay empty, so the UI and dismantling rules see no item worn.
  const weaponId = state.loadouts[state.selectedLoadout].weaponId || 'iron'
  const weapon = state.weapons[weaponId]
  const armorId = state.loadouts[state.selectedLoadout].armorId || 'basic-armor'
  const ringId = state.loadouts[state.selectedLoadout].ringId || 'basic-ring'
  const active = Object.fromEntries(GROWTH_SKILLS.filter(skill => skill.kind === 'active' && state.skills[skill.id])
    .map(skill => [skill.id, state.skills[skill.id]]))
  // Advanced skills replace the cast, retaining the parent's actual training.
  return applyEquipmentSkillLevels({
    classId: state.classId === undefined ? DEFAULT_CLASS_ID : state.classId,
    active,
    passive: Object.fromEntries(GROWTH_SKILLS.filter(skill => skill.kind === 'passive' && state.skills[skill.id])
      .map(skill => [skill.id, state.skills[skill.id]])),
    evolutions: GROWTH_EVOLUTIONS.filter(evolution => state.evolutionRanks[evolution.id] > 0).map(evolution => evolution.id),
    ...(state.skillsInitialized ? { skillsInitialized: true } : {}),
    growthVersion: 1, evolutionLevels: { ...state.evolutionRanks }, tutorialWaves: state.tutorialWaves,
    weaponId, weaponQuality: weapon.quality, weaponRefine: weapon.refine,
    weapon: copy(weapon), weaponFocusCount: state.equipmentCounters[ringId],
    weaponEquipped: Boolean(state.loadouts[state.selectedLoadout].weaponId),
    ...(state.loadouts[state.selectedLoadout].armorId ? {armorId,armor:copy(state.equipment[armorId])} : {}),
    ...(state.loadouts[state.selectedLoadout].ringId ? {ringId,ring:copy(state.equipment[ringId])} : {}),
  })
}

export function campaignMaxHp(state) {
  return combatStats(state.xp, combatLoadout(state)).maxHp
}

function runContribution(run,snapshot) {
  return Math.min(TOWER_RESOURCE_CAP,run.base.contribution+snapshot.earned.contribution-(run.spentContribution||0)-(run.discardedContribution||0))
}

function fresh(nowMs) {
  const birth = classProfile(DEFAULT_CLASS_ID).birth
  return {
    classId: DEFAULT_CLASS_ID,
    xp: 0, hp: birth.vitality * VITALITY_HP, mana: birth.awareness, spiritStones: STONE_STARTER, contribution: DIANJUAN_STARTER,
    pills: freshPills(), mixedDraw:freshMixedDraw(nowMs),
    breakthroughRng: ((nowMs >>> 0) ^ 0x9e3779b9) >>> 0 || 1, cultivationPillUses: freshCultivationPillUses(), craftReceipts: [], craftSequence: 0, forgeReceipts: [], forgeSequence: 0,
    forgeRng:((nowMs>>>0)^0x46524745)>>>0||1,forgeBossPity:{fa:0,bao:0,ling:0},
    skills: { sj_arc: 1 }, evolutions: [],
    books: [], evolutionRanks: {}, researchPurchases: 0, tutorialWaves: 0,
    weapons: { iron: createIronWeapon() }, weaponSequence: 0, weaponCounters: { iron: 0 },
    equipment: { 'basic-armor': createBasicEquipment('armor'), 'basic-ring': createBasicEquipment('ring') },
    equipmentSequence: 0, equipmentCounters: { 'basic-ring': 0 },
    inventoryMeta: {},
    equipmentPity: { armor: 0, ring: 0 }, equipmentDraws: { armor: 0, ring: 0 },
    equipmentRng: { armor: ((nowMs >>> 0) ^ 0x71ed43a1) >>> 0 || 1, ring: ((nowMs >>> 0) ^ 0xa73198bd) >>> 0 || 1 },
    loadouts: ['配装一', '配装二', '配装三'].map(name => ({
      name, weaponId: 'iron', armorId: 'basic-armor', ringId: 'basic-ring', active: ['sj_arc'], passive: [], evolutions: [],
    })),
    selectedLoadout: 0, clearedFloor: 0, normalCoreCounter: 0, weaponPity: 0,
    rng: ((nowMs >>> 0) ^ 0x6d2b79f5) >>> 0 || 1,
    restAt: nowMs, attemptSequence: 0, activeRun: null, tutorialDone: false, lastResult: null,
  }
}

function keys(value, names) {
  return object(value) && Object.keys(value).length === names.length && names.every(name => own(value, name))
}

function uniqueList(value, limit, predicate) {
  return Array.isArray(value) && value.length <= limit && new Set(value).size === value.length
    && value.every(id => typeof id === 'string' && predicate(id))
}

function validEarned(value, money = 'cores') {
  return keys(value, ['xp', money, 'contribution'])
    && ['xp', money, 'contribution'].every(key => integer(value[key]))
}

function validStoneLoot(loot, earned) {
  return keys(loot, ['byGrade', 'count', 'value'])
    && Array.isArray(loot.byGrade) && loot.byGrade.length === 4
    && loot.byGrade.every(n => integer(n))
    && integer(loot.count) && integer(loot.value, earned.spiritStones)
    && loot.count === loot.byGrade.reduce((a, b) => a + b, 0)
    && loot.value === loot.byGrade.reduce((a, b, i) => a + b * STONE_VALUES[i], 0)
}

function validSnapshot(snapshot, legacy = false) {
  try {
    return object(snapshot) && snapshot.training !== true
      && validateTowerSnapshot(snapshot, legacy) && validEarned(snapshot.earned)
      && integer(snapshot.player.xp, TOWER_XP_CAP)
      && Number.isFinite(snapshot.player.hp) && snapshot.player.hp >= 0
      && snapshot.player.hp <= combatStats(snapshot.player.xp, snapshot.loadout, legacy).maxHp
      && integer(snapshot.normalCoreCounter, 19)
      && (snapshot.phase === 'lost' ? snapshot.player.hp === 0 : snapshot.player.hp > 0)
  } catch {
    return false
  }
}

function sameLoadout(a, b) {
  if (!object(a) || !object(a.active) || !object(a.passive) || !Array.isArray(a.evolutions)) return false
  return a.classId === b.classId && a.weaponId === b.weaponId && a.weaponQuality === b.weaponQuality && a.weaponRefine === b.weaponRefine
    && a.weaponEquipped === b.weaponEquipped
    && a.armorId === b.armorId && a.ringId === b.ringId
    && JSON.stringify(a.armor) === JSON.stringify(b.armor) && JSON.stringify(a.ring) === JSON.stringify(b.ring)
    && JSON.stringify(a.weapon) === JSON.stringify(b.weapon) && a.weaponFocusCount === b.weaponFocusCount
    && ['active', 'passive'].every(kind =>
      Object.keys(a[kind]).length === Object.keys(b[kind]).length
      && Object.entries(b[kind]).every(([id, level]) => a[kind][id] === level))
    && a.evolutions.length === b.evolutions.length && b.evolutions.every(id => a.evolutions.includes(id))
    && a.growthVersion === b.growthVersion
    && (b.growthVersion !== 1 || a.tutorialWaves === b.tutorialWaves
      && a.skillsInitialized === b.skillsInitialized
      && object(a.evolutionLevels) && Object.keys(a.evolutionLevels).length === Object.keys(b.evolutionLevels).length
      && Object.entries(b.evolutionLevels).every(([id, level]) => a.evolutionLevels[id] === level))
}

function cappedAdd(base, earned) {
  return Math.min(TOWER_RESOURCE_CAP, base + earned)
}

const stoneCapFor = allowed => allowed ? PLAYTEST_STONE_CAP : STONE_CAP
// Avoid an unsafe intermediate sum near the playtest-only safe-integer cap.
const cappedStones = (base, earned, cap) => base + Math.min(earned, cap - base)

// Skill arrays are retained only as old-menu/save shape compatibility. They do
// not select combat skills, consume slots or constrain learned ownership.
function validLoadout(state, loadout) {
  if (!object(loadout) || typeof loadout.name !== 'string' || !loadout.name.trim()
    || loadout.name.length > 40 || (loadout.weaponId !== '' && !own(state.weapons, loadout.weaponId))
    || (loadout.weaponId && !canUseEquipment(state.weapons[loadout.weaponId], cultivationAt(state.xp).level))
    || (loadout.armorId !== '' && (!own(state.equipment, loadout.armorId) || state.equipment[loadout.armorId].category !== 'armor'))
    || (loadout.ringId !== '' && (!own(state.equipment, loadout.ringId) || state.equipment[loadout.ringId].category !== 'ring'))
    || [loadout.armorId, loadout.ringId].some(id => id && !canUseEquipment(state.equipment[id], cultivationAt(state.xp).level))
    || Object.keys(loadout).some(key => !['name', 'weaponId', 'armorId', 'ringId', 'active', 'passive', 'evolutions'].includes(key))) return false
  return ['active', 'passive', 'evolutions'].every(kind => loadout[kind] === undefined
    || uniqueList(loadout[kind], kind === 'evolutions' ? 4 : GROWTH_SKILLS.filter(skill => skill.kind === kind).length,
      id => kind === 'evolutions' ? own(growthEvolutionById, id)
        : own(growthById, id) && growthById[id].kind === kind))
}

function tutorialAt(run, snapshot) {
  return tutorialProgress(run.base.tutorialWaves, snapshot.floor, snapshot.clearedWaves)
}


// First-clear item rewards (breakthrough pills) are listed with the settlement materials.
const FIRST_CLEAR_ITEMS = new Set(FIRST_CLEAR_REWARDS.filter(r => r.kind === 'item').map(r => r.id))
const settledItem = id => own(CAMP_PILLS, id) && (CAMP_PILLS[id].material || FIRST_CLEAR_ITEMS.has(id))
function validMaterialSummary(rows) {
  return Array.isArray(rows) && rows.length <= Object.keys(CAMP_PILLS).filter(settledItem).length && new Set(rows.map(row=>row.id)).size === rows.length
    && rows.every(row=>keys(row,['id','count']) && settledItem(row.id) && integer(row.count,TOWER_RESOURCE_CAP) && row.count>0)
}
function validMaterialOverflow(value) {
  return keys(value,['convertedStones','lostStones','items']) && integer(value.convertedStones) && integer(value.lostStones)
    && validMaterialSummary(value.items)
    && value.convertedStones+value.lostStones === value.items.reduce((sum,row)=>sum+CAMP_PILLS[row.id].sellPrice*row.count,0)
}

function valid(state, allowPlaytestTools = false) {
  const money = 'spiritStones'
  const cap = stoneCapFor(allowPlaytestTools)
  const reward = legacyRewardToStones
  const lootKey = 'stoneLoot'
  try {
    if (!keys(state, [
      'classId', 'xp', 'hp', 'mana', money, 'contribution', 'pills', 'skills', 'evolutions', 'weapons', 'loadouts',
      'weaponSequence', 'weaponCounters', 'breakthroughRng',
      'equipment', 'equipmentSequence', 'equipmentCounters', 'equipmentPity', 'equipmentDraws', 'equipmentRng',
      'selectedLoadout', 'clearedFloor', 'normalCoreCounter', 'weaponPity', 'rng', 'restAt',
      'attemptSequence', 'activeRun', 'tutorialDone', 'lastResult',
      'books', 'evolutionRanks', 'researchPurchases', 'tutorialWaves',
      'cultivationPillUses', 'craftReceipts', 'craftSequence', 'forgeReceipts', 'forgeSequence',
      'forgeRng','forgeBossPity','mixedDraw',
      ...(own(state, 'skillsInitialized') ? ['skillsInitialized'] : []),
      ...(own(state, 'inventoryMeta') ? ['inventoryMeta'] : []),
      ...(allowPlaytestTools && own(state, 'playtestSkillPoints') ? ['playtestSkillPoints'] : []),
    ]) || !isPlayableClass(state.classId) || !integer(state.xp, TOWER_XP_CAP)
      || !integer(state[money], cap) || !integer(state.contribution, TOWER_RESOURCE_CAP)
      || !Number.isFinite(state.mana) || state.mana < 0 || state.mana > primaryAttributes(state.xp,combatLoadout(state)).maxMana
      || !Number.isFinite(state.hp) || state.hp < 0 || state.hp > campaignMaxHp(state)
      || (!keys(state.cultivationPillUses, ['炼气','筑基','金丹']) || !Object.values(state.cultivationPillUses).every(n => integer(n, 6)))
      || !validMixedDraw(state.mixedDraw)
      || !integer(state.forgeRng,UINT32_MAX) || state.forgeRng===0
      || !keys(state.forgeBossPity,['fa','bao','ling']) || !Object.values(state.forgeBossPity).every(n=>integer(n,4))
      || !integer(state.forgeSequence)
      || !Array.isArray(state.forgeReceipts) || state.forgeReceipts.length !== Math.min(state.forgeSequence,64)
      || state.forgeReceipts.some((r,i)=>!keys(r,['requestId','id','count','mode','sequence','ids']) || typeof r.requestId!=='string' || !r.requestId.length || r.requestId.length>128 || !forgingRecipe(r.id) || !['craft','buy'].includes(r.mode) || r.mode==='buy'&&forgingRecipe(r.id).source!=='shopOnly' || !integer(r.count,10) || r.count<1 || r.sequence!==state.forgeSequence-state.forgeReceipts.length+i+1 || !Array.isArray(r.ids) || r.ids.length!==r.count || r.ids.some(id=>typeof id!=='string'||!id.length) || new Set(r.ids).size!==r.ids.length)
      || new Set(state.forgeReceipts.map(r=>r.requestId)).size!==state.forgeReceipts.length
      || !integer(state.craftSequence)
      || !Array.isArray(state.craftReceipts) || state.craftReceipts.length !== Math.min(state.craftSequence, 64)
      || state.craftReceipts.some((r,index) => !keys(r,['requestId','id','count','cost','sequence']) || r.sequence !== state.craftSequence - state.craftReceipts.length + index + 1 || typeof r.requestId !== 'string' || !r.requestId.length || r.requestId.length > 128 || !own(CAMP_PILLS,r.id) || CAMP_PILLS[r.id].material || !integer(r.count,99) || r.count<1 || !integer(r.cost,TOWER_RESOURCE_CAP))
      || new Set(state.craftReceipts.map(r=>r.requestId)).size !== state.craftReceipts.length
      || !integer(state.clearedFloor, 9) || !integer(state.selectedLoadout, 2)
      || !integer(state.normalCoreCounter, 19) || !integer(state.weaponPity)
      || !integer(state.rng, UINT32_MAX) || state.rng === 0
      || !integer(state.restAt) || !integer(state.attemptSequence)
      || (own(state, 'skillsInitialized') && state.skillsInitialized !== true)
      || typeof state.tutorialDone !== 'boolean' || !integer(state.tutorialWaves, 3)
      || !integer(state.researchPurchases, GROWTH_RESEARCH.length)
      || GROWTH_RESEARCH.slice(0, state.researchPurchases).some(row => state.clearedFloor < row.learnClear)
      || !integer(state.breakthroughRng, UINT32_MAX) || state.breakthroughRng === 0
      || !keys(state.pills, Object.keys(CAMP_PILLS))
      || !Object.values(state.pills).every(count => integer(count, TOWER_RESOURCE_CAP))
      || !uniqueList(state.books, bookIds.size, id => bookIds.has(id))
      || !object(state.skills) || !object(state.evolutionRanks)
      || !Object.entries(giftSkills(state.tutorialWaves, state.skillsInitialized)).every(([id, level]) => state.skills[id] >= level)
      || !Object.entries(state.skills).every(([id, level]) => {
        const skill = growthById[id]
        return own(growthById, id) && integer(level, skill.maxLevel) && level > 0
          && level <= rankCap(id, state.xp, state.clearedFloor)
          && (!skill.special || state.books.includes(id))
      })
      || !uniqueList(state.evolutions, 4, id => own(state.evolutionRanks, id))
      || state.evolutions.length !== Object.keys(state.evolutionRanks).length
      || !Object.entries(state.evolutionRanks).every(([id, level]) => {
        if (!own(growthEvolutionById, id) || !integer(level, 3) || level < 1 || !state.books.includes(id)) return false
        const before = { ...state, evolutionRanks: { ...state.evolutionRanks, [id]: level - 1 } }
        // A new learning schedule must not invalidate previously legal ranks.
        // Keep realm and point-budget checks.
        return skillRequirement(before, id, { ignoreStage: true }).ok
      })
      || growthSummary(state).available < 0
      || !object(state.weapons) || !own(state.weapons, 'iron') || Object.keys(state.weapons).length > EQUIPMENT_CAPACITY
      || !integer(state.weaponSequence) || state.weaponPity > state.weaponSequence || !object(state.weaponCounters)
      || Object.keys(state.weaponCounters).length !== Object.keys(state.weapons).length
      || !Object.entries(state.weapons).every(([id, weapon]) => id === weapon.id && validateWeapon(weapon)
        && (id === 'iron' ? isStarterEquipment(weapon) : /^weapon-[1-9]\d*$/.test(id)
          && Number(id.slice(7)) <= state.weaponSequence && !isStarterEquipment(weapon))
        && own(state.weaponCounters, id) && integer(state.weaponCounters[id], 4))
      || !object(state.equipment) || !own(state.equipment, 'basic-armor') || !own(state.equipment, 'basic-ring')
      || Object.keys(state.weapons).length + Object.keys(state.equipment).length > EQUIPMENT_CAPACITY
      || !integer(state.equipmentSequence) || !object(state.equipmentCounters)
      || !keys(state.equipmentPity, ['armor', 'ring']) || !Object.values(state.equipmentPity).every(n => integer(n))
      || !keys(state.equipmentDraws, ['armor', 'ring']) || !Object.values(state.equipmentDraws).every(n => integer(n))
      || ['armor', 'ring'].some(category => state.equipmentPity[category] > state.equipmentDraws[category])
      || !keys(state.equipmentRng, ['armor', 'ring']) || !Object.values(state.equipmentRng).every(n => integer(n, UINT32_MAX) && n > 0)
      || !Object.entries(state.equipment).every(([id, item]) => id === item.id && validateEquipment(item)
        && (id === 'basic-armor' || id === 'basic-ring' ? isStarterEquipment(item) && id === `basic-${item.category}`
          : /^gear-[1-9]\d*$/.test(id) && Number(id.slice(5)) <= state.equipmentSequence && !isStarterEquipment(item)))
      || Object.keys(state.equipmentCounters).length !== Object.values(state.equipment).filter(item => item.category === 'ring').length
      || !Object.values(state.equipment).filter(item => item.category === 'ring').every(item => own(state.equipmentCounters, item.id)
        && integer(state.equipmentCounters[item.id], 4))
      || !Array.isArray(state.loadouts) || state.loadouts.length !== 3
      || !state.loadouts.every(loadout => validLoadout(state, loadout))) return false
    if (state.lastResult !== null) {
      const result = state.lastResult
      if (!keys(result, ['outcome', 'floor', 'earned', 'firstClear',
        ...(own(result, lootKey) ? [lootKey] : []),
        ...(own(result, 'materials') ? ['materials'] : []),
        ...(own(result, 'promotionXp') ? ['promotionXp'] : []),
        ...(own(result, 'materialOverflow') ? ['materialOverflow'] : [])])
        || own(result, 'promotionXp') && !integer(result.promotionXp, 2)
        || own(result, 'materials') && !validMaterialSummary(result.materials)
        || own(result, 'materialOverflow') && !validMaterialOverflow(result.materialOverflow)
        || !terminal(result.outcome) || !integer(result.floor, 9) || result.floor < 1
        || !validEarned(result.earned, money) || result.earned.xp > TOWER_XP_CAP
        || own(result, lootKey) && !validStoneLoot(result.stoneLoot, result.earned)
        || typeof result.firstClear !== 'boolean'
        || result.firstClear && result.outcome !== 'won'
        || result.outcome === 'won' && result.floor > state.clearedFloor) return false
    }
    if (own(state, 'inventoryMeta') && (!object(state.inventoryMeta)
      || Object.entries(state.inventoryMeta).some(([id, meta]) =>
        (!own(state.weapons, id) && !own(state.equipment, id))
        || !keys(meta, ['order', 'seen']) || !integer(meta.order, state.weaponSequence + state.equipmentSequence)
        || typeof meta.seen !== 'boolean'))) return false
    if (state.activeRun === null) return state.hp > 0
    const run = state.activeRun
    if (!keys(run, ['id', 'floor', 'base', 'snapshot', 'materialOverflow','forgeRareDrops',
      ...(own(run, 'spentSpiritStones') ? ['spentSpiritStones', 'discardedSpiritStones'] : []),
      ...(own(run, 'spentContribution') ? ['spentContribution', 'discardedContribution'] : [])])
      || !run.snapshot?.breakthrough || !validMaterialOverflow(run.materialOverflow)
      || !Array.isArray(run.forgeRareDrops) || run.forgeRareDrops.length>run.snapshot.killLedger.length
      || run.forgeRareDrops.some(id=>!['forge_core_fa','forge_core_bao','forge_core_ling'].includes(id))
      || !integer(run.spentContribution ?? 0) || !integer(run.discardedContribution ?? 0)
      || !integer(run.spentSpiritStones ?? 0) || !integer(run.discardedSpiritStones ?? 0) || run.id !== state.attemptSequence
      || !integer(run.id) || run.id < 1 || !integer(run.floor, Math.min(9, state.clearedFloor + 1)) || run.floor < 1
      || !keys(run.base, ['xp', money, 'contribution', 'normalCoreCounter', 'tutorialWaves'])
      || !integer(run.base.xp, TOWER_XP_CAP) || !integer(run.base.normalCoreCounter, 19)
      || !integer(run.base[money], cap) || !integer(run.base.contribution, TOWER_RESOURCE_CAP)
      || !integer(run.base.tutorialWaves, 3) || !validSnapshot(run.snapshot)) return false
    const snapshot = run.snapshot, loadout = snapshot.loadout
    const weaponId = state.loadouts[state.selectedLoadout].weaponId || 'iron', weapon = state.weapons[weaponId]
    return snapshot.attemptId === run.id && snapshot.floor === run.floor
      && snapshot.base.xp === run.base.xp && snapshot.base.normalCoreCounter === run.base.normalCoreCounter
      && loadout.weaponId === weaponId && loadout.weaponQuality === weapon.quality && loadout.weaponRefine === weapon.refine
      && loadout.growthVersion === 1 && snapshot.base.tutorialWaves === run.base.tutorialWaves
      && sameLoadout(loadout, combatLoadout(state))
      && state.xp === snapshot.player.xp && state.hp === snapshot.player.hp && state.mana === snapshot.player.mana
      && state.pills.huiling === snapshot.spiritState.initialPills-snapshot.spiritState.uses.length
      && state.xp === run.base.xp + snapshot.earned.xp + (snapshot.breakthrough?.events.length || 0)
      && state[money] === Math.min(cap, run.base[money] + reward(snapshot.earned.cores - pendingCoreValue(snapshot)) + run.materialOverflow.convertedStones - (run.spentSpiritStones || 0) - (run.discardedSpiritStones || 0))
      && state.contribution === runContribution(run,snapshot)
      && state.normalCoreCounter === snapshot.normalCoreCounter
      && state.tutorialWaves === tutorialAt(run, snapshot)
  } catch {
    return false
  }
}

function rest(state, nowMs) {
  if (state.activeRun !== null) {
    state.restAt = Math.max(state.restAt, nowMs)
    return
  }
  const pulses = Math.floor(Math.max(0, nowMs - state.restAt) / 3000)
  if (pulses > 0) {
    const maxHp = campaignMaxHp(state)
    state.hp = Math.min(maxHp, state.hp + regenerationAmount(maxHp, combatLoadout(state)) * pulses)
    const attributes=primaryAttributes(state.xp,combatLoadout(state))
    state.mana=attributes.maxMana
    state.restAt += pulses * 3000
  }
}

function random(state, key = 'rng') {
  let value = state[key]
  value ^= value << 13
  value ^= value >>> 17
  value ^= value << 5
  state[key] = value >>> 0
  return state[key] / 4294967296
}

function encode(state) {
  const data = JSON.stringify(state)
  return JSON.stringify({ format: FORMAT, schema: SCHEMA, data, checksum: checksum(data) })
}

export class TowerCampaignStore {
  constructor(storage, nowMs) {
    if (!integer(nowMs)) throw new RangeError('Invalid timestamp')
    this.storage = storage
    // Capture permission once; changing an adapter later cannot elevate an
    // already-open normal store. Permission is never read from saved state.
    Object.defineProperty(this, 'allowPlaytestTools', { value: storage.allowPlaytestTools === true })
    this._state = freeze(fresh(nowMs))
    this.error = ''
    this.readOnly = false
    this.migrationReport = null
    this._busy = false
    this._record = null
    try {
      this._record = storage.getItem(TOWER_CAMPAIGN_KEY) ?? null
    } catch {
      this.error = 'unreadable'
      this.readOnly = true
      return
    }
    if (this._record === null) return
    try {
      const record = JSON.parse(this._record)
      if (!object(record) || record.format !== FORMAT || !integer(record.schema) || record.schema < 1) throw Error()
      if (record.schema > SCHEMA) {
        this.error = 'newer'
        this.readOnly = true
        return
      }
      // User-approved development policy: obsolete schemas are discarded,
      // never migrated or compensated. Only this mode's storage key is replaced.
      if (record.schema < SCHEMA) {
        const next = fresh(nowMs), encoded = encode(next)
        try {
          if ((storage.getItem(TOWER_CAMPAIGN_KEY) ?? null) !== this._record) {
            this.error = 'stale-save'; this.readOnly = true; return
          }
          storage.setItem(TOWER_CAMPAIGN_KEY, encoded)
        } catch {
          this.error = 'save-failed'; this.readOnly = true; return
        }
        this._record = encoded
        this._state = freeze(next)
        this.migrationReport = freeze({ reset: true, fromSchema: record.schema })
        return
      }
      if (typeof record.data !== 'string' || checksum(record.data) !== record.checksum) throw Error()
      const state = JSON.parse(record.data)
      if (!valid(state, this.allowPlaytestTools)) throw Error()
      this._state = freeze(state)
    } catch {
      this.error = 'corrupt'
      this.readOnly = true
    }
  }

  get state() { return this._state }

  act(action, nowMs) {
    if (this.readOnly) return fail(this.error)
    if (this._busy) return fail('busy')
    if (!object(action) || typeof action.type !== 'string' || !integer(nowMs)) return fail('invalid-action')
    this._busy = true
    try {
      const next = copy(this._state)
      rest(next, nowMs)
      const result = this._apply(next, action, nowMs)
      if (!result.ok) return result
      if (!valid(next, this.allowPlaytestTools)) return fail('invalid-state')
      const record = encode(next)
      try {
        // A second host/store must reload, not overwrite an already committed
        // purchase or settlement with its stale in-memory balance.
        if ((this.storage.getItem(TOWER_CAMPAIGN_KEY) ?? null) !== this._record) {
          this.error = 'stale-save'
          return fail('stale-save')
        }
        this.storage.setItem(TOWER_CAMPAIGN_KEY, record)
      } catch {
        this.error = 'save-failed'
        return fail('save-failed')
      }
      this._record = record
      this._state = freeze(next)
      this.error = ''
      return result
    } finally {
      this._busy = false
    }
  }

  _apply(state, action, nowMs) {
    if (action.type === 'playtestResources' || action.type === 'playtestNextStage') {
      if (!this.allowPlaytestTools) return fail('playtest-only')
      const active = state.activeRun
      if (active && active.snapshot.phase !== 'paused') return fail('pause-required')
      if (action.type === 'playtestResources') {
        const stones = PLAYTEST_STONE_AMOUNT * STONE_VALUES[3], contribution = 999
        if (state.spiritStones > PLAYTEST_STONE_CAP - stones
          || state.contribution > TOWER_RESOURCE_CAP - contribution) return fail('capacity')
        state.spiritStones += stones
        state.contribution += contribution
        if (active) {
          active.base.spiritStones += stones
          active.base.contribution += contribution
        }
        return { ok: true, stones, contribution }
      }
      const level = cultivationAt(state.xp).level
      if (level >= 30) return fail('cultivation-capped')
      const xp = cultivationLevelXp(level + 1)
      // A battle's earned XP is capped against its entry realm. Crossing that
      // boundary would reinterpret existing kill receipts; finish the run first.
      if (active && cultivationXpCap(state.xp) !== cultivationXpCap(xp)) return fail('in-tower')
      const gained = xp - state.xp
      if (active) {
        const run = TowerRun.restore(active.snapshot)
        run.setDeveloperCultivation(xp)
        active.snapshot = run.snapshot()
        active.base.xp = active.snapshot.base.xp
      }
      state.xp = xp
      return { ok: true, gained, cultivation: cultivationAt(xp), growth: growthSummary(state) }
    }
    if (['playtestSpiritStones', 'playtestContribution', 'playtestMaxLevel'].includes(action.type)) {
      if (!this.allowPlaytestTools) return fail('playtest-only')
      if (action.type === 'playtestMaxLevel') {
        // Camp XP grants follow the same HP semantics as cultivation pills.
        // Never rewrite a live run's XP receipts or manufacture clear rewards.
        if (state.activeRun) return fail('in-tower')
        const gained = TOWER_XP_CAP - state.xp
        state.xp = TOWER_XP_CAP
        return { ok: true, gained, cultivation: cultivationAt(state.xp), growth: growthSummary(state) }
      }
      if (state.activeRun && state.activeRun.snapshot.phase !== 'paused') return fail('pause-required')
      const stones = action.type === 'playtestSpiritStones'
      if (stones && !integer(action.grade, STONE_VALUES.length - 1)) return fail('invalid-grade')
      const resource = stones ? 'spiritStones' : 'contribution'
      const added = stones ? PLAYTEST_STONE_AMOUNT * STONE_VALUES[action.grade] : PLAYTEST_RESOURCE_AMOUNT
      const cap = stones ? PLAYTEST_STONE_CAP : TOWER_RESOURCE_CAP
      if (state[resource] > cap - added) return fail('capacity')
      state[resource] += added
      // A paused grant is permanent capital, not battle loot. Update the
      // settlement base while preserving the entire combat snapshot.
      if (state.activeRun) state.activeRun.base[resource] += added
      return { ok: true, resource, added, balance: state[resource] }
    }
    if (action.type === 'playtestAddSkillPoints') {
      if (!this.allowPlaytestTools) return fail('playtest-only')
      if (state.activeRun && state.activeRun.snapshot.phase !== 'paused') return fail('pause-required')
      const bonus = state.playtestSkillPoints ?? 0
      if (bonus > 10000 - 999) return fail('capacity')
      state.playtestSkillPoints = bonus + 999
      return { ok: true, growth: growthSummary(state) }
    }
    if (action.type === 'playtestReset' || action.type === 'playtestSkillPoints') {
      if (!this.allowPlaytestTools) return fail('playtest-only')
      if (action.type === 'playtestReset') {
        // Replace every profile field, including optional bonuses and the
        // active attempt, inside the same CAS transaction as ordinary actions.
        for (const key of Object.keys(state)) delete state[key]
        Object.assign(state, fresh(nowMs))
      } else {
        if (state.activeRun && state.activeRun.snapshot.phase !== 'paused') return fail('pause-required')
        const summary = growthSummary(state)
        const natural = summary.total - (state.playtestSkillPoints ?? 0)
        state.playtestSkillPoints = 999 + summary.spent - natural
      }
      return { ok: true, growth: growthSummary(state) }
    }
    if (action.type === 'refineEquipment' || action.type === 'refineWeapon') return fail('refinement-disabled')
    if (action.type === 'sync') return { ok: true, hp: state.hp }
    if (action.type === 'checkpoint' || action.type === 'finishFloor') return this._checkpoint(state, action)
    if (action.type === 'learnSkill' || action.type === 'buyBook') return this._learn(state, action.id)
    if (action.type === 'breakthrough') return this._breakthrough(state, action)
    if (state.activeRun && ['setLoadout','selectLoadout','equipEquipment'].includes(action.type)) return this._equipInRun(state,action)
    if (state.activeRun !== null) return fail('in-tower')
    if(['claimDrawTrial','setMixedWish','drawMixed'].includes(action.type))return applyMixedDraw(state,action)
    switch (action.type) {
      case 'viewInventoryItem':
        if (!own(state.weapons, action.id) && !own(state.equipment, action.id)) return fail('unowned-equipment')
        if (state.inventoryMeta?.[action.id]) state.inventoryMeta[action.id].seen = true
        return { ok: true, id: action.id }
      case 'sellMaterial': return this._sellMaterial(state, action)
      case 'sellMaterials': return this._sellMaterials(state, action)
      case 'craftPill': return this._craftPill(state, action)
      case 'buyPill':
      case 'usePill': return this._pill(state, action)
      case 'decreaseSkill': {
        const quote = decreaseSkillQuote(state, action.id)
        if (!quote.ok) return fail(quote.reason)
        state.skills = quote.skills
        state.evolutionRanks = quote.evolutionRanks
        state.evolutions = state.evolutions.filter(id => own(state.evolutionRanks, id))
        state.mana = Math.min(state.mana, primaryAttributes(state.xp,combatLoadout(state)).maxMana)
        return { ok: true, id: action.id, returned: quote.returned, changes: quote.changes,
          growth: growthSummary(state) }
      }
      case 'respecSkills': {
        const available = growthSummary(state).available
        state.skillsInitialized = true
        state.skills = {}
        state.mana = Math.min(state.mana, primaryAttributes(state.xp,combatLoadout(state)).maxMana)
        state.evolutionRanks = {}
        state.evolutions = []
        state.loadouts = state.loadouts.map(loadout => ({
          name: loadout.name, weaponId: loadout.weaponId, armorId: loadout.armorId, ringId: loadout.ringId, active: [], passive: [], evolutions: [],
        }))
        return { ok: true, returned: growthSummary(state).available - available, growth: growthSummary(state) }
      }
      case 'researchPoint': return fail('retired-research')
      case 'craftGear': return this._forgeGear(state,action,'craft')
      case 'buyGear': return this._forgeGear(state,action,'buy')
      case 'drawForge':
      case 'drawEquipment': return fail(state.activeRun?'in-tower':'retired-forge')
      case 'equipEquipment':
      case 'refineEquipment': return this._equipmentAction(state, action)
      case 'drawWeapon': return fail(state.activeRun?'in-tower':'retired-forge')
      case 'sellGear':
      case 'dismantleGear': return this._disposeGear(state, action)
      case 'refineWeapon': return fail('refinement-disabled')
      case 'setLoadout':
        if (!integer(action.index, 2)) return fail('invalid-index')
        if (!validLoadout(state, action.loadout)) return fail('invalid-loadout')
        state.loadouts[action.index] = copy(action.loadout)
        state.hp = Math.min(state.hp, campaignMaxHp(state))
        state.mana = Math.min(state.mana, primaryAttributes(state.xp,combatLoadout(state)).maxMana)
        return { ok: true, index: action.index }
      case 'selectLoadout':
        if (!integer(action.index, 2)) return fail('invalid-index')
        state.selectedLoadout = action.index
        state.hp = Math.min(state.hp, campaignMaxHp(state))
        state.mana = Math.min(state.mana, primaryAttributes(state.xp,combatLoadout(state)).maxMana)
        return { ok: true, index: action.index }
      case 'tutorialDone':
        state.tutorialDone = true
        return { ok: true }
      case 'startFloor': return this._start(state, action)
      default: return fail('unknown-action')
    }
  }

  _forgeGear(state, action, mode) {
    if(typeof action.requestId!=='string'||!action.requestId.length||action.requestId.length>128)return fail('invalid-request-id')
    const receipt=state.forgeReceipts.find(r=>r.requestId===action.requestId)
    if(receipt)return receipt.id===action.id&&receipt.count===action.count&&receipt.sequence===action.sequence&&receipt.mode===mode?{ok:true,...receipt,duplicate:true}:fail('request-conflict')
    if(!integer(action.sequence)||action.sequence<1||action.sequence!==state.forgeSequence+1)return fail('stale-forge-sequence')
    const quote=forgingQuote(state,action.id,action.count,mode)
    if(!quote.ok)return quote
    const recipe=forgingRecipe(action.id),weapon=recipe.category==='weapon',sequence=weapon?'weaponSequence':'equipmentSequence'
    if(state[sequence]>Number.MAX_SAFE_INTEGER-action.count)return fail('capacity')
    for(const ingredient of quote.ingredients)state.pills[ingredient.id]-=ingredient.required
    state.spiritStones-=quote.spiritStones;state.contribution-=quote.contribution
    const ids=[]
    for(let i=0;i<action.count;i++){
      const id=`${weapon?'weapon':'gear'}-${++state[sequence]}`
      const rolled=rollForgedGear(recipe.id,id,recipe.tier==='fan'?0:random(state,'forgeRng')),item=rolled.item
      state[weapon?'weapons':'equipment'][id]=item
      state.inventoryMeta ??= {};state.inventoryMeta[id]={order:state.weaponSequence+state.equipmentSequence,seen:false}
      if(weapon)state.weaponCounters[id]=0
      else if(recipe.category==='ring')state.equipmentCounters[id]=0
      ids.push(id)
    }
    const result={requestId:action.requestId,id:action.id,count:action.count,mode,sequence:action.sequence,ids}
    state.forgeSequence=action.sequence;state.forgeReceipts.push(result);if(state.forgeReceipts.length>64)state.forgeReceipts.shift()
    return {ok:true,...result}
  }

  _craftPill(state, action) {
    if (typeof action.requestId !== 'string' || !action.requestId.length || action.requestId.length > 128) return fail('invalid-request-id')
    const receipt = state.craftReceipts.find(row => row.requestId === action.requestId)
    if (receipt) return receipt.id === action.id && receipt.count === action.count && receipt.sequence === action.sequence
      ? { ok:true, ...receipt, duplicate:true } : fail('request-conflict')
    // A bounded receipt cache can forget payloads, but never forgets that their
    // sequence was committed. Retries cannot become new crafts after eviction.
    if (!integer(action.sequence) || action.sequence < 1 || action.sequence !== state.craftSequence + 1) return fail('stale-craft-sequence')
    const quote = alchemyQuote(state,action.id,action.count,action.confirmed === true)
    if (!quote.ok) return quote
    for (const item of quote.ingredients) state.pills[item.id] -= item.required
    state.spiritStones -= quote.cost
    state.pills[action.id] += action.count
    state.craftSequence = action.sequence
    const result = { requestId:action.requestId,id:action.id,count:action.count,cost:quote.cost,sequence:action.sequence }
    state.craftReceipts.push(result)
    if (state.craftReceipts.length > 64) state.craftReceipts.shift()
    return { ok:true,...result }
  }

  _sellMaterials(state, action) {
    if (!Array.isArray(action.items) || !action.items.length || action.items.length > Object.keys(CAMP_PILLS).length) return fail('invalid-items')
    const seen = new Set()
    let gained = 0
    for (const row of action.items) {
      if (!object(row) || seen.has(row.id)) return fail('invalid-items')
      const item = own(CAMP_PILLS, row.id) && CAMP_PILLS[row.id]
      if (!item?.material) return fail('not-material')
      if (!integer(row.count, TOWER_RESOURCE_CAP) || row.count < 1) return fail('invalid-count')
      if (state.pills[row.id] !== row.expectedCount) return fail('stale-inventory')
      if (state.pills[row.id] < row.count) return fail('no-pill')
      seen.add(row.id)
      gained += item.sellPrice * row.count
    }
    if (!Number.isSafeInteger(gained) || state.spiritStones > stoneCapFor(this.allowPlaytestTools) - gained) return fail('capacity')
    for (const row of action.items) state.pills[row.id] -= row.count
    state.spiritStones += gained
    return { ok: true, gained }
  }

  _sellMaterial(state, action) {
    const item = own(CAMP_PILLS, action.id) && CAMP_PILLS[action.id]
    if (!item?.material) return fail('not-material')
    if (!integer(action.count, TOWER_RESOURCE_CAP) || action.count < 1) return fail('invalid-count')
    if (state.pills[action.id] < action.count) return fail('no-pill')
    const gained = item.sellPrice * action.count
    if (state.spiritStones > stoneCapFor(this.allowPlaytestTools) - gained) return fail('capacity')
    state.pills[action.id] -= action.count
    state.spiritStones += gained
    return { ok: true, id: action.id, count: action.count, gained }
  }

  _pill(state, action) {
    if (!own(CAMP_PILLS, action.id)) return fail('unknown-pill')
    const pill = CAMP_PILLS[action.id]
    if (action.type === 'buyPill') {
      if (pill.material) return fail('drop-only')
      if (!pill.purchasable) return fail('craft-only')
      if (state.xp < (pill.minXp || 0)) return fail('realm-locked')
      if (!integer(action.count, 99) || action.count < 1) return fail('invalid-count')
      const cost = pill.price * action.count
      if (state.pills[action.id] + action.count > TOWER_RESOURCE_CAP) return fail('capacity')
      if (state.spiritStones < cost) return fail('insufficient')
      const stock = cultivationStockQuote(state,action.id,action.count,action.confirmed === true)
      if (!stock.ok) return stock
      state.spiritStones -= cost
      state.pills[action.id] += action.count
      return { ok: true, id: action.id, count: action.count, cost }
    }
    if (state.pills[action.id] === 0) return fail('no-pill')
    if (pill.restoreSpirit) return fail('auto-use-only')
    if (pill.healShare) {
      const maxHp = campaignMaxHp(state)
      if (state.hp >= maxHp) return fail('full-health')
      const healed = Math.min(maxHp - state.hp, maxHp * pill.healShare)
      state.hp = Math.min(maxHp, state.hp + healed)
      state.pills[action.id]--
      return { ok: true, id: action.id, healed }
    }
    if (pill.successChance) return useZhujiPill(state, action.id)
    const quote = cultivationUseQuote(state,action.id,action.confirmed === true)
    if (!quote.ok) return quote
    state.cultivationPillUses[pill.realm]++
    const gained = quote.gained
    state.xp += gained
    state.pills[action.id]--
    return { ok: true, id: action.id, gained, cultivation: cultivationAt(state.xp) }
  }

  _equipInRun(state, action) {
    const active = state.activeRun
    if (active.snapshot.phase !== 'paused') return fail('pause-required')
    const run = TowerRun.restore(active.snapshot)
    // Store each ring's current charge before selecting another one.
    if (run.state.loadout.ringId) state.equipmentCounters[run.state.loadout.ringId] = run.state.weaponState.focusCount
    state.activeRun = null
    const result = this._apply(state,action,0)
    state.activeRun = active
    if (!result.ok) return result
    run.setEquipmentLoadout(combatLoadout(state))
    active.snapshot = run.snapshot()
    state.hp = active.snapshot.player.hp
    state.mana = active.snapshot.player.mana
    return {...result,snapshot:copy(active.snapshot)}
  }

  _learn(state, id) {
    const active = state.activeRun
    if (active) {
      if (active.snapshot.phase !== 'paused') return fail('pause-required')
    }
    const quote = skillRequirement(state, id, { inTower: !!active })
    if (!quote.ok) return fail(quote.reason)
    if (state.spiritStones < quote.bookCost) return fail('insufficient')
    if (active && quote.bookCost) {
      const gross = active.base.spiritStones + legacyRewardToStones(active.snapshot.earned.cores - pendingCoreValue(active.snapshot)) + active.materialOverflow.convertedStones
        - (active.spentSpiritStones || 0) - (active.discardedSpiritStones || 0)
      active.discardedSpiritStones = (active.discardedSpiritStones || 0)
        + Math.max(0, gross - stoneCapFor(this.allowPlaytestTools))
      active.spentSpiritStones = (active.spentSpiritStones || 0) + quote.bookCost
    }
    state.spiritStones -= quote.bookCost
    if (quote.bookCost) state.books.push(id)
    if (own(growthEvolutionById, id)) {
      state.evolutionRanks[id] = quote.nextLevel
      state.evolutions = GROWTH_EVOLUTIONS.filter(evolution => state.evolutionRanks[evolution.id]).map(evolution => evolution.id)
    } else state.skills[id] = quote.nextLevel
    const result = { ok: true, id, level: quote.nextLevel, cost: quote.cost, bookCost: quote.bookCost }
    if (active) {
      const run = TowerRun.restore(active.snapshot)
      run.setGrowthLoadout(combatLoadout(state))
      active.snapshot = run.snapshot()
      result.snapshot = copy(active.snapshot)
    }
    return result
  }

  _drawForge(state, action) {
    if(state.activeRun)return fail('in-tower')
    const { category, tier, count } = action
    if (!['weapon', 'armor'].includes(category)) return fail('invalid-category')
    if (![1, 10].includes(count)) return fail('invalid-count')
    if (!OPEN_EQUIPMENT_TIERS.includes(tier)) return fail('invalid-tier')
    if (!canUseEquipmentTier(tier, cultivationAt(state.xp).level)) return fail('realm-locked')
    if (Object.keys(state.weapons).length + Object.keys(state.equipment).length + count > EQUIPMENT_CAPACITY) return fail('capacity')
    const cost = forgeCost(count)
    if (state.spiritStones < cost.spiritStones || state.contribution < cost.contribution) return fail('insufficient')
    const draws = []
    // All rolls mutate the transaction draft; any failure discards the whole batch.
    for (let i = 0; i < count; i++) {
      const selected = category === 'weapon' ? 'weapon'
        : random(state.equipmentRng, 'armor') < 2 / 3 ? 'armor' : 'ring'
      const result = selected === 'weapon' ? this._draw(state, { tier }, true)
        : this._drawEquipment(state, { category: selected, tier }, true)
      if (!result.ok) return result
      draws.push(result.draw)
    }
    state.spiritStones -= cost.spiritStones
    state.contribution -= cost.contribution
    return { ok: true, draw: draws[0], draws }
  }

  _draw(state, action = {}, prepaid = false) {
    if(state.activeRun)return fail('in-tower')
    const tier = action.tier === undefined ? 'fan' : action.tier
    if (!OPEN_EQUIPMENT_TIERS.includes(tier)) return fail('invalid-tier')
    if (!canUseEquipmentTier(tier, cultivationAt(state.xp).level)) return fail('realm-locked')
    if (Object.keys(state.weapons).length + Object.keys(state.equipment).length >= EQUIPMENT_CAPACITY || state.weaponSequence >= Number.MAX_SAFE_INTEGER || state.weaponPity >= Number.MAX_SAFE_INTEGER) return fail('capacity')
    const cost = CRAFTING_COSTS.weapon.contribution
    if (!prepaid && (state.contribution < cost || state.spiritStones < STONE_DRAW_COST)) return fail('insufficient')
    const quality = craftingQuality(state.weaponPity, random(state))
    const weapon = rollWeapon(tier, quality, () => random(state), `weapon-${++state.weaponSequence}`)
    state.weapons[weapon.id] = weapon
    state.inventoryMeta ??= {}
    state.inventoryMeta[weapon.id] = { order: state.weaponSequence + state.equipmentSequence, seen: false }
    state.weaponCounters[weapon.id] = 0
    if (!prepaid) { state.spiritStones -= STONE_DRAW_COST; state.contribution -= cost }
    state.weaponPity = quality === 4 ? 0 : state.weaponPity + 1
    return { ok: true, draw: {
      id: weapon.id, name: weaponName(weapon), tier, quality, duplicate: false, refund: 0,
      weapon: copy(weapon), pity: state.weaponPity,
    } }
  }

  _drawEquipment(state, action, prepaid = false) {
    if(state.activeRun)return fail('in-tower')
    const category = action.category, tier = action.tier === undefined ? 'fan' : action.tier
    if (!['armor', 'ring'].includes(category)) return fail('invalid-category')
    if (!OPEN_EQUIPMENT_TIERS.includes(tier)) return fail('invalid-tier')
    if (!canUseEquipmentTier(tier, cultivationAt(state.xp).level)) return fail('realm-locked')
    if (Object.keys(state.weapons).length + Object.keys(state.equipment).length >= EQUIPMENT_CAPACITY
      || state.equipmentSequence >= Number.MAX_SAFE_INTEGER || state.equipmentDraws[category] >= Number.MAX_SAFE_INTEGER
      || state.equipmentPity[category] >= Number.MAX_SAFE_INTEGER) return fail('capacity')
    const cost = CRAFTING_COSTS[category]
    if (!prepaid && (state.spiritStones < cost.spiritStones || state.contribution < cost.contribution)) return fail('insufficient')
    const rng = () => random(state.equipmentRng, category)
    const quality = craftingQuality(state.equipmentPity[category], rng())
    const item = rollEquipment(category, tier, quality, rng, `gear-${++state.equipmentSequence}`)
    state.equipment[item.id] = item
    state.inventoryMeta ??= {}
    state.inventoryMeta[item.id] = { order: state.weaponSequence + state.equipmentSequence, seen: false }
    if (category === 'ring') state.equipmentCounters[item.id] = 0
    if (!prepaid) { state.spiritStones -= cost.spiritStones; state.contribution -= cost.contribution }
    state.equipmentDraws[category]++
    state.equipmentPity[category] = quality === 4 ? 0 : state.equipmentPity[category] + 1
    return { ok: true, draw: { id: item.id, name: equipmentName(item), category, tier, quality,
      item: copy(item), pity: state.equipmentPity[category], duplicate: false, refund: 0 } }
  }

  _equipmentAction(state, action) {
    if (!own(state.equipment, action.id)) return fail('unowned-equipment')
    const item = state.equipment[action.id]
    if (action.type === 'equipEquipment') {
      if (action.category !== item.category) return fail('invalid-category')
      if (!canUseEquipment(item, cultivationAt(state.xp).level)) return fail('realm-locked')
      state.loadouts[state.selectedLoadout][`${item.category}Id`] = item.id
      state.hp = Math.min(state.hp, campaignMaxHp(state))
      state.mana = Math.min(state.mana, primaryAttributes(state.xp,combatLoadout(state)).maxMana)
      return { ok: true, id: item.id, category: item.category }
    }
    return fail('refinement-disabled')
  }

  // Atomic batch: every id is validated before anything changes; one failure leaves the save untouched.
  _disposeGear(state, action) {
    const selling = action.type === 'sellGear'
    if (state.activeRun) return fail('in-tower')
    if (!Array.isArray(action.ids) || !action.ids.length || action.ids.length > EQUIPMENT_CAPACITY
      || new Set(action.ids).size !== action.ids.length) return fail('invalid-items')
    let gained = 0
    const materials = {}, items = []
    for (const id of action.ids) {
      const weapon = own(state.weapons, id), gear = own(state.equipment, id)
      if (!weapon && !gear) return fail('unowned-gear')
      const item = weapon ? state.weapons[id] : state.equipment[id], category = weapon ? 'weapon' : item.category
      if (isStarterEquipment(item)) return fail(weapon ? 'starter-weapon' : 'starter-equipment')
      if (state.loadouts.some(row => row[`${category}Id`] === id)) return fail(weapon ? 'equipped-weapon' : 'equipped-equipment')
      if (selling) gained += equipmentSellPrice(item)
      else {
        const returned = dismantleMaterials(item)
        if (!returned.length) return fail('no-materials')
        for (const row of returned) materials[row.id] = (materials[row.id] || 0) + row.count
      }
      items.push({ id, weapon, category })
    }
    if (selling && (!Number.isSafeInteger(gained) || state.spiritStones > stoneCapFor(this.allowPlaytestTools) - gained)) return fail('capacity')
    if (Object.entries(materials).some(([id, n]) => (state.pills[id] || 0) > TOWER_RESOURCE_CAP - n)) return fail('material-capacity')
    for (const { id, weapon, category } of items) {
      if (weapon) { delete state.weapons[id]; delete state.weaponCounters[id] }
      else { delete state.equipment[id]; if (category === 'ring') delete state.equipmentCounters[id] }
      if (state.inventoryMeta) delete state.inventoryMeta[id]
    }
    if (selling) state.spiritStones += gained
    for (const [id, n] of Object.entries(materials)) state.pills[id] = (state.pills[id] || 0) + n
    const returned = Object.entries(materials).map(([id, count]) => ({ id, count }))
    return { ok: true, ids: [...action.ids], ...(action.ids.length === 1 ? { id: action.ids[0] } : {}),
      ...(selling ? { gained, refund: gained } : { materials: returned }) }
  }

  _breakthrough(state, action) {
    const active=state.activeRun
    if(!active || action.attemptId!==active.id)return fail('wrong-attempt')
    const snapshot=active.snapshot,b=snapshot.breakthrough
    if(!b?.safe || snapshot.phase!=='paused')return fail('safe-node-required')
    if(!Number.isSafeInteger(action.sequence) || action.sequence!==b.sequence+1)return fail('stale-breakthrough')
    if(!breakthroughReady(state.xp))return fail('breakthrough-not-ready')
    const gate=state.xp
    let cost=0,purchased=false
    if (action.buyIfMissing === true && !(state.pills[action.id]>0)) {
      const pill=own(CAMP_PILLS,action.id)&&CAMP_PILLS[action.id]
      if (!pill?.successChance || pill.gate!==gate) return fail('wrong-realm')
      if (!pill.purchasable || pill.material) return fail('craft-only')
      const purchase=this._pill(state,{type:'buyPill',id:action.id,count:1})
      if (!purchase.ok) return purchase
      cost=purchase.cost;purchased=true
      const gross=active.base.spiritStones+legacyRewardToStones(snapshot.earned.cores-pendingCoreValue(snapshot))
        +active.materialOverflow.convertedStones-(active.spentSpiritStones||0)-(active.discardedSpiritStones||0)
      active.discardedSpiritStones=(active.discardedSpiritStones||0)+Math.max(0,gross-stoneCapFor(this.allowPlaytestTools))
      active.spentSpiritStones=(active.spentSpiritStones||0)+cost
    }
    const result=useZhujiPill(state,action.id)
    if(!result.ok)return result
    const run=TowerRun.restore(snapshot)
    run.state.breakthrough.sequence=action.sequence
    run.state.breakthrough.lastResult={sequence:action.sequence,id:action.id,success:result.success}
    if(result.success)run.commitBreakthrough({gate,cursor:snapshot.killLedger.length,rawXp:snapshot.rawKillXp,
      wave:snapshot.wave,ticks:snapshot.ticks,sequence:action.sequence})
    active.snapshot=run.snapshot()
    state.hp=active.snapshot.player.hp
    state.mana=active.snapshot.player.mana
    return {...result,purchased,cost,snapshot:copy(active.snapshot)}
  }

  _start(state, action) {
    if (!integer(action.floor, 9) || action.floor < 1) return fail('invalid-floor')
    if (action.floor > state.clearedFloor + 1) return fail('floor-locked')
    if (action.seed !== undefined && !integer(action.seed, UINT32_MAX)) return fail('invalid-seed')
    if (state.attemptSequence === Number.MAX_SAFE_INTEGER) return fail('capacity')
    const id = state.attemptSequence + 1
    const run = new TowerRun({
      attemptId: id, floor: action.floor, seed: action.seed === undefined ? state.rng : action.seed,
      hp: state.hp, mana: state.mana, spiritPills:state.pills.huiling, xp: state.xp, normalCoreCounter: state.normalCoreCounter, loadout: combatLoadout(state),
      arenaVersion: 1, forgePity: state.forgeBossPity,
    })
    const snapshot = run.snapshot()
    state.attemptSequence = id
    state.activeRun = {
      id, floor: action.floor, materialOverflow: {convertedStones:0,lostStones:0,items:[]},forgeRareDrops:[],
      base: {
        xp: state.xp, spiritStones: state.spiritStones, contribution: state.contribution,
        normalCoreCounter: state.normalCoreCounter, tutorialWaves: state.tutorialWaves,
      },
      snapshot,
    }
    return { ok: true, snapshot: copy(snapshot) }
  }

  _checkpoint(state, action) {
    const run = state.activeRun
    if (run === null) return fail('wrong-attempt')
    const snapshot = action.snapshot
    if (!object(snapshot)) return fail('invalid-snapshot')
    if (snapshot.attemptId !== undefined && snapshot.attemptId !== run.id
      || snapshot.floor !== undefined && snapshot.floor !== run.floor) return fail('wrong-attempt')
    if (!validSnapshot(snapshot)
      || snapshot.player.xp !== run.base.xp + snapshot.earned.xp + (snapshot.breakthrough?.events.length || 0)) return fail('invalid-snapshot')
    if (action.type === 'finishFloor' && !terminal(snapshot.phase)) return fail('invalid-result')
    const previous = run.snapshot
    if (!snapshot.breakthrough || ['events','sequence','lastResult'].some(key =>
      JSON.stringify(snapshot.breakthrough[key]) !== JSON.stringify(previous.breakthrough?.[key]))) return fail('invalid-snapshot')
    if (snapshot.wave === previous.wave && (snapshot.waveStartedAt !== previous.waveStartedAt
      || !previous.breakthrough?.safe && snapshot.breakthrough.safe)) return fail('stale-snapshot')
    if (snapshot.arenaVersion !== previous.arenaVersion) return fail('invalid-snapshot')
    if (own(snapshot, 'loot') !== own(previous, 'loot')
      || snapshot.loot?.version !== previous.loot?.version
      || snapshot.loot?.seed !== previous.loot?.seed) return fail('invalid-snapshot')
    if (!validPickupProgress(previous,snapshot)) return fail('stale-snapshot')
    // These are append-only battle histories. A structurally valid older
    // equipment state must never refund healing allowance or precharge focus.
    const elapsedTicks = snapshot.ticks - previous.ticks
    if(!validSpiritProgress(previous,snapshot))return fail('stale-snapshot')
    if(snapshot.manaState.spent < previous.manaState.spent || snapshot.manaState.recovered < previous.manaState.recovered
      || snapshot.manaState.recovered-previous.manaState.recovered > snapshot.player.manaRegen*SPIRIT_RULES.peacefulMultiplier*elapsedTicks/60
        +snapshot.spiritState.pillRecovered-previous.spiritState.pillRecovered+1e-7
      || (elapsedTicks===0 && JSON.stringify(snapshot.manaState)!==JSON.stringify(previous.manaState))) return fail('stale-snapshot')
    const maxCastDelta = elapsedTicks * Math.max(Object.keys(previous.loadout.active).length, Object.keys(snapshot.loadout.active).length)
    const armor = snapshot.armorState, oldArmor = previous.armorState
    const weapon = snapshot.weaponState, oldWeapon = previous.weaponState
    if (elapsedTicks < 0
      || armor && oldArmor && (armor.healedTotal < oldArmor.healedTotal
        || armor.healedTotal - oldArmor.healedTotal > maximumRegenerationAmount(snapshot.player.maxHp, snapshot.loadout) * (Math.floor(snapshot.ticks / 180) - Math.floor(previous.ticks / 180)) + 1e-7)
      || weapon && oldWeapon && (weapon.effectiveCasts < oldWeapon.effectiveCasts
        || weapon.nextCastId < oldWeapon.nextCastId
        || weapon.effectiveCasts - oldWeapon.effectiveCasts > maxCastDelta
        || weapon.nextCastId - oldWeapon.nextCastId > maxCastDelta)
      || elapsedTicks === 0 && (JSON.stringify(armor) !== JSON.stringify(oldArmor)
        || JSON.stringify(weapon) !== JSON.stringify(oldWeapon))) return fail('stale-snapshot')
    if (snapshot.time < previous.time || snapshot.player.xp < previous.player.xp
      || snapshot.nextId < previous.nextId || snapshot.clearedWaves.length < previous.clearedWaves.length
      || previous.killLedger.some((kill, index) => {
        const current = snapshot.killLedger[index]
        return !current || kill.id !== current.id || kill.wave !== current.wave
          || kill.archetype !== current.archetype || kill.coreRank !== current.coreRank
      })
      || ['xp', 'cores', 'contribution'].some(key => snapshot.earned[key] < previous.earned[key])
      || (terminal(previous.phase) && (snapshot.phase !== previous.phase || snapshot.time !== previous.time))
      || (snapshot.time === previous.time && (
        ['xp', 'cores', 'contribution'].some(key => snapshot.earned[key] !== previous.earned[key])
        || snapshot.player.hp !== previous.player.hp || snapshot.player.mana !== previous.player.mana || snapshot.normalCoreCounter !== previous.normalCoreCounter
        || snapshot.rng !== previous.rng || snapshot.nextId !== previous.nextId
      ))) return fail('stale-snapshot')
    if (!validateMonsterMechanicsProgress(previous, snapshot)
      || Boolean(snapshot.monsterControl) !== Boolean(previous.monsterControl)) return fail('invalid-snapshot')
    if (snapshot.loadout.growthVersion !== 1
      || snapshot.base.xp !== previous.base.xp
      || snapshot.base.hp !== previous.base.hp || snapshot.base.mana !== previous.base.mana
      || snapshot.base.normalCoreCounter !== previous.base.normalCoreCounter) return fail('invalid-snapshot')
    const waves = tutorialAt(run, snapshot)
    if (waves < state.tutorialWaves) return fail('stale-snapshot')
    if (snapshot.base.tutorialWaves !== run.base.tutorialWaves
      || snapshot.loadout.tutorialWaves !== waves) return fail('invalid-snapshot')
    state.xp = snapshot.player.xp
    state.tutorialWaves = waves
    if (!sameLoadout(snapshot.loadout, combatLoadout(state))) return fail('invalid-snapshot')
    state.hp = snapshot.player.hp
    state.mana = snapshot.player.mana
    const pillsUsed=snapshot.spiritState.uses.length-previous.spiritState.uses.length
    if(pillsUsed>state.pills.huiling)return fail('invalid-snapshot')
    state.pills.huiling-=pillsUsed
    state.spiritStones = Math.min(stoneCapFor(this.allowPlaytestTools), run.base.spiritStones
      + legacyRewardToStones(snapshot.earned.cores - pendingCoreValue(snapshot)) + run.materialOverflow.convertedStones - (run.spentSpiritStones || 0) - (run.discardedSpiritStones || 0))
    state.contribution = runContribution(run,snapshot)
    state.normalCoreCounter = snapshot.normalCoreCounter
    const overflow = run.materialOverflow
    const rare=rareForgeDrops(snapshot,previous.killLedger.length,state.forgeBossPity)
    state.forgeBossPity=rare.pity;run.forgeRareDrops.push(...rare.drops)
    const collected = snapshot.pickups
      ? collectedMaterials(snapshot, previous.pickups.collected.length)
      : [...materialDrops(snapshot, previous.killLedger.length),...rare.drops]
    const creditMaterial = id => {
      if (state.pills[id] < TOWER_RESOURCE_CAP) state.pills[id]++
      else {
        const value = CAMP_PILLS[id].sellPrice ?? 0
        const credited = Math.min(value, stoneCapFor(this.allowPlaytestTools) - state.spiritStones)
        state.spiritStones += credited
        overflow.convertedStones += credited
        overflow.lostStones += value - credited
        const row = overflow.items.find(row=>row.id===id)
        if (row) row.count++
        else overflow.items.push({id,count:1})
      }
    }
    for (const id of collected) creditMaterial(id)
    run.snapshot = copy(snapshot)
    if (action.type === 'checkpoint') return { ok: true }
    if (snapshot.loadout.ringId) state.equipmentCounters[snapshot.loadout.ringId] = snapshot.weaponState.focusCount
    const firstClear = snapshot.phase === 'won' && run.floor > state.clearedFloor
    const firstClearReward = FIRST_CLEAR_REWARDS[run.floor - 1]
    const firstClearMaterials = firstClear ? [
      ...(firstClearReward.kind === 'item' ? Array(firstClearReward.quantity).fill(firstClearReward.id) : []),
      ...(FIRST_CLEAR_MATERIALS[run.floor] || []).flatMap(row => Array(row.count).fill(row.id)),
    ] : []
    if (firstClear) {
      state.clearedFloor = run.floor
      const reward = FIRST_CLEAR_REWARDS[run.floor - 1]
      if (reward.kind === 'spiritStones') {
        state.spiritStones = cappedStones(state.spiritStones, reward.amount, stoneCapFor(this.allowPlaytestTools))
      } else if (reward.kind === 'contribution') {
        state.contribution = cappedAdd(state.contribution, reward.amount)
      }
      for (const id of firstClearMaterials) creditMaterial(id)
    }
    if (snapshot.phase === 'lost') state.hp = 1
    state.lastResult = {
      outcome: snapshot.phase, floor: run.floor, firstClear, materials: materialSummary([...materialDrops(snapshot),...run.forgeRareDrops,...firstClearMaterials]), materialOverflow: copy(run.materialOverflow),
      promotionXp: snapshot.breakthrough?.events.length || 0,
      earned: {
        xp: snapshot.earned.xp,
        spiritStones: state.spiritStones - run.base.spiritStones + (run.spentSpiritStones || 0),
        contribution: state.contribution - run.base.contribution + (run.spentContribution || 0),
      },
    }
    const stoneLoot = spiritStoneLootSummary(snapshot)
    // At the resource cap the credited delta can be smaller than actual drops.
    // Keep the existing settlement valid without presenting uncredited loot.
    if (stoneLoot && validStoneLoot(stoneLoot, state.lastResult.earned)) state.lastResult.stoneLoot = stoneLoot
    state.activeRun = null
    state.mana=primaryAttributes(state.xp,combatLoadout(state)).maxMana
    return { ok: true, hp: state.hp, ...copy(state.lastResult) }
  }
}
