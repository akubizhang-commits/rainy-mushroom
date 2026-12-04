import fs from 'node:fs'
const root=process.argv[2]
const { TowerCampaignStore, TOWER_CAMPAIGN_KEY } = await import(root+'/js/xianxia/TowerCampaign.js')
const { validateTowerSnapshot } = await import(root+'/js/xianxia/TowerRun.js')
for (const port of [8767,8768]) {
  const saved = JSON.parse(fs.readFileSync(`/tmp/save-ro-2026-12/save-${port}.json`))
  const data = new Map([[TOWER_CAMPAIGN_KEY, saved[TOWER_CAMPAIGN_KEY]]])
  const store = new TowerCampaignStore({ getItem: k => data.get(k) ?? null, setItem: (k, v) => data.set(k, v), allowPlaytestTools: true }, Date.now())
  const st = JSON.parse(JSON.parse(saved[TOWER_CAMPAIGN_KEY]).data), r=st.activeRun
  console.log(root.split('/').pop(), port, { readOnly: store.readOnly, error: store.error, activeRun: !!r, snapValid: r?validateTowerSnapshot(r.snapshot):null,
    casts: r?.snapshot?.casts?.map(c=>c.skill+'/'+c.formId), active: r && JSON.stringify(r.snapshot.loadout.active), evo: r && JSON.stringify(r.snapshot.loadout.evolutions), cds: r&&JSON.stringify(r.snapshot.cooldowns), cur: r&&JSON.stringify(r.snapshot.actions?.current?.skill), waiting: r&&JSON.stringify(r.snapshot.actions?.waiting) })
}
