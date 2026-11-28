import test from 'node:test';
import assert from 'node:assert/strict';
import { campaignSnapshot, parseCampaignTable, selectCampaignPolls } from '../src/spain-campaign.js';
import { parseSpain2026Result, withSpainCampaignSnapshot } from '../src/spain.js';

const parties = ["People's_Party_(Spain)", "Spanish_Socialist_Workers'_Party", 'Vox_(political_party)', 'Broad_Front_(Spain)', 'Valencian_Front', 'Republican_Left_of_Catalonia', 'Together_for_Catalonia_(2020)', 'EH_Bildu', 'Basque_Nationalist_Party', 'Galician_Nationalist_Bloc', 'Canarian_Coalition', 'Adelante_Andalucía_(2021)', 'Podemos_(Spanish_political_party)', 'Se_Acabó_La_Fiesta'];
const header = ['Polling firm/Commissioner', 'Fieldwork date', 'Sample size', 'Turnout'];
const row = (firm, date, sample, figures) => `<tr><th>${firm}<sup>[1]</sup></th><td>${date}</td><td>${sample}</td><td>?</td>${figures}<td>3.5</td></tr>`;
const values = '<td>31.8<br><span style="font-size:75%">131</span></td><td>28.3</td><td>18.4</td><td colspan="2">8.5</td><td>2.5</td>' + '<td>–</td>'.repeat(8);
const html = `<h5 id="2026_(Oct–Nov)">2026</h5><table><tr>${header.map(s => `<th>${s}</th>`).join('')}${parties.map(title => `<th><a href="./${title}"></a></th>`).join('')}<th>Lead</th></tr><tr><th colspan="19"></th></tr>${row('Data10/Okdiario', '23 Nov', '1,500', values)}${row('Data10/Okdiario', '19–23 Nov', '2,000', values)}${row('Data10/Okdiario', '19–22 Nov', '1,900', values)}${row('Polling agency', '25 Nov', '999', values)}${row('2026 general election', '23 Nov', '', values)}${row('CIS (Alternative)', '23 Nov', '999', values)}</table>`;

test('campaign table imports vote estimates only and keeps combined lists and overlapping tracking waves separate', () => {
  const polls = parseCampaignTable(html);
  assert.equal(polls.length, 3);
  const [latest] = selectCampaignPolls(polls);
  assert.equal(selectCampaignPolls(polls).length, 1);
  assert.equal(latest.sample, 2000);
  assert.equal(latest.end, '2026-11-23');
  assert.equal(latest.values.PP, 31.8);
  assert.equal(latest.values.FA, null);
  assert.equal(latest.values.FV, null);
  assert.equal(latest.values.ERC, 2.5);
  assert.throws(() => parseCampaignTable(html.replace('Valencian_Front', 'Unknown_list')));
});

test('old polling caches gain the reviewed supplement and skip incomplete handover windows', () => {
  const old = {
    latestPollDate: '2026-10-09', fetchedAt: '2026-11-28T02:00:00Z', points: [{ date: '2026-10-09', values: {} }],
    parties: [{ id: 'es-pp', label: 'PP', color: '#123456' }, { id: 'es-psoe', label: 'PSOE', color: '#123456' }, { id: 'es-podemos', label: 'Podemos / UP', color: '#123456' }], pollCount: 100, pollsters: ['Historical'],
  };
  const next = withSpainCampaignSnapshot(old, Date.parse('2026-11-28'));
  assert.equal(next.latestPollDate, '2026-11-23');
  assert.equal(next.fetchedAt, old.fetchedAt);
  assert.equal(next.points[1].date, '2026-10-16');
  assert.equal(next.points.at(-1).date, '2026-11-23');
  assert.equal(next.latestPoll.values['es-podemos'], 1.5);
  assert.equal(next.pollCount, 100 + campaignSnapshot.length);
  assert.equal(withSpainCampaignSnapshot(next), next);
});

test('the Spanish results adapter requires official evidence and keeps 100% provisional distinct from final', () => {
  const result = { date: '2026-11-29', source_url: 'https://resultados.29neleccionesgenerales.com/', phase: 'provisional_final', official: true, scope: { type: 'es' }, totals: { valid: 10000 }, results: [{ acronym: 'PP', votes: 3500 }] };
  assert.equal(parseSpain2026Result(result).resultStatus, 'provisional');
  assert.equal(parseSpain2026Result({ ...result, phase: 'final' }).resultStatus, 'final');
  assert.throws(() => parseSpain2026Result({ ...result, official: false }));
  assert.throws(() => parseSpain2026Result({ ...result, phase: 'turnout' }));
  assert.throws(() => parseSpain2026Result({ ...result, source_url: 'https://example.com/' }));
});
