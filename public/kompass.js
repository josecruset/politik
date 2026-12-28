import { parties, questions, dimensions } from './kompass-data.js';
import { profile, ranking } from './kompass-model.js';
const root = document.querySelector('#kompass');
const labels = ['Stimme überhaupt nicht zu', 'Stimme eher nicht zu', 'Neutral', 'Stimme eher zu', 'Stimme voll zu'];
const topics = [...new Set(questions.map(q => q.topic))];
const answers = new Array(questions.length).fill(null);
const stars = new Set();
let index = 0, factor = 1, filter = '', editing = false;

function show(html) {
  root.innerHTML = html;
  const heading = root.querySelector('h1');
  heading.tabIndex = -1;
  heading.focus({preventScroll:true});
  if (root.getBoundingClientRect().top < 0) root.scrollIntoView();
}
function weightControl() {
  return `<label class="weight">Wie wichtig ist Dir direkte Demokratie bei der Parteienwahl?
    <select id="weight">${['Unwichtig','Normal wichtig','Sehr wichtig','Besonders wichtig'].map((s,i) =>
      `<option value="${i}" ${factor===i?'selected':''}>${s}</option>`).join('')}</select></label>`;
}
const method = `<details><summary>Wie wird gerechnet?</summary>
  <p>Wir vergleichen Deine Antworten mit den Bundestagswahlprogrammen vom Februar 2025. CDU und CSU haben ein gemeinsames Programm. Die Einordnung ist redaktionell. Spätere Beschlüsse und Abstimmungen im Bundestag sind nicht enthalten.</p>
  <p>Eindeutige Zustimmung und Ablehnung bilden die Enden der Skala. Jeder Schritt Abstand kostet 25 Prozentpunkte. Neutral ergibt bei beiden Positionen 50 %. Übersprungene Thesen und fehlende Belege zählen nicht.</p>
  <p>Der gewichtete Durchschnitt ergibt die Übereinstimmung. Ein Stern verdoppelt das Gewicht einer These. Bei den zehn Thesen zur direkten Demokratie gilt zusätzlich ein Faktor von 0 (unwichtig), 1 (normal wichtig), 2 (sehr wichtig) oder 3 (besonders wichtig). Je nach Partei können unterschiedliche Thesen einfließen. Wenige Belege schränken den Vergleich ein.</p>
  <p>Das persönliche Profil misst separat Deine Zustimmung zu den zehn Vorschlägen zur Mitbestimmung. Jede beantwortete These zählt gleich, von 0 bis 100 % in Schritten von 25. Das ist kein Maß für Deine Zustimmung zur Demokratie insgesamt.</p></details>`;

function start() {
  show(`<p class="eyebrow">Deutschland · Bundestagswahl 2025</p>
    <h1>Parteienkompass</h1>
    <p class="lead">Welche Parteien teilen Deine Positionen?</p>
    <section class="sheet">
      <div class="facts"><span><b>50</b> Thesen</span><span><b>13</b> Themen</span><span><b>7</b> Programme</span></div>
      <p>40 Thesen greifen den <a href="/themenvergleich">Themenvergleich</a> auf. Zehn weitere zeigen, wie viel direkte Mitbestimmung Du Dir wünschst.</p>
      ${weightControl()}
      <button class="primary" data-act="begin">Vergleich starten →</button>
    </section>
    <p>Deine Antworten bleiben nur im Speicher dieses Tabs. Beim Neuladen gehen sie verloren.</p>${method}`);
}
function background(q) {
  const host = new URL(q.source).hostname.replace(/^www\./, '');
  return `<details class="background">
    <summary>Hintergrund</summary>
    <p>${q.background}</p>
    <small>Stand 28.12.2026 · <a href="${q.source.replaceAll('&','&amp;')}" target="_blank" rel="noopener noreferrer">Quelle · ${host} ↗</a></small>
  </details>`;
}

function question() {
  const q = questions[index];
  show(`<p class="eyebrow">These ${index+1} von ${questions.length} · ${q.topic}</p>
    <progress max="${questions.length}" value="${index+1}" aria-label="Fortschritt"></progress>
    <section class="sheet"><h1>${q.text}</h1>
    ${background(q)}
    <label class="star"><input type="checkbox" id="star" ${stars.has(index)?'checked':''}> ★ Besonders wichtig · doppelt werten</label>
    <div class="choices">${[2,1,0,-1,-2].map(n=>`<button data-value="${n}" aria-pressed="${answers[index]===n}"><span aria-hidden="true">${['−−','−','○','+','++'][n+2]}</span>${labels[n+2]}</button>`).join('')}</div>
    <div class="actions"><button data-act="back">← ${editing?'Ergebnis':'Zurück'}</button>
    <button data-act="skip">Überspringen →</button></div></section>
    ${q.positions.every(p=>!p)?'<p>Nur für Dein persönliches Profil. Zu dieser These liegt keine eindeutige Parteiposition vor.</p>':''}`);
}
function bar({name,count,score}) {
  return `<div class="bar"><div><strong>${name}</strong> <small>(${count} ${count===1?'These':'Thesen'})</small></div>
    <strong>${score==null?'—':score+' %'}</strong>
    <progress aria-label="${name}" value="${score??0}" max="100"></progress></div>`;
}
function results() {
  const count = answers.filter(x=>x!=null).length;
  show(`<p class="eyebrow">Dein Ergebnis · ${count} von 50 beantwortet</p>
    <h1>Übereinstimmung mit den Parteien</h1>
    <section class="sheet">${weightControl()}
      <label class="weight">Thema <select id="filter"><option value="">Alle Themen</option>${topics.map(t=>`<option ${filter===t?'selected':''}>${t}</option>`).join('')}</select></label>
      <div id="ranking" aria-live="polite"></div>
      <p>In Klammern steht die Zahl der verglichenen Thesen. Ein Strich bedeutet, dass kein Vergleich möglich ist.</p>
      <button data-act="copy">Ergebnis als Text kopieren</button><p id="status" role="status"></p>
    </section>
    <section class="sheet"><h2>Dein Mitbestimmungsprofil</h2>
      <p>Wie stark befürwortest Du die vorgeschlagenen Formen direkter Mitbestimmung?</p>
      ${bar({name:'Insgesamt',...profile(answers)})}
      ${dimensions.map((name,i)=>bar({name,...profile(answers,i)})).join('')}
      <small>Unabhängig von Deiner Gewichtung im Parteienvergleich.</small></section>
    ${method}<h2>Deine Antworten und die Quellen</h2>
    <p>Öffne eine These, um die Belege im Wahlprogramm 2025 zu prüfen. Der Themenfilter oben gilt auch hier.</p>
    <div id="review"></div><button data-act="reset">Neu beginnen</button>`);
  refresh();
}
function refresh() {
  const rows = ranking(answers,stars,factor,filter);
  root.querySelector('#ranking').innerHTML = rows.some(r=>r.count) ? rows.map(bar).join('') :
    '<p>Keine auswertbaren Antworten für diese Auswahl. Du kannst unten Antworten ergänzen oder die Gewichtung ändern.</p>';
  root.querySelector('#status').textContent = '';
  root.querySelector('#review').innerHTML = questions.map((q,i) => filter && filter!==q.topic ? '' :
    `<details><summary>${i+1}. ${q.text} <b>${answers[i]==null?'Übersprungen':labels[answers[i]+2]}${stars.has(i)&&answers[i]!=null?' ★':''}</b></summary>
    ${background(q)}
    <button data-edit="${i}">Antwort ändern</button>
    ${q.positions.map((p,j)=>`<p><strong>${parties[j].name}</strong> · ${p ?
      (p.value===2?'Dafür':'Dagegen')+' · '+p.note+' · <a target="_blank" rel="noopener noreferrer" href="'+p.link+'">Programm 2025'+(j===5?'':' · PDF S. '+p.location)+'</a>' :
      'Keine eindeutige Zuordnung'}</p>`).join('')}</details>`).join('');
}
root.addEventListener('change', ({target})=>{
  if (target.id==='star') {
    if(target.checked) stars.add(index); else stars.delete(index);
    return;
  }
  if (target.id==='weight') factor=Number(target.value);
  if (target.id==='filter') filter=target.value;
  if (root.querySelector('#ranking')) refresh();
});
root.addEventListener('click', async event=>{
  const button = event.target.closest('button');
  if (!button) return;
  const {act,value,edit} = button.dataset;
  if (act==='begin') return question();
  if (act==='reset' && confirm('Alle Antworten löschen und neu beginnen?')) {
    answers.fill(null); stars.clear(); index=0; factor=1; filter=''; editing=false;
    return start();
  }
  if (act==='copy') {
    const lines = ranking(answers,stars,factor,filter).filter(r=>r.count)
      .map(r=>r.name+' '+r.score+' % ('+r.count+' Thesen)');
    const status = root.querySelector('#status');
    if (!lines.length) {status.textContent='Kein Ergebnis zum Kopieren.'; return;}
    const summary = ['Parteienkompass · Bundestagswahlprogramme 2025',filter||'Alle Themen','Gewicht Mitbestimmung ×'+factor,...lines,location.origin+location.pathname].join('\n');
    try { await navigator.clipboard.writeText(summary); status.textContent='Ergebnis ohne Einzelantworten kopiert.'; }
    catch { status.textContent=summary; }
    return;
  }
  if (edit!=null) {index=Number(edit); editing=true; return question();}
  if (act==='back') {
    if (editing) {editing=false; return results();}
    if (!index) return start();
    index--; return question();
  }
  if (value!=null || act==='skip') {
    answers[index]=value==null?null:Number(value);
    if (editing || index===questions.length-1) {editing=false; return results();}
    index++;
    question();
  }
});
start();
