'use strict';
const KEY = 'coach.v1';
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad = n => String(n).padStart(2, '0');
const dkey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const parseKey = k => { const [y,m,d] = k.split('-').map(Number); return new Date(y, m-1, d, 12); };
const addDays = (k, n) => { const d = parseKey(k); d.setDate(d.getDate()+n); return dkey(d); };
const uid = () => Math.random().toString(36).slice(2, 9);

const B = (id, time, min, type, title, hint, minimal = false) => ({id, time, min, type, title, hint, minimal});
function defaults() {
  return {
    v: 1, start: dkey(),
    blocks: [
      B('social','06:30',0,'habit','Niente social fino alle 9','Telefono lontano: la mattina è tua.'),
      B('stretch','06:45',10,'habit','Stretching','10 minuti per ritrovare elasticità.', true),
      B('body','07:00',20,'habit','Allenamento a corpo libero','Squat, piegamenti, plank. Anche poco conta.'),
      B('video1','08:00',50,'work','Video: blocco 1','Un solo obiettivo, telefono in un\'altra stanza.', true),
      B('video2','09:00',50,'work','Video: blocco 2','Prima finisci, poi rifinisci.'),
      B('city','10:00',150,'explore','Esplora la città','È parte del piano, goditela senza sensi di colpa.'),
      B('video3','15:00',50,'work','Video: blocco 3','Riparti dalla cosa più piccola.'),
      B('video4','16:00',50,'work','Video: blocco 4','Chiudi ed esporta, anche se non è perfetto.'),
      B('client','17:00',30,'work','Cerca clienti: 3 contatti','Senza contatti non arrivano incassi.'),
      B('extra','18:00',30,'extra','Extra: corso o video di viaggio','Solo se hai finito i video.'),
      B('read','19:30',20,'habit','Lettura o scrittura','Svuota la testa.'),
      B('checkin','20:30',5,'checkin','Check-in serale','Due minuti di verità con te stessa.', true)
    ],
    days: {},
    rewards: [
      {days:3, text:'Un dolce locale che ti ispira'},
      {days:7, text:'Un massaggio'},
      {days:14, text:'Una giornata libera senza sensi di colpa'},
      {days:30, text:'Un regalo per il tuo lavoro'}
    ],
    goal: {target:500, stretch:600, deadline:'2027-01-31', earnings:[], contacts:{}, offer:'', 
      actions:[{t:'Portfolio pronto con i 4 video (scrivi che sono esercizi di riproduzione, non idee tue)',done:false},
               {t:'Un\'offerta chiara con prezzo e tempi di consegna',done:false},
               {t:'Lista di 30 potenziali clienti',done:false}]},
    videos: [], ideas: [], journal: []
  };
}

const REASONS = {
  social: ['Social', 'Domani il telefono sta in un\'altra stanza durante il primo blocco. I social li guardi dopo, con un timer di 15 minuti.'],
  stanca: ['Stanchezza', 'La stanchezza è un\'informazione. Vai a letto prima e, se serve, scegli la giornata minima: meglio poco che zero.'],
  imprevisto: ['Imprevisto', 'In viaggio succede. Domani metti la cosa più importante al primo posto, prima che arrivino gli imprevisti.'],
  inizio: ['Non sapevo da dove iniziare', 'Stasera scrivi la primissima azione di domani, piccola: "apro il progetto e importo le clip". Solo quella.'],
  perfezione: ['Perfezionismo', 'Fatto batte perfetto. Dai al video un numero massimo di blocchi: quando finiscono, esporti.'],
  voglia: ['Poca voglia', 'Non aspettare la voglia. Avvia il timer per 5 minuti: poi decidi se continuare.']
};

const STEPS = ['Scegli il tema (circa 1 blocco)','Scrivi lo script (1-2)','Registra la voce o le riprese (1)','Primo montaggio in Premiere (1-2)','Bozza di animazioni e cose da mostrare (1-2)','Crea le scene con l\'AI (3-4)','Animazioni in After Effects (4-6)','Premiere: musica, sound effect, esportazione (2)'];
const TOPICS = ['ripartire dopo essersi fermati','la disciplina quando non hai voglia','la paura del giudizio','il perfezionismo che blocca','smettere di rimandare','il tempo perso a scrollare','cambiare vita un passo alla volta','confrontarsi con gli altri','avere troppe idee e non iniziare','lavorare per la propria libertà'];
const HOOKS = ['Nessuno ti dice questo su {t}.','Se stai lottando con {t}, fermati 30 secondi.','Ho smesso di aspettare. Parliamo di {t}.','La verità scomoda su {t}.','Tra un anno ringrazierai te stessa: inizia da qui, da {t}.','Pensi di essere in ritardo? Ascolta: il tema è {t}.'];
const FIELDS = [
  ['hook','Gancio (primi 3 secondi)','La frase che ferma lo scroll'],
  ['problem','Il problema','In cosa si riconosce chi guarda?'],
  ['turn','La svolta','Cosa hai capito? Meglio se è una cosa vissuta da te'],
  ['cta','Chiusura','Una sola azione: salva, commenta, prova oggi'],
  ['scenes','Scene (una per riga: cosa si vede + testo a schermo)','1. Alba dalla finestra, "Ancora domani?"']
];
const pick = a => a[Math.floor(Math.random()*a.length)];

let S, tab = 'oggi', openVideo = null;
function load() {
  try { const r = JSON.parse(localStorage.getItem(KEY)); if (r && r.v === 1) return r; } catch (e) {}
  return defaults();
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); }
  catch (e) { alert('Non riesco a salvare sul telefono. Libera spazio ed esporta un backup.'); }
}

function day(k = dkey()) { return S.days[k] || (S.days[k] = {mode:'piena', done:{}, reasons:{}}); }
// Blocks are snapshotted per day, so editing the routine never rewrites past results.
function required(d) {
  return d.req || S.blocks.filter(b => b.type !== 'extra' && (d.mode !== 'minima' || b.minimal)).map(b => b.id);
}
function complete(k) {
  const d = S.days[k];
  if (!d) return false;
  const r = required(d);
  return r.length > 0 && r.every(id => d.done[id]);
}
function stats(today = dkey()) {
  let streak = 0, best = 0, jolly = 0, run = 0; const marks = {};
  for (let k = S.start; k <= today; k = addDays(k, 1)) {
    if (complete(k)) {
      streak++; run++; marks[k] = 'ok';
      if (run === 5) { jolly = Math.min(2, jolly + 1); run = 0; }
    } else if (k < today) {
      run = 0;
      if (jolly > 0 && streak > 0) { jolly--; marks[k] = 'saved'; }
      else { streak = 0; marks[k] = 'miss'; }
    }
    best = Math.max(best, streak);
  }
  return {streak, best, jolly, marks, toJolly: 5 - run};
}

function toggle(id) {
  const d = day();
  d.done[id] = !d.done[id];
  if (d.done[id]) delete d.reasons[id];
  d.req = null; d.req = required(d);
  save(); render();
}

/* ---------- views ---------- */
function viewOggi() {
  const d = day(), req = required(d), st = stats();
  const list = S.blocks.filter(b => d.mode === 'piena' || b.minimal);
  const doneN = req.filter(id => d.done[id]).length;
  const videoDone = S.blocks.filter(b => b.type === 'work' && b.id.startsWith('video') && (d.mode === 'piena' || b.minimal)).every(b => d.done[b.id]);
  const msg = complete(dkey()) ? 'Giornata completa. Hai mantenuto la parola con te stessa.'
    : doneN === 0 ? 'Non devi fare tutto adesso. Fai il primo.'
    : doneN < req.length / 2 ? 'Sei partita. Non fermarti a guardare: prossimo blocco.'
    : 'Oltre metà. Adesso si chiude.';
  return `
  <div class="card">
    <div class="row">
      <button data-mode="piena" class="${d.mode==='piena'?'on':''}">Giornata piena</button>
      <button data-mode="minima" class="${d.mode==='minima'?'on':''}">Giornata minima</button>
    </div>
    <p class="mute">La minima è per spostamenti e stanchezza: tiene viva la serie.</p>
    <div class="bar"><i style="width:${req.length?100*doneN/req.length:0}%"></i></div>
    <p><b>${doneN} di ${req.length}</b> · ${msg}</p>
  </div>
  <div class="card">${list.map(b => {
    const locked = b.type === 'extra' && !videoDone && !d.done[b.id];
    return `<div class="block ${d.done[b.id]?'done':''} ${locked?'locked':''}">
      <button class="check" aria-label="Spunta ${esc(b.title)}" aria-pressed="${!!d.done[b.id]}" ${locked?'disabled':''} ${b.type==='checkin'?'data-goto="checkin"':`data-toggle="${b.id}"`}>${d.done[b.id]?'✓':''}</button>
      <div class="grow"><div class="title"><b>${esc(b.time)}</b> ${esc(b.title)}</div>
      <div class="mute">${locked?'Si sblocca dopo i blocchi video.':esc(b.hint)}</div></div>
      ${b.min && !locked && !d.done[b.id] && b.type!=='checkin' ? `<button data-timer="${b.id}">▶ ${b.min}'</button>`:''}
    </div>`;}).join('')}
  </div>
  ${viewCheckin(d, req)}
  <p class="mute">Serie attuale: ${st.streak} giorni · Jolly: ${st.jolly}</p>`;
}

function viewCheckin(d, req) {
  const missed = S.blocks.filter(b => b.type !== 'checkin' && req.includes(b.id) && !d.done[b.id]);
  const c = d.checkin || {};
  const chosen = [...new Set(Object.values(d.reasons))];
  return `<div class="card" id="checkin"><h2>Check-in serale</h2>
    <form data-form="checkin">
      <label for="energy">Energia di oggi</label>
      <select id="energy" name="energy">${['A terra','Bassa','Normale','Alta','Carichissima'].map((t,i)=>`<option value="${i+1}" ${(c.energy||3)==i+1?'selected':''}>${t}</option>`).join('')}</select>
      <label for="win">Una cosa che ho fatto bene</label>
      <input id="win" name="win" value="${esc(c.win)}">
      <label for="first">La prima azione di domani</label>
      <input id="first" name="first" value="${esc(c.first)}">
      ${missed.length ? `<p><b>Cosa è mancato?</b> Niente scuse e niente colpe: solo il motivo.</p>` + missed.map(b=>`
        <label for="r-${b.id}">${esc(b.title)}</label>
        <select id="r-${b.id}" name="r-${b.id}"><option value="">Scegli il motivo</option>${Object.entries(REASONS).map(([k,v])=>`<option value="${k}" ${d.reasons[b.id]===k?'selected':''}>${v[0]}</option>`).join('')}</select>`).join('') : ''}
      <p><button class="main">Salva il check-in</button></p>
    </form>
    ${d.checkin ? chosen.map(r=>`<div class="advice"><b>${REASONS[r][0]}.</b> ${REASONS[r][1]}</div>`).join('') : ''}
  </div>`;
}

function viewSoldi() {
  const g = S.goal, tot = g.earnings.reduce((a,e)=>a+e.amount,0);
  const left = Math.max(0, Math.round((parseKey(g.deadline) - parseKey(dkey()))/864e5));
  let week = 0; for (let i = 0; i < 7; i++) week += g.contacts[addDays(dkey(), -i)] || 0;
  return `
  <div class="card"><h2>Obiettivo: ${g.target}–${g.stretch} € entro il ${parseKey(g.deadline).toLocaleDateString('it-IT')}</h2>
    <p><b>${tot.toLocaleString('it-IT')} €</b> incassati · ${left} giorni rimasti</p>
    <div class="bar"><i style="width:${Math.min(100,100*tot/g.target)}%"></i></div>
    <form data-form="earn" class="row">
      <div class="grow"><label for="amount">Importo (€)</label><input id="amount" name="amount" type="number" min="0.01" step="0.01" required></div>
      <div class="grow"><label for="from">Da chi / cosa</label><input id="from" name="note"></div>
      <button class="main">Aggiungi incasso</button>
    </form>
    ${g.earnings.map((e,i)=>`<div class="block"><div class="grow">${e.amount} € · ${esc(e.note)} <span class="mute">${esc(e.date)}</span></div><button data-del="earn:${i}">Elimina</button></div>`).join('')}
  </div>
  <div class="card"><h2>Contatti a clienti</h2>
    <p>Oggi <b>${g.contacts[dkey()]||0}</b> · ultimi 7 giorni <b>${week}</b> di 15</p>
    <div class="row"><button class="main" data-contact="1">+1 contatto</button><button data-contact="-1">−1</button></div>
  </div>
  <div class="card"><h2>Preparazione</h2>
    ${g.actions.map((a,i)=>`<div class="block ${a.done?'done':''}"><button class="check" data-action="${i}" aria-label="Spunta">${a.done?'✓':''}</button><div class="grow title">${esc(a.t)}</div></div>`).join('')}
    <label for="offer">La mia offerta (cosa faccio, per chi, prezzo, tempi)</label>
    <textarea id="offer" data-offer placeholder="Es. Video verticali di 30 secondi per ... a ... €, consegna in 3 giorni">${esc(g.offer)}</textarea>
  </div>`;
}

function viewVideo() {
  return `
  <div class="card"><h2>I miei video</h2>
    <p class="mute">Il primo video: tienilo breve (20-30 secondi). Parti da 16 blocchi da 50 minuti: è una stima, correggila dopo averlo finito. Quando finiscono, consegni.</p>
    <form data-form="video" class="row">
      <div style="flex-basis:100%"><label for="vt">Titolo</label><input id="vt" name="title" required></div>
      <div><label for="vk">Tipo</label><select id="vk" name="kind"><option value="mio">Video mio</option><option value="replica">Esercizio (replica)</option></select></div>
      <div style="width:90px"><label for="vm">Blocchi</label><input id="vm" name="max" type="number" min="1" max="60" value="16" required></div>
      <button class="main">Aggiungi</button>
    </form>
    <p><button data-newidea>💡 Dammi un'idea da cui partire</button></p>
    ${S.videos.map((v,i)=>{
      const steps = v.steps || {}, plan = v.plan || {}, n = STEPS.filter((_,j)=>steps[j]).length, open = openVideo === v.id;
      return `<div class="block ${v.done?'done':''}">
      <button class="check" data-vdone="${i}" aria-label="Consegnato">${v.done?'✓':''}</button>
      <div class="grow"><div class="title">${esc(v.title)}</div><div class="mute">${v.kind==='replica'?'Esercizio':'Video mio'} · ${n} di ${STEPS.length} passi · ${v.used} di ${v.max} blocchi${!v.done && v.used>=v.max?' · <b>Tempo scaduto: esporta e consegna.</b>':''}</div></div></div>
      <div class="row"><button data-vopen="${i}" aria-expanded="${open}">${open?'Chiudi':'Costruisci'}</button><button data-vuse="${i}">+1 blocco</button><button data-del="video:${i}">Elimina</button></div>
      ${open ? `${v.kind==='replica'?'':FIELDS.map(([k,l,ph])=>`<label for="p-${k}">${l}</label><textarea id="p-${k}" data-plan="${i}:${k}" placeholder="${esc(ph)}">${esc(plan[k])}</textarea>`).join('')}
        <p><b>Passi di produzione</b></p>${STEPS.map((t,j)=>`<div class="block ${steps[j]?'done':''}"><button class="check" data-step="${i}:${j}" aria-label="${esc(t)}" aria-pressed="${!!steps[j]}">${steps[j]?'✓':''}</button><div class="grow title">${t}</div></div>`).join('')}` : ''}`;}).join('')}
  </div>
  ${['idea:ideas:Parcheggio idee:Scrivila qui e torna al blocco in corso.','page:journal:Diario:Cosa ti frulla in testa?'].map(s=>{const [f,k,t,p]=s.split(':');return `
  <div class="card"><h2>${t}</h2><form data-form="${f}"><textarea name="text" aria-label="${t}" placeholder="${p}" required></textarea><p><button class="main">Salva</button></p></form>
  ${S[k].map((x,i)=>`<div class="block"><div class="grow">${esc(x.text)}<div class="mute">${esc(x.date)}</div></div><button data-del="${k}:${i}">Elimina</button></div>`).reverse().join('')}</div>`;}).join('')}`;
}

let calM = null, sel = null; // shown month (YYYY-MM) and selected day

function viewCalendar(st) {
  const today = dkey(), month = calM || today.slice(0,7);
  const [y,m] = month.split('-').map(Number);
  const offset = (new Date(y,m-1,1,12).getDay()+6)%7, len = new Date(y,m,0,12).getDate();
  const cells = ['Lun','Mar','Mer','Gio','Ven','Sab','Dom'].map(n=>`<div class="wd">${n}</div>`);
  for (let i = 0; i < offset; i++) cells.push('<div></div>');
  for (let n = 1; n <= len; n++) {
    const k = `${month}-${pad(n)}`;
    const cls = [st.marks[k]||'', k===today?'today':'', k===sel?'sel':'', k<S.start||k>today?'off':''].join(' ');
    cells.push(`<button class="dot ${cls}" data-day="${k}" aria-label="${parseKey(k).toLocaleDateString('it-IT',{day:'numeric',month:'long',year:'numeric'})}" aria-pressed="${k===sel}">${n}</button>`);
  }
  const months = [...Array(12)].map((_,i)=>`<option value="${i+1}" ${i+1===m?'selected':''}>${new Date(2000,i,1).toLocaleDateString('it-IT',{month:'long'})}</option>`).join('');
  const first = Math.min(y, Number(S.start.slice(0,4))) - 1, last = Math.max(y, Number(today.slice(0,4))) + 10;
  let years = ''; for (let i = first; i <= last; i++) years += `<option ${i===y?'selected':''}>${i}</option>`;
  return `
    <div class="row cal-head">
      <button data-shift="-1" aria-label="Mese precedente">◀</button>
      <select class="grow" data-cal="m" aria-label="Mese">${months}</select>
      <select data-cal="y" aria-label="Anno">${years}</select>
      <button data-shift="1" aria-label="Mese successivo">▶</button>
    </div>
    <div class="dots">${cells.join('')}</div>
    <div class="row cal-jump"><label for="jump">Vai al giorno</label><input id="jump" class="grow" type="date" data-cal="d" value="${sel||today}"><button data-today>Oggi</button></div>`;
}

function viewDay(st) {
  if (!sel) return '<p class="mute">Tocca un giorno per vedere cosa hai fatto.</p>';
  const today = dkey(), title = parseKey(sel).toLocaleDateString('it-IT',{weekday:'long',day:'numeric',month:'long',year:'numeric'});
  const d = S.days[sel] || {mode:'piena', done:{}, reasons:{}}, c = d.checkin;
  const editable = sel >= S.start && sel <= today;
  const list = S.blocks.filter(b => d.mode !== 'minima' || b.minimal || d.done[b.id]);
  const state = sel > today ? 'Giorno futuro: questa è la routine prevista.' : sel < S.start ? 'Prima che iniziassi a usare il coach.'
    : st.marks[sel]==='ok' ? 'Giornata completa.' : st.marks[sel]==='saved' ? 'Serie salvata dal jolly.' : sel===today ? 'Giornata in corso.' : 'Giornata non completata.';
  const notes = [...S.journal.filter(x=>x.date===sel).map(x=>['Diario',x.text]), ...S.ideas.filter(x=>x.date===sel).map(x=>['Idea',x.text]),
    ...S.goal.earnings.filter(x=>x.date===sel).map(x=>['Incasso',`${x.amount} € · ${x.note}`])];
  if (S.goal.contacts[sel]) notes.push(['Contatti a clienti', S.goal.contacts[sel]]);
  return `<h2>${title}</h2><p>${state}${d.mode==='minima'?' Giornata minima.':''}</p>
    ${list.map(b=>`<div class="block ${d.done[b.id]?'done':''}">
      <button class="check" data-past="${b.id}" ${editable?'':'disabled'} aria-label="Spunta ${esc(b.title)}" aria-pressed="${!!d.done[b.id]}">${d.done[b.id]?'✓':''}</button>
      <div class="grow"><div class="title"><b>${esc(b.time)}</b> ${esc(b.title)}</div>${d.reasons[b.id]?`<div class="mute">Motivo: ${REASONS[d.reasons[b.id]]?.[0]||''}</div>`:''}</div></div>`).join('')}
    ${c?`<p><b>Energia:</b> ${['A terra','Bassa','Normale','Alta','Carichissima'][c.energy-1]||''}${c.win?`<br><b>Fatto bene:</b> ${esc(c.win)}`:''}${c.first?`<br><b>Primo passo del giorno dopo:</b> ${esc(c.first)}`:''}</p>`:''}
    ${notes.map(([k,t])=>`<p><b>${k}:</b> ${esc(t)}</p>`).join('')}
    ${editable?'<p class="mute">Puoi correggere le spunte che hai dimenticato.</p>':''}`;
}

function viewProgressi() {
  const st = stats(), today = dkey();
  const count = {};
  for (let i = 0; i < 7; i++) Object.values(S.days[addDays(today,-i)]?.reasons || {}).forEach(r => count[r] = (count[r]||0)+1);
  const top = Object.entries(count).sort((a,b)=>b[1]-a[1])[0];
  return `
  <div class="card"><h2>${st.streak} giorni di serie</h2>
    <p>Record: ${st.best} · Jolly: ${st.jolly} di 2 · Prossimo jolly tra ${st.toJolly} giorni completi di fila</p>
    ${viewCalendar(st)}
    <p class="mute">Bordo arancione: oggi · Verde: completo · Giallo: salvato dal jolly · Grigio: saltato</p>
  </div>
  <div class="card">${viewDay(st)}</div>
  <div class="card"><h2>Cosa ti frena di più</h2>
    ${top ? `<div class="advice"><b>${REASONS[top[0]][0]}</b> (${top[1]} volte negli ultimi 7 giorni). ${REASONS[top[0]][1]}</div>` : '<p class="mute">Ancora nessun dato: fai il check-in la sera.</p>'}
  </div>
  <div class="card"><h2>Premi</h2>
    ${S.rewards.map((r,i)=>`<label for="rw${i}">${r.days} giorni di serie ${st.best>=r.days?'· 🏆 sbloccato':''}</label><input id="rw${i}" data-reward="${i}" value="${esc(r.text)}">`).join('')}
  </div>`;
}

const PLACES = [['th','Thailandia','Asia/Bangkok'],['cn','Cina','Asia/Shanghai'],['vn','Vietnam','Asia/Ho_Chi_Minh'],['kh','Cambogia','Asia/Phnom_Penh'],['in','India','Asia/Kolkata'],['it','Italia','Europe/Rome']];
const places = () => S.places || (S.places = PLACES.map(([id,name,zone])=>({id,name,zone})));
let ics = {}; // calendar form choices, kept while the places are edited

function zoneOptions(current) {
  const all = Intl.supportedValuesOf?.('timeZone') || PLACES.map(p=>p[2]);
  return [...new Set([current, ...all])].map(z=>`<option value="${esc(z)}" ${z===current?'selected':''}>${esc(z.replace(/_/g,' '))}</option>`).join('');
}

function viewImpostazioni() {
  return `
  <div class="card"><h2>La mia giornata</h2>
    ${S.blocks.map((b,i)=>`<div class="block"><input type="time" style="width:120px" value="${esc(b.time)}" data-edit="${i}:time" aria-label="Orario">
      <input class="grow" value="${esc(b.title)}" data-edit="${i}:title" aria-label="Nome">
      <input type="number" min="0" max="600" style="width:80px" value="${b.min}" data-edit="${i}:min" aria-label="Minuti"></div>`).join('')}
    <p class="mute">Le modifiche valgono da oggi.</p>
  </div>
  <div class="card"><h2>Promemoria nel calendario</h2>
    <p class="mute">Crea un file con un evento al giorno per ogni blocco. Dopo aver cambiato orari o fuso, crea un calendario nuovo per non avere doppioni.</p>
    <form data-form="ics">
      <label for="from-d">Dal</label><input id="from-d" name="from" type="date" data-ics="from" value="${ics.from||dkey()}" required>
      <label for="to-d">Al</label><input id="to-d" name="to" type="date" data-ics="to" value="${ics.to||S.goal.deadline}" required>
      <label for="tz">Dove sarai</label>
      <select id="tz" name="place" data-ics="place">${places().map(p=>`<option value="${esc(p.id)}" ${p.id===ics.place?'selected':''}>${esc(p.name)}</option>`).join('')}<option value="device" ${ics.place==='device'?'selected':''}>Fuso attuale del dispositivo</option></select>
      <p><button class="main">Scarica promemoria</button></p>
    </form>
    <p class="mute">Con Google Calendar: dal computer crea un calendario "Coach", importa lì il file e imposta per quel calendario la notifica predefinita "10 minuti prima". Fallo prima di entrare in Cina.</p>
  </div>
  <div class="card"><h2>I miei posti</h2>
    <p class="mute">Cambia i nomi o aggiungi le tappe. Il fuso è la città di riferimento più vicina: serve a far suonare i promemoria all'ora giusta.</p>
    ${places().map((p,i)=>`<div class="block"><div class="grow"><input value="${esc(p.name)}" data-place="${i}:name" aria-label="Nome del posto"><select data-place="${i}:zone" aria-label="Fuso orario di ${esc(p.name)}">${zoneOptions(p.zone)}</select></div><button data-del="place:${i}">Elimina</button></div>`).join('')}
    <p><button data-addplace>+ Aggiungi un posto</button></p>
  </div>
  <div class="card"><h2>Backup</h2>
    <p class="mute">I dati stanno solo su questo dispositivo. Esporta spesso; importa per passarli tra telefono e computer (sostituisce i dati presenti).</p>
    <div class="row"><button class="main" data-export>Esporta backup</button></div>
    <label for="imp">Importa backup</label><input id="imp" type="file" accept=".json,application/json" data-import>
  </div>`;
}

const TABS = {oggi:['Oggi',viewOggi], soldi:['Soldi',viewSoldi], video:['Video e idee',viewVideo], progressi:['Progressi',viewProgressi], setup:['Imposta',viewImpostazioni]};
function render() {
  const st = stats();
  $('#head').innerHTML = `<div><h1>${new Date().toLocaleDateString('it-IT',{weekday:'long',day:'numeric',month:'long'})}</h1><div>Scegli tu la tua vita, un blocco alla volta. 🔥 ${st.streak}</div></div>`;
  $('#main').innerHTML = TABS[tab][1]();
  $('#nav').innerHTML = Object.entries(TABS).map(([k,v])=>`<button data-tab="${k}" class="${k===tab?'on':''}">${v[0]}</button>`).join('');
}

/* ---------- calendar ---------- */
const NUDGE = {habit:'Ti fai un regalo', work:'Si costruisce la tua libertà', explore:'Goditi il viaggio', extra:'Solo se i video sono fatti', checkin:'Chiudi la giornata'};
const icsText = s => String(s).replace(/\\/g,'\\\\').replace(/\r?\n/g,'\\n').replace(/([,;])/g,'\\$1');
function fold(line) { // RFC 5545: max 75 octets per line
  const enc = new TextEncoder(); let out = '', n = 0;
  for (const ch of line) { const l = enc.encode(ch).length; if (n + l > 74) { out += '\r\n '; n = 1; } out += ch; n += l; }
  return out;
}
// Wall-clock time in an IANA zone to a UTC instant.
function zonedDate(y, m, d, h, mi, zone) {
  const wall = Date.UTC(y, m-1, d, h, mi);
  const f = new Intl.DateTimeFormat('en-US', {timeZone:zone, hourCycle:'h23', year:'numeric', month:'numeric', day:'numeric', hour:'numeric', minute:'numeric'});
  const offset = t => { const p = Object.fromEntries(f.formatToParts(t).map(x=>[x.type, +x.value])); return Date.UTC(p.year, p.month-1, p.day, p.hour, p.minute) - t; };
  return new Date(wall - offset(wall - offset(wall)));
}
function buildIcs(from, to, zone) {
  const utc = (k, time) => {
    const [y,m,d] = k.split('-').map(Number), [h,mi] = time.split(':').map(Number);
    const t = zone ? zonedDate(y,m,d,h,mi,zone) : new Date(y,m-1,d,h,mi);
    return t.toISOString().replace(/[-:]/g,'').replace(/\.\d+/,'');
  };
  const count = Math.round((parseKey(to) - parseKey(from))/864e5) + 1;
  const stamp = new Date().toISOString().replace(/[-:]/g,'').replace(/\.\d+/,'');
  const out = ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Il mio Coach//IT'];
  S.blocks.filter(b => b.time).forEach(b => out.push('BEGIN:VEVENT',
    `UID:${b.id}-${from}@coach`, `DTSTAMP:${stamp}`, `DTSTART:${utc(from,b.time)}`,
    `DURATION:PT${Math.max(5,b.min|0)}M`, `RRULE:FREQ=DAILY;COUNT=${count}`,
    `SUMMARY:${icsText(b.title + ' · ' + (NUDGE[b.type]||''))}`, `DESCRIPTION:${icsText(b.hint)}`,
    'BEGIN:VALARM','ACTION:DISPLAY',`DESCRIPTION:${icsText('Tra poco: ' + b.title)}`,'TRIGGER:-PT10M','END:VALARM','END:VEVENT'));
  out.push('END:VCALENDAR');
  return out.map(fold).join('\r\n') + '\r\n';
}
function download(name, text, type) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], {type})); a.download = name;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
function validBackup(x) {
  return x && x.v === 1 && /^\d{4}-\d\d-\d\d$/.test(x.start) && Array.isArray(x.blocks) && x.blocks.every(b => /^\w+$/.test(b.id))
    && x.days && x.goal && Array.isArray(x.goal.earnings) && x.goal.earnings.every(e => typeof e.amount === 'number') && x.goal.actions && x.goal.contacts
    && (!x.places || (Array.isArray(x.places) && x.places.every(p => /^\w+$/.test(p.id) && typeof p.name === 'string' && /^[\w+\-\/]+$/.test(p.zone))))
    && ['rewards','videos','ideas','journal'].every(k => Array.isArray(x[k]));
}

/* ---------- timer ---------- */
const TKEY = 'coach.timer';
let T = null; try { T = JSON.parse(localStorage.getItem(TKEY)); } catch (e) {}
function setTimer(t) { T = t; t ? localStorage.setItem(TKEY, JSON.stringify(t)) : localStorage.removeItem(TKEY); tick(); }
function beep() {
  navigator.vibrate?.([300,150,300]);
  try { const c = new AudioContext(), o = c.createOscillator(); o.connect(c.destination); o.start(); o.stop(c.currentTime+.6); } catch (e) {}
}
function tick() {
  const el = $('#timer');
  if (!T) { el.hidden = true; el.innerHTML = ''; return; }
  const s = Math.max(0, Math.ceil((T.end - Date.now())/1000));
  if (!s && !T.rang) { T.rang = true; localStorage.setItem(TKEY, JSON.stringify(T)); beep(); el.innerHTML = ''; }
  el.hidden = false;
  if (!el.innerHTML || el.dataset.id !== T.id + T.end) {
    el.dataset.id = T.id + T.end;
    el.innerHTML = `<div class="grow"><div></div><b></b></div>${T.pause?'':'<button data-tdone>Fatto ✓</button>'}<button data-tstop>Chiudi</button>`;
  }
  el.querySelector('.grow div').textContent = s ? T.title : (T.pause ? 'Pausa finita: si riparte.' : `Tempo! ${T.title}`);
  el.querySelector('b').textContent = `${pad(Math.floor(s/60))}:${pad(s%60)}`;
}

/* ---------- events ---------- */
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  const a = b.dataset;
  if (a.tab) { tab = a.tab; render(); scrollTo(0,0); }
  else if (a.toggle) toggle(a.toggle);
  else if (a.goto) $('#checkin').scrollIntoView({behavior:'smooth'});
  else if ('addplace' in a) {
    const id = uid(); places().push({id, name:'Nuovo posto', zone:Intl.DateTimeFormat().resolvedOptions().timeZone});
    ics.place = id; save(); render();
    const field = $(`[data-place="${places().length-1}:name"]`); field.focus(); field.select();
  }
  else if (a.day) { sel = a.day; render(); }
  else if (a.shift) { const [y,m] = (calM || dkey().slice(0,7)).split('-').map(Number); calM = dkey(new Date(y, m-1+Number(a.shift), 1, 12)).slice(0,7); render(); }
  else if ('today' in a) { sel = dkey(); calM = sel.slice(0,7); render(); }
  else if (a.past) {
    const d = day(sel); d.done[a.past] = !d.done[a.past];
    if (d.done[a.past]) delete d.reasons[a.past];
    d.req = null; d.req = required(d); save(); render();
  }
  else if (a.mode) { const d = day(); d.mode = a.mode; d.req = null; d.req = required(d); save(); render(); }
  else if (a.timer) { const bl = S.blocks.find(x=>x.id===a.timer); setTimer({id:bl.id, title:bl.title, day:dkey(), work:bl.type==='work', end:Date.now()+bl.min*6e4}); }
  else if ('tstop' in a) setTimer(null);
  else if ('tdone' in a) {
    const t = T, d = day(t.day);
    d.done[t.id] = true; delete d.reasons[t.id]; d.req = required(d); save(); render();
    setTimer(t.work ? {id:'pausa', title:'Pausa: alzati e bevi', pause:true, end:Date.now()+6e5} : null);
  }
  else if (a.contact) { const c = S.goal.contacts; c[dkey()] = Math.max(0,(c[dkey()]||0)+Number(a.contact)); save(); render(); }
  else if (a.action) { const x = S.goal.actions[a.action]; x.done = !x.done; save(); render(); }
  else if ('newidea' in a) {
    const t = pick(TOPICS); openVideo = uid();
    S.videos.push({id:openVideo, title:t[0].toUpperCase()+t.slice(1), kind:'mio', max:16, used:0, done:false, plan:{hook:pick(HOOKS).replace('{t}',t)}});
    save(); render();
  }
  else if (a.vopen) { const id = S.videos[a.vopen].id; openVideo = openVideo === id ? null : id; render(); }
  else if (a.step) { const [i,j] = a.step.split(':'), v = S.videos[i]; v.steps = v.steps || {}; v.steps[j] = !v.steps[j]; save(); render(); }
  else if (a.vuse) { S.videos[a.vuse].used++; save(); render(); }
  else if (a.vdone) { const v = S.videos[a.vdone]; v.done = !v.done; save(); render(); }
  else if (a.del) {
    if (!confirm('Eliminare?')) return;
    const [k,i] = a.del.split(':');
    ({earn:S.goal.earnings, video:S.videos, ideas:S.ideas, journal:S.journal, place:S.places})[k].splice(Number(i),1); save(); render();
  }
  else if ('export' in a) download(`coach-backup-${dkey()}.json`, JSON.stringify(S), 'application/json');
});
document.addEventListener('submit', e => {
  e.preventDefault();
  const f = e.target.dataset.form, v = Object.fromEntries(new FormData(e.target));
  if (f === 'checkin') {
    const d = day(); d.checkin = {energy:v.energy, win:v.win, first:v.first};
    d.reasons = {};
    for (const [k,val] of Object.entries(v)) if (k.startsWith('r-') && val) d.reasons[k.slice(2)] = val;
    d.done.checkin = true; d.req = required(d);
  }
  if (f === 'earn') S.goal.earnings.push({date:dkey(), amount:Number(v.amount), note:v.note});
  if (f === 'video') { openVideo = uid(); S.videos.push({id:openVideo, title:v.title, kind:v.kind, max:Number(v.max), used:0, done:false}); }
  if (f === 'idea') S.ideas.push({date:dkey(), text:v.text});
  if (f === 'page') S.journal.push({date:dkey(), text:v.text});
  if (f === 'ics') {
    if (v.to < v.from) return alert('La data finale viene prima di quella iniziale.');
    return download('coach-promemoria.ics', buildIcs(v.from, v.to, places().find(p=>p.id===v.place)?.zone), 'text/calendar');
  }
  save(); render();
});
// Place names are saved and shown in "Dove sarai" while typing.
document.addEventListener('input', e => {
  const [i,k] = (e.target.dataset.place || '').split(':'), name = e.target.value.trim();
  if (k !== 'name' || !name) return;
  const p = places()[i]; p.name = name; save();
  [...$('#tz').options].find(o => o.value === p.id).textContent = name;
});
document.addEventListener('change', e => {
  const a = e.target.dataset;
  if (a.ics) ics[a.ics] = e.target.value;
  else if (a.place) {
    const [i,k] = a.place.split(':');
    if (k === 'zone') { places()[i].zone = e.target.value; save(); }
    else if (!e.target.value.trim()) e.target.value = places()[i].name;
  }
  else if (a.cal) {
    const v = e.target.value, [y,m] = (calM || dkey().slice(0,7)).split('-');
    if (a.cal === 'm') calM = `${y}-${pad(v)}`;
    else if (a.cal === 'y') calM = `${v}-${m}`;
    else if (v >= '2000') { sel = v; calM = v.slice(0,7); }
    else return;
    render();
  }
  else if ('offer' in a) { S.goal.offer = e.target.value; save(); }
  else if (a.plan) { const [i,k] = a.plan.split(':'), v = S.videos[i]; v.plan = v.plan || {}; v.plan[k] = e.target.value; save(); }
  else if (a.reward) { S.rewards[a.reward].text = e.target.value; save(); }
  else if (a.edit) {
    const [i,k] = a.edit.split(':');
    if (e.target.value === '') return render();
    S.blocks[i][k] = k === 'min' ? Math.max(0, Number(e.target.value)) : e.target.value;
    S.blocks.sort((x,y)=>x.time.localeCompare(y.time)); save(); render();
  }
  else if ('import' in a && e.target.files[0]) {
    e.target.files[0].text().then(t => {
      let x; try { x = JSON.parse(t); } catch (err) {}
      if (!validBackup(x)) return alert('Questo file non è un backup del Coach.');
      if (!confirm('Sostituire i dati di questo dispositivo con quelli del backup?')) return;
      S = x; save(); render(); alert('Backup importato.');
    });
  }
});

S = load(); save(); render(); tick();
setInterval(tick, 1000);
let shown = dkey();
document.addEventListener('visibilitychange', () => { if (!document.hidden && dkey() !== shown) { shown = dkey(); render(); } });
navigator.storage?.persist?.();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
