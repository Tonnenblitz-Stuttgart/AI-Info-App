'use strict';
const REPO = 'Tonnenblitz-Stuttgart/AI-Info-App';
const FEST = ['ANT', 'NVDA', 'AMD', 'TSM'];
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt = (n, d = 1) => Number(n).toLocaleString('de-DE', {minimumFractionDigits: d, maximumFractionDigits: d});
const chg = ch => ch == null ? '' : `<span class="${ch < 0 ? 'dn' : 'up'}">${ch < 0 ? '−' : '+'}${fmt(Math.abs(ch))} %</span>`;
const li = a => (a || []).map(x => `<li>${esc(x)}</li>`).join('');

let D = null, WL = {aktien: []}, ARCH = null;

/* ---------- Sektionen ---------- */
const GRUPPEN = ['KI & Chips', 'Cybersecurity'];
const gr = e => (e && e.gruppe) || 'KI & Chips';
function groups(list) {
  const m = new Map(GRUPPEN.map(g => [g, []]));
  list.forEach(e => { const g = gr(e); if (!m.has(g)) m.set(g, []); m.get(g).push(e); });
  return [...m].filter(([, l]) => l.length);
}
const wlGruppe = tk => { tk = String(tk).toUpperCase(); const w = (WL.aktien || []).find(a => String(a.tk).toUpperCase() === tk), e = (D && D.extra || []).find(a => String(a.tk).toUpperCase() === tk); return gr(w && w.gruppe ? w : e); };

async function getJSON(path) {
  const r = await fetch(path + '?t=' + Date.now(), {cache: 'no-store'});
  if (!r.ok) throw new Error(path + ' ' + r.status);
  return r.json();
}
async function load() {
  const [b, w] = await Promise.allSettled([getJSON('data/briefing.json'), getJSON('watchlist.json')]);
  if (b.status === 'fulfilled') D = b.value;
  if (w.status === 'fulfilled') WL = w.value;
  if (!D) throw new Error('keine Daten');
}

/* ---------- Diagramm ---------- */
function line(svg, data, o) {
  if (!data || data.length < 2) return;
  const W = svg.clientWidth || 360, H = svg.clientHeight || 220, pl = 38, pr = 10, pt = 18, pb = 24;
  const v = data.map(d => +d[1]);
  let lo = Math.min(...v, o.ref ?? Infinity), hi = Math.max(...v, o.ref ?? -Infinity);
  const pad = (hi - lo) * .12 || 1; lo -= pad; hi += pad;
  const x = i => pl + i * (W - pl - pr) / (data.length - 1), y = n => pt + (hi - n) * (H - pt - pb) / (hi - lo);
  const pts = data.map((d, i) => `${x(i).toFixed(1)},${y(d[1]).toFixed(1)}`).join(' ');
  let g = '';
  for (let i = 0; i <= 4; i++) { const n = lo + (hi - lo) * i / 4; g += `<line x1="${pl}" x2="${W - pr}" y1="${y(n)}" y2="${y(n)}" style="stroke:${o.grid}"/><text x="${pl - 5}" y="${y(n) + 4}" text-anchor="end" style="fill:${o.txt}">${Math.round(n)}</text>`; }
  const step = Math.ceil(data.length / (W < 480 ? 4 : 7));
  const lab = data.map((d, i) => (i % step === 0 || i === data.length - 1) && !(i !== data.length - 1 && data.length - 1 - i < step / 2) ? `<text x="${x(i)}" y="${H - 6}" text-anchor="${i === 0 ? 'start' : i === data.length - 1 ? 'end' : 'middle'}" style="fill:${o.txt}">${esc(d[0])}</text>` : '').join('');
  const ref = o.ref != null ? `<line x1="${pl}" x2="${W - pr}" y1="${y(o.ref)}" y2="${y(o.ref)}" style="stroke:${o.txt}" stroke-dasharray="4 4"/><text x="${W - pr}" y="${y(o.ref) - 5}" text-anchor="end" style="fill:${o.txt}">${esc(o.refLabel || '')}</text>` : '';
  const mi = v.indexOf(Math.max(...v)), last = data.length - 1;
  const mk = `<circle cx="${x(mi)}" cy="${y(v[mi])}" r="4" style="fill:${o.col}"/><text x="${Math.min(Math.max(x(mi) - 20, pl), W - pr - 70)}" y="${y(v[mi]) - 8}" style="fill:${o.lbl}" font-weight="600">Hoch ${fmt(v[mi], 0)} $</text><circle cx="${x(last)}" cy="${y(v[last])}" r="4.5" style="fill:${o.col}"/>`;
  const area = o.fill ? `<polygon points="${pl},${H - pb} ${pts} ${x(last)},${H - pb}" style="fill:${o.fill}"/>` : '';
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.innerHTML = g + area + ref + `<polyline points="${pts}" fill="none" style="stroke:${o.col}" stroke-width="3" stroke-linejoin="round"/>` + mk + lab;
}
const HERO = {col: '#fff', txt: 'rgba(255,255,255,.85)', lbl: '#fff', grid: 'rgba(255,255,255,.25)', fill: 'rgba(255,255,255,.14)'};
const PLAIN = {col: 'var(--ac)', txt: 'var(--mut)', lbl: 'var(--ink)', grid: 'var(--ln)'};
let charts = [];
function drawCharts() { charts.forEach(([id, d, o]) => { const s = $(id); if (s) line(s, d, o); }); }
new ResizeObserver(drawCharts).observe(document.body);

/* ---------- Bausteine ---------- */
const abstand = a => a.hoch && a.kursZahl ? Math.max(0, (1 - a.kursZahl / a.hoch) * 100) : null;
const tile = a => `<a class="tile" href="#/aktie/${esc(a.k)}"><div class="n">${esc(a.name)}</div><div class="big">${esc(a.kurs)}</div><div class="ch">${chg(a.ch)} <span class="mut" style="font-weight:400">Vortag</span></div><div class="s">${esc(a.s)}</div></a>`;
const tend = a => a.tl ? `<span class="tend ${esc(a.t || 'neu')}">${esc(a.tl)}</span>` : '';
function bars(list) {
  return `<div class="bars">${list.filter(a => abstand(a) != null).map(a => { const p = abstand(a); return `<div class="r"><span>${esc(a.name)}</span><div class="t"><div class="f" style="width:${p.toFixed(1)}%"></div></div><span class="v">−${fmt(p, 0)} %</span></div>`; }).join('')}</div>`;
}
const quellen = () => `<section><p class="disc">${esc(D.disc)}</p><h3 style="margin:18px 0 8px">Quellen</h3><ol class="src">${(D.quellen || []).map(q => `<li><a href="${esc(q.u)}" target="_blank" rel="noopener">${esc(q.t)}</a></li>`).join('')}</ol></section>`;

/* ---------- Ansichten ---------- */
function vHeute(data = D, archiv = false) {
  const lead = data.aktien.find(a => a.chart) || {};
  charts = lead.chart ? [['hc', lead.chart.punkte, Object.assign({}, HERO, {ref: lead.chart.ref, refLabel: lead.chart.refLabel})]] : [];
  return `<div class="hero"><div class="stand">${esc(data.datumText || '')} · ${esc(data.stand)}</div><h1>${esc(data.headline)}</h1><p>${esc(data.lead)}</p>${lead.chart ? `<div class="lab">${esc(lead.name)}: ${esc(lead.chart.titel)}</div><svg id="hc" aria-label="Kursverlauf ${esc(lead.name)}"></svg>` : ''}</div>
  ${lage(data)}
  <div class="tiles">${data.aktien.map(tile).join('')}</div>
  ${archiv ? '' : watchKurz()}
  ${!archiv && (data.branchen || []).length ? `<section><h2>Branchen entdecken</h2>${data.branchen.map(b => `<a class="row" style="padding-left:0;padding-right:0" href="#/entdecken"><div><div class="tk" style="font-size:22px">${esc(b.name)}</div><div class="mut" style="font-size:14px">${esc(b.ausloeser)}</div></div><span class="mut">›</span></a>`).join('')}</section>` : ''}
  <section><h2>Was sich geändert hat</h2><ul class="l">${li(data.changes)}</ul></section>
  <section><h2>Worauf es jetzt ankommt</h2><ul class="l">${li(data.watch)}</ul></section>
  <section><h2>Markt und Umfeld</h2><ul class="l">${li(data.markt)}</ul></section>
  <section><h2>Abstand zum Hoch</h2><p class="why">Wie weit jede Aktie unter ihrem 52-Wochen- bzw. Allzeithoch notiert.</p>${bars(data.aktien.concat(data.extra || []).map(e => Object.assign({k: e.tk, name: e.tk}, e)))}</section>
  ${archiv ? '' : quellen()}`;
}
function lage(data) {
  const l = data.lage || [];
  if (!l.length) return '';
  return `<section style="border:0"><h2>Was gerade passiert</h2>${l.map(e => `<div class="lage"><div class="mut" style="font-size:13px;font-weight:600">${esc(e.datum)}</div><h3 style="font-size:21px;margin:2px 0 4px">${esc(e.titel)}</h3><p style="margin:0">${esc(e.text)}</p></div>`).join('')}</section>`;
}
function watchKurz() {
  const ex = D.extra || [];
  if (!ex.length) return '';
  return `<section><h2>Deine Watchlist</h2>${groups(ex.map(e => Object.assign({}, e, {gruppe: e.gruppe || wlGruppe(e.tk)}))).map(([g, l]) => `<h3 class="gh">${esc(g)}</h3>${l.map(e => rowExtra(e)).join('')}`).join('')}</section>`;
}
const rowExtra = e => `<a class="row" style="padding-left:0;padding-right:0" href="#/aktie/${esc(e.tk)}"><div><div class="tk">${esc(e.tk)}</div><div class="mut" style="font-size:14px">${esc(e.name || '')}</div></div><div class="r"><div class="k">${esc(e.kurs || '–')}</div>${chg(e.ch)}</div>${e.tl ? `<div class="sub">${esc(e.tl)}</div>` : ''}</a>`;

function vAktien() {
  charts = [];
  const all = D.aktien.map(a => ({k: a.k, name: a.name, kurs: a.kurs, ch: a.ch, tl: a.tl, t: a.t, gruppe: 'KI & Chips'})).concat((D.extra || []).map(e => ({k: e.tk, name: e.name || e.tk, kurs: e.kurs, ch: e.ch, tl: e.tl, t: e.t, extra: 1, gruppe: e.gruppe || wlGruppe(e.tk)})));
  const row = a => `<a class="row" href="#/aktie/${esc(a.k)}"><div><div class="tk">${esc(a.name)}</div><div class="mut" style="font-size:14px">${esc(a.k)}${a.extra ? ' · Watchlist' : ' · im Depot'}</div></div><div class="r"><div class="k">${esc(a.kurs || '–')}</div>${chg(a.ch)}</div>${a.tl ? `<div class="sub"><span class="tend ${esc(a.t || 'neu')}" style="margin:2px 0 0;font-size:13px">${esc(a.tl)}</span></div>` : ''}</a>`;
  return `<section style="border:0;padding-bottom:6px"><h2>Alle Aktien</h2><p class="why" style="margin:0">Tippe auf eine Aktie für Chart, News und Tendenz.</p></section>` +
    groups(all).map(([g, l]) => `<div class="grp"><h3>${esc(g)}</h3><span class="mut">${l.length} ${l.length === 1 ? 'Wert' : 'Werte'}</span></div>${l.map(row).join('')}`).join('');
}

function vAktie(k) {
  const a = D.aktien.find(x => x.k === k) || (D.extra || []).map(e => Object.assign({k: e.tk, name: e.name || e.tk}, e)).find(x => x.k === k);
  if (!a) { charts = []; return `<p class="pad">${esc(k)} ist noch nicht im Briefing. Wenn du sie gerade zur Watchlist hinzugefügt hast, kommt sie mit dem nächsten Morgen-Briefing.</p>`; }
  charts = a.chart ? [['ac', a.chart.punkte, Object.assign({}, PLAIN, {ref: a.chart.ref, refLabel: a.chart.refLabel})]] : [];
  const p = abstand(a);
  return `<section style="border:0"><div class="mut">${esc(a.k)}</div><h1>${esc(a.name)}</h1>
   <div class="kpi"><div>Schluss<b>${esc(a.kurs || '–')}</b></div><div>Vortag<b>${chg(a.ch) || '–'}</b></div>${p != null ? `<div>Unter Hoch<b>−${fmt(p, 0)} %</b></div>` : ''}</div>
   ${a.s ? `<p class="mut" style="margin:4px 0">${esc(a.s)}</p>` : ''}
   ${tend(a)}</section>
   ${a.chart ? `<section class="chart"><h2>Kursverlauf</h2><p class="why">${esc(a.chart.titel)}</p><svg id="ac" aria-label="Kursverlauf ${esc(a.name)}"></svg></section>` : ''}
   <section><h2>Was los ist</h2><ul class="l">${li(a.pkt)}</ul></section>
   ${a.why ? `<section><h2>Einschätzung</h2><p class="why" style="color:var(--ink)">${esc(a.why)}</p></section>` : ''}
   <section><p class="disc">${esc(D.disc)}</p></section>`;
}

function pending() { try { return JSON.parse(localStorage.getItem('wl-pending') || '[]'); } catch (e) { return []; } }
function setPending(p) { localStorage.setItem('wl-pending', JSON.stringify(p)); }
function issueUrl(sign, tk, nm, g) {
  const title = `Watchlist: ${sign}${tk}`;
  const body = (sign === '+' ? `Bitte ${tk} ins tägliche Briefing aufnehmen.` : `Bitte ${tk} aus der Watchlist entfernen.`) + (nm ? `\n\nNotiz: ${nm}` : '') + (sign === '+' && g ? `\nGruppe: ${g}` : '') + `\n\n(Wird beim nächsten Morgen-Briefing automatisch übernommen und geschlossen.)`;
  return `https://github.com/${REPO}/issues/new?title=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}`;
}
function vWatchlist() {
  charts = [];
  const have = new Set((WL.aktien || []).map(a => String(a.tk).toUpperCase()));
  let pend = pending().filter(p => p.sign === '+' ? !have.has(p.tk) : have.has(p.tk));
  setPending(pend);
  const ex = new Map((D.extra || []).map(e => [String(e.tk).toUpperCase(), e]));
  const fest = D.aktien.map(a => ({gruppe: 'KI & Chips', html: `<a class="row" style="padding-left:0;padding-right:0" href="#/aktie/${esc(a.k)}"><div><div class="tk">${esc(a.k)}</div><div class="mut" style="font-size:14px">${esc(a.name)} · ${esc(a.kurs || '')} ${chg(a.ch)}</div></div><span class="pill">fest</span></a>`}));
  const rows = (WL.aktien || []).map(a => {
    const e = ex.get(String(a.tk).toUpperCase());
    const rm = pend.some(p => p.sign === '-' && p.tk === a.tk);
    return {gruppe: a.gruppe || (e && e.gruppe), html: `<div class="row" style="padding-left:0;padding-right:0"><a href="#/aktie/${esc(a.tk)}" style="text-decoration:none"><div class="tk">${esc(a.tk)}</div><div class="mut" style="font-size:14px">${esc(a.name || '')}${e ? ` · ${esc(e.kurs || '')} ` : ''}${e ? chg(e.ch) : ''}</div></a>${rm ? '<span class="pill">wird entfernt</span>' : `<button class="btn q" data-rm="${esc(a.tk)}">Entfernen</button>`}${e && e.tl ? `<div class="sub">${esc(e.tl)}</div>` : (!e ? '<div class="sub">Kommt im nächsten Briefing.</div>' : '')}</div>`};
  });
  const pendAdd = pend.filter(p => p.sign === '+').map(p => ({gruppe: p.g, html: `<div class="row" style="padding-left:0;padding-right:0"><div><div class="tk">${esc(p.tk)}</div><div class="mut" style="font-size:14px">${esc(p.nm || '')}</div></div><span class="pill">wartet</span><div class="sub">Wird beim nächsten Morgen-Briefing aufgenommen, sobald das GitHub-Issue abgeschickt ist.</div></div>`}));
  const opts = [...new Set(GRUPPEN.concat((WL.aktien || []).map(a => a.gruppe).filter(Boolean)))];
  return `<section style="border:0"><h2>Meine Watchlist</h2>
   <p class="why">Fest im Briefing: Anthropic, Nvidia, AMD und TSMC. Hier kannst du weitere Aktien dazunehmen und einer Sektion zuordnen. Sie bekommen ab dem nächsten Morgen Kurs, News und Tendenz.</p>
   <form class="add" id="add" autocomplete="off"><input id="tk" placeholder="Ticker, z. B. ASML" aria-label="Ticker" maxlength="12" required autocapitalize="characters"><input id="nm" placeholder="Name oder Notiz (optional)" aria-label="Name oder Notiz" maxlength="80"><select id="gr" aria-label="Sektion">${opts.map(g => `<option>${esc(g)}</option>`).join('')}</select><button class="btn" type="submit">Hinzufügen</button></form>
   <p class="note">So funktioniert's: „Hinzufügen“ öffnet GitHub mit einer fertigen Nachricht. Dort nur noch auf <b>Create</b> tippen. Das Morgen-Briefing liest sie, nimmt die Aktie auf und schließt die Nachricht. Alternativ kannst du Claude im Projekt einfach schreiben: „Nimm ASML in die Watchlist.“</p>
   <p id="wlmsg" class="mut" aria-live="polite"></p>
   ${groups(fest.concat(pendAdd, rows)).map(([g, l]) => `<h3 class="gh">${esc(g)}</h3>${l.map(x => x.html).join('')}`).join('')}</section>`;
}
function bindWatchlist() {
  const f = $('add'); if (!f) return;
  f.addEventListener('submit', ev => {
    ev.preventDefault();
    const tk = $('tk').value.trim().toUpperCase().replace(/[^A-Z0-9.\-]/g, '').slice(0, 12), nm = $('nm').value.trim().slice(0, 80);
    if (!tk) return;
    if (FEST.includes(tk)) { $('wlmsg').textContent = tk + ' ist schon fest im Briefing.'; return; }
    if ((WL.aktien || []).some(a => String(a.tk).toUpperCase() === tk)) { $('wlmsg').textContent = tk + ' ist schon auf der Watchlist.'; return; }
    const g = $('gr').value;
    const p = pending().filter(x => x.tk !== tk); p.push({sign: '+', tk, nm, g}); setPending(p);
    window.open(issueUrl('+', tk, nm, g), '_blank', 'noopener');
    render();
  });
  document.querySelectorAll('[data-rm]').forEach(b => b.addEventListener('click', () => {
    const tk = b.dataset.rm; const p = pending().filter(x => x.tk !== tk); p.push({sign: '-', tk}); setPending(p);
    window.open(issueUrl('-', tk, ''), '_blank', 'noopener');
    render();
  }));
}

async function vArchiv(tag) {
  charts = [];
  if (!ARCH) { try { ARCH = (await getJSON('data/archiv/index.json')).archiv || []; } catch (e) { ARCH = []; } }
  if (tag) {
    try { const d = await getJSON(`data/archiv/${tag}.json`); return `<p class="pad mut" style="margin:0;padding-bottom:0">Archiv-Ausgabe vom ${esc(tag.split('-').reverse().join('.'))}</p>` + vHeute(d, true) + ((d.branchen || []).length ? vBranchen(d) : ''); }
    catch (e) { return `<p class="pad">Diese Ausgabe ist nicht verfügbar.</p>`; }
  }
  const list = [...ARCH].sort().reverse();
  return `<section style="border:0"><h2>Frühere Briefings</h2><p class="why">Jede Morgenausgabe wird hier aufbewahrt.</p></section>` +
    (list.map(t => `<a class="row" href="#/archiv/${esc(t)}"><div class="tk" style="font-size:22px">${esc(new Date(t + 'T12:00:00').toLocaleDateString('de-DE', {weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'}))}</div><span class="mut">›</span></a>`).join('') || '<p class="pad mut">Noch keine Ausgaben.</p>');
}

function vBranchen(data = D) {
  charts = [];
  const br = data.branchen || [];
  const lab = {hoch: 'Signal stark', mittel: 'Signal mittel', niedrig: 'Signal schwach'};
  const have = new Set((WL.aktien || []).map(a => String(a.tk).toUpperCase()).concat(FEST));
  return `<section style="border:0"><h2>Branchen entdecken</h2><p class="why" style="margin:0">${esc(data.branchenStand || 'Branchen außerhalb deiner Bestände mit frischem, konkretem Auslöser. Keine Kaufempfehlung.')}</p></section>` +
    (br.length ? br.map(b => `<section class="br"><div class="mut" style="font-size:13px;font-weight:600">${esc(b.datum)} · <span class="sig ${esc(b.staerke)}">${esc(lab[b.staerke] || '')}</span></div>
     <h3 style="margin:4px 0 2px">${esc(b.name)}</h3><p style="font-weight:600;margin:4px 0 10px">${esc(b.ausloeser)}</p>
     <p style="margin:0 0 8px">${esc(b.was)}</p>
     <p style="margin:0 0 8px"><b>Warum positiv:</b> ${esc(b.warum)}</p>
     <p class="why" style="margin:0 0 10px"><b>Risiko:</b> ${esc(b.risiko)}</p>
     <div class="chips">${(b.beispiele || []).map(e => `<span class="chip"><b>${esc(e.tk)}</b> ${esc(e.name)}${have.has(String(e.tk).toUpperCase()) ? '' : ` <button class="plus" data-add="${esc(e.tk)}" data-nm="${esc(e.name)}" data-gr="${esc(b.gruppe || b.name)}" aria-label="${esc(e.tk)} zur Watchlist">+ Watchlist</button>`}</span>`).join('')}</div>
     <p class="mut" style="font-size:13px;margin:10px 0 0">${(b.quellen || []).map(q => `<a href="${esc(q.u)}" target="_blank" rel="noopener">${esc(q.t)}</a>`).join(' · ')}</p></section>`).join('')
     : '<p class="pad mut">Heute keine Branche mit frischem, klar positivem Auslöser.</p>');
}
function bindBranchen() {
  document.querySelectorAll('[data-add]').forEach(b => b.addEventListener('click', () => {
    const tk = b.dataset.add.toUpperCase(), nm = b.dataset.nm, g = b.dataset.gr;
    const p = pending().filter(x => x.tk !== tk); p.push({sign: '+', tk, nm, g}); setPending(p);
    window.open(issueUrl('+', tk, nm, g), '_blank', 'noopener');
    b.replaceWith(Object.assign(document.createElement('span'), {className: 'pill', textContent: 'vorgemerkt'}));
  }));
}

/* ---------- Router ---------- */
async function render() {
  const h = location.hash.replace(/^#\/?/, '');
  const [r, arg] = h.split('/');
  const tab = r === 'aktie' ? 'aktien' : (r || 'heute');
  document.querySelectorAll('.tabs a').forEach(a => a.dataset.tab === tab ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  $('back').hidden = !(r === 'aktie' || (r === 'archiv' && arg));
  $('title').textContent = {heute: 'KI-Info', aktien: 'Aktien', entdecken: 'Entdecken', watchlist: 'Watchlist', archiv: 'Archiv'}[tab] || 'KI-Info';
  let html;
  if (!D) html = `<p class="pad">Briefing konnte nicht geladen werden. Prüfe die Internetverbindung und tippe oben auf ↻.</p>`;
  else if (r === 'aktie') html = vAktie(decodeURIComponent(arg || '').toUpperCase());
  else if (r === 'aktien') html = vAktien();
  else if (r === 'watchlist') html = vWatchlist();
  else if (r === 'entdecken') html = vBranchen();
  else if (r === 'archiv') html = await vArchiv(arg);
  else html = vHeute();
  $('view').innerHTML = html;
  if (r === 'watchlist') bindWatchlist();
  if (r === 'entdecken') bindBranchen();
  requestAnimationFrame(drawCharts);
}
window.addEventListener('hashchange', () => { render(); window.scrollTo(0, 0); });
$('back').addEventListener('click', () => history.length > 1 ? history.back() : (location.hash = '#/'));
$('reload').addEventListener('click', async () => { $('reload').disabled = true; try { await load(); } catch (e) {} ARCH = null; await render(); $('reload').disabled = false; });
document.addEventListener('visibilitychange', async () => { if (document.visibilityState === 'visible') { const old = D && D.stand; try { await load(); } catch (e) {} if (D && D.stand !== old) render(); } });

(async () => {
  try { await load(); } catch (e) {}
  render();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
