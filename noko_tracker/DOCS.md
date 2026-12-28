# NokoTracker Add-on

Dieses Add-on startet ein FastAPI-Backend auf Port `8000` und liefert das gebaute React-Frontend aus demselben Prozess aus.

## Konfiguration

| Option | Beschreibung |
| --- | --- |
| `log_level` | Log-Level fuer den Startprozess. |
| `admin_username` | Exakter Home-Assistant-Anmeldename des NokoTracker-Administrators, nicht der Anzeigename. Ohne Eintrag gibt es keinen Administrator. |
| `health_ha_url` | Optionale HTTPS-Basisadresse von Home Assistant, zum Beispiel `https://ha.example.org:8123`. Nur Host und gegebenenfalls Port angeben. |
| `health_ha_token` | Optionaler langlebiger Home-Assistant-Zugriffstoken fuer das Health-Dashboard. |
| `widget_profile_name` | Exakter Profilname aus NokoTracker unter **Einstellungen**. Ein leeres Feld schaltet den Widget-Versand ab. |
| `widget_ha_url` | Basisadresse der HA-Instanz ohne Add-on-Pfad. Standard ist `http://homeassistant:8123`. |
| `widget_ha_use_internal_host` | Bei HTTPS direkt in Home Assistant Core verbindet sich das Add-on mit `true` über `homeassistant:8123`. Die HTTPS-Domain aus `widget_ha_url` gilt weiterhin für die Zertifikatsprüfung. Standard ist `false`. |
| `widget_webhook_id` | Dieselbe geheime ID wie `nokotracker_widget_webhook_id` in der HA-`secrets.yaml`. |
| `widget_timezone` | Zeitzone für den Tageswechsel und Kalender, standardmäßig `Europe/Berlin`. |

## Einrichtung nach dem Update auf 3.1.9

1. In der Add-on-Konfiguration `admin_username` auf den eigenen HA-Anmeldenamen setzen, speichern und das Add-on neu starten.
2. NokoTracker ueber Home Assistant oeffnen. Der konfigurierte Administrator sieht weiterhin alle bestehenden Profile.
3. In NokoTracker unter Einstellungen das passende Profil bearbeiten und die HA-Benutzer-ID eintragen. Die eigene ID steht in den Einstellungen; noch nicht zugeordnete Nutzer sehen ihre ID auf der Startseite.
4. Fuer weitere HA-Nutzer deren ID im passenden bestehenden oder neu angelegten Profil hinterlegen. Eine HA-ID kann nur einem Profil zugeordnet werden. Ohne Zuordnung sehen normale Nutzer keine Daten.

Gewicht, Training, Mahlzeiten, Mealprep und ToDos sind persoenlich. Bestand, Lebensmittel, Rezepte, Einkaufsliste und Kalendertermine bleiben gemeinsam. Der konfigurierte Administrator verwaltet Profile, Datenbanksicherungen und Grocy-Importe. Kassenzettel koennen weiterhin fuer den gemeinsamen Bestand gebucht werden.

Das Add-on akzeptiert ausschliesslich Verbindungen des HA-Ingress-Supervisors. Browser-HTTPS endet an Home Assistant oder am vorgeschalteten Proxy. Der Supervisor leitet Anfragen intern ueber HTTP weiter. Die HA-Anmeldung ersetzt die bisherigen NokoTracker-Passwoerter. Vorhandene Passwortwerte werden beim Start entfernt. [Home Assistant Ingress](https://developers.home-assistant.io/docs/apps/presentation/#ingress)

## Startfehler und Administratorname ab 3.1.11

Version 3.1.11 behebt einen Fehler, bei dem die Sitzungsanfrage im Add-on versehentlich die HTML-Startseite statt JSON erhielt. Die Meldung "Unexpected token '<'" trat dadurch auch mit richtig eingestelltem Administratornamen auf. Das Add-on aktualisieren und anschliessend die NokoTracker-Oberflaeche erneut oeffnen.

Unter admin_username gehoert der exakte HA-Anmeldename. Der Name unten links in Home Assistant ist der Anzeigename und kann davon abweichen. Ab 3.1.11 zeigt NokoTracker bei fehlender Profilzuordnung den ueber Ingress erkannten Anmeldenamen an. Soll dieses Konto Administrator sein, diesen Wert in der Add-on-Konfiguration verwenden und das Add-on neu starten. Andere Nutzer werden weiterhin vom Administrator ihrem eigenen NokoTracker-Profil zugeordnet.

## Bestandsbuchungen ab 3.1.10

Beim Aktualisieren werden die neuen Buchungstabellen automatisch angelegt; vorhandene Bestaende bleiben erhalten. Mahlzeit und Bestandsabzug werden gemeinsam gespeichert. Wird eine neu gebuchte Mahlzeit korrigiert oder geloescht, werden die dokumentierten Abbuchungen entsprechend angepasst oder zurueckgenommen. Bei fehlendem Bestand bleibt die bisherige Buchung erhalten.

Einkaeufe und Zubereitungen erhalten jeweils eine eigene Charge. Dadurch bleiben Einheiten und Ablaufdaten vorhandener Ware erhalten. Ein bereits gebuchter Kassenzettel wird bei erneutem Einlesen oder Senden abgewiesen. Wurde ein Bestand zwischen Oeffnen und Speichern eines Formulars geaendert, muss der Eintrag neu geladen und erneut bearbeitet werden.

Alte Abbuchungen vor 3.1.10 besitzen keinen verlaesslichen Chargennachweis. Bereits markierte Altbuchungen lassen deshalb keine automatische Mengenkorrektur oder Rueckbuchung beim Loeschen zu; Notizen und Datum bleiben bearbeitbar. Bereits vorhandene Fehlbestaende muessen anhand des tatsaechlichen Vorrats manuell berichtigt werden. Aeltere Sicherungen sind weiterhin importierbar, enthalten aber keine Nachweise oder Belegkennungen aus der Zeit vor diesem Update.

## Mehrere EAN-Codes ab 3.1.13

Ab 3.1.14 legt **Stammdaten > Lebensmittel > Aus EAN erstellen** Lebensmittel direkt aus einem eingegebenen oder gescannten EAN-Code an. Die Suche verwendet wie der Kalorientracker Open Food Facts. Name, Marke, Kategorie, Portionsangaben und Naehrwerte werden gespeichert; bekannte Codes oeffnen das vorhandene Produkt. Angaben im anschliessenden Formular pruefen und ergaenzen. Es werden weder Bestand noch Mahlzeiten gebucht. Bei unbekannten Codes kann mit uebernommener EAN manuell weitergearbeitet werden.

In den Produktstammdaten unter **EAN-Codes (optional)** mit **EAN hinzufuegen** weitere Codes eintragen oder beim Bearbeiten einscannen und speichern. Einzelne Codes koennen entfernt werden. Jeder Code gehoert zu genau einem Produkt; doppelte Zuordnungen werden abgewiesen. Bestehende Einzelcodes werden weiterhin erkannt.

Alle EANs eines Produkts nutzen dieselben Naehrwerte, Einheiten und denselben Bestand in Tracker, Rezepten und Einkaufsliste. Varianten mit anderen Naehrwerten oder Mengeneinheiten als eigene Produkte anlegen. Datenbanksicherungen enthalten alle Codes, alte Sicherungen bleiben importierbar. Der Grocy-Import uebernimmt mehrere EANs pro Produkt und meldet Konflikte.

## Standardumrechnungen ab 3.1.22

Unter **Stammdaten > Mengeneinheiten** die Einheit bearbeiten und **Standardumrechnung** ausfuellen, zum Beispiel **1 kg = 1000 g**. Beim Auswaehlen der Einheit wird der Vorschlag ins Lebensmittelformular uebernommen und kann dort angepasst werden. Neue Lebensmittel aus Einkaufsliste und Kassenzettel nutzen die Vorgabe ebenfalls.

Ab 3.1.24 zeigt **Lebensmittel einlagern** die Naehrwerte und Umrechnungen schreibgeschuetzt an. Verfuegbar sind die am Lebensmittel gespeicherte Mengeneinheit, Umrechnungseinheit und zusaetzliche Umrechnungen. Aenderungen an diesen Stammdaten erfolgen unter **Stammdaten > Lebensmittel**.

## Test Health dashboard

1. In Home Assistant einen langlebigen Zugriffstoken fuer ein separates Konto ohne Administratorrechte erzeugen. In der Add-on-Konfiguration `health_ha_url` und `health_ha_token` eintragen, das Add-on neu starten und als NokoTracker-Administrator anmelden.
2. Auf dem Handy in Health Connect pruefen, ob Samsung Health Schritte, Herzfrequenz und Schlaf bereitstellt und Home Assistant diese lesen darf.
3. In der HA-App unter **Einstellungen > Companion App > Sensoren verwalten > Health Connect** die jeweiligen Sensoren aktivieren. Die Android-Datenfreigabe allein reicht nicht aus.
4. Samsung Health synchronisieren, die HA-App oeffnen und in NokoTracker den eigenen Menüpunkt **Beta** direkt unter **Stammdaten verwalten** aufrufen. Beim Oeffnen des Test Health dashboards startet die Abfrage. **Daten abrufen** wiederholt sie.

Die automatische Suche erkennt Sensor-IDs mit `health_connect_daily_steps`, `health_connect_heart_rate`, `health_connect_resting_heart_rate` und `health_connect_sleep_duration`, auch mit Geraetepraefix oder nummeriertem Suffix. Fuer umbenannte Sensoren im aufklappbaren Bereich die exakte `sensor.*`-ID aus Home Assistant angeben. Leere Felder verwenden die automatische Suche. Mehrere Handys werden getrennt angezeigt, Werte werden nicht addiert. Diese Testauswahl wird nicht gespeichert.

Die Seite zeigt die letzten HA-Sensorwerte, keinen Echtzeitstream und keine vollstaendige Historie. Die HA-Aktualisierungszeit ist nicht zwingend die Messzeit; ein nicht aktualisierter Tages-Schrittwert kann vom Vortag stammen. Fehlende Werte bleiben als fehlend erkennbar. Gesundheitswerte werden nur fuer die geoeffnete Ansicht gehalten, nicht in der NokoTracker-Datenbank oder dauerhaft im Browser gespeichert; Home Assistant kann sie weiterhin in seiner eigenen Historie und seinen Sicherungen speichern.

**Zugriff und Berechtigungen:** Die Seite und ihre API sind nur fuer Administratoren freigegeben, da automatisch gefundene Sensoren noch keinem NokoTracker-Profil zugeordnet sind. Normale Nutzer erhalten auch beim direkten API-Aufruf keinen Zugriff. Der User-Schalter wird auf dieser Seite ausgeblendet.

Ab 3.1.21 ruft NokoTracker die HA-REST-API direkt per HTTPS auf und prueft das TLS-Zertifikat. Die Adresse muss aus dem Add-on-Container erreichbar sein. Die Anwendung laedt den Token aus der lokalen Add-on-Konfiguration und verwendet ihn ausschliesslich fuer `GET /api/states` auf der konfigurierten Adresse. Sie leitet die Anfrage weder ueber Umgebungs-Proxys noch ueber Weiterleitungen um. Der Token erbt die Rechte seines HA-Kontos. Er kann in Sicherungen der Add-on-Konfiguration enthalten sein. [Home Assistant REST-API](https://contributors.home-assistant.io/core/internals/rest-api/)

Ohne HTTPS-Adresse und Token ist das Dashboard deaktiviert. Ein leerer Fund bei erfolgreicher Verbindung kann auf deaktivierte oder umbenannte Sensoren hindeuten.

## Android-Widget

1. In Home Assistant einen zufälligen Wert unter `nokotracker_widget_webhook_id` in der `secrets.yaml` speichern. Ist `sensor.nokotracker_widget` bereits eingerichtet, ergänze die fehlenden `*_goal`-Einträge unter `attributes:`. Für eine neue Einrichtung nimm diesen Eintrag in den `template:`-Block der HA-`configuration.yaml` auf. Lade anschließend die Template-Entitäten neu. [Webhook-Sensoren](https://www.home-assistant.io/integrations/template/#trigger-based-sensor-and-binary-sensor-storing-webhook-information)

```yaml
template:
  - triggers:
      - trigger: webhook
        webhook_id: !secret nokotracker_widget_webhook_id
        allowed_methods: [POST]
        local_only: true
    sensor:
      - name: NokoTracker Widget
        unique_id: nokotracker_widget
        default_entity_id: sensor.nokotracker_widget
        state: "{{ trigger.json.calories }}"
        unit_of_measurement: kcal
        attributes:
          calorie_goal: "{{ trigger.json.get('calorie_goal') }}"
          protein: "{{ trigger.json.protein }}"
          protein_goal: "{{ trigger.json.get('protein_goal') }}"
          carbs: "{{ trigger.json.carbs }}"
          carbs_goal: "{{ trigger.json.get('carbs_goal') }}"
          fat: "{{ trigger.json.fat }}"
          fat_goal: "{{ trigger.json.get('fat_goal') }}"
          next_event: "{{ trigger.json.next_event or 'Kein Termin' }}"
```

2. Unter **NokoTracker → Konfiguration** den Profilnamen in `widget_profile_name` und dieselbe geheime ID in `widget_webhook_id` eintragen. Die Adresse passend zur Installation wählen, speichern und das Add-on neu starten.

   - Lauscht Home Assistant Core intern auf HTTP, verwende `http://homeassistant:8123`. Das gilt auch, wenn ein Reverse Proxy den HTTPS-Zugriff von außen bereitstellt.
   - Lauscht Home Assistant Core selbst mit HTTPS auf Port 8123, verwende die HTTPS-Basisadresse, die zum Zertifikat passt, etwa `https://ha.example.org:8123`. Setze `widget_ha_use_internal_host: true`, um direkt über das interne Add-on-Netz zu verbinden. Die HTTPS-Zertifikatsprüfung bleibt aktiv.
   - Ist die HTTPS-Adresse aus dem Add-on bereits lokal erreichbar, kann `widget_ha_use_internal_host` auf `false` bleiben.

3. Öffne in der Android-Companion-App **Einstellungen → Companion App → Widgets verwalten** und ersetze die Vorlage des bestehenden Widgets. Für ein neues Widget wähle auf dem Startbildschirm **Widgets → Home Assistant → Vorlage (Template)**. Die Makroziele kommen ab NokoTracker 3.1.78 aus dem Profil. Die vier Ziele müssen auch in den oben gezeigten Sensorattributen stehen. Fehlt ein Ziel, zeigt die Vorlage unter dem leeren Balken „Ziel fehlt“ an. [Android-Template-Widget](https://companion.home-assistant.io/docs/integrations/android-widgets/#template)

Die Vorlage verwendet durchgehende Blockzeichen. Stelle `breite` auf die Zeichenanzahl ein, die bei deiner Widget- und Schriftgröße in eine Zeile passt. Sie bestimmt zugleich die Breite der Wertespalte. Das Standard-Template-Widget legt die vertikale Zentrierung im Layout der Companion-App fest. Die Jinja-Vorlage kann die automatische Balkenbreite und die obere Ausrichtung daher nicht steuern. Die Absatzangabe `text-align: start` richtet die Zeilen horizontal aus. [Companion-Widget-Layout](https://github.com/home-assistant/android/blob/main/app/src/main/res/layout/widget_template.xml)

```jinja
{%- set s = 'sensor.nokotracker_widget' -%}
{%- set breite = 36 -%}
{%- if has_value(s) -%}
<p style="text-align: start">
{%- for label, value, target, unit in [
  ('Kalorien', states(s), 'calorie_goal', 'kcal'),
  ('Protein', state_attr(s, 'protein'), 'protein_goal', 'g'),
  ('Fett', state_attr(s, 'fat'), 'fat_goal', 'g'),
  ('Kohlenhydrate', state_attr(s, 'carbs'), 'carbs_goal', 'g')
] -%}
  {%- set amount = value | float(0) -%}
  {%- set goal = state_attr(s, target) | float(0) -%}
  {%- set reading = amount | round | int | string -%}
  {%- if goal > 0 -%}
    {%- set reading = reading ~ ' / ' ~ (goal | round | int) -%}
  {%- endif -%}
  {%- set reading = reading ~ ' ' ~ unit -%}
  {%- set gap = [breite - (label | length) - (reading | length), 2] | max -%}
  <tt><b><font color="#B8C7FF">{{ label }}</font>{{ '\u00a0' * gap }}{{ reading | replace(' ', '\u00a0') }}</b></tt><br>
  {%- set progress = [[amount / goal, 0] | max, 1] | min if goal > 0 else 0 -%}
  {%- set filled = (progress * breite) | int -%}
  <tt><font color="#B8C7FF">{{ '█' * filled }}</font><font color="#556492">{{ '█' * (breite - filled) }}</font></tt><br>
  {%- if goal <= 0 -%}
    <small>Ziel fehlt</small><br>
  {%- endif -%}
{%- endfor -%}
<br><b>Nächster Termin</b><br>{{ (state_attr(s, 'next_event') or 'Kein Termin') | e }}</p>
{%- else -%}
NokoTracker wartet auf Daten.
{%- endif -%}
```

Das Add-on sendet die Werte beim Start und anschließend etwa alle 30 Sekunden per JSON-POST. Kalorien, Makros und deren Tagesziele stammen aus dem ausgewählten Profil. Der nächste Termin enthält Titel und Zeitpunkt aus dem gemeinsamen Kalender. Serien und ICS-Termine werden bis zu 370 Tage im Voraus durchsucht. Unter Kalendergruppen kannst du Termine von der Dashboard-Anzeige ausnehmen.

Bleibt der Zustand **Unbekannt**, prüfe die übereinstimmenden Webhook-IDs sowie die eingestellte HA-Adresse im Add-on. Für das Android-Widget genügt die bestehende Home-Assistant-Anmeldung. Die Werte sind als HA-Entität sichtbar und können in der HA-Historie gespeichert werden. Zum Abschalten `widget_profile_name` leeren und das Add-on neu starten.

## Persistenz

Die Datenbank liegt im Add-on-Datenverzeichnis:

```text
/data/noko_tracker.db
```

Unter **Einstellungen > Import und Export** koennen Administratoren SQLite-Dateien herunterladen und hochladen. Nach dem Hochladen zeigt eine Vorschau die enthaltenen Datenbereiche mit Anzahl der Datensaetze. Vor jedem Import wird ein Backup der bisherigen Datenbank im Datenverzeichnis erstellt.

Die Datenbank und Wiederherstellungskopien sind lesbare SQLite-Dateien mit eingeschraenkten Dateirechten unter Linux. Verschluesselung im Ruhezustand erfolgt ueber den Datentraeger des Hosts oder bei Sicherungen ueber den verschluesselten Speicher beziehungsweise die Backup-Verschluesselung von Home Assistant. Direkte SQLite-Downloads enthalten weiterhin personenbezogene Anwendungsdaten.

Seit 3.1.18 behandelt dieser Dialog ausschliesslich Datenbanksicherungen und bietet zwei Importmodi:

- **Ausgewaehlte Datenbereiche ersetzen:** Gewicht, Training, Kalender/ToDos, Rezepte, Lebensmittel/Stammdaten, Vorrat/Belegnachweise, Mahlzeiten/Mealprep und Einkaufsliste lassen sich einzeln auswaehlen. Nur angehakte Bereiche werden ersetzt; ein leerer angehakter Bereich wird geleert. Fuer einen reinen Gewichtsimport nur **Gewichtsdaten** ankreuzen.
- **Gesamte Datenbank ersetzen:** Vollstaendige Wiederherstellung wie bisher, einschliesslich Profilen.

**Gerichte > Rezepte importieren** oeffnet einen eigenen Dialog fuer Rezeptdateien und einzelne Rezepte aus vollstaendigen Sicherungen. Gewuenschte Rezepte ankreuzen und als neue Rezepte hinzufuegen; bestehende gleichnamige Rezepte bleiben erhalten. Fehlende Zutaten und deren Stammdaten werden ergaenzt, vorhandene Zutaten anhand von Name und Marke wiederverwendet. Vor der Uebernahme wird automatisch eine Sicherung erstellt. Import und Export bleiben Administratoren vorbehalten.

**Gerichte > Drei-Punkte-Menue > Exportieren** speichert ein einzelnes Rezept mit seinen Zutaten, Naehrwerten, EANs, Einheiten, Umrechnungen und Bild in einer eigenen `.db`-Datei. Die Datei enthaelt keine Profile, Gewichtseintraege, Mahlzeiten oder Vorratsdaten. Rezeptdateien werden ausschliesslich im separaten Rezeptdialog geladen; der allgemeine Datenbankdialog verweist auf diesen Bereich.

**Gerichte > Drei-Punkte-Menue > Duplizieren** legt eine aktive Kopie mit eigenem Namen an und oeffnet sofort deren Bearbeitungsansicht. Anleitung, Bild, Beschreibung, Tags, Portionen, Zeiten und Zutatenmengen werden uebernommen. Die Zutaten nutzen dieselben Lebensmittel, haben aber eigene Zutatenzeilen. Das Produkt fuer zubereitete Portionen wird ebenfalls neu angelegt. Aenderungen an der Kopie veraendern das Original nicht; Bestand und Mahlzeiten werden nicht kopiert. Wiederholtes Duplizieren erzeugt weitere eindeutige Kopien. Auch normale Nutzer koennen gemeinsame Rezepte fuer eigene Varianten duplizieren. Die Kopie ist bereits beim Oeffnen gespeichert und bleibt auch nach Abbrechen der Bearbeitung erhalten.

Bei Teilimporten bleiben Profile, Einstellungen und HA-Zuordnungen lokal. Persoenliche Eintraege werden ueber den exakten Profilnamen zugeordnet; fehlende Profile muessen vorher angelegt werden. Gleiche numerische IDs in zwei Datenbanken bedeuten keine Profilzuordnung. Benoetigte Lebensmittel, Rezepte, Produktgruppen und Einheiten werden bei Bedarf ergaenzt; vorhandene Haushaltsstammdaten werden dabei nicht ueberschrieben. Mehrdeutige Namen oder EAN-Konflikte brechen den Import ab.

Ein Teilimport darf keine bestehenden Verknuepfungen beschaedigen. Falls etwa Vorrat noch mit Mahlzeitenbuchungen oder Einkaufseintraegen verbunden ist, muessen diese Bereiche ebenfalls ausgewaehlt werden; andernfalls bleibt die Datenbank unveraendert. Buchungsnachweise werden beim gemeinsamen Import von Mahlzeiten und Vorrat samt neu zugeordneten Chargen und Momentaufnahmen uebernommen. Mahlzeiten ohne Vorrat werden mit einem Hinweis als Altbuchungen ohne automatische Bestandskorrektur importiert. Beim alleinigen Import der Einkaufsliste entfallen Verknuepfungen zu fremden Bestandschargen; Produktzuordnungen bleiben erhalten.

Sicherungen enthalten keine Passwoerter oder HA-Profilzuordnungen. Beim Wiederherstellen bleiben die lokalen Zuordnungen fuer identische Profilnamen erhalten. Auf einer neuen Installation muessen sie neu vergeben werden. Alte NokoTracker-Sicherungen bleiben importierbar. Unbekannte Tabellen werden mit Hinweis ausgelassen; Trigger, Views und virtuelle Tabellen werden abgewiesen. Die Anwendung erstellt das Datenbankschema selbst und uebernimmt nur die Daten. Wiederherstellungen sperren andere Datenbankzugriffe bis zum atomaren Austausch.

Importgrenzen: Datenbank 64 MB / 200000 Datensaetze; CSV/ZIP zusammen 32 MB Upload, 64 MB entpackt, 16 MB je CSV und maximal 64 Dateien. ZIP-Dateien mit mehr als 100-facher Kompression werden abgewiesen. Serverordner-Importe sind im Add-on auf `/data/imports` beschraenkt. PDF-Kassenzettel: 8 MB, maximal 30 Seiten, 12 Sekunden Verarbeitung in einem getrennten Prozess; unter Linux maximal 256 MB virtueller Arbeitsspeicher und 8 CPU-Sekunden.

Grocy-CSV-Dateien koennen direkt im Browser als einzelne CSV-Dateien oder ZIP-Archiv hochgeladen werden.

## Updates

Dieses Add-on wird nur ueber die `main`-Branch des Repositorys gepflegt:

```text
https://github.com/Noko-png/NokoTracker
```

Wenn eine neue Version veroeffentlicht wurde, in Home Assistant den Add-on-Store oeffnen und oben rechts **Nach Updates suchen** ausfuehren. Danach kann das Add-on normal ueber **Update** aktualisiert werden. Das Repository muss nicht entfernt und neu hinzugefuegt werden.

Falls Home Assistant noch eine alte Repository-URL mit `/tree/home-assistant-addon` oder `/tree/main` gespeichert hat, diese einmal entfernen und die direkte Repository-URL oben eintragen.

## Lokaler API-Healthcheck

```text
GET /health
```
