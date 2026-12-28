// PDF references use the physical page number. FDP references use browser text fragments.
export const parties = [
  {
    "name": "CDU/CSU",
    "url": "https://www.portal-sozialpolitik.de/uploads/sopo/pdf/2025/Wahlprogramm_CDU_CSU_2025.pdf"
  },
  {
    "name": "AfD",
    "url": "https://www.afd.de/wp-content/uploads/2025/02/AfD_Bundestagswahlprogramm2025_web.pdf"
  },
  {
    "name": "SPD",
    "url": "https://www.spd.de/fileadmin/Dokumente/Beschluesse/Programm/SPD_Programm_bf.pdf"
  },
  {
    "name": "Grüne",
    "url": "https://cms.gruene.de/uploads/assets/Gruenes-Bundestagswahlprogramm-2025.pdf"
  },
  {
    "name": "Die Linke",
    "url": "https://www.die-linke.de/fileadmin/user_upload/Wahlprogramm_Langfassung_Linke-BTW25_01.pdf"
  },
  {
    "name": "FDP",
    "url": "https://www.fdp.de/das-wahlprogramm-der-freien-demokraten-zur-bundestagswahl-2025"
  },
  {
    "name": "BSW",
    "url": "https://bsw-vg.de/wp-content/themes/bsw/assets/downloads/BSW%20Wahlprogramm%202025.pdf"
  }
];

export const democracy = 'Mitbestimmung und Demokratie';
export const dimensions = ['Volksgesetzgebung', 'Kontrolle von Parlamentsbeschlüssen', 'Finanzentscheidungen', 'Direktwahl und Abwahl'];

// C Union, A AfD, S SPD, G Grüne, L Linke, F FDP, B BSW.
// Each reference records the direction, source location and editorial basis.
export const questions = [];
let topic;
function add(text, background, source, refs = [], dimension) {
  const positions = Array(7).fill(null);
  for (const ref of refs) {
    const [key, location, note] = ref.split('|');
    const index = 'CASGLFB'.indexOf(key[0]);
    if (index < 0 || !/^[CASGLFB][+-]$/.test(key) || positions[index] || !note || !location) throw Error(ref);
    const link = parties[index].url + (index === 5 ? '#:~:text=' + encodeURIComponent(location) : '#page=' + location);
    positions[index] = { value: key[1] === '+' ? 2 : -2, note, location, link };
  }
  questions.push({ topic, text, background, source, positions, dimension });
}

topic = 'Wirtschaftslage';
add('Der Bund soll für Investitionen mehr Kredite aufnehmen dürfen, als die Schuldenbremse von 2025 erlaubt.', 
  "Seit 2025 darf der Bund zusätzlich zur regulären Kreditgrenze bis zu 500 Milliarden Euro für Infrastruktur und Klimaneutralität aufnehmen. Diese Ausnahme ist zweckgebunden. Die These betrifft den allgemeinen Spielraum für Investitionen.",
  "https://www.bundesregierung.de/breg-de/aktuelles/sondervermoegen-2356240",
  [
  'C-|77|An der Schuldenbremse festhalten', 'A-|55|Schuldenbremse einhalten und Schulden abbauen',
  'S+|17|Mehr Spielraum für Investitionen schaffen', 'G+|36|Die Kreditregeln für Investitionen reformieren',
  'L+|4|Die Schuldenbremse abschaffen', 'F-|Schuldenbremse einhalten|Die geltende Grenze beibehalten',
  'B+|15|Die Schuldenbremse für Infrastrukturinvestitionen lockern']);
add('Unternehmen sollen auf ihre Gewinne weniger Steuern zahlen.', 
  "Eine GmbH zahlt 2026 auf ihr zu versteuerndes Einkommen 15 % Körperschaftsteuer. Dazu kommen Gewerbesteuer und Solidaritätszuschlag. Ab 2028 sinkt der Körperschaftsteuersatz schrittweise auf 10 % im Jahr 2032.",
  "https://www.bundesfinanzministerium.de/Content/DE/Glossareintraege/K/koerperschaftsteuer.html?view=renderHelp",
  [
  'C+|16|Belastung einbehaltener Gewinne auf maximal 25 % senken', 'A+|15|Unternehmenssteuern senken',
  'L-|12|Körperschaftsteuer auf 25 % erhöhen', 'F+|Unternehmenssteuerbelastung|Belastung unter 25 % drücken']);
add('Der Solidaritätszuschlag soll für alle ersatzlos wegfallen.', 
  "Der volle Soli beträgt 5,5 % der festgesetzten Steuer. Bei 1.000 Euro Körperschaftsteuer sind das 55 Euro. Bei der Einkommensteuer sorgen Freigrenze und Übergangsbereich dafür, dass viele Bürger weniger oder gar keinen Soli zahlen.",
  "https://www.bundesfinanzministerium.de/Content/DE/Downloads/Broschueren_Bestellservice/steuern-von-a-z.pdf?__blob=publicationFile&v=7#page=106",
  [
  'C+|16|Restlichen Zuschlag abschaffen', 'A+|15|Zuschlag streichen', 'S-|19|Zuschlag weiter erheben',
  'G-|74|In den Einkommensteuertarif einbauen', 'L-|11|Für die obersten zehn Prozent erhalten',
  'F+|Solidaritätszuschlag vollständig|Zuschlag vollständig abschaffen']);
add('Der Staat soll Unternehmen eine Prämie für Investitionen in Deutschland zahlen.', 
  "Für bestimmte Maschinen können Unternehmen bis zu 30 % des Restwerts pro Jahr abschreiben. Das verlagert Steuerentlastungen nach vorn. Eine Investitionsprämie würde dagegen direkt an die Höhe der Anschaffung anknüpfen.",
  "https://www.bundesregierung.de/breg-de/aktuelles/entlastungen-fuer-deutschland-2386028",
  [
  'S+|8|Investitionsprämie für den Standort Deutschland', 'G+|18|Investitionen über eine Prämie fördern']);
add('Der Bund soll größere Aufträge nur an Unternehmen vergeben, die nach Tarif bezahlen.', 
  "Das Bundestariftreuegesetz gilt inzwischen grundsätzlich ab 50.000 Euro Auftragswert. Für die Arbeit am Bundesauftrag müssen Firmen die einschlägigen Arbeitsbedingungen einhalten. Sie müssen dafür keinem Arbeitgeberverband beitreten.",
  "https://www.bundesregierung.de/breg-de/aktuelles/bundestariftreuegesetz-2322044",
  [
  'S+|23|Tariftreue bei der Vergabe verlangen', 'G+|67|Tariftreue gesetzlich regeln', 'L+|26|Bundesgesetz zur Tarifbindung bei Aufträgen']);

topic = 'Kosten/Löhne/Preise';
add('Der gesetzliche Mindestlohn soll mindestens 15 Euro pro Stunde betragen.', 
  "2026 beträgt der gesetzliche Mindestlohn 13,90 Euro brutto pro Stunde. Ab 1. Januar 2027 sind es 14,60 Euro. Bis zu den geforderten 15 Euro fehlen dann noch 40 Cent pro Stunde.",
  "https://www.bundesregierung.de/breg-de/schwerpunkte/wirksam-regieren/mindestlohn-steigt-2391010",
  [
  'S+|66|15 Euro als Ziel', 'G+|67|15 Euro auch für Minderjährige', 'L+|26|Mindestens 15 Euro, danach weitere Erhöhung', 'B+|21|Sofort auf 15 Euro anheben']);
add('Die Mietpreisbremse soll verlängert werden.', 
  "Die Mietpreisbremse wurde bereits bis Ende 2029 verlängert. Wo das Bundesland sie anwendet, darf die Miete bei einer Neuvermietung in der Regel höchstens 10 % über der ortsüblichen Vergleichsmiete liegen. Die These bezieht sich auf die Verlängerung von 2025.",
  "https://www.gesetze-im-internet.de/bgb/__556d.html",
  [
  'A-|39|Mietpreisbremse abschaffen', 'S+|21|Anwendungsbereich ausweiten', 'G+|69|Bremse verlängern',
  'F-|Mietpreisbremse|Regelung auslaufen lassen']);
add('Auf Grundnahrungsmittel soll weniger Mehrwertsteuer anfallen.', 
  "Für viele Grundnahrungsmittel gilt der ermäßigte Satz von 7 % statt 19 %. Bei einem Nettopreis von 10 Euro wären bei 5 % noch 50 statt 70 Cent Steuer fällig. Ob der Laden die Ersparnis weitergibt, bestimmt er selbst.",
  "https://www.gesetze-im-internet.de/ustg_1980/__12.html?lang=de",
  [
  'S+|24|Von sieben auf fünf Prozent senken', 'L+|42|Grundnahrungsmittel ganz befreien', 'B+|31|Nullsatz auf Grundnahrungsmittel']);
add('Bei Vollzeitstellen sollen Zuschläge für Überstunden steuerfrei sein.', 
  "Wer für eine zusätzliche Stunde 20 Euro Lohn und 5 Euro Zuschlag erhält, würde nach diesem Vorschlag nur auf die 5 Euro keine Lohnsteuer zahlen. Für Nacht-, Sonn- und Feiertagsarbeit gibt es bereits eigene Steuerbefreiungen.",
  "https://www.gesetze-im-internet.de/estg/__3b.html?level=1",
  [
  'C+|14|Steuerfreiheit für Überstundenzuschläge', 'F+|Überstunden bei Vollzeitarbeit|Zuschläge bei Vollzeitarbeit freistellen']);
add('Der Bund soll die Stromsteuer dauerhaft auf einem niedrigeren Niveau halten.', 
  "Private Haushalte zahlen 2026 für jede Kilowattstunde 2,05 Cent Stromsteuer. Für 2027 hat die Bundesregierung eine Senkung auf 0,1 Cent angekündigt. Bei 3.000 kWh wären das 3 statt 61,50 Euro im Jahr, jeweils vor Mehrwertsteuer. Die These fragt, ob die Senkung dauerhaft gelten soll.",
  "https://www.bundesregierung.de/breg-de/bundesregierung/bundespresseamt/stromsteuer-spritpreisdeckel-2461514",
  [
  'C+|22|Steuer für alle senken', 'A+|14|Auf den Mindestsatz senken', 'S+|7|Absenkung auf den EU-Mindestsatz entfristen',
  'G+|43|Stromsteuer reduzieren', 'F+|Stromsteuer|Erst senken, später abschaffen']);

topic = 'AfD/Rechte';
add('Das Bundesverfassungsgericht soll prüfen, ob die AfD verboten werden kann.', 
  "Bundestag, Bundesrat oder Bundesregierung können ein Verbotsverfahren beantragen. Über ein Verbot entscheidet allein das Bundesverfassungsgericht. Die These fragt, ob das Gericht mit der Prüfung beauftragt werden soll.",
  "https://www.bundesverfassungsgericht.de/DE/DasBundesverfassungsgericht/Verfahrensarten/Parteiverbotsverfahren/parteiverbotsverfahren_node.html%29%C2%BB",
  ['L+|51|Gerichtliche Prüfung eines Verbots unterstützen']);
add('Der Bund soll das Programm „Demokratie leben!“ gegen Extremismus weiterführen.', 
  "„Demokratie leben!“ fördert unter anderem lokale Projekte, Beratungsstellen und Angebote für Menschen, die aus extremistischen Gruppen aussteigen wollen. Hier geht es um die weitere Finanzierung durch den Bund.",
  "https://www.demokratie-leben.de/dl/programm",
  [
  'C+|45|Programm ins Innenministerium verlagern', 'S+|41|Projekte langfristig unterstützen', 'G+|136|Prävention über das Programm fortsetzen']);
add('Die Behörden sollen Rechtsextremisten konsequent die Waffen entziehen.', 
  "Für eine Waffenerlaubnis ist rechtliche Zuverlässigkeit erforderlich. Verfassungsfeindliche Aktivitäten können diese ausschließen. Die Behörde muss den konkreten Fall prüfen. Die These betrifft die Durchsetzung dieser Regeln.",
  "https://www.gesetze-im-internet.de/waffg_2002/__5.html",
  [
  'C+|45|Waffenrecht gegen Extremisten durchsetzen', 'G+|137|Rechtsextreme Netzwerke entwaffnen']);

topic = 'Gesundheitswesen, Pflege';
add('Gesetzlich und privat Krankenversicherte sollen gemeinsam eine solidarische Bürgerversicherung finanzieren.', 
  "Heute sind die meisten Bürger gesetzlich krankenversichert. Wer bestimmte Voraussetzungen erfüllt, kann sich privat versichern. Die These fragt, ob auch Privatversicherte zur gemeinsamen Finanzierung beitragen sollen.",
  "https://www.bundesgesundheitsministerium.de/gkv/",
  [
  'C-|69|Beide Systeme erhalten', 'S+|29|Solidarische Bürgerversicherung einführen', 'G+|93|Privatversicherte einbeziehen',
  'L+|18|Alle in eine solidarische Versicherung einbeziehen', 'F-|Einheitskasse|Nebeneinander beibehalten', 'B+|26|Bürgerversicherung einführen']);
add('Die Pflegeversicherung soll die pflegebedingten Kosten vollständig übernehmen.', 
  "Die Pflegeversicherung übernimmt nur einen Teil der Kosten im Pflegeheim. Auch bei voller Übernahme der Pflegekosten könnten Bewohner weiterhin für Unterkunft und Essen selbst zahlen.",
  "https://www.bundesgesundheitsministerium.de/themen/pflege/online-ratgeber-pflege/leistungen-der-pflegeversicherung/vollstationaere-pflege-im-heim?channel=MSN",
  [
  'L+|20|Vollversicherung einführen', 'F-|Teilleistung|Teilleistung beibehalten', 'B+|27|Pflegevollversicherung einführen']);
add('Krankenhäuser sollen nicht mehr über Fallpauschalen finanziert werden.', 
  "Bei einer Fallpauschale erhält die Klinik für vergleichbare Behandlungen einen festgelegten Betrag. Die Krankenhausreform ergänzt dies um Zahlungen für bereitgehaltene Leistungen. Die These geht weiter und fragt nach der vollständigen Abschaffung der Pauschalen.",
  "https://www.bundesgesundheitsministerium.de/krankenhaus-mit-zukunft/",
  [
  'A+|28|Individuelle Klinikbudgets vereinbaren', 'L+|18|Das Pauschalsystem beenden']);
add('Hausärzte sollen die weitere Behandlung ihrer Patienten stärker koordinieren.', 
  "Schon heute können gesetzlich Versicherte freiwillig ein Hausarztmodell wählen. Dabei ist die Hausarztpraxis meist die erste Anlaufstelle und überweist bei Bedarf zum Facharzt. So sollen etwa doppelte Untersuchungen vermieden werden.",
  "https://www.bundesgesundheitsministerium.de/themen/krankenversicherung/grundprinzipien/freie-arztwahl/seite",
  [
  'C+|70|Haus- und Kinderarztpraxen stärker einbinden', 'G+|88|Hausärztliche Primärversorgung stärken']);

topic = 'Zuwanderung';
add('Deutschland soll Asylverfahren auch in sicheren Staaten außerhalb der EU durchführen lassen.', 
  "Ein Drittstaat ist hier ein Land außerhalb der EU. Zur Debatte steht, ob ein solcher Staat die Schutzgründe prüfen und bei Anerkennung Schutz bieten soll. Ein Verfahren an der EU-Außengrenze kann dagegen innerhalb der EU stattfinden.",
  "https://www.consilium.europa.eu/de/policies/asylum-border-procedures/",
  [
  'C+|44|Schutzverfahren in sicheren Drittstaaten', 'G-|131|Verfahren innerhalb der EU prüfen', 'L-|52|Verantwortung nicht auslagern',
  'F+|Asylverfahren sollen|Verfahren bei gesichertem Rechtsschutz ermöglichen', 'B+|38|Verfahren möglichst außerhalb der EU durchführen']);
add('Der Familiennachzug zu Menschen mit subsidiärem Schutz soll ausgesetzt werden.', 
  "Subsidiärer Schutz gilt etwa bei drohendem ernsthaftem Schaden im Herkunftsland. Der reguläre Familiennachzug für diese Gruppe ist bereits bis Juli 2027 ausgesetzt. Für besondere Härtefälle gibt es Ausnahmen.",
  "https://www.gesetze-im-internet.de/aufenthg_2004/__104.html",
  [
  'C+|43|Nachzug aussetzen', 'G-|130|Einschränkungen abbauen', 'F+|Familiennachzug|Aussetzung für diese Gruppe']);
add('Asylbewerber sollen nach Möglichkeit Sachleistungen statt Geld bekommen.', 
  "In Aufnahmeeinrichtungen werden Grundbedürfnisse wie Essen und Unterkunft meist direkt gedeckt. Außerhalb gibt es auch Geldleistungen oder Bezahlkarten. Mit einer Bezahlkarte kann der Empfänger innerhalb der geltenden Grenzen selbst einkaufen.",
  "https://www.gesetze-im-internet.de/asylblg/__3.html",
  [
  'C+|43|Sachleistungen bevorzugen', 'A+|106|Sachleistungen vor Bezahlkarte', 'L-|52|Reguläre Geldleistungen zahlen']);
add('Wer aus einem anderen EU-Staat an die deutsche Grenze kommt und Asyl beantragt, soll grundsätzlich zurückgewiesen werden.', 
  "Bei einem Asylantrag wird geprüft, welcher europäische Staat für das Verfahren zuständig ist. Die These fragt, ob Deutschland Menschen bereits an der Grenze zurückweisen soll. Eine spätere Überstellung nach einer Zuständigkeitsprüfung ist ein anderer Schritt.",
  "https://www.bamf.de/SharedDocs/Anlagen/DE/AsylFluechtlingsschutz/Asylverfahren/das-deutsche-asylverfahren.pdf?__blob=publicationFile&v=34#page=17",
  [
  'C+|43|Asylanträge an der Grenze in die Zurückweisung einbeziehen', 'S-|55|Pauschale Zurückweisungen ablehnen', 'L-|53|Zurückweisungen beenden']);

topic = 'Klima / Energie';
add('Deutschland soll wieder Strom aus eigenen Kernkraftwerken zulassen.', 
  "Die letzten drei deutschen Kernkraftwerke haben am 15. April 2023 den Betrieb eingestellt. Eine erneute Zulassung allein würde noch keinen Strom liefern. Für jedes Kraftwerk wären Technik, Genehmigung und Kosten zu klären.",
  "https://www.bundesregierung.de/breg-de/service/newsletter-und-abos/bulletin/bmwk-habeck-kernkraft-aus-2283162",
  [
  'A+|42|Wiedereinstieg planen', 'S-|53|Rückkehr zur Atomkraft ablehnen', 'G-|43|Kernkraft ausschließen',
  'L-|33|Am Atomausstieg festhalten', 'F+|Wiederinbetriebnahme|Entscheidung den Betreibern überlassen']);
add('Die Heizungsregeln der Ampelregierung sollen aufgehoben werden.', 
  "Die damalige Regel sah für neue Heizungen je nach Standort und Zeitpunkt mindestens 65 % erneuerbare Energie vor. Das Gebäudemodernisierungsgesetz hat diese feste Vorgabe inzwischen aufgehoben. Die These bezieht sich auf die frühere Regel.",
  "https://www.bundesregierung.de/breg-de/schwerpunkte/wirksam-regieren/neues-gebaeudemodernisierungsgesetz-2430284",
  [
  'C+|22|Heizungsgesetz zurücknehmen', 'A+|37|Gebäudeenergiegesetz abschaffen', 'G-|44|Mit bestehenden Regeln Planungssicherheit geben',
  'F+|Heizungsgesetz|Vorgaben abschaffen', 'B+|3|Heizungsgesetz zurücknehmen']);
add('Heizen mit Öl und Gas soll mit einem CO₂-Preis belegt werden.', 
  "Für 2026 ist bei der Versteigerung der Emissionszertifikate ein Preis von 55 bis 65 Euro je Tonne CO₂ vorgesehen. Brennstoffhändler können diese Kosten über den Preis für Heizöl oder Gas weitergeben.",
  "https://www.bundesumweltministerium.de/gesetz/zweite-verordnung-zur-aenderung-der-brennstoffemissionshandelsverordnung",
  [
  'C+|24|CO₂-Abgaben mit Entlastungen verbinden', 'A-|37|CO₂-Steuer abschaffen', 'L-|34|CO₂-Preis für Wärme ablehnen', 'B-|10|CO₂-Preis zurücknehmen']);
add('Deutschland soll am Ziel festhalten, bis 2045 klimaneutral zu werden.', 
  "Das Klimaschutzgesetz nennt 2045 als Zieljahr. Netto null bedeutet, dass verbleibende Treibhausgase durch Entnahmen ausgeglichen werden müssen, etwa durch Wälder. Es geht also auch um den Zeitpunkt, bis zu dem diese Bilanz erreicht werden soll.",
  "https://www.gesetze-im-internet.de/ksg/__3.html",
  [
  'C+|23|Zieljahr 2045', 'F-|Klimaneutralität bis 2050|Zieljahr auf 2050 verschieben']);

topic = 'Politikverdruss';
add('Bei Bundestagswahlen sollen Bürger ab 16 Jahren wählen dürfen.', 
  "Bei Bundestagswahlen liegt das Wahlalter laut Grundgesetz bei 18 Jahren. Eine Senkung auf 16 würde auch 16- und 17-Jährigen eine Stimme geben. Wer selbst kandidieren darf, ist eine getrennte Frage.",
  "https://www.gesetze-im-internet.de/gg/art_38.html",
  [
  'A-|135|Wahlalter nicht unter 18 senken', 'S+|27|Wahlalter 16 auf allen Ebenen', 'G+|85|Wahlalter senken', 'L+|48|Wahlrecht ab 16']);
add('Ausgeloste Bürgerräte sollen den Bundestag regelmäßig beraten.', 
  "Beim Bürgerrat „Ernährung im Wandel“ erarbeiteten ausgeloste Bürger Empfehlungen für den Bundestag. Das Parlament konnte sie übernehmen oder verwerfen. Hier geht es darum, solche Beratungen regelmäßig einzusetzen.",
  "https://www.bundestag.de/presse/pressemitteilungen/2024/pm-240114-empfehlungen-buergerrat-986122?enodia=eyJleHAiOjE3MDY2OTcyODIsImNvbnRlbnQiOnRydWUsImF1ZCI6ImF1dGgiLCJIb3N0Ijoid3d3LmJ1bmRlc3RhZy5kZSIsIlNvdXJjZUlQIjoiODcuMTIzLjI0MS4xODAiLCJDb25maWdJRCI6IjhkYWRjZTEyNWZkMmMzOTMyYjk0M2I1MmU5ZDJjZDY1MDU3NTRlMTYyMjEyYTJjZTFiYjVhZjE1YzBkNGJiZmUifQ%3D%3D.4Wyi3d-N7DBzX5LCzqPtunOD3Roq7_SZ4Dvqtd3MtHg%3D",
  [
  'A-|136|Einfluss von Bürgerräten ablehnen', 'S+|41|Bürgerräte fest verankern', 'G+|110|Geloste Bürger stärker einbinden']);
add('Unternehmen sollen Parteien kein Geld spenden dürfen.', 
  "Unternehmen dürfen Parteien unter gesetzlichen Bedingungen Geld spenden. Für bestimmte Spender und Geldquellen gelten bereits Verbote. Die These würde ein allgemeines Verbot für Unternehmen einführen. Private Spenden wären davon nicht erfasst.",
  "https://www.gesetze-im-internet.de/partg/__25.html",
  ['L+|49|Unternehmensspenden verbieten']);

topic = 'Renten';
add('Das gesetzliche Rentenniveau soll mindestens 48 Prozent betragen.', 
  "Das Rentenniveau vergleicht eine Standardrente nach 45 Jahren mit Durchschnittsverdienst mit dem Durchschnittslohn, jeweils nach Sozialabgaben und vor Steuern. Die 48 % beziehen sich also nicht auf Dein letztes Gehalt. Die Untergrenze gilt bis zur Rentenanpassung 2031.",
  "https://www.gesetze-im-internet.de/sgb_6/__255e.html",
  [
  'S+|25|Untergrenze dauerhaft sichern', 'G+|97|Mindestens 48 Prozent halten', 'L+|15|Auf 53 Prozent erhöhen']);
add('Bundestagsabgeordnete sollen in die gesetzliche Rentenversicherung einzahlen.', 
  "Für ihre Zeit im Bundestag erwerben Abgeordnete eine eigene Altersentschädigung aus dem Bundeshaushalt. Hier geht es darum, ob sie für ihr Mandat stattdessen Beiträge an die gesetzliche Rentenversicherung zahlen sollen.",
  "https://www.bundestag.de/abgeordnete/mdb_diaeten/1335-260796",
  [
  'A+|19|Politiker einbeziehen', 'G+|98|Abgeordnete einbeziehen', 'B+|23|Einzahlung verpflichtend machen']);
add('Nach 45 Beitragsjahren soll eine frühere Rente ohne Abschläge möglich sein.', 
  "Wer 1964 oder später geboren ist und 45 anrechenbare Versicherungsjahre erreicht, kann bereits mit 65 statt 67 ohne Abschläge in Rente gehen. Wer die 45 Jahre früher erreicht, kann deshalb allein noch nicht sofort in Rente gehen.",
  "https://www.deutsche-rentenversicherung.de/DRV/DE/Rente/Allgemeine-Informationen/Rentenarten-und-Leistungen/Altersrente-fuer-langjaehrig-Versicherte/Altersrente_fuer_langjaehrig_Versicherte.html",
  [
  'A+|19|Abschlagsfreier Bezug nach 45 Jahren', 'S+|25|Zwei Jahre früher ohne Abschlag']);

topic = 'Bundeswehr/Verteidigung';
add('Deutschland soll die Wehrpflicht wieder aktivieren.', 
  "Der neue Wehrdienst ist 2026 freiwillig. Junge Männer müssen den Fragebogen der Bundeswehr beantworten, für Frauen ist die Antwort freiwillig. Eine Pflicht zur Auskunft ist noch keine Pflicht zum Dienst.",
  "https://www.bundesregierung.de/breg-de/schwerpunkte/wirksam-regieren/antworten-zum-neuen-wehrdienst-2397476",
  [
  'C+|57|Schrittweise aufbauen', 'A+|89|Wehrpflicht wieder einsetzen', 'S-|58|Freiwilliger Wehrdienst',
  'L-|23|Keine Wiedereinführung', 'F-|allgemeinen Wehrpflicht|Freiwilligenarmee erhalten', 'B-|6|Wehrpflicht ablehnen']);
add('Deutschland soll mindestens zwei Prozent seiner Wirtschaftsleistung für Verteidigung ausgeben.', 
  "Die Bezugsgröße ist die jährliche Wirtschaftsleistung. Zwei Prozent entsprechen 20 Euro je 1.000 Euro. Die NATO vereinbarte 2025 für 2035 mindestens 3,5 % für Kernaufgaben der Verteidigung und bis zu 1,5 % für weitere Sicherheitsaufgaben. Die These nennt eine Untergrenze.",
  "https://www.nato.int/en/about-us/official-texts-and-resources/official-texts/2025/06/25/the-hague-summit-declaration?trk=article-ssr-frontend-pulse_little-text-block",
  [
  'C+|52|NATO-Ziel als Untergrenze', 'S+|57|Mindestens zwei Prozent erreichen', 'G+|152|Mehr als zwei Prozent anstreben', 'L-|23|NATO-Ausgabenziel ablehnen']);
add('Die USA sollen Mittelstreckenraketen in Deutschland stationieren dürfen.', 
  "Deutschland und die USA kündigten 2024 an, ab 2026 zeitweise weitreichende US-Waffensysteme in Deutschland zu stationieren. Die These fragt nach der grundsätzlichen Erlaubnis. Aus der damaligen Ankündigung folgt keine Aussage darüber, welche Systeme heute vor Ort sind.",
  "https://www.bundesregierung.de/resource/blob/976074/2298418/b4eca6d3ccfdfd9fb1580117e1cf7910/2024-07-10-gemeinsame-erklaerung-usa-ger-nato-gipfel-data.pdf?download=1#page=1",
  [
  'L-|23|Stationierung ablehnen', 'B-|6|Stationierung verhindern']);

topic = 'Soziales Gefälle';
add('Auf große Vermögen soll wieder eine jährliche Vermögensteuer erhoben werden.', 
  "Deutschland erhebt seit 1997 keine Vermögensteuer mehr. Eine jährliche Steuer würde am Vermögensbestand ansetzen, auch wenn in diesem Jahr kein Verkauf oder Erbfall stattfindet. Freibetrag und Steuersatz lässt die These offen.",
  "https://www.bundestag.de/resource/blob/703424/Erbschafts-u-Vermoegensteuer.pdf#page=12",
  [
  'C-|34|Keine Vermögensteuer', 'A-|61|Steuer abschaffen', 'S+|19|Steuer reaktivieren', 'L+|13|Vermögen besteuern',
  'F-|Vermögensteuer|Vermögensbesteuerung ablehnen', 'B+|17|Ab 25 Millionen Euro erheben']);
add('Eine staatliche Mindestrente soll niedrige Renten aufstocken.', 
  "Den Grundrentenzuschlag kann es ab 33 Jahren mit anrechenbaren Zeiten geben. Er hängt unter anderem von den früheren Verdiensten und dem Einkommen ab. Eine feste Mindestrente würde dagegen einen bestimmten Mindestbetrag vorsehen.",
  "https://www.deutsche-rentenversicherung.de/SharedDocs/FAQ/grundrente/17_grundrente_wie_berechnet_faq.html",
  [
  'L+|15|Zuschlag bis zur Armutsrisikogrenze', 'B+|22|Gestaffelte Mindestrente nach Versicherungsjahren']);

topic = 'Arbeitslosigkeit';
add('Langjährig Versicherte sollen länger Arbeitslosengeld beziehen können.', 
  "Unter 50 Jahren sind bei ausreichenden Versicherungszeiten bis zu zwölf Monate Arbeitslosengeld möglich. Ab 58 sind es bei mindestens 48 Versicherungsmonaten bis zu 24 Monate. Die These betrifft die Bezugsdauer der Versicherungsleistung.",
  "https://www.arbeitsagentur.de/arbeitslos-arbeit-finden/arbeitslosengeld/finanzielle-hilfen/arbeitslosengeld-anspruch-hoehe-dauer",
  [
  'L+|28|Bezugsdauer verlängern', 'B+|22|Zahlung bis zu einem zumutbaren Angebot']);
add('Der Staat soll für Langzeitarbeitslose sozialversicherungspflichtige Stellen fördern.', 
  "Arbeitgeber können bereits zeitlich begrenzte Lohnkostenzuschüsse erhalten, wenn sie Menschen nach langer Arbeitslosigkeit einstellen. Der Betrieb beschäftigt und bezahlt den Arbeitnehmer. Der Staat trägt einen Teil der Kosten.",
  "https://www.arbeitsagentur.de/unternehmen/finanziell/foerderung-von-langzeitleistungsbeziehenden",
  [
  'S+|14|Sozialen Arbeitsmarkt nutzen', 'L+|28|Öffentlich geförderte Arbeitsplätze schaffen']);

topic = 'Ukraine/Krieg/Russland';
add('Deutschland soll die Ukraine weiterhin militärisch unterstützen, auch durch Waffenlieferungen.', 
  "Deutschland unterstützt die Ukraine unter anderem mit Luftverteidigung, Munition und Ausbildung. Die These fragt nach der Fortsetzung militärischer Hilfe einschließlich Waffen. Humanitäre Hilfe ist davon unabhängig.",
  "https://www.bundesregierung.de/breg-de/bundesregierung/bundeskanzleramt/deutschland-hilft-der-ukraine-2160274",
  [
  'C+|47|Weitere Waffenhilfe leisten', 'S+|58|Militärische Hilfe fortführen', 'G+|141|Militärische Unterstützung für die Selbstverteidigung fortsetzen', 'L-|23|Keine Waffen in Kriegsgebiete',
  'F+|Waffenlieferungen scheitern|Verteidigung durch Waffenhilfe sichern', 'B-|7|Lieferungen zugunsten von Verhandlungen beenden']);
add('Deutschland soll sich für weitere Wirtschaftssanktionen gegen Russland einsetzen.', 
  "Die EU beschränkt bereits den Handel mit Russland und den Zugang zu Finanzdienstleistungen. Weitere Sanktionen könnten zusätzliche Waren, Banken oder Unternehmen erfassen. Gefragt ist die Ausweitung der Maßnahmen.",
  "https://www.consilium.europa.eu/de/policies/sanctions-against-russia/",
  [
  'C+|47|Sanktionen gezielt erweitern', 'A-|93|Sanktionen sofort aufheben', 'G+|145|Auf weitere Branchen ausweiten',
  'F+|Sekundärmaßnahmen|Auch die Umgehung über Drittstaaten sanktionieren']);

topic = democracy;
add('Auf Bundesebene soll es verbindliche Volksentscheide geben.', 
  "Bei einem verbindlichen Volksentscheid entscheidet das Abstimmungsergebnis über eine Sachfrage. Auf Bundesebene sieht das Grundgesetz solche Abstimmungen nur in Sonderfällen vor, etwa bei der Neugliederung des Bundesgebiets.",
  "https://www.gesetze-im-internet.de/gg/art_29.html",
  [
  'A+|131|Volksentscheide nach Schweizer Vorbild', 'L+|48|Bundesweite Volksentscheide einführen', 'B+|44|Verbindliche Abstimmungen über Reformen'], 0);
add('Bürger sollen mit genügend Unterschriften eigene Gesetzentwürfe zur Abstimmung bringen können.', 
  "Gesetzentwürfe können auf Bundesebene von der Bundesregierung, aus dem Bundestag oder vom Bundesrat kommen. Der Vorschlag gäbe Bürgern einen eigenen Weg zur Abstimmung. Wie viele Unterschriften nötig wären, bleibt offen.",
  "https://www.gesetze-im-internet.de/gg/art_76.html?level=1",
  [
  'A+|131|Eigene Gesetze initiieren und beschließen', 'L+|48|Volksinitiativen und Volksbegehren ermöglichen', 'B+|44|Über Volksbegehren Gesetzesvorschläge zur Abstimmung bringen'], 0);
add('Bürger sollen Bundesgesetze durch Volksentscheid aufheben können.', 
  "In der Schweiz können 50.000 Stimmberechtigte innerhalb von 100 Tagen ein Referendum über ein Bundesgesetz verlangen, bevor es in Kraft tritt. Die These fragt, ob Bürger auch ein bereits beschlossenes Gesetz wieder aufheben können sollen.",
  "https://www.ch.ch/de/politisches-system/politische-rechte/referendum/",
  [
  'A+|132|Parlamentsbeschlüsse verwerfen können', 'B+|44|Abstimmung über Gesetzesrücknahmen ermöglichen'], 1);
add('Jede Grundgesetzänderung soll die Zustimmung des Volkes brauchen.', 
  "Heute müssen zwei Drittel aller Bundestagsabgeordneten und zwei Drittel der Stimmen im Bundesrat zustimmen. Ein Volksentscheid wäre eine zusätzliche Hürde. Bestimmte Grundsätze wie die Menschenwürde dürfen auch mit einer Mehrheit nicht abgeschafft werden.",
  "https://www.gesetze-im-internet.de/gg/art_79.html",
  ['A+|131|Verfassungsänderungen an Volkszustimmung binden'], 1);
add('Deutschland soll weitere Befugnisse nur nach einem Volksentscheid an die EU übertragen dürfen.', 
  "Die Übertragung von Hoheitsrechten auf die EU erfordert ein Bundesgesetz mit Zustimmung des Bundesrates. Die These würde dafür zusätzlich die Bürger entscheiden lassen. Es geht um neue Zuständigkeiten der EU, nicht um jede einzelne EU-Regel.",
  "https://www.gesetze-im-internet.de/gg/art_23.html",
  [], 1);
add('Bürger sollen auch über Steuern und Staatsausgaben verbindlich abstimmen dürfen.', 
  "Der Bundeshaushalt wird per Gesetz beschlossen. Bei einem Finanzreferendum könnten Bürger zum Beispiel über eine neue Steuer oder ein großes Bauprojekt abstimmen. Die Frage lässt offen, ab welcher Summe das gelten soll.",
  "https://www.gesetze-im-internet.de/gg/art_110.html",
  [], 2);
add('Das Volk soll den Bundespräsidenten direkt wählen.', 
  "Die Bundesversammlung wählt den Bundespräsidenten. Sie besteht aus den Bundestagsabgeordneten und ebenso vielen Vertretern der Länder. Eine Direktwahl würde ändern, wer ihn wählt. Seine Befugnisse blieben zunächst gleich.",
  "https://www.gesetze-im-internet.de/gg/art_54.html",
  ['A+|135|Direkte Wahl des Staatsoberhaupts'], 3);
add('Das Volk soll den Bundeskanzler direkt wählen.', 
  "Der Bundestag wählt den Bundeskanzler auf Vorschlag des Bundespräsidenten. Bei einer Direktwahl könnten die Bürger die Regierungsspitze getrennt vom Parlament bestimmen. Der Kanzler hätte dann nicht automatisch eine Mehrheit im Bundestag.",
  "https://www.gesetze-im-internet.de/gg/art_63.html",
  [], 3);
add('Bürger sollen gewählte Amtsträger vor Ende der Amtszeit durch Abstimmung abwählen können.', 
  "Eine Abwahl würde die Amtszeit vorzeitig beenden. Heute kann zum Beispiel der Bundestag einen Kanzler nur ablösen, indem er einen Nachfolger wählt. Die These fragt, ob Bürger selbst eine Abwahl beschließen dürfen.",
  "https://www.gesetze-im-internet.de/gg/art_67.html",
  [], 3);
add('Volksentscheide sollen auch bei einer Beteiligung unter 50 Prozent verbindlich sein.', 
  "Ein Beteiligungsquorum verlangt eine Mindestbeteiligung. Stimmen von 100 Wahlberechtigten nur 40 ab und davon 25 mit Ja, hätte der Vorschlag die Mehrheit der abgegebenen Stimmen. Bei einem Quorum von 50 % wäre die Abstimmung trotzdem ungültig.",
  "https://www.bpb.de/kurz-knapp/lexika/recht-a-z/522621/quorum/",
  [], 0);
