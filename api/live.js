// Dữ liệu trực tiếp theo nhóm, mỗi nhóm có chu kỳ quét riêng (CDN cache = chu kỳ).
import { latestBulletin, SOURCES, snap } from '../lib/sources.mjs';
export const config = { maxDuration: 30 };
const GROUPS = {
  bulletin: { ttl: d => (d >= 5 && d <= 20 ? 900 : 7200) },   // ngày 5–20 hằng tháng: bản mới thường lên → 15 phút; còn lại 2 giờ
  notices: { keys: ['hcmc', 'hcmc_home', 'iv_process'], ttl: () => 3600 },       // TLSQ TP.HCM / quy trình: 1 giờ
  nvc: { keys: ['nvc_timeframes', 'uscis_charts'], ttl: () => 21600 },                            // NVC timeframes: 6 giờ
  dol: { keys: ['dol_times', 'dol_case', 'uscis_times', 'uscis_i140'], ttl: () => 86400 } // DOL/USCIS: 1 ngày
};
export default async function handler(req, res) {
  const g = String(req.query?.g || 'bulletin'); const G = GROUPS[g];
  if (!G) return res.status(400).json({ error: 'unknown group' });
  const now = new Date(), ttl = G.ttl(now.getUTCDate());
  const out = { group: g, generated: now.toISOString(), ttl, visaBulletin: null, pages: {} };
  if (g === 'bulletin') { try { out.visaBulletin = await latestBulletin(now); } catch { /* giữ null */ } }
  else await Promise.all(G.keys.map(async k => { try { const v = await snap(k, SOURCES[k], null); if (v.ok) out.pages[k] = v; } catch { /* bỏ qua */ } }));
  res.setHeader('Cache-Control', `public, s-maxage=${ttl}, stale-while-revalidate=${Math.min(ttl, 600)}`);
  res.status(200).json(out);
}
