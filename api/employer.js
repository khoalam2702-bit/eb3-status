// Đọc thông tin công khai từ website hãng bảo trợ: tiêu đề, mô tả, ngày cập nhật. Có chặn SSRF.
import dns from 'node:dns/promises';
import net from 'node:net';
export const config = { maxDuration: 20 };
const priv = ip => net.isIPv6(ip) ? /^(::1|fc|fd|fe80)/i.test(ip) : /^(10\.|127\.|0\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.)/.test(ip);
async function safe(u) {
  if (!/^https?:$/.test(u.protocol) || u.username || u.password || (u.port && !['80', '443'].includes(u.port))) throw new Error('url');
  const h = u.hostname; if (h === 'localhost' || h.endsWith('.local') || h.endsWith('.internal')) throw new Error('host');
  const ips = net.isIP(h) ? [h] : (await dns.lookup(h, { all: true })).map(a => a.address);
  if (!ips.length || ips.some(priv)) throw new Error('private');
}
const dec = s => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim();
const meta = (h, n) => { const m = new RegExp(`<meta[^>]+(?:name|property)=["']${n}["'][^>]*>`, 'i').exec(h); const c = m && /content=["']([^"']*)["']/i.exec(m[0]); return c ? dec(c[1]) : ''; };
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'public, s-maxage=21600, stale-while-revalidate=3600');
  try {
    let u = new URL(String(req.query?.url || '')), r;
    for (let hop = 0; hop < 4; hop++) {
      await safe(u);
      r = await fetch(u, { redirect: 'manual', signal: AbortSignal.timeout(8000), headers: { 'user-agent': 'Mozilla/5.0 (compatible; EB3StatusBot/1.0)', accept: 'text/html' } });
      if (r.status >= 300 && r.status < 400 && r.headers.get('location')) { u = new URL(r.headers.get('location'), u); continue; }
      break;
    }
    const html = (await r.text()).slice(0, 400000);
    const t = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html);
    res.status(200).json({ ok: r.ok, status: r.status, url: u.href, title: dec(meta(html, 'og:title') || (t ? t[1] : '')).slice(0, 160), description: (meta(html, 'og:description') || meta(html, 'description')).slice(0, 300), site: meta(html, 'og:site_name'), modified: r.headers.get('last-modified') || meta(html, 'article:modified_time') || '', checked: new Date().toISOString() });
  } catch (e) { res.status(200).json({ ok: false, error: 'Không đọc được website', checked: new Date().toISOString() }); }
}
