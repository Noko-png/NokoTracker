# NokoTracker

NokoTracker ist eine private Heim-ERP-App mit React/Vite-Frontend und FastAPI-Backend. Sie verwaltet unter anderem Vorrat, Lebensmittel, Produktgruppen, Rezepte, Mahlzeiten, Kalenderdaten und Einkaufsliste.

## Struktur

- `frontend/`: React, TypeScript und Vite
- `backend/`: FastAPI, SQLAlchemy, Pydantic und SQLite
- `noko_tracker/`: Home-Assistant-Add-on mit kombiniertem Frontend und Backend

## Backend starten

```powershell
cd backend
pip install -r requirements.txt
uvicorn app.main:app --reload --host 127.0.0.1 --no-proxy-headers
```

Die API ist danach unter `http://127.0.0.1:8000` erreichbar, das OpenAPI-Schema unter `http://127.0.0.1:8000/openapi.json`.

## Frontend starten

```powershell
cd frontend
npm install
npm run dev
```

Das Frontend laeuft standardmaessig unter `http://127.0.0.1:5173`.
Fuer einen anderen lokalen Frontend-Port muss `NOKO_LOCAL_FRONTEND_PORT` beim Backend-Start auf denselben Port gesetzt werden.

## Lokal alles starten

Unter Windows kannst du im Projektordner auch direkt starten:

```cmd
start-local.cmd
```

Das oeffnet zwei CMD-Fenster:

- Frontend: `http://127.0.0.1:5173`
- Backend/OpenAPI: `http://127.0.0.1:8000/openapi.json`

Dass `http://127.0.0.1:8000` nur JSON ausgibt, ist normal. Die Bedienoberflaeche laeuft lokal ueber den Frontend-Devserver auf Port `5173`.

## Konfiguration

Das Frontend nutzt standardmaessig `http://127.0.0.1:8000` als API-Basis. Fuer andere Umgebungen akzeptiert `VITE_API_BASE_URL` relative Pfade und HTTPS-Adressen. HTTP ist auf Loopback beschraenkt.

```powershell
$env:VITE_API_BASE_URL = "http://127.0.0.1:8000"
npm run dev
```

SQLite-Datenbanken und lokale Laufzeitdateien werden nicht versioniert.

## Home Assistant Add-on

Die `main`-Branch enthaelt das lokale Projekt und das installierbare Home-Assistant-Add-on in `noko_tracker/`. Fuege in Home Assistant immer nur die Repository-URL hinzu, nicht eine `/tree/...`-Branch-URL:

```text
https://github.com/Noko-png/NokoTracker
```

Das Add-on baut das Frontend im Docker-Image, startet das FastAPI-Backend auf Port `8000` und liefert die UI ueber Home-Assistant-Ingress aus. Die SQLite-Datenbank liegt persistent unter `/data/noko_tracker.db`.

### Updates

Neue Versionen laufen ausschliesslich ueber `main`. Wenn in GitHub eine neue Version gepusht wurde, in Home Assistant den Add-on-Store oeffnen und oben rechts **Nach Updates suchen** ausfuehren. Danach sollte beim Add-on der normale **Update**-Button erscheinen; das Repository muss nicht entfernt und neu hinzugefuegt werden.

Falls in Home Assistant noch eine alte URL mit `/tree/home-assistant-addon` oder `/tree/main` hinterlegt ist, diese einmal entfernen und nur die direkte Repository-URL `https://github.com/Noko-png/NokoTracker` hinzufuegen.

## EAN-Codes je Produkt

Mit **Stammdaten > Lebensmittel > Aus EAN erstellen** wird ein Produkt anhand eines eingegebenen oder gescannten EAN-Codes gesucht. Wie im Kalorientracker werden die verfuegbaren Produktdaten aus Open Food Facts uebernommen und direkt gespeichert. Bekannte Codes oeffnen das vorhandene Lebensmittel. Angaben anschliessend pruefen und bei Bedarf ergaenzen; Bestand oder Mahlzeiten entstehen dabei nicht. Bei unbekannten Codes ist die manuelle Anlage moeglich.

In den Produktstammdaten koennen unter **EAN-Codes (optional)** mehrere Codes hinzugefuegt oder entfernt werden. Beim Bearbeiten ordnet der Scanner weitere EANs dem Produkt zu. Anschliessend speichern. Alle Codes verwenden dieselben Naehrwerte, Einheiten und denselben Bestand; Tracker, Rezepte und Einkaufsliste bleiben mit demselben Produkt verbunden. Codes fuer Produkte mit unterschiedlichen Naehrwerten oder Mengeneinheiten sollten getrennten Produkten zugeordnet werden.

Bestehende Einzelcodes bleiben erhalten. Jeder Code darf nur einem Produkt gehoeren. Export und Import sichern die komplette EAN-Liste; auch alte Sicherungen mit einem Einzelcode und mehrere EANs aus Grocy werden unterstuetzt.

## Standardumrechnungen fuer Mengeneinheiten

Unter **Stammdaten > Mengeneinheiten** eine Einheit anlegen oder bearbeiten und die optionale Standardumrechnung eintragen, zum Beispiel **1 kg = 1000 g** oder **1 Beutel = 500 g**. Beim Auswaehlen dieser Einheit im Lebensmittelformular wird die Vorgabe als bearbeitbarer Vorschlag uebernommen. Auch neu angelegte Lebensmittel aus Einkaufsliste und Kassenzettel verwenden die Vorgabe.

Beim **Lebensmittel einlagern** werden die Naehrwerte und Umrechnungen des ausgewaehlten Lebensmittels angezeigt. Die Einheitenauswahl verwendet dessen Mengeneinheit, Umrechnungseinheit und zusaetzliche Umrechnungen. Weitere Einheiten oder geaenderte Naehrwerte unter **Stammdaten > Lebensmittel** hinterlegen.

Im Bestand wird die **Standardeinheit des Lebensmittels aus den Stammdaten** gespeichert. Beispiel: Bei **1 Dose = 400 g** werden **800 g als 2 Dosen** eingelagert. Teilmengen bleiben erhalten, zum Beispiel **100 g als 1/4 Dose**. Die hinterlegten Umrechnungen bleiben fuer Gerichte und Kalorientracker verfuegbar. Ohne eigene Standardeinheit wird die Umrechnungseinheit des Lebensmittels verwendet.

Einlagerungen mit passenden Chargendaten werden zur aeltesten kompatiblen Bestandsposition desselben Lebensmittels addiert. Dabei werden auch passende aeltere Positionen in die Standardeinheit umgerechnet. Bei Standardeinheit kg ergeben **1000 g + 1 kg immer 2 kg**, unabhaengig von der Eingabereihenfolge. Mengen, Mindestmengen je Position und Stueckpreise werden gemeinsam umgerechnet; der Gesamtwert bleibt erhalten. Einlagerungsdatum, Haltbarkeit, Lagerort und Preis bestimmen die Zuordnung zur Charge.

Das gilt auch fuer Einkaufsliste, Kassenzettel, zubereitete Gerichte und neu angelegte Rueckbuchungspositionen im Kalorientracker. Entnahmen fuer Gerichte und Kalorientracker beruecksichtigen alle Bestandspositionen des Lebensmittels mit Einheitenumrechnung. Die Bestandsaufnahme setzt die gezaehlte Menge der ausgewaehlten Position absolut und speichert sie ebenfalls in der Standardeinheit. Bestehende Chargen werden beim Hinzufuegen oder Bearbeiten umgestellt; Sicherungen und unberuehrte Altpositionen werden nicht pauschal umgeschrieben. Nicht eindeutig umrechenbare Einheiten werden abgelehnt.

Der **Mindestbestand** wird unter **Stammdaten > Lebensmittel** in der Mengeneinheit des Lebensmittels festgelegt. Die Pruefung addiert alle Chargen mit Einheitenumrechnung und gilt bereits ohne erste Einlagerung (Bestand 0). Die Bestandsuebersicht zeigt die Fehlmengen; die Einkaufsliste kann sie direkt uebernehmen. Ein Mindestbestand von 0 deaktiviert die Warnung. Archivierte Lebensmittel werden ausgenommen; bei genau erreichtem Mindestbestand gibt es keine Warnung.

**Einkaufsliste > Aus Lagerbestand** ergaenzt ausschliesslich die noch fehlende Menge bis zum Mindestbestand und rechnet bereits offene Einkaufspositionen desselben Lebensmittels an. Beispiel: Mindestbestand 2 kg, Lagerbestand 1 kg, Einkaufsliste 250 g → die vorhandene Einkaufsposition wird auf 1000 g erhoeht. Wiederholtes Klicken erzeugt keine zusaetzliche Menge. Bereits manuell geplante Mehrmengen bleiben erhalten.

Die API liefert unter `/inventory/low-stock` und `low_stock` in `/inventory/warnings` eine Zusammenfassung pro Lebensmittel mit `food_id`, `quantity`, `minimum_quantity`, `missing_quantity`, `unit` und optionaler `inventory_item_id`. Ohne Bestandsposition ist `inventory_item_id` null.

## Naehrwerte in den Lebensmittel-Stammdaten

Ballaststoffe und Zucker werden in Gramm je 100 g gespeichert, Koffein optional in Milligramm je 100 g. Ein leeres Koffeinfeld bedeutet "nicht angegeben"; eine eingetragene 0 bleibt als bekannter Nullwert erhalten. Beim Anlegen per EAN werden verfuegbare Angaben ebenfalls uebernommen.

Die neuen Werte sind in Datenbanksicherungen enthalten. Bestehende Installationen werden beim Start ergaenzt; aeltere Sicherungen bleiben importierbar und erhalten fuer Ballaststoffe/Zucker den Standardwert 0 sowie ein leeres Koffeinfeld.

## ICS-Kalenderimport und Export

Unter **Kalender > ICS importieren / exportieren** eine UTF-8-Datei mit der Endung `.ics` auswaehlen, die Zielgruppe und die Kalender-Zeitzone (standardmaessig Europe/Berlin) festlegen und **ICS importieren** anklicken. Die Verarbeitung basiert auf [iCalendar / RFC 5545](https://www.rfc-editor.org/rfc/rfc5545.html).

Unterstuetzt werden VEVENT-Termine mit Titel, Beschreibung und Ort, ganztagige und mehrtaegige Termine, UTC, lokale Zeiten und eingebettete Zeitzonen sowie Serien mit RRULE, RDATE, EXDATE und RECURRENCE-ID. Das exklusive ICS-Enddatum eines Ganztagstermins wird korrekt auf die enthaltenen Kalendertage abgebildet. Die gewaehlte Zeitzone gilt fuer die Anzeige und fuer Termine ohne eigene Zeitzone.

Die Originalregeln werden gespeichert und fuer den sichtbaren Zeitraum sowie den heutigen Tag berechnet. Derselbe UID-Wert im gleichen Profil wird bei erneutem Import aktualisiert und erzeugt keine Dublette. Unveraenderte Termine werden uebersprungen. Importierte Termine werden in der Quelldatei bearbeitet und erneut importiert; einzelne Vorkommen und ganze Serien lassen sich im Kalender loeschen. Erinnerungen werden nicht aktiviert; externe Adressen und Anhaenge werden nicht abgerufen.

Unter **Importierte ICS-Termine verwalten** koennen auch Serien ohne Vorkommen im aktuellen Zeitraum oder mit zu aufwendigen Wiederholungsregeln entfernt werden.

**Zeitraum als .ics exportieren** exportiert die Termine des angezeigten Zeitraums als Einzeltermine mit stabilen UIDs, einschliesslich der Vorkommen eigener und importierter Serien. Aufgaben werden nicht exportiert. Der Export ist eine Momentaufnahme des Zeitraums und enthaelt keine laufenden Serienregeln.

Grenzen: maximal 2 MB und 500 VEVENT-Komponenten je Import; maximal 2000 Vorkommen und 370 Tage je Berechnung. Die Verarbeitung laeuft zeitlich begrenzt in einem separaten Prozess. Zu grosse oder fehlerhafte Dateien werden ohne Teilimport abgelehnt. Bestehende Termine bleiben erhalten; aeltere Datenbanksicherungen bleiben importierbar.

## Dynamische Trainingsserien im Kalender

Unter **Kalender > Erstellen > Trainingsserie** einen Trainingsplan, Startdatum und Uhrzeit waehlen. Die Wiederholung **Trainingsrhythmus** erlaubt beispielsweise **2 Trainingstage, 1 Pausentag**. Die Serie laeuft unabhaengig von Wochentagen weiter; Vorschau und optionales Enddatum helfen bei der Planung.

Unter **Stammdaten verwalten > Übungen** legst du Übungen an. Unter **Stammdaten verwalten > Trainingspläne** ordnest du dieselbe Übung bei Bedarf mehreren Plänen zu. Die Übungsauswertung fasst ihre Ergebnisse aus allen Plänen zusammen.

Mit **Standardsätze** legst du pro Planübung fest, wie viele Satzzeilen beim Start einer Einheit erscheinen. Die Anzahl lässt sich auch bei bereits zugeordneten Übungen bearbeiten.

Mit **Tauschen** wählst du beim Loggen eine andere Übung aus den Stammdaten. Unter dem Log findest du die **Trainingsauswertung** für ganze Einheiten und die **Übungsauswertung** mit den Sätzen der tatsächlich ausgeführten Übung.

**Training** zeigt die naechsten offenen Termine und bietet ebenfalls **Trainingsserie planen**. Mit **Skip / 1 Tag Pause** wird vor dem ausgewaehlten Training ein zusaetzlicher Pausentag eingefuegt. Dieses Training und alle folgenden Termine derselben Serie verschieben sich um einen Tag. Fuer eine weitere Pause erneut skippen. Die zuletzt eingefuegte Pause kann mit **Rueckgaengig** zurueckgenommen werden. Andere Kalendertermine bleiben erhalten.

**Training starten** oeffnet den verknuepften Plan mit seinen Übungen und dem Termin als Datum. Nach dem Speichern der Saetze wird genau dieser Kalendertermin als **Absolviert** angezeigt. Eine Einheit kann nur einmal mit demselben Termin verknuepft werden. Bereits protokollierte Trainings werden durch Skip oder Ruecknahme nicht verschoben. Bei Bedarf die Verknuepfung im Trainingsformular loesen, um eine unabhaengige Einheit zu erfassen.

Titel und Notizen bestehender Serien bleiben bearbeitbar. Sobald eine Serie zusaetzliche Pausen oder protokollierte Trainings hat, benoetigt eine Aenderung des Rhythmus oder Startdatums eine neue Serie. Sicherungen enthalten Trainingsverknuepfungen und Pausentage; aeltere Sicherungen bleiben importierbar. Bei verknuepften Daten muessen **Training** und **Kalender/ToDos** beim Teilimport gemeinsam ausgewaehlt werden.

## Test Health dashboard

Administratoren koennen im Menüpunkt **Beta** direkt unter **Stammdaten verwalten** die Health-Connect-Sensoren der Home-Assistant-Companion-App im Test Health dashboard testweise abrufen. Ab 3.1.21 benoetigt die Funktion eine HTTPS-Adresse und einen separaten HA-API-Token. Die Einrichtung steht in der [Add-on-Dokumentation](noko_tracker/DOCS.md#test-health-dashboard).

Die Testansicht speichert keine Messwerte, ordnet sie keinem Profil zu und ist nur fuer Administratoren erreichbar. Der Abruf benoetigt die HA-Add-on-Installation; ein lokal gestarteter NokoTracker meldet den fehlenden HA-Anschluss. Hinweise zu den neuen HA-API-Rechten stehen in der [Add-on-Dokumentation](noko_tracker/DOCS.md).

## Import und Export

Administratoren koennen unter **Einstellungen > Import und Export** die Datenbank als SQLite-Datei herunterladen oder eine `.db`-, `.sqlite`- oder `.sqlite3`-Datei hochladen. Nach der Dateipruefung stehen zwei Importmodi zur Wahl:

- **Ausgewaehlte Datenbereiche ersetzen:** Gewicht, Training, Kalender/ToDos, Rezepte, Lebensmittel/Stammdaten, Vorrat/Belegnachweise, Mahlzeiten/Mealprep und Einkaufsliste einzeln ankreuzen. Beispielsweise ersetzt nur **Gewichtsdaten** saemtliche Gewichtseintraege; die anderen Bereiche bleiben erhalten. Ein ausgewaehlter leerer Bereich wird geleert.
- **Gesamte Datenbank ersetzen:** Vollstaendige Wiederherstellung wie bisher.

Teilimporte ordnen Profile ueber den exakten Profilnamen zu, niemals ueber zufaellig gleiche IDs. Fehlende Profile vorher anlegen; Einstellungen und HA-Zuordnungen bleiben lokal. Benoetigte Haushaltsdaten werden bei Bedarf ergaenzt. Vorhandene Lebensmittel werden anhand von Name und Marke, benoetigte Rezepte anhand eindeutiger Namen zugeordnet und dabei nicht ueberschrieben. Mehrdeutige Zuordnungen und EAN-Konflikte brechen den Import ab.

Kann ein Bereich wegen Verknuepfungen zu anderen Daten nicht allein ersetzt werden, bricht der Import ohne Aenderung ab; die verbundenen Bereiche muessen gemeinsam ausgewaehlt werden. Vorratsabbuchungen lassen sich nur zusammen mit dem Vorrat vollstaendig wiederherstellen. Beim Mahlzeitenimport ohne Vorrat bleiben Abbuchungen als Altbuchungen ohne automatische Rueckbuchung erhalten. Vor jedem Import wird die aktuelle Datenbank automatisch gesichert; die Uebernahme erfolgt erst nach erfolgreicher Pruefung.

Der Grocy-Import verwendet den konfigurierten lokalen Serverordner. In der lokalen Version ist das standardmaessig `imports` relativ zum Backend-Arbeitsverzeichnis und kann beim Start ueber `NOKO_GROCY_IMPORT_DIR` gesetzt werden. CSV-Dateien oder ZIP-Archive lassen sich auch direkt im Browser hochladen.

## Rezepte importieren, exportieren und duplizieren

Die Rezeptfunktionen sind ab 3.1.18 direkt unter **Gerichte** erreichbar und vom allgemeinen Datenbankimport getrennt. **Rezepte importieren** oeffnet einen eigenen Dialog: Eine Rezeptdatei oder vollstaendige Datenbanksicherung laden, gewuenschte Rezepte auswaehlen und hinzufuegen. Bestehende, auch gleichnamige Rezepte bleiben erhalten. Benoetigte Zutaten werden ergaenzt oder anhand von Name und Marke zugeordnet. Rezeptdateien koennen nicht im allgemeinen Datenbankdialog importiert werden.

Im **Drei-Punkte-Menue** neben jedem Rezept stehen **Duplizieren** und fuer Administratoren **Exportieren** zur Verfuegung. Der Export enthaelt das einzelne Rezept mit Zutaten, Einheiten, Umrechnungen, EANs, Naehrwerten und Bild; persoenliche Daten und Vorrat werden nicht exportiert.

**Duplizieren** legt sofort ein eigenes Rezept mit dem Zusatz **(Kopie)** an und oeffnet es im Bearbeitungsmodus. Name, Anleitung, Bild, Tags, Portionen, Zeiten und Zutatenmengen werden uebernommen. Die Zutaten verweisen weiterhin auf vorhandene Lebensmittel; Zutatenzeilen und das Lebensmittel fuer zubereitete Portionen gehoeren der Kopie. So kann die Kopie beispielsweise in **v2** umbenannt und angepasst werden, waehrend das Original erhalten bleibt. Auch beim Abbrechen der Bearbeitung bleibt die bereits angelegte Kopie bestehen.
