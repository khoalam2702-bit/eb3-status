// Dùng chung cho bot hằng ngày (scripts/update.mjs) và API trực tiếp (api/live.js)
const UA = 'Mozilla/5.0 (compatible; eb3-status-bot/1.0; +https://github.com/khoalam2702-bit/eb3-status)';
export const log = (...a) => console.log('[update]', ...a);
export async function get(url, binary = false) {
  const r = await fetch(url, { headers: { 'User-Agent': UA, 'Accept-Language': 'en-US,en;q=0.9' }, redirect: 'follow', signal: AbortSignal.timeout(60000) });
  if (!r.ok) throw new Error(`HTTP ${r.status} ${url}`);
  return binary ? Buffer.from(await r.arrayBuffer()) : r.text();
}
export const decode = s => s.replace(/&nbsp;|&#160;/g, ' ').replace(/&amp;/g, '&').replace(/&#8211;|&ndash;/g, '–').replace(/&quot;/g, '"').replace(/&#39;|&rsquo;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>');
export const text = h => decode(h.replace(/<(script|style)[\s\S]*?<\/\1>/gi, '').replace(/<\/(p|div|li|tr|h\d|br)>|<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, ' ')).replace(/[ \t]+/g, ' ').replace(/\n\s*/g, '\n').trim();

export const MON = ['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'];
export const MONTHS = ['january','february','march','april','may','june','july','august','september','october','november','december'];
export function parseVBDate(s) {
  s = s.trim().toUpperCase();
  if (s === 'C') return 'C';
  if (s === 'U') return 'U';
  const m = s.match(/^(\d{2})([A-Z]{3})(\d{2,4})$/);
  if (!m) return null;
  const mi = MON.indexOf(m[2]); if (mi < 0) return null;
  const y = m[3].length === 2 ? 2000 + +m[3] : +m[3];
  return `${y}-${String(mi + 1).padStart(2, '0')}-${m[1]}`;
}

// ---------- 1. Visa Bulletin ----------
export function parseBulletin(html) {
  const tables = [...html.matchAll(/<table[\s\S]*?<\/table>/gi)].map(t => t[0]);
  const parsed = tables.map(t => [...t.matchAll(/<tr[\s\S]*?<\/tr>/gi)].map(r => [...r[0].matchAll(/<t[dh][\s\S]*?<\/t[dh]>/gi)].map(c => text(c[0]).replace(/\n/g, ' ').trim())));
  const emp = parsed.filter(t => t.some(r => /other workers/i.test(r[0] || '')));
  const pick = t => {
    if (!t) return null;
    const head = t.find(r => /chargeability|all/i.test(r.join(' '))) || t[0];
    const ow = t.find(r => /other workers/i.test(r[0] || ''));
    const eb3 = t.find(r => /^3(rd)?$|^3rd/i.test((r[0] || '').trim()));
    const idx = head.findIndex(h => /all chargeability/i.test(h));
    const col = idx >= 0 ? idx : 1;
    return { rows: t, ow: ow ? parseVBDate(ow[col] || '') : null, eb3: eb3 ? parseVBDate(eb3[col] || '') : null };
  };
  return { fad: pick(emp[0]), dff: pick(emp[1]) };
}

export async function fetchBulletin(y, mi) {
  const name = `visa-bulletin-for-${MONTHS[mi]}-${y}.html`;
  const fy = mi >= 9 ? y + 1 : y;
  for (const folder of [fy, y]) {
    const url = `https://travel.state.gov/content/travel/en/legal/visa-law0/visa-bulletin/${folder}/${name}`;
    try { return { url, html: await get(url) }; } catch (e) { if (/HTTP (403|429)/.test(e.message)) throw e; /* bị chặn → báo lên; lỗi khác thì thử thư mục khác */ }
  }
  return null;
}


export const SOURCES = {
  nvc_timeframes: { label: 'NVC – thời gian xử lý hiện tại', url: 'https://travel.state.gov/content/travel/en/us-visas/immigrate/nvc-timeframes.html',
    line: /(days|weeks|months|documentar|interview|case creation|review|scheduled)/i, link: /(timeframe|interview|schedul|document|backlog|wait)/i },
  iv_process: { label: 'Quy trình thị thực định cư (DOS)', url: 'https://travel.state.gov/content/travel/en/us-visas/immigrate/the-immigrant-visa-process.html',
    line: /(interview|schedul|appointment|medical)/i, link: /(interview|schedul|medical|backlog|wait)/i },
  hcmc: { label: 'TLSQ Hoa Kỳ tại TP.HCM – thị thực định cư', url: 'https://vn.usembassy.gov/visas/',
    line: /(immigrant|định cư|interview|phỏng vấn|lịch|schedule)/i, link: /(immigrant|dinh-cu|interview|phong-van|iv-|schedule|lich)/i },
  hcmc_home: { label: 'TLSQ Hoa Kỳ tại TP.HCM – thông báo', url: 'https://vn.usembassy.gov/',
    line: /(immigrant|định cư|phỏng vấn|interview)/i, link: /(immigrant|dinh-cu|interview|phong-van|iv-)/i },
  dol_times: { label: 'DOL OFLC – thời gian xử lý PERM/PWD', url: 'https://flag.dol.gov/processingtimes',
    line: /(analyst|priority date|prevailing|PERM|months|weeks|days|reconsider|audit)/i, link: /(processing|perm|pwd)/i },
  dol_case: { label: 'DOL FLAG – tra cứu tình trạng hồ sơ (PWD/PERM)', url: 'https://flag.dol.gov/case-status-search',
    line: /(case|status|PERM|PWD|search)/i, link: /(case-status|perm|pwd)/i },
  uscis_times: { label: 'USCIS – thời gian xử lý I-140', url: 'https://egov.uscis.gov/processing-times/',
    line: /(I-140|months|weeks|days|premium)/i, link: /(I-140|processing)/i },
  uscis_charts: { label: 'USCIS – tháng này dùng Bảng A hay Bảng B (Visa Bulletin)', url: 'https://www.uscis.gov/green-card/green-card-processes-and-procedures/visa-availability-priority-dates',
    line: /(employment-based|dates for filing|final action|chart|visa bulletin)/i, link: /(visa-bulletin|filing-charts|priority-dates|dates-for-filing)/i },
  uscis_i140: { label: 'USCIS – I-140 (trang chính thức)', url: 'https://www.uscis.gov/i-140',
    line: /(fee|premium|processing|months|days)/i, link: /(i-140|premium|fee)/i }
};

export async function snap(key, s, old) {
  try {
    const html = await get(s.url);
    const title = decode((html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [, ''])[1]).trim();
    const lines = [...new Set(text(html).split('\n').map(x => x.trim()).filter(x => x.length > 25 && x.length < 400 && s.line.test(x)))].slice(0, 14);
    const links = [], seen = new Set();
    for (const m of html.matchAll(/<a\s[^>]*href="([^"#]+)"[^>]*>([\s\S]*?)<\/a>/gi)) {
      const t = text(m[2]).replace(/\n/g, ' ').trim();
      if (t.length < 6 || !(s.link.test(t) || s.link.test(m[1]))) continue;
      let href; try { href = new URL(decode(m[1]), s.url).href; } catch { continue; }
      if (seen.has(href)) continue; seen.add(href); links.push({ t: t.slice(0, 140), href });
      if (links.length >= 14) break;
    }
    log(key, 'ok', lines.length, 'dòng', links.length, 'link');
    return { label: s.label, url: s.url, ok: true, fetched: new Date().toISOString(), title, lines, links };
  } catch (e) {
    log(key, 'lỗi:', e.message);
    return { ...(old || { label: s.label, url: s.url, lines: [], links: [] }), ok: false, error: e.message, stale: true };
  }
}

// Bản Visa Bulletin mới nhất: thử tháng kế tiếp, tháng này, tháng trước
export async function latestBulletin(now = new Date()) {
  for (const k of [1, 0, -1]) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + k, 1));
    const y = d.getUTCFullYear(), mi = d.getUTCMonth(), m = `${y}-${String(mi + 1).padStart(2, '0')}`;
    const b = await fetchBulletin(y, mi); if (!b) continue;
    const p = parseBulletin(b.html); if (!p.fad?.ow || p.fad.ow === 'U') continue;
    return { bulletin: m, url: b.url, ow: { fad: p.fad.ow === 'C' ? m + '-01' : p.fad.ow, dff: p.dff?.ow ?? null, current: p.fad.ow === 'C' },
      eb3: { fad: p.fad.eb3 ?? null, dff: p.dff?.eb3 ?? null }, fad_table: p.fad.rows, dff_table: p.dff?.rows ?? [] };
  }
  return null;
}
