# Technische Dokumentation

Diese Datei beschreibt Datenimport, Berechnung, lokale Entwicklung und Betrieb von Politik. Eine Einführung zur Nutzung findest Du in der [README](README.md).

Demo auf [Deutsch](https://politik.cruset.com/) und [Spanisch](https://politica.cruset.com/), Server `207.180.217.99`.

## Darstellungsregeln

`public/theme.js` setzt das Farbschema vor dem Laden des Stylesheets. Der Schalter speichert `light` oder `dark` unter `politik-theme` im lokalen Browserspeicher. Ohne gespeicherte Auswahl folgt die Darstellung `prefers-color-scheme`, einschließlich späterer Systemänderungen. Ist der Browserspeicher gesperrt, funktioniert der Schalter für die aktuelle Sitzung. CSS-Variablen steuern Oberfläche, Achsen, Gitternetz, Wahlpunkt-Ränder und Tooltips; die Parteifarben bleiben erhalten.

Die Auswahl rechts oben wechselt zwischen Deutschland (`de`), Spanien (`es`) und USA (`us`). Deutschland bietet Bundestagswahl und alle Bundesländer; Spanien bietet Congreso (`congreso`), Katalonien (`katalonien`) und Barcelona (`barcelona`). USA bietet die Kongresswahl 2026 (`generic-ballot`). Linienauswahl, Wahlgebiet und Zeitfenster werden je Ansicht während der Sitzung erhalten.

- AfD, Union, SPD, Grüne, Linke, BSW, FDP in dieser Reihenfolge, standardmäßig alle Kurven sichtbar. Die Karten zeigen die unveränderten positiven Werte der neuesten Einzelumfrage; Datum und Institut stehen bei „Letzte Umfrage“. Bei mehreren Umfragen am gleichen Tag gilt die zuerst aufgeführte Umfrage der Quelle. Karten mit null Prozent oder fehlenden Werten werden ausgeblendet. Die betreffende Partei bleibt über einen kompakten Schalter unter „Weitere Parteien im Verlauf“ bedienbar. Klick auf eine Karte oder einen solchen Schalter schaltet die betreffende Linie um. Die Linien zeigen weiterhin den 7-Tage-Durchschnitt. Die Filterung betrifft ausschließlich die aktuellen Karten; echte null Prozent bleiben im Datenimport und in den historischen Kurven gültige Messwerte.
- Die Linienfarben entsprechen den effektiven Hintergrundfarben der bedingten Formatierung in Zeile 9 des Blatts `BUNDESTAGSWAHL`: `#009EE0`, `#005974`, `#E3000F`, `#008939`, `#B61C3E`, `#792351`, `#FFE209`.
- Zeitfenster von 3, 12 oder 60 Monaten, mit eigener URL und Navigation zu älteren Zeitfenstern. Start beim neuesten Zeitraum. Die Diagrammdaten sind auch als Tabelle nach Monat verfügbar.
- Mauszeiger oder Tippen auf das Diagramm zeigt Werte für einen Tag.
- Bundestagswahlergebnisse erscheinen als größere Punkte mit Tooltip „Bundestagswahl“. Wiederholte Wahlergebniszeilen an Abschnittsgrenzen ergeben einen Punkt je Partei und Wahl. Bei mehreren Fassungen gilt die zuerst aufgeführte Fassung.
- Das Dropdown an der Diagrammüberschrift bietet Bundestagswahl und alle 16 Bundesländer. Bei einer Länderauswahl erscheinen dessen Landesumfragen, CDU bzw. CSU und zusätzliche Parteien aus eigenen Parteispalten. Die bisherigen sieben Parteien behalten ihre Reihenfolge; Landesparteien werden angehängt.
- Regierungs- und Kanzlerzufriedenheit sind nur bei Bundestagswahl separat zuschaltbar, standardmäßig ausgeschaltet. In Länderansichten sind die Schalter ausgeblendet. Beim Zurückwechseln bleibt die Auswahl der Linien erhalten.
- Die Y-Achse beginnt bei 0 % und passt sich den eingeschalteten Kurven und Wahlpunkten im sichtbaren Zeitraum an. Die Obergrenze liegt zwei Prozentpunkte über dem höchsten sichtbaren Wert und wird auf die nächsten 5 Prozentpunkte aufgerundet (mindestens 10 %, höchstens 100 %). Verbundene Linien an den sichtbaren Zeitgrenzen werden berücksichtigt. Nach einer kurzen Scrollpause erfolgt die Anpassung mit einer 240-ms-Animation; bei reduzierter Bewegung ohne Animation.

## Daten und Berechnung

Deutsche Quelle: [Deutschland Wählt Umfragen-Verlauf](https://docs.google.com/spreadsheets/d/1aT2f8yc8p9-XjOqFCTQ1nDeP5GEORu9QZDOtUwF8smI/htmlview).

Vollständige öffentliche CSV-Exporte mit folgenden Blatt-IDs:

| Blatt | gid |
| --- | --- |
| BUNDESTAGSWAHL | 2003908598 |
| Zufriedenheit Bundesregierung | 1264011241 |
| Zufriedenheit Bundeskanzler | 667187835 |

Das Blatt mit `gid=667187835` enthält die Kanzlerzufriedenheit. Die Bundesansicht lädt diese drei Blätter einzeln. Die Blatt-IDs aller Länder stehen in `src/regions.js`. Länderblätter werden beim ersten Aufruf geladen und danach ebenfalls alle 15 Minuten aktualisiert. Jedes Wahlgebiet hat einen eigenen persistenten JSON-Cache; ein Fehler in einem Länderblatt beeinträchtigt die anderen Ansichten nicht.

Pro Partei und Tag: arithmetisches Mittel aller veröffentlichten Umfragewerte vom jeweiligen Tag und den sechs vorhergehenden Kalendertagen. Jede Umfrage hat dasselbe Gewicht, auch mehrere am selben Tag. Keine Gewichtung nach Institut oder Stichprobengröße. Fehlende Werte werden ausgelassen; echte `0%` bleiben gültig. Wahlresultate und Zusammenfassungszeilen gehen nicht in den Durchschnitt ein. Die Linie verbindet vorhandene Durchschnittswerte auch über Umfragepausen hinweg, etwa an Jahreswechseln. Für solche Tage werden keine Tageswerte erfunden; im Tooltip gibt es ohne gültiges 7-Tage-Fenster keinen Messwert. Der berechnete Verlauf endet am letzten veröffentlichten Umfragedatum; die Datierung wird angezeigt.

Länderansichten verwenden nur Landeswahlergebnisse als größere Punkte (Landtagswahl, Bürgerschaftswahl oder Abgeordnetenhauswahl). Ergebnisse von Bundestags- und Europawahlen werden dort ausgelassen und gehen ebenso wenig in die Durchschnitte ein. Wahlabend-Prognosen und Hochrechnungen sind keine Umfragen und bleiben ebenfalls ausgeschlossen. Wahlzeilen ohne vorhandene Prozentwerte werden nicht markiert. Berlin wird auf „Berlin Gesamt“ begrenzt; „Berlin West“ und Zeilen ohne Institut werden nicht als Umfragen verwendet.

Historische Abschnitte haben andere Parteispalten: Der Import ordnet die Spalten bei jeder wiederholten Überschrift neu zu. BSW wird vor seiner Erfassung nicht als null Prozent behandelt.

Zufriedenheit: F+G je Umfrage am Veröffentlichungstag. Ist nur eine der beiden Prozentzellen vorhanden, wird diese verwendet. Aus diesen Summen wird pro Tag der gleitende 7-Tage-Durchschnitt berechnet: aktueller Tag und sechs vorherige Kalendertage, jede Umfrage gleich gewichtet. Fortsetzungszeilen ohne eigenes Datum übernehmen Datum und Institut der unmittelbar zugehörigen Umfrage; Leer- und Abschnittszeilen unterbrechen diese Zuordnung. Nicht prozentuale Bewertungen, etwa auf einer Skala von −5 bis +5, bleiben ausgeschlossen. Mehrere Beobachtungen am selben Datum bleiben erhalten. Linien werden bei leeren 7-Tage-Fenstern unterbrochen. Der Tooltip zeigt den Durchschnitt und die Zahl der Umfragen im jeweiligen 7-Tage-Fenster; bei einem leeren Fenster erscheint kein Wert.

Server und geöffnete Browseransicht aktualisieren alle 15 Minuten. Die Quelldatei muss öffentlich lesbar bleiben. Zeitraumabfragen liefern vorhandene Cache-Daten sofort und lösen bei Bedarf eine Aktualisierung im Hintergrund aus. Abrufstatus und Alter der letzten veröffentlichten Umfrage werden je Wahlgebiet getrennt ausgewiesen. Ein Neustart behält den Cache im Docker-Volume. Ohne verfügbaren Cache liefert `/api/data` HTTP 503 und die Oberfläche einen Wiederholen-Knopf.

### Spanische nationale Daten

`src/spain.js` lädt [Bismuths öffentlichen JSON-Endpunkt](https://bismuthmedia.net/api/v1/countries/spain). Akzeptiert werden Schema-Version 1, Land `spain`, freigegebene Veröffentlichung und bestandene Quellenprüfung. Das [Datenformat](https://bismuthmedia.net/data) liefert einzelne Umfragen, Parteifarben und historische Parteispalten. Die Anwendung berechnet den Trend aus den Einzelwerten. Ergänzend lädt `src/spain-campaign.js` die nationalen Wahlabsichtsschätzungen der Wikipedia-Tabelle zum Wahlkampf 2026 bis 23. November. Bismuth hat bis zum letzten von dort gelieferten Befragungsende Vorrang. Bei Änderungen der Tabellenstruktur bleibt der letzte erfolgreiche Stand oder der geprüfte Ausschnitt in `src/content/spain-campaign-2026.txt` verfügbar. Überlappende Wellen bekannter Trackingserien werden zusammengefasst. Gemeinsam erhobene Anteile bleiben für die einzelnen Listen offen.

Die Datierung ist das Ende des Befragungszeitraums (`end`), nicht der Veröffentlichungstag. Ungültige oder zukünftige Befragungsdaten, fehlende Institute und Umfragen ohne verwertbare Werte werden ausgelassen; doppelte Umfrage-IDs zählen einmal. Prozentwerte müssen Zahlen zwischen 0 und 100 sein; fehlende Werte bleiben `null`. Der identische ungewichtete 7-Kalendertage-Durchschnitt aus `src/data.js` wird verwendet. Die neuesten Karten zeigen die Rohwerte der ersten Quellenumfrage am letzten Befragungstag. Institutsangaben werden einschließlich gegebenenfalls enthaltener Auftraggeber übernommen.

Parteien werden in der Reihenfolge und den Farben des Archivs geführt, mit stabilen IDs `es-…`. Historische Spalten bleiben verfügbar, auch wenn die neueste Umfrage dort keine Werte enthält. Die Beschriftungen `Podemos / UP`, `AP / CD` und `Ciudadanos` verdeutlichen historische Bündnisse bzw. Abkürzungen. Parteien ohne eigene Spalte im nationalen Archiv sind nicht enthalten. Zufriedenheitsdaten sind nicht angebunden.

Die Wahltermine im Archiv werden mit nationalen Ergebnissen aus [Elecciones 29N](https://generales29n.com/datos/) ergänzt: `https://datos.generales29n.com/v1/hist/congreso-YYYY-MM/es.json`. Die Quelle nennt das Ministerio del Interior und verlinkt dessen Originaldateien. Parteianteile werden aus den Stimmen durch die gültigen Stimmen einschließlich leerer Stimmzettel berechnet. Für Podemos / UP werden vor 2023 die zugehörigen nationalen und territorialen Bündniskandidaturen summiert. Sumar erhält erst ab 2023 eigene Wahlpunkte. AP/CD bleibt historisch von PP getrennt; das Kürzel PP vor 1989 bezeichnet in manchen Wahlunterlagen eine andere Partei und wird nicht dem heutigen Partido Popular zugeordnet. Die konkret summierten Kandidaturen stehen im Wahl-Tooltip. Ergebnisse fließen nicht in die Durchschnittswerte ein.

Der erste Spanien-Aufruf lädt Umfragen und vergangene Wahlergebnisse. Weitere Aktualisierungen laden die Umfragen erneut und behalten vorhandene historische Wahlpunkte; neu hinzugekommene Wahltermine werden nachgeladen. Bei Quellenfehlern bleibt der letzte vollständige Cache verfügbar. Für eine nachträgliche Korrektur historischer Wahldaten muss dieser Spanien-Cache neu aufgebaut werden. Die deutsche Standardansicht bleibt unabhängig davon verfügbar.

Der persistente Cache heißt `polls-es-congreso.json` und besitzt eine Importversion `spainPolicy`. Deutsche Cache-Dateinamen bleiben unverändert. Die spanischen Umfragetabellen stehen gemäß Quellenregister unter [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Bismuth, die Wikipedia-Autorinnen und -Autoren, die Lizenz und die eigene Durchschnittsberechnung werden unter dem Diagramm genannt; die Wahlquelle wird separat verlinkt.

Das Wahlportal des Ministerio del Interior zur Wahl vom 29.11.2026 wird unabhängig von den Umfragen angezeigt. Ein geprüfter Ergebnisstand kann nach der amtlichen Freigabe unter `DATA_DIR/congreso-2026-results.json` atomar abgelegt werden. Der Import erwartet `date`, `source_url`, `official: true`, `phase` (`results`, `provisional_final` oder `final`), `scope.type: "es"`, `totals.valid` und `results` mit `acronym` und `votes`. Nur amtlich belegte Stände werden als vorläufig oder endgültig im Diagramm markiert.

### Katalonien

`src/catalonia.js` lädt die HTML-Tabellen „Voting intention estimates“ aus [Next Catalan regional election](https://en.wikipedia.org/wiki/Next_Catalan_regional_election) und [2024 Catalan regional election](https://en.wikipedia.org/wiki/2024_Catalan_regional_election). Der Verlauf beginnt mit Umfragen von 2021; die Wahlresultate von 2021 und 2024 erscheinen separat. Tabellen zu direkten Wahlabsichten, Präsidentenpräferenzen und Sitzprognosen werden nicht importiert. In Prozentzellen eingebettete Mandatsangaben und Fußnoten werden entfernt. Parteispalten werden anhand ihrer Wikipedia-Links zugeordnet; unbekannte oder mehrdeutige Spalten, unerwartete Tabellenstrukturen und widersprüchliche Wahlresultate brechen die Aktualisierung ab, statt falsche Daten zuzuordnen. Ein vollständiger bisheriger Cache bleibt dann verfügbar.

Parteien verwenden stabile IDs `cat-…` und die Farben der Quelltabelle, bei Abweichungen die neuere Tabelle. Die Reihenfolge ist PSC, Junts, ERC, PP, Vox, Comuns / ECP, CUP, Aliança Catalana, Podem und anschließend historische bzw. weitere eigene Spalten. ECP und Comuns Sumar bilden eine Reihe; eigenständig erhobener Podem bleibt separat. Fehlende Werte bleiben `null`, null Prozent bleiben gültig. Bei CIS wird ausschließlich die Originalschätzung berücksichtigt, `CIS (Logoslab)` wird ausgeschlossen. Identische Umfragen an Quellengrenzen zählen einmal, unabhängig von der Reihenfolge ihrer Parteispalten. Wiederholte regionale Wahlergebnisse werden zusammengeführt; Europa- und nationale Wahlergebnisse werden nicht übernommen.

Datierung: Ende des Befragungszeitraums gemäß Tabelle, auch über Monats- und Jahresgrenzen. Wenn die Quelle stattdessen ein Veröffentlichungsdatum nennt, wird dieses verwendet. Prozentintervalle mit gültigen Grenzen zwischen 0 und 100 werden über ihren arithmetischen Mittelpunkt gemittelt; `latestPoll.ranges` bewahrt die Grenzen für die unveränderte Kartendarstellung. Befragungen mit Enddatum am Wahltag, einschließlich Wahlabendbefragungen, werden einbezogen. Rohwerte der neuesten Einzelumfrage stehen in den Karten; die Kurven verwenden denselben ungewichteten 7-Kalendertage-Durchschnitt wie alle übrigen Ansichten. `observationDates` markiert tatsächliche Umfragetage mit kleinen Punkten. Bei leeren 7-Tage-Fenstern bleiben Linien und Tooltip-Werte aus. Große Punkte bleiben den Regionalwahlergebnissen vorbehalten. Zufriedenheitsschalter sind ausgeblendet.

Beide Tabellen werden beim ersten Aufruf und danach alle 15 Minuten geladen. Der unabhängige Cache `polls-es-katalonien.json` enthält `cataloniaPolicy` als Importversion. Quellen, Wikipedia-Autorinnen und -Autoren, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) und die eigene Durchschnittsberechnung werden unter der Grafik verlinkt. Andere spanische Regionen sind nicht angebunden.

### Barcelona

`src/barcelona.js` entdeckt die Erhebungen des **Baròmetre de Barcelona** über die öffentliche Such-API des [städtischen Datenportals](https://portaldades.ajuntament.barcelona.cat/ca/enquestes/25049). Die öffentliche Portal-Konfiguration liefert den vom Frontend verwendeten Client-Identifier; die Anwendung benötigt kein Konto und kein hinterlegtes API-Geheimnis. Die Erhebungs-API liefert Feldzeiten, Institut, Publikationsdatum und die offiziellen CSV-Downloadlinks. Die ZIP-Dateien mit Textantworten werden im Arbeitsspeicher entpackt; es wird ausschließlich die kommunale Wahlabsicht `INT_VOT` mit dem offiziellen Befragungsgewicht `PES` ausgewertet. Rückblicke auf kommunale, regionale oder nationale Stimmabgaben werden nicht importiert.

Je Parteiwert: Summe der Befragungsgewichte dieser Antwort geteilt durch die Summe **aller** Befragungsgewichte, einschließlich Unentschlossener, Nichtwähler, ungültiger/weißer Stimmabsicht und Nichtantworten. Die Prozentanteile werden wie im Ergebnisbericht auf eine Nachkommastelle gerundet. Diese Gewichtung innerhalb einer Befragung unterscheidet sich vom 7-Tage-Durchschnitt zwischen Erhebungen: Dort zählt weiterhin jede Erhebung gleich. Die Karten zeigen die neuesten gewichteten Originalanteile ohne Mittelung über mehrere Umfragen. Fehlende Parteikategorien bleiben `null`. Frage und Bezugsgröße werden direkt am Diagramm kenntlich gemacht; keine Normalisierung auf entschiedene Wähler und keine modellierte Wahlschätzung.

Der Verlauf startet im Dezember 2019 und umfasst bei Einführung zwölf Erhebungen bis 5. Juni 2026. Die Nachwahlwellen 2019 und 2023 sowie die Erhebung Ende 2022 enthalten keine vergleichbare aktuelle Wahlabsicht und bleiben außen vor. Datierung am Ende der Feldzeit. Kleine Punkte markieren tatsächliche Umfragetage; die bestehende Kurven- und Tooltiplogik erhält leere 7-Tage-Fenster. Keine Zufriedenheitskurven oder Wahlpunkte mit abweichendem Nenner. Junts/Trias per Barcelona und CUP/Capgirem Barcelona werden zusammengeführt; PDeCAT, Ciudadanos und Barcelona pel Canvi bleiben eigene historische Reihen. Die Parteifarben orientieren sich an der katalanischen Ansicht.

Alle Antwortkategorien werden dargestellt: `NO HO SAP` und `NO CONTESTA` werden vor der Prozentberechnung als **Unentschlossen / keine Antwort** zusammengefasst; `ABSTENCIÓ` ergibt **Nichtwähler**, `BLANC / NUL` bzw. `EN BLANC / NUL` ergibt **Leer / ungültig**, `ALTRES` ergibt **Andere Parteien**. Ihre Originalgewichte werden vor der Rundung summiert. Fehlende Antwortgruppen in einer vollständigen Erhebung ergeben echte `0 %`; fehlende einzelne Parteikategorien bleiben `null`. Die vier zusätzlichen Reihen tragen `kind: response-group`, erscheinen als Karten, gestrichelte Linien und im Tooltip und verwenden denselben 7-Tage-Durchschnitt. Alle sind standardmäßig aktiviert. Die dynamische Achse berücksichtigt sie wie die Parteikurven.

Cache: `polls-es-barcelona.json`, Importversion `barcelonaPolicy` **2**. Ältere Caches ohne Antwortgruppen werden neu importiert. Gespeichert werden ausschließlich aggregierte Umfragewerte und Metadaten, keine einzelnen Antworten oder Gewichte. Je Aktualisierung werden das Archiv und die neueste Erhebung erneut geladen. Historische Erhebungen werden bei geändertem Publikationsdatum erneut eingelesen; sonst wird ihre Aggregation wiederverwendet. Ein vollständiger Neuimport benötigt das Entfernen dieses Caches. Höchstens vier Erhebungen werden parallel geladen. Unerwartete Antworten, fehlende Spalten, ungültige Gewichte, beschädigte Archive und unvollständige Quellenantworten führen zu einem Fehler mit dem üblichen Rückgriff auf den letzten vollständigen Cache. Die offiziellen Texte und Daten stehen unter **CC BY 4.0**; Stadtverwaltung, Datenquelle, Lizenz und eigene Aggregation werden verlinkt.

### USA: Kongressumfragen und Polymarket

`src/usa.js` verarbeitet die von Silver Bulletin öffentlich verlinkte CSV. `/api/data?country=us&region=generic-ballot` verwendet den bestehenden Datenvertrag und den eigenen Cache `polls-us-generic-ballot.json` (`usaPolicy: 1`). `poll_id` verhindert doppelte Erhebungen; bei mehreren Versionen gilt LV vor RV vor A. Originalwerte `dem` und `rep`, keine Modellanpassungen; Zeitachse nach Befragungsende. Karten, Bezugsgruppe, Stichprobe und Originalquelle der neuesten Erhebung bleiben separat von den gleitenden Durchschnitten. Aktualisierung alle 15 Minuten.

`src/polymarket.js` liest die öffentlichen Gamma-Ereignisse für House/Senate 2026. `/api/markets?country=us` aktualisiert die zwei Kammern unabhängig von den Umfragen alle 60 Sekunden; parallele Anfragen teilen sich einen Abruf. `outcomePrices` wird anhand des `Yes`-Index ausgewertet. Beide Parteimärkte werden unverändert angezeigt, auch wenn ihre Kurse zusammen nicht 100 % ergeben. Fehler einer Kammer behalten nur deren vorherige Werte und erfolgreichen Abrufzeitpunkt; die andere Kammer kann weiter aktualisiert werden. `markets-us.json` erhält die Daten über Neustarts. `marketStatus()` berechnet die Veraltung bei jeder Antwort aus Fehlerstatus, Abrufalter und Quellalter. Geschlossene Märkte bleiben ausdrücklich als abgeschlossen gekennzeichnet.

`public/markets-ui.js` lädt den separaten Marktendpunkt unabhängig vom Umfrageabruf und bricht bei Länderwechseln laufende Anfragen ab. US-Marktpreise werden nicht in die Umfragekurven aufgenommen. Länder mit `context: false` haben keine kuratierten Mandats-/Themen-/Chronikansichten; die USA-API erklärt die fehlende Grundlage einer Sitzumrechnung. Alle 20 bisherigen deutschen/spanischen Kontextgebiete bleiben erhalten. [Quellen und Regeln](src/content/USA_SOURCES.md).

## Lokal starten
### Sitzmodelle, Themen und Ereignisse

`/api/context?country=de&region=bundestag` liefert unabhängig vom Umfrageabruf die geprüften Sitzregeln, passende Themenreihe und kuratierte Ereignisse. Länder-/Regionsparameter werden wie `/api/data` validiert. Kein neuer Datenbankdienst. Die versionierten aggregierten Datensätze liegen in `src/content/` und werden mit dem regulären Anwendungsarchiv ausgeliefert. Der Container braucht weiterhin ausschließlich Node.

`public/seat-model.js` enthält reine Berechnungsfunktionen für Divisor- und Resteverfahren, Schwellen, Ausnahmen und Koalitionssummen. `src/seat-rules.js` und `src/state-rules.js` sind die amtlich belegten Regelregistrierungen (Prüfung 12.10.2026). Die Rechnung verwendet alle ausgewiesenen Parteien unabhängig vom Sichtbarkeitsfilter der Umfragekurven. Fehlende Parteianteile werden als nicht ausgewiesen genannt, nicht als gemessene null behandelt. Barcelona definiert einen **separaten Szenario-Nenner** aus Parteientscheidungen, sonstigen Parteien und der zusammen erhobenen Kategorie leer/ungültig. Diese letzte Kategorie wird für die Schwelle konservativ vollständig als gültiges Leer-Votum behandelt. Keine Umverteilung Unentschlossener; keine Sitze für Antwortgruppen. Erreichen „Andere Parteien“ als Gruppe die Schwelle, stoppt das Modell wegen fehlender Einzelanteile. Gleichstände am letzten Sitz werden stabil aufgelöst und kenntlich gemacht, keine amtliche Losentscheidung simuliert. Reguläre Größe, Modellannahmen, Quelle und absolute Mehrheit stehen bei der Darstellung. Alle 16 Länder haben ein geprüftes Basissitzmodell; Bayern und Bremen werden unter der offen genannten Annahme gleicher Anteile getrennt nach Wahlbereichen gerundet. Überhang/Ausgleich wird nicht prognostiziert. Landesweite Parteistimmen, direkte Sperrklauselausnahmen und SSW werden je Land berücksichtigt. Mehrheitsgarantien unterscheiden die beteiligten Parteistimmen von allen gültigen Stimmen; beim Bundestag kann die gesetzliche Garantie zusätzliche Sitze erzeugen. Details: [Landesmodelle](src/content/STATE_MODELS.md). Für Congreso verbleibt die konkrete Lücke von Provinzanteilen und nicht vollständig erfassten Regionalparteien.

Reale Sitzverteilung: `/api/context` liefert zusätzlich `actualSeats` aus `src/content/actual-seats.json`, geprüft durch `src/actual-seats.js`. `currentSeats()` in `public/seat-model.js` übernimmt die Mandate ohne Umrechnung und prüft Gültigkeit und Summen; Mehrheitsauswahl funktioniert auch für reale Gruppen. Alle 20 Wahlgebiete sind registriert. Bekannte Neukonstituierungen begrenzen die Gültigkeit; länger als 30 Tage ungeprüfte Stände erhalten einen Hinweis. Keine automatische Aktualisierung mit dem Umfragecache. Einschränkungen für Congreso und Saarland sind sichtbar. [Quellenprüfung und Pflege](src/content/ACTUAL_SEATS.md).

Themen: [Quellenregister und Importworkflow](src/content/TOPICS.md), Manifest `topic-sources.json`, Ergebnis `topics.json`. Geprüfter Einstieg: 149 deutsche, zwei spanische, zwei katalanische und drei Barcelona-Erhebungen. Quellen-Hashes, Tabellenformate, Originalfragen und Grundgesamtheiten werden vor Updates geprüft. Maintainer-Import über `scripts/import_topics.py`; Python/Openpyxl/Poppler nur beim Import erforderlich. Keine automatische CIS/CEO-API oder Entdeckung neuer Wellen zugesagt. Node-Tests prüfen konkrete Originalwerte; vier Python-Tests prüfen PDF-Spaltenwahl, Antwortbasis, Umbrüche und Formatfehler. Beide Testsuiten laufen im Deploymentworkflow.

Chronik: [Kuratierungsregeln](src/content/EVENTS.md), `events.json` mit der erweiterten quellengestützten Auswahl ab 2016; [Abdeckung nach Jahr, Region und Kategorie](src/content/EVENT_COVERAGE.md). Keine Wahlen, keine automatisch behauptete Kausalität. API filtert nach Land; Oberfläche nach Region, Kategorie und tatsächlichem Umfragezeitraum. Die Markerleiste benutzt dieselben Startdaten, Pixel pro Tag und Scrollpositionen wie die Umfragekurven. Enge Ereignisse werden anhand ihrer tatsächlichen Abstände in 24-Pixel-Gruppen zusammengefasst und gemeinsam aufgeklappt. Die chronologische Liste bleibt gesondert zugänglich. Originalzitate benötigen Wortlaut, Sprecher und Anlass; `statementFormat: "summary"` kennzeichnet belegte Zusammenfassungen ohne Zitat. `public/event-data.js` enthält den gemeinsamen Filter, die Gruppierung und die Datenprüfung. Die UI nennt den tatsächlichen Umfragezeitraum und zählt passende Einträge außerhalb dieses Zeitraums gesondert. Neue Einträge werden von Hand quellengeprüft, nicht durch eine wiederkehrende Automation veröffentlicht.

Node.js 22 oder neuer, im Container Node.js 24. Keine npm-Abhängigkeiten und keine API-Schlüssel nötig.

```sh
npm test
npm start
```

Danach `http://localhost:3000`. Optional `PORT=3105 npm start`. `DATA_DIR` setzt das Cache-Verzeichnis, standardmäßig `./data`.

Dateien: `src/data.js` für deutschen Import und gemeinsame Berechnung, `src/regions.js` für deutsche Wahlgebiete und Blatt-IDs, `src/countries.js` für die Länderauswahl, `src/spain.js` für nationale spanische Quellen und Wahlzuordnung, `src/catalonia.js` für Katalonien, `src/barcelona.js` für das städtische Barometer, `src/server.js` für HTTP und Cache, `public/` für HTML, CSS und SVG-Diagramm. Die Frontend-Dateien werden direkt ausgeliefert; kein Build nötig.

## Wahlabend 29N

`/wahlabend` bettet die öffentlich freigegebenen, selbst aktualisierenden [Widgets von Elecciones 29N](https://generales29n.com/compartir/) ein. Sie zeigen amtliche Daten mit Quellenangabe und übernehmen den Wechsel von der Referenzwahl 2023 zu den Zahlen von 2026. Die Sitzverteilung von 2023 stammt aus dem BOE. Das Gemeindewidget wird anhand des INE-Codes der ausgewählten Gemeinde geladen. Favoriten werden im Browser gespeichert. `/api/wahlabend/news` lädt die RSS-Feeds von RTVE und La Moncloa und liefert die Meldungen von La Moncloa ab Mitternacht am Wahltag zusätzlich für den amtlichen Zeitplan. Der Server lädt jede Quelle höchstens einmal pro Minute und liefert bei vorübergehenden Fehlern vorhandene Meldungen mit Statushinweis. Das X-Profil @interiorgob ist bei den amtlichen Meldungen direkt verlinkt. Die Freigabe für Frames von Elecciones 29N gilt nur auf der Wahlabendseite.

`public/wahlabend-streams.js` steuert den aufklappbaren Livebereich. Der offizielle RTVE-YouTube-Stream (`PfENmffC_0Y`) wird ausschließlich nach explizitem Start über `youtube-nocookie.com` eingebettet. Vorher wird weder ein Player noch ein Vorschaubild vom Videoanbieter geladen. Zuklappen, Player schließen und Senderwechsel entfernen den Frame und beenden dadurch die Wiedergabe. Die Frame-Freigabe für YouTube gilt nur für `/wahlabend` und `/wahlabend/`. TV3 und die amtlichen Pressebriefings öffnen direkt beim Anbieter; deren externe Einbettung ist nicht bestätigt.

Der Ticker ordnet La-Moncloa-Schlagzeilen auf Deutsch ein und verlinkt die spanische Originalmeldung. Der Browser speichert die Zeit des letzten gelesenen Meldungs- und Ergebnisstands lokal. Im Gemeindevergleich werden zwei Widgets für die gewählten Favoriten erst beim Öffnen geladen.

`/api/wahlabend/overview` liefert den letzten erfassten Congreso-Stand, den Sitzverlauf und den Umfragenvergleich. Der Server liest den [öffentlichen Ergebnisfeed von 29N Responde](https://29nresponde.es/es/resultados/) ab 21:00 Uhr Madrider Zeit mit einem gemeinsamen Abruf alle 30 Sekunden. Nach dem ersten Tag wird der Feed alle 15 Minuten bis zum Endergebnis geprüft. Erforderlich sind ein Ergebnisstand für die Wahl 2026, eine Quelle des Innenministeriums oder des BOE und ein gültiger Zeitstempel. Test- und Referenzdaten werden verworfen. Der Server speichert erfasste Stände und bis zu 720 Sitzstände atomar als `wahlabend-national-2026.json` im Datenvolume. Der Sitzverlauf verwendet veröffentlichte Sitzzahlen. Die Tabelle vergleicht nationale Stimmenanteile auf der Basis gültiger Stimmen mit der letzten Einzelumfrage und dem letzten verfügbaren 7-Tage-Durchschnitt vor der Wahl. Fehlende Ergebnisse oder unzuordenbare Parteien bleiben als solche erkennbar.

### Beteiligung, Sitzanalyse und Teilen

`/api/wahlabend/overview` vergleicht die Beteiligung zur gleichen Uhrzeit. Die Referenz 2023 stammt aus dem öffentlichen Infoelectoral-Archiv über Elecciones 29N. Der erste Stand 2026 stammt aus der Veröffentlichung des Innenministeriums, ausgewiesen von RTVE. Der Server übernimmt weitere explizit demselben Zeitpunkt und dem Vergleichsjahr zugeordnete Werte aus diesem Bericht und speichert sie als `wahlabend-turnout-2026.json`. Fehlende Werte bleiben leer.

Die Liste knapper Sitze verwendet veröffentlichte Stimmen und Sitze je Wahlkreis. Sie weist aus, wie viele zusätzliche Stimmen die nächste Liste bei unveränderten Stimmen der übrigen Listen benötigt, um den letzten Sitzquotienten zu übertreffen. Die Einordnung erscheint bei 350 berichteten Sitzen, vergleicht eindeutig zuordenbare Listen mit dem amtlichen Ergebnis 2023 und zeigt rechnerisch minimale Mehrheiten aus bis zu drei Parteien. Das geteilte Ergebnis enthält Wahlgebiet, verfügbaren Stand, Uhrzeit, Quellenlink und einen Direktlink zur Karte.

Mit einem lizenzierten Schlüssel für die [Elecciones-29N-API](https://generales29n.com/datos/api/) kann die App aktuelle Gemeindedaten aus dem Manifest und dem veröffentlichten Gemeindeindex laden. Der Schlüssel wird serverseitig aus `GENERALES29N_API_KEY` oder `/data/generales29n-api.key` beim Start gelesen. Ohne Schlüssel zeigt die Gemeindeansicht die verfügbaren Referenzdaten und verlinkt die Ergebnisansicht; sie übernimmt keine Werte für 2026 aus der Referenzwahl.

### Upload für X-Beiträge

`/api/wahlabend/x` erlaubt öffentliche GET- und HEAD-Abrufe. Der Hermes-Job `politik-wahlsuche-x` sucht über Yahoo in SearXNG und sendet per HTTPS-POST mit `Authorization: Bearer <Token>` und `Content-Type: application/json` bis zu 30 Einträge der Form `{"items":[{"url":"https://x.com/<account>/status/<id>","title":"…"}]}`. Titel dürfen bis zu 400 Unicode-Zeichen enthalten. Ein erfolgreicher Upload liefert HTTP 204. Eine leere Liste aktualisiert den Zeitstempel und lässt weiterhin passende Beiträge im Feed. Beim Schreiben und Lesen berücksichtigt die API nur Beiträge der letzten 24 Stunden mit Wahlbezug in Spanien oder in den ausgewählten Gemeinden. Sie verwendet die Zeit aus der X-Post-ID und fasst doppelte Post-IDs zusammen. Der Feed wird atomar als `/data/wahlabend-x.json` gespeichert.

Der gemeinsame Token besteht aus genau 64 kleinen Hex-Zeichen. Bei einem bereits eingerichteten Hermes-Job liegt er im Feld `token` der Datei `${HERMES_HOME:-$HOME/.hermes}/scripts/hermes-wahlsuche.json` des Hermes-Benutzers. Auf Staging wird derselbe Wert als `/data/wahlabend-x.token` mit Modus 600 hinterlegt. Der Upload-Handler liest diese Datei bei jedem POST neu. Der folgende Befehl übernimmt den Token aus einer geschützten Datei, ohne ihn als Argument zu übergeben:

```bash
ssh staging 'docker exec -i politik-app sh -c "umask 077 && cat > /data/wahlabend-x.token.tmp && chmod 600 /data/wahlabend-x.token.tmp && mv /data/wahlabend-x.token.tmp /data/wahlabend-x.token"' < /pfad/zum/token
```

Ohne gültigen Token antwortet POST mit HTTP 401. Ein falscher Content-Type liefert 415, ungültiges JSON oder ein ungültiges Format 400 und ein Body über 160 KiB 413.

## Demo und automatisches Deployment

GitHub Actions: `.github/workflows/deploy.yml`. **Jeder Push**, ohne Branch- oder Pfadfilter, sowie ein manueller `workflow_dispatch` startet die Tests und deployt den exakten Commit. Parallel eintreffende Runs werden serialisiert. Bei mehreren schnellen Pushes kann GitHub ältere wartende Runs ersetzen; der neueste Stand wird ausgerollt. Ein fehlgeschlagener Test verhindert das Deployment.

Repository-Secrets:

- `STAGING_SSH_KEY`: dedizierter privater Ed25519-Schlüssel für dieses Deployment.
- `STAGING_KNOWN_HOSTS`: bereits verifizierte SSH-Hostschlüssel für `207.180.217.99`.

Der öffentliche Schlüssel ist auf dem Demo-Server in `/root/.ssh/authorized_keys` mit `restrict` und dem festen Kommando `/usr/local/bin/politik-deploy` eingetragen. Er ermöglicht ausschließlich `deploy <Commit-SHA>`, keine interaktive Shell, Portweiterleitung oder freie Remote-Kommandos. Der private Schlüssel liegt ausschließlich als GitHub-Secret vor.

Serverlayout:

- Container: `politik-app`
- Infrastruktur: `/root/politik/compose.yaml`
- Installiertes Deployment-Skript: `/usr/local/bin/politik-deploy` (Quelle im Repository: `deployment/politik-deploy`)
- Releases: `/root/politik/releases/<Commit-SHA>`
- Aktive Revision: `/root/politik/.env`
- Images: `politik:<Commit-SHA>`
- Persistente Daten: Docker-Volume `politik_politik-data`
- Netzwerk: vorhandenes `traefik_network`

Das Deployment-Skript prüft den Archivinhalt, baut das Docker-Image, startet ausschließlich den Politik-Service und prüft Container-Gesundheit sowie den echten Datenimport. Bei einem Fehler nach dem Containerwechsel wird eine vorhandene Vorgängerversion wieder gestartet. GitHub prüft anschließend auf beiden Subdomains HTTPS, Datenbereitschaft, die erwartete Sprache der Startseite und die Commit-SHA. Der erste Rollout hat noch keine Vorgängerversion.

Traefik verwendet den vorhandenen HTTPS-Einstieg `websecure`, den Let's-Encrypt-Resolver `myresolver` und `security-headers@file`. Es werden keine Hostports geöffnet. Der App-Prozess läuft als Benutzer `node` mit schreibgeschütztem Root-Dateisystem, ohne Linux-Capabilities und mit 256 MB Speicherlimit. Nur das Datenvolume und `/tmp` sind beschreibbar. Die öffentlichen HTML-Seiten auf beiden Sprach-Subdomains sind zur Indexierung freigegeben. Lokale Vorschauen und Datenendpunkte senden `noindex`.

Änderungen an `compose.yaml` oder am hostseitigen Deployment-Skript sind Infrastrukturänderungen und müssen separat auf dem Demo-Server installiert werden. Reguläre Pushes übertragen nur die Anwendung und den Dockerfile.

### Sprach-Subdomains

`politik.cruset.com` liefert Deutsch und startet beim Bundestag. `politica.cruset.com` liefert Spanisch und startet beim Congreso. Beide Traefik-Router zeigen auf denselben Container und denselben Datenbestand. Ein Sprachwechsel übernimmt die aktuelle Seite, die ausdrückliche Auswahl von Land, Wahlgebiet und Zeitraum sowie den Abschnitt. Alte Seitenlinks mit `lang=es` oder `lang=de` werden per HTTP 301 auf die passende Subdomain umgeleitet. Lokale Entwicklungsinstanzen verwenden weiterhin den Sprachparameter.

Vor dem ersten Push mit beiden Sprach-Subdomains muss die aktualisierte `compose.yaml` auf dem Demo-Server unter `/root/politik/compose.yaml` bereitliegen. Das Deployment übernimmt die Router-Labels beim nächsten Containerwechsel. Anschließend soll Traefik über `myresolver` das Zertifikat für `politica.cruset.com` beziehen. Beide HTTPS-Adressen müssen dieselbe Revision melden. Browser-Speicher für Darstellung und Gemeindefavoriten gehört zur jeweiligen Subdomain. Beide Hosts liefern unter `/robots.txt` den Verweis auf ihre `/sitemap.xml` mit den kanonischen Seiten. `/llms.txt` enthält eine Übersicht über die Inhalte und Datenquellen in der jeweiligen Sprache.

## Betrieb und Fehlerdiagnose

```sh
ssh root@staging
docker logs --tail 100 politik-app
docker inspect politik-app --format '{{.State.Health.Status}}'
cd /root/politik
docker compose ps
```

- `/healthz`: Prozessstatus, `version` (Commit-SHA), `dataReady` und `fetchedAt` wie bisher für den Bundestag. `feeds` liefert für jedes Wahlgebiet Abrufstatus, letzten Abrufversuch, letztes Befragungsende und Hinweise zur Umfrageabdeckung. `degraded` meldet betroffene Datenquellen bei erreichbarem Prozess.
- `/api/data` oder `/api/data?country=de&region=bundestag`: deutsche Bundesansicht. `/api/data?country=es` bzw. `/api/data?country=es&region=congreso` liefert die spanische Bundesansicht. `/api/data?country=es&region=katalonien` liefert die katalanische Regionalansicht, `/api/data?country=es&region=barcelona` die kommunale Wahlabsicht in Barcelona. Mit `region=bayern`, `region=berlin` usw. wird die deutsche Länderansicht geladen; gültige IDs stehen in `src/regions.js`. Unbekannte Länder, Wahlgebiete oder Kombinationen liefern HTTP 400. Ohne `country` bleibt Deutschland der Standard, sodass bestehende URLs funktionieren. `months=3|12|60` begrenzt die Reihen auf ein Zeitfenster. Optional setzt `from=YYYY-MM-DD` den historischen Startmonat. `currentPoint` bleibt die aktuelle Berechnungsbasis für das Sitzmodell. Die Antwort enthält das gewählte Land und Wahlgebiet, alle Dropdown-Optionen sowie Parteien, neueste Einzelumfrage mit Institut und Rohwerten, tägliche Durchschnittswerte inklusive Umfragezahl, Wahlresultate, tägliche 7-Tage-Durchschnitte der Zufriedenheit inklusive Umfragezahl, Quellenlink und `stale`.
- Wenn CSV-Import scheitert: öffentliche Freigabe, Blatt-IDs, Überschriften, Datumsformat und Prozentformate der Quelle prüfen. Vorhandene Daten bleiben erhalten.
- Wenn der Spanien-Import scheitert: Erreichbarkeit, Schema und Qualitätsfreigabe des Bismuth-Endpunkts sowie die nationalen Wahlresultate von Elecciones 29N prüfen. Vorhandene Daten bleiben als `stale` erhalten; Deutschland nutzt seinen eigenen Cache.
- Wenn der Katalonien-Import scheitert: Erreichbarkeit der beiden Wikipedia-Seiten, Abschnitt „Voting intention estimates“, Parteispalten und Prozentzellen prüfen. Änderungen der Quelltabellen erfordern gegebenenfalls eine Anpassung des Importers; nationale spanische und deutsche Ansichten bleiben verfügbar.
- Wenn HTTPS scheitert: DNS-Ziel, Traefik-Router und Let's-Encrypt-Logs prüfen. TLS wird von Traefik bereitgestellt.
- Wenn GitHub „Permission denied“ meldet: die beiden Secrets und den eingeschränkten Eintrag in `authorized_keys` prüfen.
- Releases und Images werden für Rollback aufbewahrt; bei längerem Betrieb alte, nicht aktive Versionen nach Bedarf entfernen. Das Datenvolume nicht löschen.

Manueller Rollback auf eine bekannte vorhandene Revision:

```sh
cd /root/politik
APP_VERSION=<vorhandene-Commit-SHA> docker compose up -d --no-build --wait
printf 'APP_VERSION=%s\n' '<vorhandene-Commit-SHA>' > .env
```

Die App vergleicht verschiedene Institute und Frageformulierungen entsprechend den gelieferten Blättern. Zufriedenheitsdaten werden nicht methodisch vereinheitlicht. Unter dem Diagramm werden die Institute des gewählten Wahlgebiets aufgeführt. Die Bundesansicht berücksichtigt auch Institute der beiden Zufriedenheitsblätter. Groß-/Kleinschreibungsvarianten werden zusammengefasst, historische Namenszusätze bleiben erhalten.

Deutsche Parteifarben sind anhand der Quelltabelle übernommen; spätere Änderungen an deren Formatierung erfordern eine Anpassung der Farbkonstanten.
