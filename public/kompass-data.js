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
function add(text, refs = [], dimension) {
  const positions = Array(7).fill(null);
  for (const ref of refs) {
    const [key, location, note] = ref.split('|');
    const index = 'CASGLFB'.indexOf(key[0]);
    if (index < 0 || !/^[CASGLFB][+-]$/.test(key) || positions[index] || !note || !location) throw Error(ref);
    const link = parties[index].url + (index === 5 ? '#:~:text=' + encodeURIComponent(location) : '#page=' + location);
    positions[index] = { value: key[1] === '+' ? 2 : -2, note, location, link };
  }
  questions.push({ topic, text, positions, dimension });
}

topic = 'Wirtschaftslage';
add('Der Bund soll für Investitionen mehr Kredite aufnehmen dürfen, als die Schuldenbremse von 2025 erlaubt.', [
  'C-|77|An der Schuldenbremse festhalten', 'A-|55|Schuldenbremse einhalten und Schulden abbauen',
  'S+|17|Mehr Spielraum für Investitionen schaffen', 'G+|36|Die Kreditregeln für Investitionen reformieren',
  'L+|4|Die Schuldenbremse abschaffen', 'F-|Schuldenbremse einhalten|Die geltende Grenze beibehalten',
  'B+|15|Die Schuldenbremse für Infrastrukturinvestitionen lockern']);
add('Unternehmen sollen auf ihre Gewinne weniger Steuern zahlen.', [
  'C+|16|Belastung einbehaltener Gewinne auf maximal 25 % senken', 'A+|15|Unternehmenssteuern senken',
  'L-|12|Körperschaftsteuer auf 25 % erhöhen', 'F+|Unternehmenssteuerbelastung|Belastung unter 25 % drücken']);
add('Der Solidaritätszuschlag soll für alle ersatzlos wegfallen.', [
  'C+|16|Restlichen Zuschlag abschaffen', 'A+|15|Zuschlag streichen', 'S-|19|Zuschlag weiter erheben',
  'G-|74|In den Einkommensteuertarif einbauen', 'L-|11|Für die obersten zehn Prozent erhalten',
  'F+|Solidaritätszuschlag vollständig|Zuschlag vollständig abschaffen']);
add('Der Staat soll Unternehmen eine Prämie für Investitionen in Deutschland zahlen.', [
  'S+|8|Investitionsprämie für den Standort Deutschland', 'G+|18|Investitionen über eine Prämie fördern']);
add('Der Bund soll größere Aufträge nur an Unternehmen vergeben, die nach Tarif bezahlen.', [
  'S+|23|Tariftreue bei der Vergabe verlangen', 'G+|67|Tariftreue gesetzlich regeln', 'L+|26|Bundesgesetz zur Tarifbindung bei Aufträgen']);

topic = 'Kosten/Löhne/Preise';
add('Der gesetzliche Mindestlohn soll mindestens 15 Euro pro Stunde betragen.', [
  'S+|66|15 Euro als Ziel', 'G+|67|15 Euro auch für Minderjährige', 'L+|26|Mindestens 15 Euro, danach weitere Erhöhung', 'B+|21|Sofort auf 15 Euro anheben']);
add('Die Mietpreisbremse soll verlängert werden.', [
  'A-|39|Mietpreisbremse abschaffen', 'S+|21|Anwendungsbereich ausweiten', 'G+|69|Bremse verlängern',
  'F-|Mietpreisbremse|Regelung auslaufen lassen']);
add('Auf Grundnahrungsmittel soll weniger Mehrwertsteuer anfallen.', [
  'S+|24|Von sieben auf fünf Prozent senken', 'L+|42|Grundnahrungsmittel ganz befreien', 'B+|31|Nullsatz auf Grundnahrungsmittel']);
add('Bei Vollzeitstellen sollen Zuschläge für Überstunden steuerfrei sein.', [
  'C+|14|Steuerfreiheit für Überstundenzuschläge', 'F+|Überstunden bei Vollzeitarbeit|Zuschläge bei Vollzeitarbeit freistellen']);
add('Der Bund soll die Stromsteuer dauerhaft auf einem niedrigeren Niveau halten.', [
  'C+|22|Steuer für alle senken', 'A+|14|Auf den Mindestsatz senken', 'S+|7|Absenkung auf den EU-Mindestsatz entfristen',
  'G+|43|Stromsteuer reduzieren', 'F+|Stromsteuer|Erst senken, später abschaffen']);

topic = 'AfD/Rechte';
add('Das Bundesverfassungsgericht soll prüfen, ob die AfD verboten werden kann.', ['L+|51|Gerichtliche Prüfung eines Verbots unterstützen']);
add('Der Bund soll das Programm „Demokratie leben!“ gegen Extremismus weiterführen.', [
  'C+|45|Programm ins Innenministerium verlagern', 'S+|41|Projekte langfristig unterstützen', 'G+|136|Prävention über das Programm fortsetzen']);
add('Die Behörden sollen Rechtsextremisten konsequent die Waffen entziehen.', [
  'C+|45|Waffenrecht gegen Extremisten durchsetzen', 'G+|137|Rechtsextreme Netzwerke entwaffnen']);

topic = 'Gesundheitswesen, Pflege';
add('Gesetzlich und privat Krankenversicherte sollen gemeinsam eine solidarische Bürgerversicherung finanzieren.', [
  'C-|69|Beide Systeme erhalten', 'S+|29|Solidarische Bürgerversicherung einführen', 'G+|93|Privatversicherte einbeziehen',
  'L+|18|Alle in eine solidarische Versicherung einbeziehen', 'F-|Einheitskasse|Nebeneinander beibehalten', 'B+|26|Bürgerversicherung einführen']);
add('Die Pflegeversicherung soll die pflegebedingten Kosten vollständig übernehmen.', [
  'L+|20|Vollversicherung einführen', 'F-|Teilleistung|Teilleistung beibehalten', 'B+|27|Pflegevollversicherung einführen']);
add('Krankenhäuser sollen nicht mehr über Fallpauschalen finanziert werden.', [
  'A+|28|Individuelle Klinikbudgets vereinbaren', 'L+|18|Das Pauschalsystem beenden']);
add('Hausärzte sollen die weitere Behandlung ihrer Patienten stärker koordinieren.', [
  'C+|70|Haus- und Kinderarztpraxen stärker einbinden', 'G+|88|Hausärztliche Primärversorgung stärken']);

topic = 'Zuwanderung';
add('Deutschland soll Asylverfahren auch in sicheren Staaten außerhalb der EU durchführen lassen.', [
  'C+|44|Schutzverfahren in sicheren Drittstaaten', 'G-|131|Verfahren innerhalb der EU prüfen', 'L-|52|Verantwortung nicht auslagern',
  'F+|Asylverfahren sollen|Verfahren bei gesichertem Rechtsschutz ermöglichen', 'B+|38|Verfahren möglichst außerhalb der EU durchführen']);
add('Der Familiennachzug zu Menschen mit subsidiärem Schutz soll ausgesetzt werden.', [
  'C+|43|Nachzug aussetzen', 'G-|130|Einschränkungen abbauen', 'F+|Familiennachzug|Aussetzung für diese Gruppe']);
add('Asylbewerber sollen nach Möglichkeit Sachleistungen statt Geld bekommen.', [
  'C+|43|Sachleistungen bevorzugen', 'A+|106|Sachleistungen vor Bezahlkarte', 'L-|52|Reguläre Geldleistungen zahlen']);
add('Wer aus einem anderen EU-Staat an die deutsche Grenze kommt und Asyl beantragt, soll grundsätzlich zurückgewiesen werden.', [
  'C+|43|Asylanträge an der Grenze in die Zurückweisung einbeziehen', 'S-|55|Pauschale Zurückweisungen ablehnen', 'L-|53|Zurückweisungen beenden']);

topic = 'Klima / Energie';
add('Deutschland soll wieder Strom aus eigenen Kernkraftwerken zulassen.', [
  'A+|42|Wiedereinstieg planen', 'S-|53|Rückkehr zur Atomkraft ablehnen', 'G-|43|Kernkraft ausschließen',
  'L-|33|Am Atomausstieg festhalten', 'F+|Wiederinbetriebnahme|Entscheidung den Betreibern überlassen']);
add('Die Heizungsregeln der Ampelregierung sollen aufgehoben werden.', [
  'C+|22|Heizungsgesetz zurücknehmen', 'A+|37|Gebäudeenergiegesetz abschaffen', 'G-|44|Mit bestehenden Regeln Planungssicherheit geben',
  'F+|Heizungsgesetz|Vorgaben abschaffen', 'B+|3|Heizungsgesetz zurücknehmen']);
add('Heizen mit Öl und Gas soll mit einem CO₂-Preis belegt werden.', [
  'C+|24|CO₂-Abgaben mit Entlastungen verbinden', 'A-|37|CO₂-Steuer abschaffen', 'L-|34|CO₂-Preis für Wärme ablehnen', 'B-|10|CO₂-Preis zurücknehmen']);
add('Deutschland soll am Ziel festhalten, bis 2045 klimaneutral zu werden.', [
  'C+|23|Zieljahr 2045', 'F-|Klimaneutralität bis 2050|Zieljahr auf 2050 verschieben']);

topic = 'Politikverdruss';
add('Bei Bundestagswahlen sollen Bürger ab 16 Jahren wählen dürfen.', [
  'A-|135|Wahlalter nicht unter 18 senken', 'S+|27|Wahlalter 16 auf allen Ebenen', 'G+|85|Wahlalter senken', 'L+|48|Wahlrecht ab 16']);
add('Ausgeloste Bürgerräte sollen den Bundestag regelmäßig beraten.', [
  'A-|136|Einfluss von Bürgerräten ablehnen', 'S+|41|Bürgerräte fest verankern', 'G+|110|Geloste Bürger stärker einbinden']);
add('Unternehmen sollen Parteien kein Geld spenden dürfen.', ['L+|49|Unternehmensspenden verbieten']);

topic = 'Renten';
add('Das gesetzliche Rentenniveau soll mindestens 48 Prozent betragen.', [
  'S+|25|Untergrenze dauerhaft sichern', 'G+|97|Mindestens 48 Prozent halten', 'L+|15|Auf 53 Prozent erhöhen']);
add('Bundestagsabgeordnete sollen in die gesetzliche Rentenversicherung einzahlen.', [
  'A+|19|Politiker einbeziehen', 'G+|98|Abgeordnete einbeziehen', 'B+|23|Einzahlung verpflichtend machen']);
add('Nach 45 Beitragsjahren soll eine frühere Rente ohne Abschläge möglich sein.', [
  'A+|19|Abschlagsfreier Bezug nach 45 Jahren', 'S+|25|Zwei Jahre früher ohne Abschlag']);

topic = 'Bundeswehr/Verteidigung';
add('Deutschland soll die Wehrpflicht wieder aktivieren.', [
  'C+|57|Schrittweise aufbauen', 'A+|89|Wehrpflicht wieder einsetzen', 'S-|58|Freiwilliger Wehrdienst',
  'L-|23|Keine Wiedereinführung', 'F-|allgemeinen Wehrpflicht|Freiwilligenarmee erhalten', 'B-|6|Wehrpflicht ablehnen']);
add('Deutschland soll mindestens zwei Prozent seiner Wirtschaftsleistung für Verteidigung ausgeben.', [
  'C+|52|NATO-Ziel als Untergrenze', 'S+|57|Mindestens zwei Prozent erreichen', 'G+|152|Mehr als zwei Prozent anstreben', 'L-|23|NATO-Ausgabenziel ablehnen']);
add('Die USA sollen Mittelstreckenraketen in Deutschland stationieren dürfen.', [
  'L-|23|Stationierung ablehnen', 'B-|6|Stationierung verhindern']);

topic = 'Soziales Gefälle';
add('Auf große Vermögen soll wieder eine jährliche Vermögensteuer erhoben werden.', [
  'C-|34|Keine Vermögensteuer', 'A-|61|Steuer abschaffen', 'S+|19|Steuer reaktivieren', 'L+|13|Vermögen besteuern',
  'F-|Vermögensteuer|Vermögensbesteuerung ablehnen', 'B+|17|Ab 25 Millionen Euro erheben']);
add('Eine staatliche Mindestrente soll niedrige Renten aufstocken.', [
  'L+|15|Zuschlag bis zur Armutsrisikogrenze', 'B+|22|Gestaffelte Mindestrente nach Versicherungsjahren']);

topic = 'Arbeitslosigkeit';
add('Langjährig Versicherte sollen länger Arbeitslosengeld beziehen können.', [
  'L+|28|Bezugsdauer verlängern', 'B+|22|Zahlung bis zu einem zumutbaren Angebot']);
add('Der Staat soll für Langzeitarbeitslose sozialversicherungspflichtige Stellen fördern.', [
  'S+|14|Sozialen Arbeitsmarkt nutzen', 'L+|28|Öffentlich geförderte Arbeitsplätze schaffen']);

topic = 'Ukraine/Krieg/Russland';
add('Deutschland soll die Ukraine weiterhin militärisch unterstützen, auch durch Waffenlieferungen.', [
  'C+|47|Weitere Waffenhilfe leisten', 'S+|58|Militärische Hilfe fortführen', 'G+|141|Militärische Unterstützung für die Selbstverteidigung fortsetzen', 'L-|23|Keine Waffen in Kriegsgebiete',
  'F+|Waffenlieferungen scheitern|Verteidigung durch Waffenhilfe sichern', 'B-|7|Lieferungen zugunsten von Verhandlungen beenden']);
add('Deutschland soll sich für weitere Wirtschaftssanktionen gegen Russland einsetzen.', [
  'C+|47|Sanktionen gezielt erweitern', 'A-|93|Sanktionen sofort aufheben', 'G+|145|Auf weitere Branchen ausweiten',
  'F+|Sekundärmaßnahmen|Auch die Umgehung über Drittstaaten sanktionieren']);

topic = democracy;
add('Auf Bundesebene soll es verbindliche Volksentscheide geben.', [
  'A+|131|Volksentscheide nach Schweizer Vorbild', 'L+|48|Bundesweite Volksentscheide einführen', 'B+|44|Verbindliche Abstimmungen über Reformen'], 0);
add('Bürger sollen mit genügend Unterschriften eigene Gesetzentwürfe zur Abstimmung bringen können.', [
  'A+|131|Eigene Gesetze initiieren und beschließen', 'L+|48|Volksinitiativen und Volksbegehren ermöglichen', 'B+|44|Über Volksbegehren Gesetzesvorschläge zur Abstimmung bringen'], 0);
add('Bürger sollen Bundesgesetze durch Volksentscheid aufheben können.', [
  'A+|132|Parlamentsbeschlüsse verwerfen können', 'B+|44|Abstimmung über Gesetzesrücknahmen ermöglichen'], 1);
add('Jede Grundgesetzänderung soll die Zustimmung des Volkes brauchen.', ['A+|131|Verfassungsänderungen an Volkszustimmung binden'], 1);
add('Deutschland soll weitere Befugnisse nur nach einem Volksentscheid an die EU übertragen dürfen.', [], 1);
add('Bürger sollen auch über Steuern und Staatsausgaben verbindlich abstimmen dürfen.', [], 2);
add('Das Volk soll den Bundespräsidenten direkt wählen.', ['A+|135|Direkte Wahl des Staatsoberhaupts'], 3);
add('Das Volk soll den Bundeskanzler direkt wählen.', [], 3);
add('Bürger sollen gewählte Amtsträger vor Ende der Amtszeit durch Abstimmung abwählen können.', [], 3);
add('Volksentscheide sollen auch bei einer Beteiligung unter 50 Prozent verbindlich sein.', [], 0);
