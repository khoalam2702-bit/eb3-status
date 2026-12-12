// Dữ liệu trực tiếp: Vercel gọi các trang chính thức, CDN cache 5 phút → mọi người dùng thấy dữ liệu tối đa 5 phút trước.
import { latestBulletin, SOURCES, snap } from '../lib/sources.mjs';
export const config = { maxDuration: 30 };
export default async function handler(req, res) {
  const out = { generated: new Date().toISOString(), visaBulletin: null, pages: {} };
  const [vb, ...pg] = await Promise.allSettled([latestBulletin(), ...Object.entries(SOURCES).map(([k, s]) => snap(k, s, null).then(v => [k, v]))]);
  if (vb.status === 'fulfilled') out.visaBulletin = vb.value;
  for (const r of pg) if (r.status === 'fulfilled' && r.value[1].ok) out.pages[r.value[0]] = r.value[1];
  res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=300');
  res.status(200).json(out);
}
