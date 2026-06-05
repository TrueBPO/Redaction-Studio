const XLSX = window.XLSX;

export function parseExcel(buffer) {
  const wb = XLSX.read(new Uint8Array(buffer), { type: 'array', cellDates: true });

  let ws = null;
  for (const sn of wb.SheetNames) {
    const r = XLSX.utils.sheet_to_json(wb.Sheets[sn], { header: 1, defval: '', raw: false });
    if (r[0]?.includes('Notes')) { ws = wb.Sheets[sn]; break; }
  }
  if (!ws) throw new Error('No sheet with a "Notes" column found');

  const rows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '', raw: false });
  const h = rows[0];
  const CI = {
    oclc:  h.indexOf('OCLC'),
    date:  h.indexOf('Issue Date'),
    date2: h.indexOf('Issue Date As Labeled (questionable date)'),
    notes: h.indexOf('Notes'),
  };

  const issueMap = {};
  const issueList = [];

  rows.slice(1).forEach((r, ri) => {
    const notes = r[CI.notes];
    if (!notes || typeof notes !== 'string' || !notes.includes('"')) return;

    const oclc    = String(r[CI.oclc] || '').trim();
    const rawDate = String(r[CI.date] || r[CI.date2] || '').trim().split(' ')[0];
    const targets = parseNotesStructured(notes);
    if (!targets.length) return;

    expandDates(rawDate).forEach(dk => {
      if (!issueMap[dk]) {
        const entry = { oclc, date: rawDate, rowIdx: ri + 2, targets, notes, dateKey: dk };
        issueMap[dk] = entry;
        issueList.push(entry);
      }
    });
  });

  issueList.sort((a, b) => a.dateKey.localeCompare(b.dateKey));
  return { issueMap, issueList };
}

function parseNotesStructured(notes) {
  const results = [];
  let curPage = null, curPara = null, curLine = null;

  notes.split(';').forEach(seg => {
    seg = seg.trim();
    if (!seg) return;

    const pgM = seg.match(/pg\.\s*(\d+)/i);
    if (pgM) curPage = parseInt(pgM[1]);

    const paraM = seg.match(/paragraph\s+(\d+)/i);
    if (paraM) curPara = parseInt(paraM[1]);

    const lineM = seg.match(/\blines?\s+([\d]+(?:[-–]\d+)?)/i);
    if (lineM) curLine = lineM[1];

    const re = /"([^"]+)"/g;
    let m;
    while ((m = re.exec(seg)) !== null) {
      let raw = m[1].trim().replace(/^\(+|\)+$/g, '').trim();
      if (!raw) continue;

      const parts    = raw.split(/\.{2,}|…/);
      const isSpan   = parts.length > 1;
      const firstWord = parts[0].trim().replace(/^\(+|\)+$/g, '').trim();
      const lastWord  = isSpan ? parts[parts.length - 1].trim().replace(/^\(+|\)+$/g, '').trim() : null;
      if (!firstWord) continue;

      results.push({ raw, firstWord, lastWord, isSpan, page: curPage, para: curPara, line: curLine, type: piiType(raw) });
    }
  });

  return results;
}

function piiType(s) {
  if (/\d{3}[-.\s()]*\d{3,4}/.test(s)) return 'phone';
  if (/box|p\.?o\.?\s*box|st\b|ave\b|\b[A-Z]{2}\s+\d{5}/i.test(s)) return 'address';
  if (/^[A-Z][a-z]{2,}$/.test(s.trim())) return 'name';
  return 'other';
}

function expandDates(raw) {
  if (!raw) return [];
  const keys = [];
  raw.split('/').forEach(part => {
    const p = part.trim().split(' ')[0];
    const m = p.match(/^(\d{4})-?(\d{2})?-?(\d{2})?$/);
    if (m?.[1]) keys.push(m[1] + (m[2] || '01') + (m[3] || '01'));
  });
  return keys;
}
