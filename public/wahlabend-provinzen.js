import { locale, msg, t } from './language.js';
const svgNamespace = 'http://www.w3.org/2000/svg';
const number = new Intl.NumberFormat(locale);
const percent = new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 1 });
const date = new Intl.DateTimeFormat(locale, { dateStyle: 'short', timeStyle: 'short', timeZone: 'Europe/Madrid' });
const areaNames = new Intl.Collator(locale);

const node = (tag, text) => {
  const element = document.createElement(tag);
  element.textContent = text;
  return element;
};
const option = (value, label) => {
  const element = node('option', label);
  element.value = value;
  return element;
};
const svg = (tag, attributes) => {
  const element = document.createElementNS(svgNamespace, tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  return element;
};
const municipalities = count => count === 1 ? t('1 Gemeinde') : msg`${number.format(count)} Gemeinden`;
const leadingList = parties => parties[0][1] === parties[1]?.[1] ? 'Gleichstand' : parties[0][0];

export function setupProvinceMap($, frame) {
  const criterion = $('province-criterion'), group = $('province-group'), area = $('province-area');
  const analysis = $('province-analysis'), status = $('province-load-status');
  const shapes = new Map(), markers = new Map();
  let active = false;
  let data, pending;

  function selectedFilter() {
    return data?.filters.find(filter => filter.id === criterion.value);
  }

  function selectedAreas() {
    return selectedFilter()?.groups[Number(group.value)]?.areas;
  }

  function color(label) {
    return label === 'Gleichstand' ? 'var(--province-tie)' : data.colors[label] || 'var(--province-empty)';
  }

  function selectArea(code) {
    area.value = code;
    renderDetail();
  }

  function renderDetail() {
    const code = area.value;
    for (const [id, shape] of shapes) {
      shape.classList.toggle('province-selected', id === code);
      markers.get(id)?.classList.toggle('province-selected', id === code);
    }
    $('province-detail').hidden = !code;
    if (!code) return;
    const record = selectedAreas()?.[code];
    $('province-detail-title').textContent = area.selectedOptions[0].textContent;
    $('province-detail-count').textContent = record
      ? msg`${municipalities(record[0])} · ${number.format(record[1])} Stimmen für Kandidaturen`
      : t('Für diese Auswahl liegen hier keine Gemeindeergebnisse vor.');
    $('province-detail-parties').replaceChildren(...(record?.[2] ?? []).map(([label, count]) =>
      node('li', msg`${label} · ${percent.format(count / record[1])} · ${number.format(count)} Stimmen`)));
  }

  function buildMap() {
    const coordinates = { 51: [196, 462], 52: [294, 493] };
    const territories = [...data.areas].sort((a, b) => areaNames.compare(a[1], b[1]));
    area.append(...territories.map(([code, name]) => option(code, name)));
    for (const [code, name, path] of territories) {
      const shape = svg('path', { d: path, 'fill-rule': 'evenodd' });
      shape.append(svg('title', {}));
      shape.firstChild.textContent = name;
      shape.addEventListener('click', () => selectArea(code));
      shapes.set(code, shape);
      if (coordinates[code]) {
        const [cx, cy] = coordinates[code];
        const marker = svg('circle', { cx, cy, r: 5 });
        marker.append(svg('title', {}));
        marker.addEventListener('click', () => selectArea(code));
        markers.set(code, marker);
      }
    }
    $('province-shapes').replaceChildren(...shapes.values(), ...markers.values());
    criterion.append(...data.filters.map(filter => option(filter.id, t(filter.name))));
    criterion.disabled = false;
  }

  function legendItem(label, count) {
    const item = node('li', '');
    const swatch = node('span', '');
    swatch.className = 'swatch';
    swatch.style.backgroundColor = color(label);
    swatch.setAttribute('aria-hidden', 'true');
    item.append(swatch, `${t(label)} · ${count}`);
    return item;
  }

  function renderMap() {
    const records = selectedAreas();
    if (!records) return;
    const tally = new Map();
    const rows = [...area.options].slice(1).map(({ value: code, textContent: name }) => {
      const record = records[code];
      const leader = record ? leadingList(record[2]) : t('Keine Daten');
      const share = record ? percent.format(record[2][0][1] / record[1]) : '—';
      const displayLeader = leader === 'Gleichstand' ? record[2].filter(([, votes]) => votes === record[2][0][1]).map(([label]) => label).join(' / ') : leader;
      const title = record ? `${name} · ${displayLeader} · ${share} · ${municipalities(record[0])}` : msg`${name} · Keine Daten`;
      for (const shape of [shapes.get(code), markers.get(code)].filter(Boolean)) {
        shape.setAttribute('fill', color(leader));
        shape.firstChild.textContent = title;
      }
      tally.set(leader, (tally.get(leader) ?? 0) + 1);
      const row = node('tr', '');
      const heading = node('th', name);
      heading.scope = 'row';
      row.append(heading, node('td', displayLeader), node('td', share), node('td', record ? number.format(record[0]) : '—'));
      return row;
    });
    const covered = Object.values(records).reduce((sum, record) => sum + record[0], 0);
    const available = selectedFilter().groups.reduce((sum, { areas }) =>
      sum + Object.values(areas).reduce((total, record) => total + record[0], 0), 0);
    $('province-method-coverage').textContent = msg`Dieses Kriterium ist für ${number.format(available)} von ${number.format(data.municipalities)} Gemeinden mit Wahlergebnissen verfügbar.`;
    $('province-coverage').textContent = msg`${municipalities(covered)} in ${Object.keys(records).length} von 52 Wahlkreisen · Datenstand ${date.format(new Date(data.latestReport))} Uhr`;
    const missing = tally.get(t('Keine Daten'));
    tally.delete(t('Keine Daten'));
    const legend = [...tally].sort((a, b) => b[1] - a[1] || areaNames.compare(a[0], b[0]));
    if (missing) legend.push([t('Keine Daten'), missing]);
    $('province-legend').replaceChildren(...legend.map(([label, count]) => legendItem(label, count)));
    $('province-table-rows').replaceChildren(...rows);
    renderDetail();
  }

  function renderView() {
    const filtered = active && Boolean(selectedFilter());
    $('province-filters').hidden = !active;
    $('province-group-label').hidden = !filtered;
    analysis.hidden = !filtered;
    frame.hidden = filtered;
    $('results-provider-source').hidden = filtered;
    $('results-direct').textContent = filtered ? t('Ungefilterte Provinzkarte öffnen') : t('Diese Ansicht öffnen');
    if (filtered) renderMap();
  }

  function load() {
    if (data || pending) return;
    status.hidden = false;
    status.textContent = t('Kartenfilter werden geladen …');
    pending = fetch('/wahlabend-provinzen.json', { signal: AbortSignal.timeout(10_000) })
      .then(response => {
        if (!response.ok) throw new Error(t('Kartenfilter nicht verfügbar'));
        return response.json();
      })
      .then(snapshot => {
        data = snapshot;
        buildMap();
        status.hidden = true;
        renderView();
      })
      .catch(() => { status.textContent = t('Kartenfilter konnten nicht geladen werden. Die Gesamtkarte bleibt verfügbar.'); })
      .finally(() => { pending = undefined; });
  }

  criterion.addEventListener('change', () => {
    group.replaceChildren(...(selectedFilter()?.groups ?? []).map(({ name }, index) => option(index, t(name))));
    renderView();
  });
  group.addEventListener('change', renderMap);
  area.addEventListener('change', renderDetail);
  return {
    setActive(value) {
      active = value;
      renderView();
      if (active) load();
    },
  };
}
