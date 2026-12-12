// Đọc file .xlsx rất lớn theo luồng (SheetJS bỏ qua sheet quá lớn). Cần lệnh `unzip`.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, execFileSync } from 'node:child_process';

const dec = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n)).replace(/&amp;/g, '&');
const colIdx = L => [...L].reduce((a, c) => a * 26 + c.charCodeAt(0) - 64, 0);
const tOf = x => [...x.matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map(m => m[1]).join('');

function unzipText(file, entry) {
  return new Promise((res, rej) => {
    const p = spawn('unzip', ['-p', file, entry]); let out = ''; p.stdout.setEncoding('utf8');
    p.stdout.on('data', d => { out += d; }); p.on('error', rej); p.on('close', () => res(out));
  });
}
// keep: RegExp – chỉ giữ các cột có tiêu đề khớp; trả về mảng object { TIÊU_ĐỀ: giá trị }
export async function readBigXlsx(buf, keep) {
  const tmp = path.join(os.tmpdir(), 'big-' + process.pid + '-' + Date.now() + '.xlsx'); fs.writeFileSync(tmp, buf);
  try {
    const names = execFileSync('unzip', ['-Z1', tmp], { encoding: 'utf8' }).split('\n');
    const sheet = names.filter(n => /^xl\/worksheets\/sheet\d+\.xml$/.test(n)).sort()[0]; if (!sheet) return [];
    let ss = []; if (names.includes('xl/sharedStrings.xml')) { const x = await unzipText(tmp, 'xl/sharedStrings.xml'); ss = [...x.matchAll(/<si>([\s\S]*?)<\/si>/g)].map(m => dec(tOf(m[1]))); }
    const rows = []; let head = null, wanted = null, rest = '', first = true;
    const doRow = xml => {
      const cells = {};
      for (const m of xml.matchAll(/<c r="([A-Z]+)\d+"([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
        const body = m[3]; if (!body) continue; const t = /t="(\w+)"/.exec(m[2])?.[1];
        let v; if (t === 'inlineStr') v = dec(tOf(body)); else { const x = /<v>([\s\S]*?)<\/v>/.exec(body); if (!x) continue; v = t === 's' ? ss[+x[1]] : t === 'str' ? dec(x[1]) : x[1]; }
        cells[m[1]] = v;
      }
      if (first) { first = false; head = {}; wanted = []; for (const [L, v] of Object.entries(cells)) { head[L] = String(v).trim(); if (keep.test(head[L])) wanted.push(L); } return; }
      const o = {}; for (const L of wanted) o[head[L]] = cells[L] ?? ''; rows.push(o);
    };
    await new Promise((res, rej) => {
      const p = spawn('unzip', ['-p', tmp, sheet]); p.stdout.setEncoding('utf8');
      p.stdout.on('data', d => { rest += d; let i; while ((i = rest.indexOf('</row>')) >= 0) { const j = rest.lastIndexOf('<row', i); if (j >= 0) doRow(rest.slice(j, i)); rest = rest.slice(i + 6); } });
      p.on('error', rej); p.on('close', res);
    });
    return rows;
  } finally { fs.rmSync(tmp, { force: true }); }
}
