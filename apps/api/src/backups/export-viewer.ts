/** What the offline page shows: built from the export's data, no server needed. */
export interface ViewerData {
  createdAt: string;
  period: string;
  shipments: {
    fileNo: string;
    kind: string;
    client: string;
    factory: string;
    stage: string;
    bl: string;
    eta: string;
    arrival: string;
    docs: { name: string; section: string; path: string | null }[];
    invoices: { no: string; date: string; total: string; status: string }[];
  }[];
  clients: {
    name: string;
    factories: string[];
    papers: { name: string; expiry: string; path: string | null }[];
  }[];
}

/** «افتحني.html»: the shipments, their papers and invoices, and the clients, searchable. */
export function viewerHtml(data: ViewerData): string {
  const json = JSON.stringify(data).replace(/</g, '\\u003c');
  return `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>HAMMER LINE — نسخة البيانات</title>
<style>
:root{--bg:#f5f1ea;--card:#fff;--line:#e6dccb;--ink:#1a1a1a;--muted:#6b6253;--gold:#a8781e}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font-family:system-ui,"Segoe UI",Tahoma,sans-serif}
header{background:#111;color:#fff;padding:16px 24px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px}
header b{color:#d4a73b;letter-spacing:2px}header small{color:#bbb}
main{max-width:1200px;margin:0 auto;padding:16px}
.tabs{display:flex;gap:8px;margin-bottom:12px}.tabs button{border:1px solid var(--line);background:var(--card);padding:8px 16px;border-radius:10px;cursor:pointer;font:inherit}
.tabs button.on{background:var(--gold);color:#fff;border-color:var(--gold)}
input{width:100%;padding:10px 14px;border:1px solid var(--line);border-radius:10px;font:inherit;margin-bottom:12px;background:#fff}
.item{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:12px 16px;margin-bottom:8px}
.item h3{margin:0 0 4px;font-size:16px}.meta{color:var(--muted);font-size:13px}
details summary{cursor:pointer;color:var(--gold);margin-top:6px;font-size:14px}
ul{margin:6px 0;padding-inline-start:20px}a{color:var(--gold)}.none{color:var(--muted)}
</style>
</head>
<body>
<header><div><b>HAMMER LINE</b> · نسخة البيانات</div><small id="info"></small></header>
<main>
<div class="tabs"><button id="t-s" class="on">الشحنات</button><button id="t-c">العملاء</button></div>
<input id="q" placeholder="ابحث برقم الملف أو العميل أو البوليصة">
<div id="list"></div>
</main>
<script>
const D = ${json};
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const link = (p, n) => p ? '<a href="' + encodeURI(p) + '" target="_blank">' + esc(n) + '</a>' : esc(n) + ' <span class="none">(غير موجود في النسخة)</span>';
let tab = 's';
document.getElementById('info').textContent = 'أُنشئت ' + D.createdAt + ' · ' + D.period;
function shipment(s) {
  return '<div class="item"><h3>' + esc(s.fileNo) + ' — ' + esc(s.client) + '</h3>' +
    '<div class="meta">' + esc(s.kind) + ' · ' + esc(s.factory) + ' · ' + esc(s.stage) +
    (s.bl ? ' · البوليصة ' + esc(s.bl) : '') + (s.eta ? ' · الوصول المتوقع ' + esc(s.eta) : '') +
    (s.arrival ? ' · الوصول ' + esc(s.arrival) : '') + '</div>' +
    '<details><summary>المستندات (' + s.docs.length + ')</summary><ul>' +
    (s.docs.map((d) => '<li>' + esc(d.section) + ': ' + link(d.path, d.name) + '</li>').join('') || '<li class="none">لا توجد</li>') +
    '</ul></details><details><summary>الفواتير (' + s.invoices.length + ')</summary><ul>' +
    (s.invoices.map((i) => '<li>' + esc(i.no) + ' · ' + esc(i.date) + ' · ' + esc(i.total) + ' · ' + esc(i.status) + '</li>').join('') || '<li class="none">لا توجد</li>') +
    '</ul></details></div>';
}
function client(c) {
  return '<div class="item"><h3>' + esc(c.name) + '</h3><div class="meta">' + esc(c.factories.join(' · ')) + '</div>' +
    '<details><summary>مستندات العميل (' + c.papers.length + ')</summary><ul>' +
    (c.papers.map((p) => '<li>' + link(p.path, p.name) + ' · ينتهي ' + esc(p.expiry) + '</li>').join('') || '<li class="none">لا توجد</li>') +
    '</ul></details></div>';
}
function draw() {
  const q = document.getElementById('q').value.trim().toLowerCase();
  const rows = tab === 's' ? D.shipments : D.clients;
  const hit = rows.filter((r) => !q || JSON.stringify(r).toLowerCase().includes(q));
  document.getElementById('list').innerHTML = hit.slice(0, 300).map(tab === 's' ? shipment : client).join('') +
    (hit.length > 300 ? '<p class="none">يُعرض أول 300 — ضيّق البحث</p>' : '') + (hit.length ? '' : '<p class="none">لا نتائج</p>');
}
for (const [id, t] of [['t-s', 's'], ['t-c', 'c']]) document.getElementById(id).onclick = () => {
  tab = t; document.querySelectorAll('.tabs button').forEach((b) => b.classList.toggle('on', b.id === id)); draw();
};
document.getElementById('q').oninput = draw;
draw();
</script>
</body>
</html>`;
}
