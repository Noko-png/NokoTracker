# Changelog

## 3.1.85

- Das dynamische Kalorienziel berücksichtigt verfügbare Trendgewichte bei fehlenden Tageswerten.


## 3.1.84

- Drag-and-drop im Kalorientracker entfällt. Einträge lassen sich über „Verschieben“ in der Aktionsleiste neu terminieren.

## 3.1.83

- Das Scanner-Symbol unten rechts öffnet den EAN-Scanner auch bei geöffnetem Eintragsmenü im mobilen Kalorientracker.

## 3.1.82

- Auf dem Handy sitzt die Datums- und Nährwertleiste des Kalorientrackers beim Scrollen direkt unter der Menüleiste.
- Ein Wisch nach rechts auf einem Ernährungseintrag blendet den Papierkorb ein. Ein Tipp auf den Papierkorb löscht den Eintrag.
- Ausgewählte Ernährungseinträge lassen sich über die untere Aktionsleiste bearbeiten, kopieren und auf ein anderes Datum oder eine andere Uhrzeit verschieben.

## 3.1.81

- Das dynamische Kalorienziel mittelt die erfassten Ernährungstage innerhalb der letzten sieben abgeschlossenen Tage. Leere Tage gehen nicht in den Durchschnitt ein.
- Der Gewichtsverlauf zeigt Durchschnitt und Änderung für den sichtbaren Zeitraum. Mausrad, Zweifingergeste und Zeitraum-Schaltflächen passen Diagramm und Tabelle an.

## 3.1.80

- Im Beta-Bereich lässt sich aus sieben abgeschlossenen Ernährungstagen und dem Trendgewicht ein Kalorienziel schätzen. Zielgewicht und Zieldatum bestimmen das tägliche Defizit oder den Überschuss. Die Übernahme aktualisiert das Kalorienziel und die daraus berechneten Makroziele des Profils.
- Eine zweite Beta-Karte zeigt Waagen- und Trendgewicht als Verlauf und Tabelle. Importierte Trendwerte bleiben als eigene Messreihe erhalten.

## 3.1.79

- Der EAN-Scanner öffnet sich direkt aus dem Eintragsmenü des Kalorientrackers.
- Beim Bearbeiten lässt sich ein Eintrag über sein Datum auf einen anderen Tag verschieben. Auf dem Handy wechselt eine horizontale Wischgeste zwischen den Tagen.

## 3.1.78

- Die Android-Widget-Vorlage zeigt Kalorien, Protein, Fett und Kohlenhydrate mit eigenen Fortschrittsbalken und Profilzielen. Der nächste Termin steht unter den Nährwerten.

## 3.1.77

- Beim Start eines geplanten Trainings scrollt die Ansicht direkt zur Trainingserfassung.
- Fehlende Teilgerichte können beim Zubereiten eines Gerichts in der benötigten Menge mit zubereitet werden. Vorhandene Portionen fließen in die Berechnung ein. Die Einkaufsliste fasst gleiche Zutaten aus Haupt- und Teilgerichten zusammen.

## 3.1.76

- Das Android-Widget erhält das Kalorienziel des ausgewählten Profils. Die neue Widget-Vorlage zeigt den Kalorienfortschritt als Balken und Prozentwert sowie Makros und den nächsten Termin.

## 3.1.75

- Das Android-Widget kann Home Assistant bei direktem HTTPS über das interne Add-on-Netz erreichen. Die Zertifikatsprüfung verwendet den DNS-Namen der eingestellten HTTPS-Adresse. Das Log unterscheidet DNS-, Verbindungs- und Zertifikatsfehler.

## 3.1.74

- Rezepte haben einen eigenen Eintrag unter „Stammdaten verwalten“. Die Lebensmittelliste blendet die zugehörigen Rezeptprodukte aus.

## 3.1.73

- NokoTracker sendet Kalorien, Makros, offene ToDos und den nächsten Termin per Webhook an Home Assistant. Die Add-on-Konfiguration bestimmt das Profil für das Android-Widget.

## 3.1.72

- Fehlen beim Zubereiten Zutaten, lässt sich die Einkaufsliste wahlweise um die Fehlmengen oder um den gesamten Zutatenbedarf des Rezepts ergänzen. Referenzierte Teilgerichte werden in Einzelzutaten aufgelöst.
- Der Barcode-Button im mobilen Kalorientracker ist zentriert. Der Scanner öffnet eine eigene Ansicht mit Livebild, Scanrahmen und manueller EAN-Eingabe.

## 3.1.71

- Termine im Dashboard öffnen den ausgewählten Kalendereintrag. Trainingstermine öffnen direkt das Trainingsmenü, bei geplanten Einheiten mit dem passenden Plan und Datum.

## 3.1.70

- Im Kalender lassen sich geplante Trainingstermine einzeln aus ihrer Detailansicht löschen. Die übrigen Termine behalten ihre Reihenfolge und ihre Zuordnung zum Trainingsplan.

## 3.1.69

- Fehlen beim Zubereiten referenzierte Gerichte, setzt NokoTracker deren fehlende Einzelzutaten auf die Einkaufsliste. Vorhandene Portionen und Zutaten werden angerechnet.
- Die Kalorienskala der Gerichteübersicht zeigt Teilstriche und Werte in Schritten von 200 kcal.

## 3.1.68

- Die Einkaufsliste und ihre Dashboard-Vorschau zeigen zu Portionen und anderen Einheiten das Gesamtgewicht in Gramm, wenn eine Gewichtsumrechnung verfügbar ist.

## 3.1.67

- Die Gerichteübersicht zeigt Vorbereitungszeit und Gesamtdauer getrennt an und bietet für beide einen Filter.
- Der Kalorienbereich pro Portion lässt sich auf einer gemeinsamen Skala von 0 bis 1.000 kcal aufziehen und über zwei Griffe anpassen.

## 3.1.66

- Rezepte unterstützen Gewürze als Freitext ohne Bestandsbuchung. Die Gewürze erscheinen beim Zubereiten und bleiben beim Duplizieren und beim Rezept-Export erhalten.
- Die Gerichteübersicht kombiniert Regler für Zubereitungsdauer und Garzeit, einen Kalorienbereich pro Portion und mehrere Tags.

## 3.1.65

- Jedes Gericht hat eine sichtbare Aktion zum Duplizieren. Die Kopie öffnet sich direkt zum Bearbeiten.
- Die Gerichteübersicht zeigt die Zubereitungszeit aus Vorbereitung und Garzeit und lässt sich nach einer maximalen Dauer filtern.

## 3.1.64

- Trainingsserien lassen sich im Trainingstab und im Kalender um einen Tag vorverlegen, wenn der Vortag in der Serie frei ist.
- Vorverlegung und zusätzlicher Pausentag lassen sich kombinieren. Die Reihenfolge der Trainingspläne bleibt erhalten und die letzte Änderung lässt sich rückgängig machen.
- Beim Löschen einer Kalender-Serie kann zwischen allen Terminen und nur zukünftigen Terminen gewählt werden.

## 3.1.63

- Der Bearbeiten-Knopf eines Trainingsplans wählt denselben Plan samt Übungen auch unter „Übung zuordnen“ aus.

## 3.1.62

- Die mobile NokoTracker-Leiste zeigt den Menüknopf rechts.
- Trainingsfelder und Aktionen passen auf schmale Bildschirme. In der Trainingsauswertung ist jede Karte beim Wischen vollständig sichtbar.

## 3.1.61

- Die Lebensmittelübersicht in den Stammdaten zeigt je Lebensmittel die Hauptumrechnung.
- Der Kalorientracker zeigt bei zusätzlichen Einheiten die umgerechnete Menge direkt am Mengenfeld an.

## 3.1.60

- Lebensmittel können zusätzliche Umrechnungen mit eigener Ausgangs- und Zieleinheit haben, etwa 1 Portion = 70 g für Reis mit kg als Bestandseinheit.
- Bestand, Gerichte und Kalorientracker nutzen die gespeicherten Umrechnungen auch in Gegenrichtung.
- Die Trennlinien in den Stammdaten verlaufen auch bei mehrzeiligen Einträgen durchgehend.

## 3.1.59

- Kalorien werden im Dashboard, im Bestand, bei Gerichten und im Kalorientracker auf ganze kcal gerundet angezeigt.

## 3.1.58

- Ältere Datenbanksicherungen ohne Prioritätsspalte lassen sich importieren. Fehlende Prioritäten für Produktgruppen und Einkaufsartikel werden auf 0 gesetzt.

## 3.1.57

- Die Anzahl der Standardsätze lässt sich je Übung im Trainingsplan festlegen. Beim Start einer Einheit legt das Trainingslog die passenden Satzzeilen an.

## 3.1.56

- Beim Übungstausch im Trainingslog stehen Übungen aus den Stammdaten zur Auswahl. Die Übungsauswertung ordnet Ersatzsätze der tatsächlich ausgeführten Übung zu und kennzeichnet den Tausch.
- Unter dem Trainingslog stehen die Trainingsauswertung mit Karten und Tabelle und die separate Übungsauswertung.

## 3.1.55

- Übungen haben eigene Stammdaten und lassen sich mehreren Trainingsplänen zuordnen. Die Übungsauswertung zeigt ihre Ergebnisse aus allen Plänen zusammen.
- Beim Update werden vorhandene Übungen mit dem Katalog verknüpft. Beim Entfernen einer Zuordnung bleiben bereits geloggte Sätze in der Auswertung sichtbar.
- Die Oberfläche verwendet „Übung“ und „Übungen“.

## 3.1.54

- Beim Loggen lässt sich eine Planübung für diese Einheit ersetzen. Der Trainingsplan und die Verknüpfung zum Kalendertermin bleiben bestehen.
- Trainingsverlauf und Übungsauswertung zeigen, welche Übung ausgeführt wurde und welche sie ersetzt hat. Die Ergebnisse der Ersatzübung stehen getrennt von denen der Planübung.

## 3.1.53

- Die mobile NokoTracker-Leiste mit Menüknopf bleibt beim Scrollen sichtbar.
- Beim Tippen rücken Suchfeld und scrollbare Vorschlagsliste nach oben. Auch ohne Größenmeldung durch die Tastatur platziert die App beide im oberen Bildschirmbereich.

## 3.1.52

- Die Suchvorschläge in Bestand, Rezepten, Einkaufsliste und Kalorientracker bleiben beim Öffnen der Handytastatur im sichtbaren Bereich.
- Häufige Kalender-Zeitzonen können direkt unter dem Eingabefeld ausgewählt werden.

## 3.1.51

- Erledigte To-dos zeigen ihre Aktionen auf schmalen Bildschirmen in derselben Zeile.
- Der Pfeil im Plus-Menü des Kalorientrackers klappt das Menü ein. Die Seite im Hintergrund bleibt beim Öffnen und Scrollen an ihrer Position.

## 3.1.50

- Bestandswarnungen zeigen einen Abstand zwischen Anzahl und Produkttext. Dashboard und Kalender verwenden die passenden Umlaute.
- Rezepteditor und Rezeptaktionen sind auf Deutsch beschriftet.

## 3.1.49

- Das angezeigte Gewicht pro Portion zubereiteter Gerichte wird auf ganze Gramm gerundet.

## 3.1.48

- Bei zubereiteten Gerichten wird das Gewicht pro Portion in Gramm angegeben. Bestehende Bestandspositionen werden beim Start korrigiert.

## 3.1.47

- Im Rezepteditor werden die Trennpunkte in der Zutatenliste korrekt angezeigt.

## 3.1.46

- Die Ansicht **Letzte Einheiten** zeigt höchstens 25 Trainingseinheiten.

## 3.1.45

- Im Trainingsverlauf lassen sich Karten- und Tabellenansicht direkt öffnen. Beide Ansichten filtern nach Trainingsplan und zeigen einen ausgewählten Monat oder die letzten X Einheiten.

## 3.1.44

- Der Trainingsvergleich bietet zusätzlich eine Tabellenansicht mit Trainingstagen in Spalten, Übungen und Sätzen in Zeilen sowie Volumenwerten und Balken je Übung.
- **Beta** steht für Administratoren als eigener Menüpunkt direkt unter **Stammdaten verwalten**.

## 3.1.43

- Im Trainingsverlauf stellt **Einheiten vergleichen** ausgewählte Trainingseinheiten mit Übungen und Sätzen nebeneinander. Auf schmalen Bildschirmen lässt sich der Vergleich seitlich scrollen.

## 3.1.42

- Der Trainingsverlauf zeigt Datum, Plan und Anzahl der Sätze in einer kompakten Tabelle. Übungen, Sätze und Notizen lassen sich je Einheit aufklappen.

## 3.1.41

- Im Trainingstab zeigt **Alle Einheiten anzeigen** den vollständigen Trainingsverlauf des ausgewählten Profils mit Übungen und Sätzen. Die kompakte Ansicht zeigt die fünf neuesten Einheiten.

## 3.1.40

- Das Test Health dashboard ist für Administratoren unter **Stammdaten verwalten > Beta** erreichbar.

## 3.1.39

- Kurze Termine passen mit einer kompakten Titelzeile ins Zeitraster. Überschneidende Termine stehen nebeneinander.
- Die Vorschau erscheint beim Markieren eines Zeitraums oder im geöffneten Entwurf. Beim Aktualisieren bleibt das Raster an seiner Position, und bereits sichtbare ICS-Termine bleiben bis zum nächsten erfolgreichen Abruf sichtbar.

## 3.1.38

- Beim Antippen eines Serienvorkommens lässt sich für dessen Datum ein verdrängender Einzeltermin anlegen. **Serie bearbeiten** öffnet die Wiederholungsregel gezielt.
- Die Kalenderverdrängung zieht nur die tatsächliche Überschneidung ab, auch bei ganztägigen Serien. Die übrigen Stunden und Vorkommen bleiben sichtbar.

## 3.1.37

- Mealprep im Kalorientracker zeigt beim Öffnen den ausgewählten Tag und die sechs darauffolgenden Tage an.

## 3.1.36

- Nach dem Zubereiten öffnet **Portionen einplanen** eine Auswahl für heute und die nächsten sechs Tage. Je Mahlzeit lässt sich eine Portion als Frühstück, Mittagessen oder Abendessen im Mealprep-Kalender eintragen. Belegte Mahlzeiten bleiben erhalten.

## 3.1.35

- Eingebettete Rezeptbilder in zubereiteten Bestandspositionen verursachen beim Laden des Bestands und beim Zubereiten keinen HTTP-500-Fehler mehr. Bereits gespeicherte Bilder bleiben beim Laden, Bearbeiten und Rückbuchen erhalten.

## 3.1.34

- Das Rezeptbild in der Zubereitungsansicht wird vollständig oberhalb von Beschreibung, Zutaten und Schritten angezeigt. Lange Rezepte lassen sich im Dialog scrollen.

## 3.1.33

- Würde eine Entnahme oder Bestandskorrektur die Menge unter 0 setzen, bietet die Bestandsübersicht an, die betroffene Position zu löschen. Der Bestand wird erst nach Bestätigung gelöscht. Eine zwischenzeitliche Änderung der Position verhindert das Löschen.
- **In Bestand übernehmen** bucht nur abgehakte Einkaufsartikel. Offene Artikel bleiben auf der Einkaufsliste.
- Beim Hinzufügen von Zutaten stehen nur die Einheiten des ausgewählten Lebensmittels zur Verfügung. Die Nährwerte pro Portion aktualisieren sich direkt beim Ändern der Portionszahl im Rezepteditor.

## 3.1.32

- Unter **Stammdaten > Produktgruppen** lässt sich die Einkaufspriorität einstellen. Höhere Werte erscheinen in der Einkaufsliste zuerst. Bei gleicher Priorität gilt die Reihenfolge des Hinzufügens.

## 3.1.31

- Neue Einlagerungen und Bestandskorrekturen speichern die Standardeinheit des Lebensmittels aus den Stammdaten, zum Beispiel 800 g als 2 Dosen bei 1 Dose = 400 g. Das gilt auch fuer Einkaufsliste, Kassenzettel und neu angelegte Rueckbuchungspositionen.
- Mengen und Preise werden passend umgerechnet. Kompatible aeltere Bestandspositionen werden beim Zusammenfuehren in die Standardeinheit ueberfuehrt; Chargendaten und Buchungsnachweise bleiben erhalten. Gerichte und Kalorientracker verwenden weiterhin die hinterlegten Umrechnungen fuer Entnahmen.
- Der Einlagerungsdialog zeigt die Bestandseinheit an. Bei Wechsel der Eingabeeinheit wird der Preis je Einheit entsprechend umgerechnet.

## 3.1.30

- ToDos und Einkaufsartikel koennen direkt im Dashboard abgehakt werden. Die Aenderungen werden gespeichert und in den jeweiligen Listen uebernommen; der Eintragstext oeffnet weiterhin die zugehoerige Liste.
- Waehrend des Speicherns ist der Abhak-Button gesperrt. Bei fehlgeschlagenen Anfragen bleibt der Eintrag offen und kann erneut gespeichert werden.

## 3.1.29

- Im Kalender lassen sich .ics-Dateien nach iCalendar (RFC 5545) importieren. Termine, Ganztagstermine, Zeitzonen, RRULE/RDATE/EXDATE und geaenderte oder abgesagte Einzelvorkommen bleiben erhalten. Wiederholter Import aktualisiert dieselbe UID; unveraenderte Termine werden uebersprungen.
- Die importierten Originalregeln bleiben gespeichert und in Datenbanksicherungen enthalten. Einzelvorkommen und ganze Serien koennen geloescht werden; weitere Aenderungen erfolgen per erneutem ICS-Import.
- Der angezeigte Kalenderzeitraum kann als standardkonforme .ics-Datei mit Einzelterminen exportiert werden. Erinnerungen werden nicht aktiviert und Anhaenge nicht abgerufen. Dateigroesse, Anzahl und Berechnungszeit sind begrenzt.

## 3.1.28

- **Einkaufsliste > Aus Lagerbestand** fuellt nur bis zum Mindestbestand aus den Stammdaten auf. Bereits offene Einkaufspositionen werden mit Einheitenumrechnung angerechnet und bei Bedarf um die verbleibende Fehlmenge erhoeht.
- Wiederholtes Klicken erzeugt keine Mehrmenge. Ausreichender Lagerbestand und Mindestbestand 0 fuehren zu keinem neuen Einkaufsartikel. Bereits manuell geplante Mehrmengen bleiben erhalten.

## 3.1.27

- Mindestbestaende werden aus den Lebensmittel-Stammdaten geprueft, auch ohne vorherige Einlagerung. Alle Chargen zaehlen mit Einheitenumrechnung zum Gesamtbestand; Aenderungen der Stammdaten gelten sofort.
- Die Bestandsuebersicht zeigt Gesamtbestand, Mindestbestand und Fehlmenge pro Lebensmittel. Die Einkaufsliste verwendet die Fehlmenge in der Stammdaten-Einheit. Archivierte Lebensmittel und Mindestbestand 0 erzeugen keine Warnung; ein genau erreichter Mindestbestand ebenfalls nicht.
- `/inventory/low-stock` und `low_stock` in `/inventory/warnings` liefern Zusammenfassungen je Lebensmittel mit `food_id` und optionaler `inventory_item_id`.

## 3.1.26

- Einlagerungen desselben Lebensmittels werden bei passenden Chargendaten mit der aeltesten Bestandsposition zusammengefuehrt. Die neue Menge wird in deren Einheit umgerechnet, zum Beispiel 1000 g + 1 kg = 2000 g.
- Einkaufsliste und Kassenzettel verwenden dieselbe Zusammenfuehrung. Unterschiedliche Einlagerungsdaten, Haltbarkeiten, Lagerorte oder Preise werden als eigene Chargen verwaltet.
- Zubereitete Gerichte und Rueckbuchungen im Kalorientracker nutzen passende vorhandene Bestaende. Entnahmen pruefen den Gesamtbestand je Lebensmittel ueber mehrere Positionen und Einheiten hinweg; die Bestandsaufnahme korrigiert weiterhin die absolute Menge der gewaehlten Position.

## 3.1.25

- Der Dialog **Bestand hinzufuegen** zeigt Naehrwerte und Umrechnungen bereits beim Oeffnen schreibgeschuetzt an. Die Einheitenauswahl wird nach der Lebensmittelauswahl freigeschaltet.

## 3.1.24

- Beim Einlagern stammen die Naehrwerte und Umrechnungen aus dem ausgewaehlten Lebensmittel. Die Einlagerungsmaske zeigt sie schreibgeschuetzt an.
- Einlagerungen verwenden die am Lebensmittel hinterlegte Mengeneinheit, seine Umrechnungseinheit oder seine zusaetzlichen Umrechnungen. Die API prueft die Auswahl ebenfalls.

## 3.1.23

- Einheiten-Auswahllisten verwenden die angelegten Mengeneinheiten. Unkonfigurierte Einheiten wie oz werden nicht zusaetzlich eingeblendet.
- Bereits gespeicherte Werte ausserhalb der aktuellen Stammdaten bleiben beim Bearbeiten als bisherige Einheit erkennbar.

## 3.1.22

- EAN-Suche auf kompatible Open-Food-Facts-Endpunkte mit begrenzter Feldauswahl umgestellt. Voruebergehende Abruffehler koennen ueber den zweiten Endpunkt aufgefangen werden.
- Mengeneinheiten speichern optionale Standardumrechnungen, zum Beispiel 1 kg = 1000 g. Beim Auswaehlen einer Einheit wird die Vorgabe ins Lebensmittel- oder Bestandsformular uebernommen.
- Neue Lebensmittel aus Einkaufsliste und Kassenzettel verwenden die hinterlegte Standardumrechnung. Lebensmittelspezifische Mengenangaben und aeltere Sicherungen werden weiterhin unterstuetzt.

## 3.1.21

- Das Health-Dashboard verwendet einen separaten HA-API-Token ueber HTTPS mit Zertifikatspruefung. Adresse und Token werden optional in der Add-on-Konfiguration gesetzt.
- EAN-Abrufe sind auf den Open-Food-Facts-Host und eine begrenzte Antwortgroesse beschraenkt. Die Suche haelt beim Netzabruf keine globale Datenbanksperre. Speichern ueber die Barcode-API verwendet POST.
- Rezeptbilder werden als lokale Dateien hinzugefuegt. Gespeicherte externe URLs werden nicht mehr geladen.
- Die Add-on-Oberflaeche setzt eine Content Security Policy. Extern geladene API-Dokumentation und die Ausgabe der Datenbank-URL im Startprotokoll wurden entfernt.
- Datenbank und Grocy-Serverimport verwenden lokale Pfade. SQLite-Sicherungsdateien erhalten unter Linux eingeschraenkte Zugriffsrechte.

## 3.1.20

- Unvollstaendigen Release repariert: Abhaengigkeiten fuer Trainingsplan-Reihenfolgen und Profilauswahl vollstaendig aufgenommen.
- Trainingsserien unterstuetzen mehrere Plaene in fester Reihenfolge, einschliesslich Speicherung, Historie und Sicherungen.
- Profilauswahl nach Datenbankimport auf vorhandene Profile abgestimmt; Profile und Lebensmittel vollstaendig ueber alle Ergebnisseiten geladen.
- Datenbank in den Einstellungen mit zwei Sicherheitsabfragen loeschen (nur Administratoren).
- Versionsangaben in Add-on, Oberflaeche, API und Docker-Build auf 3.1.20 vereinheitlicht.

## 3.1.19

- Dynamische Trainingsserien: Trainingstage und Pausentage frei als Rhythmus festlegen, etwa 2 Tage Training und 1 Tag Pause, mit Vorschau und optionalem Serienende.
- Trainingsplaene direkt mit Kalenderterminen verknuepfen. Kalender und Trainingsseite oeffnen die passende Einheit samt Uebungen; gespeicherte Saetze markieren genau diesen Termin als absolviert.
- Skip fuegt einen zusaetzlichen Pausentag ein und verschiebt das anstehende Training samt Folgeeinheiten um einen Tag. Wiederholtes Skippen und Ruecknahme der letzten Pause werden unterstuetzt.
- Bereits protokollierte Trainings bleiben vor Verschiebungen geschuetzt. Pausentage und Trainingsverknuepfungen sind in Datenbanksicherungen enthalten; bestehende Installationen werden automatisch erweitert und alte Sicherungen bleiben kompatibel.
- Tests pruefen Rhythmus, Zeitumstellung, mehrfache Pausen, Ruecknahme, Trainingshistorie, Profilzuordnung und Import/Export.

## 3.1.18

- Rezeptimport und -export vom allgemeinen Datenbanktransfer getrennt. Gerichte besitzt einen eigenen Importdialog fuer Rezeptdateien und einzelne Rezepte aus Sicherungen; der allgemeine Dialog bleibt fuer das Ersetzen von Datenbereichen oder der gesamten Datenbank.
- Der Rezeptexport befindet sich dezent im Drei-Punkte-Menue neben dem Rezeptnamen.
- Neue Aktion Duplizieren: Erstellt eine eindeutig benannte aktive Kopie samt Zutaten, Anleitung, Beschreibung, Bild, Tags, Portionen und Zeiten und oeffnet sie sofort zum Bearbeiten.
- Kopien besitzen eigene Zutatenzeilen und ein eigenes Produkt fuer zubereitete Portionen. Bestehende Zutaten-Lebensmittel werden geteilt; Originalrezept, Mahlzeiten und Bestand bleiben unveraendert. Die Duplizierung erfolgt in einer Transaktion und ist auch fuer normale Nutzer verfuegbar.
- Regressionstests pruefen unabhaengige Varianten, wiederholte Kopien, Fehler und Ruecknahme, Berechtigungen sowie die getrennten Importdialoge und das Aktionsmenue auf Desktop und Handy.

## 3.1.17

- Einzelne Rezepte unter Gerichte mit Zutaten, Naehrwerten, EANs, Einheiten, Umrechnungen und Bild exportieren. Aus Rezeptdateien oder vollstaendigen Sicherungen koennen einzelne Rezepte hinzugefuegt werden, ohne bestehende Rezepte oder die Datenbank zu ersetzen.
- Neue Importvorschau mit drei Modi: einzelne Rezepte hinzufuegen, ausgewaehlte Datenbereiche ersetzen oder die gesamte Datenbank wiederherstellen. Gewicht, Training, Kalender/ToDos, Rezepte, Lebensmittel/Stammdaten, Vorrat, Mahlzeiten und Einkaufsliste sind separat waehlbar.
- Teilimporte lassen Profile und HA-Zuordnungen lokal und ordnen persoenliche Daten anhand exakter Profilnamen zu. Fremde IDs werden neu zugeordnet; fehlende Haushaltsstammdaten werden ergaenzt. Mehrdeutige Zuordnungen, EAN-Konflikte und beschaedigte Verknuepfungen fuehren zum Abbruch ohne Datenverlust.
- Automatische Sicherung und atomare Uebernahme gelten fuer alle Importmodi. Rezeptdateien koennen keine komplette Datenbank ersetzen. Buchungsnachweise und Kalendergruppen behalten beim gemeinsamen Import ihre Verknuepfungen.
- Regressionstests pruefen Teilimporte, Rezeptdateien, Profilzuordnung, Buchungsnachweise, unveraenderte andere Bereiche und Administratorrechte. Browser-Tests decken echte Datei-Uploads auf Desktop und Handy ab.

## 3.1.16

- Neue Seite "Test Health dashboard" fuer Administratoren: Ruft beim Oeffnen und auf Knopfdruck Schritte, Puls/Ruhepuls und Schlafdauer der HA-Companion-App ab.
- Automatische Suche nach Health-Connect-Sensoren; umbenannte Sensoren oder einzelne Handys koennen ueber ihre Sensor-ID ausgewaehlt werden. Quelle, Einheit und letzte HA-Aktualisierung bleiben sichtbar. Mehrere Quellen werden getrennt angezeigt.
- Nicht verfuegbare, unbekannte oder ungueltige Werte werden nicht als 0 angezeigt. Verbindungsprobleme und noch nicht aktivierte Sensoren erhalten konkrete Hinweise. Lokale Entwicklung zeigt den fehlenden HA-Anschluss an.
- Lesender Test ohne dauerhafte Speicherung oder Profilzuordnung. Zugriff ist serverseitig auf Administratoren begrenzt; die Seite ist fuer normale Nutzer ausgeblendet.
- Das Add-on nutzt jetzt die HA-Core-API ueber den internen Supervisor-Zugang. Der Zugangsschluessel bleibt im Backend; das einzige implementierte Ziel ist die lesende Sensorabfrage. Ingress bleibt erforderlich, ohne neuen oeffentlichen Port.
- Tests pruefen Zugriffsrechte, gefilterte Antworten, Netzwerkfehler, die HA-Routen sowie die Handy- und Desktopdarstellung.

## 3.1.15

- Lebensmittel-Stammdaten enthalten Ballaststoffe und Zucker in g je 100 g sowie optional Koffein in mg je 100 g. Dezimalwerte werden gespeichert; bei Koffein bleiben ein leeres Feld und eine eingetragene 0 unterscheidbar.
- Die EAN-Anlage uebernimmt verfuegbare Werte aus Open Food Facts und rechnet Koffein in Milligramm um. Fehlende externe Angaben loeschen keine bereits gespeicherten neuen Naehrwerte.
- Bestehende Datenbanken werden automatisch erweitert. Die bisherige Bereinigung entfernt Ballaststoffe und Zucker aus den Lebensmittel-Stammdaten nicht mehr; gespeicherte Angaben bleiben auch nach einem Neustart erhalten.
- Export und Import sichern die neuen Felder. Aeltere Sicherungen bleiben kompatibel und erhalten Standardwerte fuer die fehlenden Spalten.
- Regressionstests pruefen Speicherung, Validierung, EAN-Uebernahme, Datenbankmigration und Sicherungen sowie das Bearbeiten auf Handy- und Desktopbreite.

## 3.1.14

- Neuer Button "Aus EAN erstellen" unter Stammdaten > Lebensmittel: EAN eintippen oder mit der Kamera scannen. Die Suche verwendet dieselbe Methode wie der Kalorientracker.
- Neue Lebensmittel werden mit Name, Marke, Kategorie, Portionsangaben und Naehrwerten direkt gespeichert und zur weiteren Bearbeitung geoeffnet. Bereits bekannte Codes oeffnen das vorhandene Produkt ohne Duplikat; es wird kein Bestand und keine Mahlzeit gebucht.
- Unbekannte Codes und Verbindungsfehler werden verstaendlich angezeigt. Die manuelle Anlage uebernimmt den eingegebenen EAN-Code. Verspaetete Antworten veraendern kein inzwischen geschlossenes oder neues Formular.
- Lebensmittel-Dialoge bleiben am Handy ueber der oberen App-Leiste sichtbar. Browser-Regressionstests pruefen EAN-Anlage, Bearbeitung und Fehlerfaelle auf Handy- und Desktopbreite.

## 3.1.13

- Produkte unterstuetzen mehrere optionale EAN-Codes. Codes lassen sich einzeln hinzufuegen, scannen und entfernen; vorhandene Einzelcodes bleiben erhalten.
- Alle EANs verweisen auf dasselbe Produkt. Tracker, Rezepte, Einkaufsliste und Bestand verwenden weiterhin dieselben Naehrwerte, Mengen und Produktverknuepfungen. Die Suche beruecksichtigt auch zusaetzliche Codes.
- Fremde oder mehrdeutige EAN-Zuordnungen werden abgewiesen. Beim Bearbeiten fuegt ein Scan nur den Code hinzu und ueberschreibt keine Produktdaten.
- Datenbanksicherungen enthalten alle EANs; aeltere Sicherungen bleiben importierbar. Grocy uebernimmt mehrere Codes je Produkt und meldet ungueltige oder bereits belegte Codes.

## 3.1.12

- In der Stammdatenverwaltung wird beim Wechsel der Produktgruppe die Standardhaltbarkeit der neuen Gruppe sofort ins Lebensmittel-Formular uebernommen, auch wenn zuvor bereits eine Haltbarkeit eingetragen war.
- Null Tage werden korrekt uebernommen. Bei Gruppen ohne Standardhaltbarkeit oder Auswahl von "Keine" wird das Feld geleert; eine anschliessende manuelle Eingabe bleibt moeglich.

## 3.1.11

- Home-Assistant-Start repariert: Die Sitzungs-API wird vor der allgemeinen Frontend-Route registriert. Anfragen an /session erhalten JSON statt der HTML-Startseite; der Fehler "Unexpected token '<'" beim Oeffnen entfaellt.
- API-Anfragen kennzeichnen JSON als erwartete Antwort. Unbekannte API-Pfade liefern einen JSON-Fehler; unerwartete HTML-Antworten werden im Frontend verstaendlich erklaert. Die Startseite wird nicht zwischengespeichert.
- Bei fehlender Profilzuordnung wird der von Home Assistant uebermittelte Anmeldename angezeigt. admin_username erwartet diesen Anmeldenamen, nicht den gegebenenfalls abweichenden Anzeigenamen unten links.
- Neuer Integrationstest startet die vollstaendige Add-on-App mit Frontend und prueft Sitzungs-API, statische Dateien, API-Fehler und Ingress-Zugriffsrechte. Tests fuer JSON-/HTML-Antworten ergaenzt.
- Versionsangaben einschliesslich des Docker-Build-Standardwerts auf 3.1.11 angeglichen.

## 3.1.10

- Dezimalmengen bleiben bei Eingabe, Anzeige und Buchung erhalten. Kleine Mengen wie 5 g aus einem kg werden nicht mehr auf null oder auf benachbarte Brueche gerundet.
- Kalorientracker speichert Mahlzeit und Bestandsabzug gemeinsam in einer Transaktion. Wiederholte Anfragen derselben Buchung ziehen keine weiteren Mengen ab.
- Neue Mahlzeitenbuchungen speichern die tatsaechlich verwendeten Chargen. Mengen- und Lebensmittelkorrekturen buchen diese zurueck und die neue Auswahl gemeinsam ab; Loeschen stellt die urspruenglichen Mengen wieder her. Fehlgeschlagene Korrekturen lassen die vorherige Buchung bestehen.
- Mealprep-Aenderungen setzen den Buchungsstatus nicht mehr zurueck. Alte Buchungen ohne Chargennachweis werden nicht automatisch korrigiert, um keine Bestaende zu erfinden.
- Rezeptzutaten desselben Lebensmittels werden unabhaengig von ihrer Einheit zusammen geprueft. Unvollstaendige Zubereitungen werden abgewiesen.
- Einkaufsliste und Zubereitungen erzeugen eigene Bestandschargen. Unterschiedliche Einheiten werden nicht mehr addiert; Kauf- und Ablaufdaten vorhandener Ware bleiben erhalten.
- Veraltete Bestandsformulare werden mit einer Aufforderung zum Neuladen abgewiesen, statt zwischenzeitliche Buchungen anderer Nutzer zu ueberschreiben.
- Kassenzettel erhalten eine dauerhafte Buchungskennung; derselbe Beleg kann nicht nochmals eingelagert werden.
- Sicherungen enthalten auch Buchungsnachweise und Belegkennungen. Aeltere Sicherungen bleiben mit einem entsprechenden Hinweis importierbar. Regressionstests decken Buchungen, Korrekturen, Nutzerrechte und Wiederherstellungen ab.

## 3.1.9

- HA-Ingress prueft die echte Supervisor-Verbindung und eine vorhandene HA-Benutzer-ID. Direkter Netzwerkzugriff und beliebige Proxy-Header werden nicht mehr akzeptiert.
- Neue Add-on-Option `admin_username`: Administrator anhand des exakten HA-Anmeldenamens bestimmen; bestehende Profile in den Einstellungen per HA-Benutzer-ID zuordnen. Ohne Konfiguration oder Zuordnung werden keine Administratorrechte bzw. fremden Profildaten vergeben.
- Mahlzeiten, Mealprep, Gewicht, Training und ToDos sind serverseitig pro Profil geschuetzt. Haushaltsdaten und Kalender bleiben gemeinsam. Datenbank- und Grocy-Import/Export sowie Profilverwaltung sind dem Administrator vorbehalten.
- NokoTracker-Passwortfelder entfallen; alte Klartextwerte werden entfernt. Browserentwuerfe sind nach HA-Nutzer und Profil getrennt; Nutzerwechsel setzt offene persoenliche Formulare zurueck.
- Datenbankimporte uebernehmen ausschliesslich Datensaetze in ein neu erzeugtes Schema, lehnen Trigger/Views ab und tauschen die Datenbank unter Zugriffssperre atomar aus. HA-Zuordnungen werden nicht aus fremden Sicherungen uebernommen.
- Begrenzte Datenbank-, CSV-, ZIP- und PDF-Importe; PDF-Verarbeitung mit Zeit- und Speichergrenzen in einem separaten Prozess.
- Python-Abhaengigkeiten auf gepruefte Versionen aktualisiert; Regressionstests fuer Zugriffsrechte, Profiltrennung, Passwortentfernung und sichere Importe ergaenzt.

## 3.1.8

- Datenbankimporte pruefen alle benoetigten Tabellen, Spalten und Datenverknuepfungen, bevor die aktuelle Datenbank ersetzt wird. Unvollstaendige oder inkompatible Sicherungen werden abgewiesen.
- Grocy-Bestandsimporte erkennen vorhandene Positionen anhand von Lebensmittel, Lagerort, Einheit und Ablaufdatum wieder; erneutes Importieren am Folgetag erzeugt keine zusaetzlichen Positionen.
- Auch vergangene Grocy-Ablaufdaten bleiben erhalten. Fehlt ein passendes Einlagerungsdatum, wird das Ablaufdatum als Ersatz verwendet und ein Hinweis ausgegeben.
- Fehlende, leere oder nicht vollstaendig zuordenbare Grocy-Zutatenlisten lassen bestehende Rezeptzutaten unveraendert.
- Kassenzettelimporte verwenden vorrangig die Haltbarkeit des Lebensmittels, einschliesslich null Tagen, und erst danach den Gruppenstandard.
- Regressionstests pruefen alle Importkorrekturen sowie vollstaendige Datenbanksicherungen und deren Wiederherstellung.

## 3.1.7

- Kalender-Wiederholungen zeigen klare Abstaende mit Einheit, die betroffenen Wochentage und eine sofort aktualisierte Terminvorschau.
- Mehrwoechige Serien erklaeren Startwoche und Pausen; das optionale Serienende schliesst den gewaehlten Tag ein.
- Ungueltige Abstaende und Zeitraeume ohne passenden Termin werden im Formular erklaert. Beim Abschalten einer Serie werden alte Wiederholungswerte entfernt.
- Monatsserien verwenden in kurzen Monaten den letzten Tag und kehren danach zum urspruenglichen Datum zurueck; Jahresserien behandeln den 29. Februar entsprechend.
- Serien ohne Enddatum werden auch nach mehr als 4000 Tagen angezeigt. Automatische Tests sichern Berechnung und Bedienung auf Handy und Desktop ab.

## 3.1.6

- Lebensmittel mit zusaetzlichen Einheiten-Umrechnungen lassen sich wieder vollstaendig bearbeiten; Haltbarkeit und weitere Aenderungen werden gespeichert.
- Fehler beim Speichern bleiben direkt im Lebensmittel- und Bestandsformular sichtbar; Eingaben bleiben fuer einen erneuten Versuch erhalten.
- Beim Einlagern aus der Einkaufsliste hat die individuelle Haltbarkeit Vorrang vor dem Gruppenstandard, auch bei null Tagen.
- Regressionstests pruefen Lebensmittel- und Bestandsaenderungen einschliesslich Ablaufdatum, wiederholtem Speichern und Fehlerfaellen.

## 3.1.5

- Beim Anlegen eines Termins waehlt das Antippen vorhandener Termine nur das Datum, statt unbemerkt zur Serienbearbeitung zu wechseln.
- Ein einzelner Urlaubstag bleibt beim Aendern des Datums eintaegig; bestehende Serien werden nicht mit dem Urlaub ueberschrieben.
- Das Terminformular schliesst nach erfolgreichem Speichern und bleibt bei Fehlern mit den Eingaben offen.
- Browser-Regressionstests pruefen den kompletten Speichervorgang mit einer isolierten In-Memory-Datenbank.

## 3.1.4

- Kalendergruppen verdraengen nur tatsaechlich ueberlappende Zeiten; Restzeiten und Tage ausserhalb eines Urlaubs bleiben sichtbar.
- Verdraengung wird pro Wiederholung berechnet und beim Verschieben, Verkuerzen oder Loeschen eines Termins sofort neu ausgewertet.
- Neue Verdraengungen veraendern die gespeicherte Serie nicht mehr. Bereits durch aeltere Versionen geloeschte Zeiten werden nicht automatisch rekonstruiert.

## 3.1.3

- Mobile Kalorientracker-Aktionen beim Eintragen und Bearbeiten nutzen kompakte Dreier-Buttons in einer Reihe.

## 3.1.2

- Mobile Trainingshistorie zeigt Uebungen als Ueberschriften mit den Saetzen darunter und ohne sichtbare Gesamtanzahlen.

## 3.1.1

- Mobile Kalorientracker-Aktionen beim Eintragen und Bearbeiten bleiben in einer kompakten Dreierreihe.

## 3.1.0

- Termin-Erstellen-Panel nutzt oben rechts ein X zum Schliessen.
- Mobile Rezeptkarten stellen Portions-/Naehrwert-Metadaten, Aktionen und ausgeklappte Naehrwerte kompakter dar.
- Mobile Bestandsuebersicht zeigt Produktnamen horizontal scrollbar und Statuszahlen in einer Reihe.

## 3.0.0

- Mobile Kalenderansicht nutzt mehr Breite, zeigt Woche/Tag ohne interne Zeitraster-Scrollbar und unterstuetzt Wischen zum Zeitraumwechsel.
- Mobile Rezeptkarten zeigen Bearbeiten, Zubereiten und Naehrwerte in einer Reihe.

## 2.1.17

- Mobile Home-Assistant-Ingress-Ansicht setzt Fokus und Pointer-Zustand nach Sidebar-/Viewport-Wechseln automatisch zurueck.

## 2.1.16

- Bestandsuebersicht zeigt mobil eine kompakte Liste mit Aktionen, Produkt und Menge.

## 2.1.15

- Kalender unterscheidet mobil zwischen Scrollen und Mehrtages-Auswahl per Halten.

## 2.1.14

- Kalorientracker nutzt mobil eine kompaktere Darstellung mit vier nebeneinanderliegenden Restwerten.
- Such-, Gerichte- und QuickAdd-Bereiche beim Eintragen sind mobil kleiner skaliert.

## 2.1.13

- Der Button zum Speichern einer Trainingseinheit bleibt unten im Erfassungsbereich sichtbar.

## 2.1.12

- Das Gewicht in Trainingseinheiten wird intern als Zahl statt als String gefuehrt.

## 2.1.11

- Alte Trainingswerte werden ohne den Zusatz "alt" angezeigt.

## 2.1.10

- Gewicht in Trainingseinheiten wird als Dezimalzahlfeld erfasst und als Float an die API uebergeben.

## 2.1.9

- Kalendertermine koennen in der Monatsansicht per Ziehen ueber mehrere Tage als ganztägige Mehrtagestermine angelegt werden.
- Mehrtagestermine werden an allen betroffenen Tagen angezeigt.

## 2.1.8

- Kalorientracker zeigt Slot-Naehrwerte und Eintragszaehler nur noch bei Slots mit eingetragenen Mahlzeiten.

## 2.1.7

- Trainingseinheit-Erfassung zeigt pro Plan, Uebung und Satz den letzten gespeicherten kg-/Wdh.-Wert als hellen Altwert im Eingabefeld.

## 2.1.6

- Kalorientracker-Rasterfelder sind nicht mehr per Maus auswählbar.
- Plus-Buttons und Drag-and-drop zum Verschieben von Mahlzeiten bleiben erhalten.

## 2.1.5

- Uebungs-Ergebnisse-Panel aus dem Trainingslog entfernt.
- Trainingslog nutzt ohne das entfernte Panel die verfuegbare Breite.

## 2.1.4

- Aktiver Rahmen im Kalorientracker-Zeitslot entfernt, damit eingetragene Mahlzeiten nicht mehr wie in einem extra Fenster liegen.

## 2.1.3

- Kalender-Wiederholung fuer Unter der Woche (Mo-Fr) und Am Wochenende (Sa & So) ergaenzt.
- Wiederholungen fuer diese Modi werden tageweise innerhalb passender Wochen erzeugt.

## 2.1.2

- Kalorientracker-Slots zeigen Nährwerte als gleichmaessige Makro-Felder statt als gedrueckte Textzeile.
- Essenskarten im Slot sind kompakter skaliert.

## 2.1.1

- Trainingseinheit-Erfassung auf dem Handy kompakter skaliert.
- Satzzeilen zeigen kg, Wiederholungen, Notiz-Button und Loeschen nebeneinander.
- Satznotizen werden erst nach Klick auf den Notiz-Button eingeblendet.

## 2.1.0

- Kalorientracker gruppiert Mahlzeiten pro Stunden-Slot unterhalb des Plus-Buttons.
- Jeder Stunden-Slot zeigt eine kompakte Summe fuer Kalorien, Protein, Fett und Kohlenhydrate.
- Bestandsstatus fuer gebuchte/geplante Mahlzeiten sitzt jetzt in der Essenskarte und ueberlappt den Slot nicht mehr.

## 2.0.11

- Datenbankimport prueft und zaehlt alle aktuellen NokoTracker-Tabellen.
- Trainingsdaten werden beim Import explizit ausgewiesen und fehlende Trainingstabellen gemeldet.

## 2.0.10

- Trainingssession-Entwuerfe bleiben beim Tab-Wechsel auf dem Handy erhalten.

## 2.0.9

- Letzte Trainingseinheiten werden nach Uebung gruppiert und als kompakte Set-Karten angezeigt.

## 2.0.8

- Trainingsplan zeigt letzte Ergebnisse als Matrix mit einer Zeile pro Uebung.
- Pro Uebung werden bis zu fuenf kompakte Ergebnisse nebeneinander angezeigt.

## 2.0.7

- Mealprep-Buchung fuer geplante Gerichte repariert.

## 2.0.6

- Letzte Trainingseinheiten zeigen maximal fuenf neueste Einheiten mit allen Saetzen.
- Aeltere Trainingseinheiten sind im Training-Tab der Stammdaten sichtbar.

## 2.0.5

- Training-Planung in die Stammdaten verschoben.
- Obere Training-Kennzahlen aus dem Trainingslog entfernt.

## 2.0.4

- Trainingseinheiten zeigen standardmaessig drei Saetze pro Uebung.
- Satznummern werden beim Speichern pro Uebung gezaehlt.

## 2.0.3

- Uebungsnotiz in der Trainingseinheit direkt rechts neben dem Uebungsnamen angezeigt.

## 2.0.2

- Notizfelder aus Trainingsplan und Trainingseinheit entfernt.
- Satznotizen pro einzelnem Satz in der Trainingseinheit ergaenzt.

## 2.0.1

- Training-UI kompakter und klarer strukturiert.
- Planung, Uebungen, Einheitenerfassung und Ergebnisansicht visuell getrennt und leerzustandsfreundlicher gestaltet.

## 2.0.0

- Neues Training-Modul mit Sidebar-Kategorie zwischen Kalorientracker und Kalender.
- Trainingsplaene, Plan-Uebungen und Trainingseinheiten mit Datum, Gewicht und Wiederholungen ergaenzt.
- Uebungs-Auswertung mit Sortierung nach neuestem Ergebnis, bestem Gewicht, Wiederholungen und Volumen hinzugefuegt.

## 1.0.13.07

- ToDo Tasks werden nicht mehr im Kalender oder als Termine angezeigt.
- ToDos verwenden in der Oberflaeche nur noch eine Notiz ohne Titel- und Datumsfeld.

## 1.0.13.06

- Mobiler Kalorientracker zeigt die globale Sidebar-Leiste wieder an.
- Kalorientracker-Tools-Button nach rechts verschoben, damit er nicht mit dem Sidebar-Menue ueberlappt.

## 1.0.13.05

- ToDo Tracker als eigener Sidebar-Menuepunkt mit offenen Aufgaben und Verlauf erledigter Tasks ergaenzt.
- Dashboard zeigt offene ToDos mit direkter Verlinkung zum ToDo Tracker.

## 1.0.13.04

- Sidebar-Hauptnavigation neu sortiert: Dashboard, Kalorientracker, Kalender, Bestandsuebersicht, Einkaufsliste, Gerichte.

## 1.0.13.03

- Uhrzeit aus dem Gewichtstracking entfernt; Gewicht wird nur noch pro Datum erfasst.
- Mealprep- und Gewicht-Popups im Kalorientracker mittig im Bildschirm zentriert.

## 1.0.13.2

- Dashboard-Naehrwerte auf mobilen Geraeten als echtes 2x2-Raster komprimiert.
- Gewicht aus der Hauptnavigation entfernt und in das Kalorientracker-Tools-Menue verschoben.
- Mealprep-Planer mobil wieder horizontal scrollbar gemacht.

## 1.0.13.1

- Mobile Makroanzeige im Kalorientracker als kompaktes 2x2-Quadrat dargestellt.
- Kalender-Erstellen-Menue und Formular auf mobilen Geraeten als sichtbarer Bottom-Bereich fixiert.

## 1.0.13

- Mealprep-Planer aus dem Kalender in den Kalorientracker verschoben.
- Neuer Menuepunkt Gewicht mit Eintragen, Bearbeiten, Loeschen und Verlauf fuer Waagenwerte.

## 1.0.12.01

- Mobile Kalender-Erstellen-Auswahl bleibt sichtbar im Layout und rendert nicht mehr ausserhalb des Bildschirms.

## 1.0.12

- Stammdaten-Verwalten-Reiter startet eingeklappt.
- Haupt-Sidebar kann per Button unten links ein- und ausgeklappt werden.
- Eingeklappte Sidebar zeigt weiterhin alle Haupt-Icons als klickbare Navigation.

## 1.0.11

- Mobile Kalenderansichten fuer 9:16-Displays kompakter skaliert.
- Mini-Kalender auf mobilen Geraeten ausgeblendet.
- Kalendergruppen mobil als seitliche Schublade abrufbar.

## 1.0.10.1

- Dashboard zeigt wieder Naehrwerte, Termine und Einkaufsliste.
- Bestand, Gerichte, Lagerwarnungen und Aktivitaet bleiben ausgeblendet.

## 1.0.10

- Dashboard auf einen kompakten Naehrwerte-Kasten reduziert.
- Alte Dashboard-Bloecke fuer Bestand, Einkauf, Kalender, Gerichte, Lagerwarnungen und Aktivitaet entfernt.

## 1.0.8

- Kalorientracker-Timeline global kompakter skaliert, damit Desktop und Mobile mindestens 8 Stunden gleichzeitig anzeigen.
- Mealprep-Bestandsbuchung fuer Rezept-Eintraege bucht fertige Gerichte statt Rohzutaten.
- Nach dem Zubereiten koennen fertige Portionen automatisch als Abendessen auf die kommenden Tage geplant werden.

## 1.0.7

- Mobile Bottom-Navigation aus dem Kalorientracker entfernt.
- Tracking-Timeline auf mobilen Geraeten deutlich kompakter skaliert, damit mindestens 8 Stunden gleichzeitig sichtbar sind.

## 1.0.6

- Bestandsuebersicht auf mobilen Geraeten als Kartenliste statt abgeschnittener Desktop-Tabelle dargestellt.
- Mobile Warnkarten, Filter und Bestandsaktionen fuer kleine Displays neu ausgerichtet.

## 1.0.5

- Lebensmittel-Auswahl in der Einkaufsliste von einem Dropdown auf eine Suchleiste mit Treffer-Dropdown umgestellt.
- Auswahl per Klick oder Enter uebernimmt weiterhin automatisch die passende Einheit.

## 1.0.4

- Mobiler Kalorientracker im Food-Log-Stil mit dunklem Tageskopf, Wochenleiste, kompakter Makrozeile und Timeline ueberarbeitet.
- Feste mobile Suchleiste und Bottom-Navigation fuer Dashboard, Food Log, Einkauf und Einstellungen ergaenzt.

## 1.0.3

- Mobile Navigation auf Hamburger-Menue mit seitlichem Drawer umgestellt.
- Stammdaten und Einstellungen bleiben im mobilen Menue direkt erreichbar.

## 1.0.2

- Version wird in den Einstellungen angezeigt.
- Add-on-Metadaten fuer den Betrieb ueber die einzige `main`-Branch aktualisiert.
- Update-Hinweise ergaenzt, damit neue Versionen ohne Neuinstallation installiert werden koennen.

## 1.0.1

- Dashboard mit kompakten Statuskarten fuer Bestand, Einkauf, Kalender, Rezepte und Aktivitaet.
- Mobile UI fuer Navigation, Karten, Tabellen, Formulare, Kalender, Rezepte und Dialoge verbessert.

## 1.0.0

- Datenbank-Import und -Export ueber die Einstellungen.
- Grocy-CSV-Import per Browser-Upload aus CSV-Dateien oder ZIP-Archiv.

## 0.1.1

- White-Screen-Fix fuer Home-Assistant-Ingress.
- Doppelte Ingress-Slashes werden im Backend normalisiert.

## 0.1.0

- Erstes Home-Assistant-Add-on mit kombiniertem Frontend und Backend.
