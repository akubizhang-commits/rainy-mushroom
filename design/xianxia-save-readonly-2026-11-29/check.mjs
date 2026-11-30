// Load the copied user save into the real store and report why it is read-only.
import fs from 'node:fs'
import { TowerCampaignStore, TOWER_CAMPAIGN_KEY } from '../../js/xianxia/TowerCampaign.js'
const saved = JSON.parse(fs.readFileSync(new URL('./real-save.json', import.meta.url)))
for (const allow of [false, true]) {
  const data = new Map([[TOWER_CAMPAIGN_KEY, saved[TOWER_CAMPAIGN_KEY]]])
  const store = new TowerCampaignStore({ getItem: k => data.get(k) ?? null, setItem: (k, v) => data.set(k, v), allowPlaytestTools: allow }, Date.now())
  const rec = JSON.parse(saved[TOWER_CAMPAIGN_KEY]), st = JSON.parse(rec.data)
  console.log({ allow, readOnly: store.readOnly, error: store.error, activeRun: !!st.activeRun, zones: st.activeRun?.snapshot?.zones?.map(z => z.kind + ':' + z.hits) })
}
