# Connected – Staging sicher vorbereiten

**Stand 02.01.2027.** Auf Staging sind 011, 012, 013, 017, 021, 014 und 020 installiert. Für aktuelle Freigabegrenzen siehe Phase 5.1 am Ende.
Nicht erneut ausführen. Die folgenden lokalen Prüfungen aus Phase 0 ändern keine Daten.
Vor Schreibtests müssen die Umgebung, ausschließlich fiktive Testdaten und ein Wiederherstellungsweg bestätigt sein.

## 1. Projektidentität

Am 23.12.2026 wurden die Projektnamen und IDs in den allgemeinen Supabase-Einstellungen verglichen.
Der ausgelieferte JavaScript-Build von [connected-neon.vercel.app](https://connected-neon.vercel.app)
enthielt den unten genannten Produktionshost. Die App wurde dabei nicht ausgeführt.

| Rolle | Supabase-Projekt | Endpunkt |
|---|---|---|
| Staging | ConnectED Staging | `https://zjwygmvzezjofoxaofhv.supabase.co` |
| Produktion | ConnectED Production Project | `https://ycyqdqmiawhzzrduxupe.supabase.co` |

Ältere Unterlagen bezeichnen das heutige Staging als früheres Live-Projekt. Die Namen der lokalen
Env-Dateien und die Supabase-Bezeichnung des Hauptbranches reichen zur Zuordnung nicht aus.

**Noch manuell gegenprüfen.** Die privaten Vercel-Metadaten waren nicht zugänglich.
Im Vercel-Projekt das aktuell aktive Production-Deployment und dessen Domain prüfen.
Unter Settings → Environment Variables für Production nur `VITE_SUPABASE_URL` mit dem Produktionsendpunkt
oben vergleichen. Bereits gebaute Deployments können ältere Werte enthalten. Bei einer Abweichung
anhalten und die Zuordnung erneut prüfen. Keine Keys anzeigen, kopieren oder in Prüfberichte aufnehmen.

### Vercel-Build vor dem ersten Push prüfen

Im Vercel-Projekt muss das Root Directory auf den Ordner mit `vercel.json` und `package.json` zeigen.
Das Feld [buildCommand](https://vercel.com/docs/project-configuration/vercel-json#buildcommand)
hat Vorrang vor dem Dashboard-Befehl. Es startet `npm run build:vercel`.
Die [Systemvariablen](https://vercel.com/docs/environment-variables/system-environment-variables)
müssen beim Build verfügbar sein („Automatically expose System Environment Variables“ prüfen).
`VERCEL=1` und `VERCEL_ENV` von Vercel bereitstellen lassen. Ein vorhandenes `VERCEL_TARGET_ENV`
muss mit `VERCEL_ENV` übereinstimmen. Andere oder fehlende Ziele brechen den Build ab.

| Variable / Verhalten | Production | Preview |
|---|---|---|
| `VERCEL_ENV` | `production` | `preview` |
| Vite-Modus | `public` | `staging` |
| `VITE_SUPABASE_URL` | `https://ycyqdqmiawhzzrduxupe.supabase.co` | `https://zjwygmvzezjofoxaofhv.supabase.co` |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Publishable Key von ConnectED Production Project | Publishable Key von ConnectED Staging |
| `VITE_ENABLE_SIGNUP` | bestehenden Wert `true` oder `false` beibehalten | zwingend `false` |

Die drei VITE-Werte getrennt je Umgebung prüfen, einschließlich branchspezifischer und geteilter
Variablen. Keine gemeinsamen Zugangsdaten über „All Environments“. Weder `DC_STAGING_ENV_FILE`
noch `VITE_DC_TARGET` im Deployment setzen. Die Builds nutzen keine lokalen Env-Dateien.
Beim Build wird zusätzlich der Fingerabdruck des bekannten Staging-Keys geprüft. Die Zugehörigkeit des Produktions-Keys separat bestätigen.
Beide Werte vertraulich mit den jeweiligen Supabase-Projekteinstellungen abgleichen.
Das Signup-Flag steuert das Formular. Die Auth-Einstellungen in Supabase bleiben unverändert.

Vor dem Push prüfen, dass der Feature-Branch eine Preview erzeugt. Nach dem Build im JavaScript
den Staging-Host und das STAGING-Kennzeichen prüfen und den Produktionshost ausschließen.
Eine Staging-Preview nie zu Production hochstufen. Production benötigt einen eigenen Build.

## 2. Staging lokal prüfen

1. Im Projektstamm die von Git ignorierte Datei `.env.staging.local` verwenden. Der Platzhalter muss
   lokal durch den Publishable Key des **Staging-Projekts** ersetzt werden.

   ```dotenv
   VITE_SUPABASE_URL=https://zjwygmvzezjofoxaofhv.supabase.co
   VITE_SUPABASE_PUBLISHABLE_KEY=<Publishable Key aus ConnectED Staging>
   VITE_ENABLE_SIGNUP=false
   ```

2. Nur diese drei Variablen verwenden. URL und Key sind Pflicht. Die Registrierung bleibt ohne
   `VITE_ENABLE_SIGNUP` aus. Bei Angabe sind nur `true` und `false` zulässig. Keine JWTs,
   Service-Role- oder Secret-Keys verwenden. Das geprüfte Projektformat ist `sb_publishable_`
   mit 31 nachfolgenden Zeichen aus Buchstaben, Ziffern, Bindestrich und Unterstrich.
3. `DC_STAGING_ENV_FILE` kann eine andere lokale Datei auswählen. Relative Pfade beginnen im Projektstamm.
   Die gewählte Datei ersetzt die Standarddatei vollständig. Identische Prüfungen gelten auch für Overrides.
   Fehlende oder doppelte Einträge, unbekannte Variablen und konkurrierende Supabase-, Signup- oder Zielwerte
   aus der Shell führen zum Abbruch. Es gibt keinen Rückgriff auf `.env.local`.
4. `npm run check:staging` prüft lokal das Ziel und das Format. Die Prüfung sendet keine Anfrage
   und bestätigt weder die Gültigkeit noch die Projektzugehörigkeit eines Keys.
   Unter Windows bei blockiertem PowerShell-Skript `npm.cmd run check:staging` verwenden.
5. Erst nach Freigabe mit einem getrennten Browserprofil ohne alte Sitzungen `npm run dev:staging`
   starten. Terminalziel und STAGING-Kennzeichen prüfen. Die zusätzliche Profilabfrage zur Diagnose
   entfällt. Der normale App-Betrieb kann weiterhin Sitzungen prüfen und Daten laden.

**Achtung:** `npm run dev` und `npm run build` verwenden die öffentliche Konfiguration.
Auch `npm run preview` kann einen früheren öffentlichen Build anzeigen. Preview mit `--mode staging` ist deshalb gesperrt.
Eine fehlende Staging-Datei niemals durch Produktionswerte ersetzen.

## 3. Schema von `zjwygmvzezjofoxaofhv`

### Ausgangslage vor 011 laut Read-only-Audit

PostgreSQL 17.11, sieben Tabellen in `public` mit RLS, 19 Funktionen. Die Migrationstabelle
`supabase_migrations.schema_migrations` fehlte. Die Zuordnung beschreibt beobachtete Objekte
und Rechte. Sie belegt weder die exakte Dateiversion noch die Ausführung einzelner SQL-Dateien.

| Migration | Beobachtung |
|---|---|
| 001 | Grundtabellen für Schulen, Profile, Events, Anmeldungen, Ideen und Unterstützungen vorhanden |
| 002 | Bei Anmeldungen ist nur die Spalte `status` aktualisierbar |
| 003 | Anonyme Schulabfrage auf `id`, `name`, `short_name` und `city` beschränkt |
| 004 | Ideen- und Unterstützungs-Policies mit Statusliste vorhanden |
| 005 | `admins` und `is_admin()` vorhanden |
| 006 | Admin-RPCs und Anmeldetrigger vorhanden |
| 007 | `admin_delete_idea(uuid)` vorhanden |
| 008 | `cancelled_at`, `archived_at` und Archivierungsfunktion vorhanden |
| 009 | Ein aktiver Archivierungsjob `dc_archive_finished_events` zur Minute 7 jeder Stunde |
| 010 | `admin_get_overview_stats()` vorhanden |

**001–010 nicht erneut einspielen.** Der ältere Prüfbericht im Runbook bezog sich auf einen
anderen dokumentierten Zustand. `supabase/tests/staging_verify.sql` erwartet unter anderem das Fehlen
von 008 und deckt spätere Module nicht ab. Es eignet sich hier nicht zur Gesamtfreigabe.

### Stand nach dem freigegebenen Staging-Lauf vom 30.12.2026

| Migration | Status und kumulative Katalogprüfungen |
|---|---|
| 011 Nachhilfe | Installiert, 11 von 11 bestanden |
| 012 Profilfreigaben | Installiert, 17 von 17 bestanden. Ersetzt die Schulprüfung aus 011 |
| 013 Projektmitglieder | Installiert, 26 von 26 bestanden |
| 017 Bestenlisten | Installiert, 35 von 35 bestanden |
| 014 Chat | Installiert nach 021, nur fiktiver Pilot |
| 020 Lesestatus | Installiert nach 014, private Live-Signale und Lesestände geprüft |
| 018 und 019 | **Ausgeschlossen.** Automatische Event-Löschung und Zeitplan dafür. 019 würde den Archivierungsjob ersetzen |

015 und 016 waren für die vier installierten Module keine Voraussetzung. Kein pauschales
`supabase db push`. Vor einer gesonderten Freigabe je Datei Schema, Objektkonflikte, Eigentümer,
Rechte, Constraints und Wiederherstellung prüfen. Bei Abweichungen anhalten.

Vor dem ersten Schreibzugriff waren der direkte Staging-Host mit TLS und Hostnamenprüfung,
PostgreSQL-Version, alle 57 Bestandsvergleiche und die Konfiguration mit der Sicherung
abgeglichen. Die Namensprüfung ergab keine Kollisionen. Die vier SQL-Dateien aus
`ee99092` wurden einzeln per psql mit Fehlerstopp und eigener Transaktion ausgeführt.
Der Katalog entsprach vor 011 und nach jedem Commit exakt dem erwarteten Stand.

Die Testtransaktion mit drei fiktiven Konten prüfte Speichern und Schließen von
Nachhilfeangeboten, private Profile, Schulmaskierung, Widerruf, Mitgliedsanfragen,
Freigabe und Statuswechsel von Projekten sowie 26 Ranglistenfälle. Der Rollback wurde
bestätigt. Es bleiben keine Testkonten für einen Browser-Login. Die Datei
`local_profile_privacy.sql` bleibt ausschließlich für lokale Kopien bestimmt.

Fünf JS-API-Module nutzten die Staging-RPCs über einen SQL-Adapter mit simulierten
Anmeldeinformationen für die Testrollen. Der Supabase-Client erhielt über PostgREST
für fünf anonyme Leseversuche jeweils wie erwartet HTTP 401 und SQLSTATE 42501.
570 Node-Tests und 17 Browser-Tests mit simulierten API-Antworten bestanden. Der lokale
Preview-Build enthielt nur das Staging-Ziel und deaktivierte Registrierung.

### Authentifizierter Preview-Test vom 30.12.2026

Vercel meldete für `056a1e5` auf `fix/staging-isolation` einen erfolgreichen Build.
[GitHub Actions](https://github.com/kerem-sirakaya/DeutschConnect/actions/runs/52785663292)
war auf Ubuntu und Windows erfolgreich.
Die [geschützte Preview](https://connected-bsiriy3go-kerem-sirakaya.vercel.app/)
enthielt im geprüften JavaScript den Staging-Host, den passenden Publishable Key und
das Staging-Kennzeichen. Der Produktionshost fehlte. Kein Registrierungslink beim Login.
Die Browserkontexte der Testkonten durften nur Preview und Staging aufrufen.

- Chrome bei 390 × 844 Pixeln, zwei getrennte Sitzungen mit echten Supabase-Logins.
  Mobile Navigation von Entdecken zur Nachhilfe und direkte Seitenaufrufe bestanden.
- Profil zunächst privat, nach Freigabe über die Personensuche auffindbar, Schule
  verborgen, nach Widerruf nicht mehr sichtbar. Geschlossene Nachhilfeangebote waren
  für das andere Konto nicht mehr abrufbar. Merken funktionierte.
- Beitrittsanfrage im Browser, Annahme über PostgREST und Teamzugriff nach Rücknahme
  der Veröffentlichung geprüft. Eventdetail im Browser, Anmeldung, Abmeldung und
  Schutz der Anmeldung vor dem zweiten Konto über PostgREST geprüft.
- Die Ranglistenfreigabe wurde in einem separaten Nachtest mit einem weiteren Testkonto
  ein- und ausgeschaltet. Auf die RPC-Antwort und Aktualisierung des Schalters warten.
  Beide Werte wurden per PostgREST und nach Neuladen bestätigt. Kein Spieltest.
- Die Auth-Admin-API legte ausschließlich temporäre Testkonten mit Profilmetadaten an.
  Das Testevent und alle drei Konten wurden entfernt. Die Abwesenheit des Events und
  der Profile wurde kontrolliert. Für die abhängigen Daten gelten die Löschkaskaden.
  Der Test verwendete zusätzlich direkte API-Aufrufe und deckt keine komplette
  Bedienung aller Formulare oder eine Produktionsfreigabe ab.

### Referenz für eine neue Testumgebung ohne 011 bis 017

Die folgenden Schritte sind keine erneute Freigabe für das bestehende Staging.

1. Im Dashboard die Projekt-ID `zjwygmvzezjofoxaofhv` prüfen. Vor Tests die Herkunft der
   bestehenden Daten durch den Projektverantwortlichen klären. Bei unklarer Herkunft den Bestand
   unverändert lassen und eine getrennte Umgebung mit fiktiven Daten verwenden.
2. Unter Database → Backups den letzten nutzbaren Wiederherstellungspunkt prüfen. Beim Audit
   bot der Free-Tarif keinen an. Ohne Datenexport ist eine Option, nach eigener Kostenfreigabe
   [verwaltete Backups](https://supabase.com/docs/guides/platform/backups) zu nutzen. Vor Änderungen
   einen abgeschlossenen Sicherungslauf und die Wiederherstellungsberechtigung bestätigen.
   Schreibzugriffe während des Sicherungs- und Migrationsfensters vermeiden. Den stündlichen
   Archivierungsjob berücksichtigen. Keine persönlichen Daten, Schlüssel oder Dumps ins Repository.
3. Nach separater Freigabe im Staging-SQL-Editor mit der Eigentümerrolle jeweils nur die vollständige
   Datei aus `supabase/migrations/` ausführen. Jede hat eine eigene Transaktion und Selbstprüfung.
   Vorher und nach jedem Schritt [staging_modules_verify.sql](../supabase/tests/staging_modules_verify.sql)
   als reine Katalogprüfung verwenden. Vor dem ersten Schritt müssen die neuen Objekte fehlen.
   Bei einem Teilbestand vorab anhalten. Nach jedem Schritt müssen alle Prüfungen bis einschließlich
   dieses Schritts erfolgreich sein. Spätere Module bleiben bis zur Installation offen.

| Datei | Neue Katalogprüfungen | Zusätzlicher Funktionstest mit freigegebenen fiktiven Konten |
|---|---:|---|
| `011_tutoring.sql` | 11 | A erstellt, B merkt und fragt an. Nach dem Schließen sieht nur A das Inserat. B behält die Anfrage ohne Inseratdetails und kann es nicht erneut merken. C hat keinen Zugriff auf die Anfrage. |
| `012_profiles_stats.sql` | 6 | B sieht A standardmäßig nicht. Bei freigegebenem Profil mit Projekten ohne Schulfreigabe bleiben die Schulfelder im Profil und Projekt-JSON leer. Freigabe widerrufen und erneut prüfen. |
| `013_project_members.sql` | 9 | Zwei parallele Anfragen derselben Person ergeben eine Anfrage und einmal DC022. Eine bestehende Mitgliedschaft bleibt erhalten. Nach Rücknahme der Veröffentlichung verschwinden Team und Mitgliedschaft aus fremden Ansichten. |
| `017_game_leaderboards.sql` | 9 | Privater Bestwert bleibt unsichtbar. Opt-in zeigt den Vornamen, Ausschalten entfernt ihn aus beiden Listen. Die Profilfreigabe ist davon unabhängig. |

4. Bei einem Fehler keine weitere Datei starten. Offene fehlgeschlagene Transaktion zurückrollen,
   Katalogstand erneut prüfen. Ein früherer Commit bleibt bestehen. Für diese vier Module gibt es
   keine geprüften Rückbauskripte. Nach einem Commit zuerst Tests stoppen und den Stand dokumentieren.
   Wiederherstellung nur separat freigeben, da sie spätere Änderungen am ganzen Projekt verwerfen kann.

### Datenschutz und Freigabe des neuen Frontends

Der Stand bis 010 erlaubte bei veröffentlichten Ideen die gemeinsame Abfrage der Konto-ID und
der Schule. Auf Staging ist die Korrektur aus 012 aktiv.
Die neue App benötigt `list_visible_ideas()`. Vor der gemeinsamen
Umstellung keinen neuen Client veröffentlichen. Ältere Clients sehen nach 012 direkt nur noch
eigene Ideen. Kein Rückgriff auf ungefilterte Tabellen bei RPC-Fehlern.

- 011 blendet fremde Schulangaben zunächst aus. 012 ersetzt die interne Funktion. Reihenfolge
  einhalten und 011 danach nicht erneut ausführen. Kontobestätigung bedeutet hier eine bestätigte
  E-Mail in Supabase Auth, keine Prüfung der Schulzugehörigkeit. Anonyme, gelöschte oder gesperrte
  Konten sind vom Verzeichnis ausgeschlossen.
- Die Zielschulen einer Idee (`school_ids`) sind fachliche Angaben. Die Schule des Autors
  (`school_id`) folgt dessen Freigabe. Die ausgeblendete Schule aus `HIDDEN_SCHOOL_IDS`
  vor einer Änderung auch in 011 und 012 abgleichen. Freitext kann Personen weiterhin identifizieren.
- 012 nutzt eine zusätzliche restriktive SELECT-Policy. Die bisherige Freigabe aus 004 bleibt als
  permissive Basis erhalten. Die INSERT-Policy für Unterstützungen prüft veröffentlichte fremde
  Ideen über `dc_can_support_idea`. Alte Migrationsdateien 004 und 006 nicht erneut anwenden.
- Die Werte 0 → 11 → 17 → 26 → 35 bezeichnen die Anzahl bestandener Katalogprüfungen.
  Die neuen Helfer werden in den Tabellenprüfungen kontrolliert. Vor dem Start zusätzlich alle
  geplanten Namen auf Kollisionen prüfen. Null bestandene Prüfungen schließen Teilinstallationen
  nicht aus.

### Wiederanlauf und Testgrenzen

Am 30.12.2026 sind die verschlüsselte Sicherung und der isolierte lokale Restore vom Eigentümer
freigegeben. Die spätere Remote-Freigabe galt nur für die vier dokumentierten Migrationen
und deren Staging-Prüfungen. Der lokale Ablaufplan
liegt außerhalb von Git unter `%LOCALAPPDATA%\Connected-Staging-Backup\STAGING-BACKUP.md`.
Keine implizite CLI-Projektverknüpfung verwenden. Nur den überprüften Staging-Host mit
Zertifikats- und Hostnamenprüfung nutzen. Vor dem Export eine vom Windows-Profil unabhängige
Schlüsselkopie mit der Testdatei verifizieren. Den Schlüssel getrennt vom Archiv aufbewahren.
Vor einer Migration zwei geprüfte verschlüsselte Kopien und einen erfolgreichen Restore nachweisen.

In einer neuen isolierten Datenbank die Abdeckung von Auth, Anwendungsdaten, Rollen, Grants,
Default-ACLs, Sequenzen, RLS, Funktionen, Triggern und Constraints abgleichen. Jobs deaktiviert
lassen. Storage-Dateien und projektgebundene Einstellungen gesondert bewerten. Erst nach dem
Abgleich die vier Dateien einzeln und ausschließlich in der lokalen Kopie testen.
Fiktive Konten für positive Tests mit bestätigter Test-E-Mail und `is_anonymous=false` anlegen.
Die zusätzliche Probe `supabase/tests/local_profile_privacy.sql` setzt einen lokalen Unix-Socket,
deaktivierte TCP-Listener und in derselben Sitzung `SET connected.local_restore = 'verified'`
voraus. Sie erzeugt eigene fiktive Konten und endet mit Rollback. Die Freigabe zur Ausführung
dieser Probe setzt eine verifizierte Wiederherstellung voraus.

Stand der lokalen Codeprüfung am 30.12.2026: 570 Node-Tests und 17 Playwright-Tests bestanden.
Die Browser-Tests verwenden ausschließlich simulierte API-Antworten. Die Build-Prüfung mit
fiktiven Schlüsseln betrifft die lokalen Artefakte. Keine Aussage zu einem aktuellen Deployment
oder einer tatsächlichen Datenbankanmeldung durch den Browser.

**Lokaler Restore am 30.12.2026 bestanden.** Die Quelle war Staging auf PostgreSQL 17.11
über TLS im Nur-Lese-Modus. Die portable age-Schlüsselkopie entschlüsselte die Testdatei.
Archiv, Rollen ohne Rollenpasswörter und Inventar wurden verschlüsselt, wieder entschlüsselt
und per SHA-256 geprüft. Vor und nach dem Export stimmten die geprüften Quellwerte überein.

- Isoliertes PostgreSQL 17.12 ohne Netzwerk, nur Unix-Socket. Die 57 Vergleiche für
  `auth`, `public` und `storage` bestanden. Für den Hashvergleich wurden die ursprünglichen
  Positionslücken gelöschter Spalten in `auth.oauth_clients` und `auth.saml_relay_states`
  sowie der interne WAL-Zähler der Refresh-Token-Sequenz berücksichtigt. Sequenzwert und
  Aufrufstatus wurden unverändert geprüft. Diese Anpassungen gelten nur für diesen Snapshot.
- Die lokale Probe verwendet eingeschränkte Rollen ohne Login. Sie belegt keine vollständige
  Wiederherstellung der verwalteten Supabase-Dienste, Jobs, externen Dateien oder Logins.
- Nur lokal liefen 011 → 012 → 013 → 017 mit 0 → 11 → 17 → 26 → 35 bestandenen
  Katalogprüfungen. SQL-Verhaltenstests einschließlich Profilprivatsphäre, paralleler
  Mitgliedsanfragen und 26 Ranglistenprüfungen bestanden. Der Testcontainer wurde entfernt.
- Die JS-Module für Ideen, Nachhilfe, Profile, Projekte und Ranglisten nutzten echte
  PostgreSQL-Funktionen mit fiktiven Konten über einen lokalen SQL-Adapter. Der vollständige
  Weg über Browser, Supabase Auth und PostgREST bleibt ungeprüft.

**Übergangslösung vom 30.12.2026.** Laut Eigentümer liegen die drei verschlüsselten
Sicherungsdateien und die verschlüsselte Recovery-Datei vorübergehend in getrennten,
zugriffsbeschränkten Ordnern desselben Google-Drive-Kontos. Die Passphrase bleibt separat.
Die Downloads stimmen per SHA-256 mit dem lokalen Manifest bzw. der ursprünglichen
Recovery-Datei überein. Die Ordnerrechte wurden nicht unabhängig geprüft.
Eine Kontosperre oder Löschung kann beide Cloud-Kopien gleichzeitig unzugänglich machen.
Bei Kontoübernahme können beide verschlüsselten Bestände kopiert werden. Die getrennte
Passphrase bleibt deshalb erforderlich. Eine unabhängige USB-Kopie nachholen, per SHA-256
prüfen und offline verwahren.

Der Eigentümer akzeptierte diese Übergangslösung für den Staging-Lauf.
Das geprüfte Backup bildet den Stand **vor 011** ab. Eine Wiederherstellung würde die
vier Migrationen und spätere Änderungen zurücksetzen und braucht eine eigene Freigabe.

014 und 020 waren von diesem früheren Lauf ausgeschlossen. Der aktuelle Stand steht unter Phase 4.

## 4. Fiktive Testkonten nach separater Freigabe

| Konto | Schule | Zweck |
|---|---|---|
| A | ERS | Nachhilfe-Angebot, Idee/Projekt-Autor:in, Profil teilen |
| B | ERS (neu registriert) **oder** bestehendes Staging-Testkonto mit Schule `anka` (siehe unten) | anfragen, Profil ansehen |
| C | ERS | Außenstehende:r (sieht keine Namen) |
| Admin | beliebig | gibt Test-Idee frei |

**Historischer Ablauf, aktuell gesperrt. Ausschließlich die vorhandenen fiktiven Konten verwenden.** Für eine spätere separate Freigabe galt, Konten über die App zu registrieren (`npm run dev:staging` → „Registrieren“), **nicht** im Dashboard über
„Add user“: Der Anmelde-Trigger aus 001 braucht Vorname und Schule aus dem Registrierungsformular. Ohne diese Angaben
scheitert das Anlegen mit „Database error creating new user“ (Schule ist Pflichtfeld).

**Anka Bilim ist auf der Website ausgeblendet** (Stand 2026-11-10, `src/data/schools.js` → `HIDDEN_SCHOOL_IDS`):
Die Registrierung bietet die Schule nicht mehr an; die Datenbank (Tabelle `schools`, Zeile `anka`) ist unverändert.
- Für T1–T6, P1–P4, J1–J5, C0–C11 genügt ein **ERS**-Konto B – das prüft dieselben Rechte.
- Die Anka-Bilim-Ansicht (H1–H6 unten) nur mit einem **bereits bestehenden** Staging-Testkonto prüfen, das schon
  vor der Ausblendung mit Schule Anka Bilim registriert wurde. Nur bekannte fiktive Testkonten verwenden.
  Gibt es keines, H1–H6 überspringen. Keine Profile abfragen oder umschreiben.

| # | Anka-Bilim-Ausblendung | Schritte | Erwartung |
|---|---|---|---|
| H1 | normale Schüler:innen | ERS-Konto: Start, Entdecken, Events, Ideen, Nachhilfe, Community, Profile, Hilfe, Über uns | nirgends „Anka Bilim“; ERS-Events mit Anka als Partner ohne Anka-Kennzeichen |
| H2 | Registrierung | abgemeldet `/register` | Schul-Auswahl ohne Anka Bilim |
| H3 | eigene Inhalte | Anka-Testkonto: eigene Idee und eigenen Nachhilfe-Eintrag öffnen, bearbeiten, schließen/öffnen | funktioniert; kein Schulname, keine ID `anka` sichtbar |
| H4 | Anfragen | ERS-Konto fragt beim Eintrag des Anka-Kontos an (falls er vor der Ausblendung sichtbar war) · Anka-Konto antwortet | Antwort möglich; der Eintrag erscheint beim ERS-Konto nicht in „Angebote/Gesuche“ |
| H5 | Anmeldungen | Anka-Konto (oder ERS-Konto) mit Anmeldung zu einem Anka-Event: „Meine Events“ | Event sichtbar, Detailseite erreichbar; NICHT unter „Alle“ |
| H6 | Admin/Moderation | Admin: `/admin/events` und `/chat/moderation` → Räume | Anka-Events in der Verwaltung; Eventgruppe für ein veröffentlichtes Anka-Event anlegbar; nicht angemeldete Schüler:innen sehen weder Event noch Gruppe (Angemeldete sehen beides – eigene Anmeldung) |

**Bekannte Einschränkungen der Anka-Ausblendung** (Code-Review 2026-11-11; bewusst so belassen, keine DB-Änderung):
- **M1 – Personenverzeichnis:** Anka-Konten mit öffentlichem Profil, aber **ohne** freigegebene Schule können weiterhin
  unter Community → Schülerprofile erscheinen (ohne Schulnamen). Grund: `list_public_profiles` / `get_public_profile`
  (012) liefern dann `school_id = null` – das Frontend kann die Schule nicht erkennen.
- **G1 – Nachhilfe-Link:** Hat ein anderes Konto (z. B. ERS) bei einem ausgeblendeten Anka-Nachhilfeeintrag angefragt,
  führt der Link „Zum Eintrag“ in „Kontakte“ zu „nicht gefunden“. Die Kontaktfunktion (Anfrage, Antwort) funktioniert weiterhin.
- **G2 – Projektideen:** Eigene Anka-Projektideen sind nur für die Autorin oder den Autor sichtbar, nicht für andere
  Projektbeteiligte oder Unterstützer:innen.
- **G3 – Gruppen:** Gruppen mit „Anka Bilim“ im Titel werden auch für ihre eigenen Mitglieder ausgeblendet
  (Filter über den Titel, `src/lib/communityGroups.js`, `src/pages/ChatPage.jsx`).

## 5. Spätere Funktionstests nach separater Freigabe

Historischer Testplan. Für den Pilot gelten die engeren Berechtigungen aus Phase 4. Keine Admin-, Sperr- oder Löschtests auf Staging.
Die folgenden Fälle sind ein Testplan. Aus dem Plan lässt sich kein erfolgreicher Testlauf ableiten.

Jeder Test: Aktion → **beide Konten neu laden** → Zustand muss bleiben.

| # | Bereich | Schritte | Erwartung |
|---|---|---|---|
| T1 | Nachhilfe Angebot | A: `/tutoring/new` Angebot (Mathe) | erscheint bei A unter „Meine“, bei B unter „Angebote“ – **ohne Namen**, nur Schule |
| T2 | Kontaktdaten | A: Beschreibung mit E-Mail-Adresse | wird abgelehnt (Browser **und** Datenbank) |
| T3 | Anfrage | B: Angebot öffnen, Nachricht senden | B: „Ausstehend“; A: Anfrage mit Vorname von B |
| T4 | Annahme | A: annehmen + Notiz | nach Neuladen: A und B „Angenommen“; B sieht jetzt Vorname von A + Notiz |
| T5 | Ablehnung | C: anfragen · A: ablehnen | C: „Abgelehnt“ nach Neuladen |
| T6 | Fremd ändern | B: `/tutoring/<id von A>/edit` speichern | Fehler „nicht gefunden“; Eintrag unverändert |
| P1 | Profil privat | B: `/community/people/<id von A>` | „Profil nicht verfügbar“; A nicht im Verzeichnis |
| P2 | Profil teilen | A: `/me/sharing` öffentlich + nur Schule | B sieht Vorname + Schule; **keine** Interessen, Projekte, Zahlen, Klasse, E-Mail |
| P3 | Freigabe zurück | A: öffentlich aus | B nach Neuladen: „Profil nicht verfügbar“ |
| P4 | Statistik | A: „Mein Bereich“ | Zahlen passen zu A's Daten; fehlende Werte „–“ |
| J1 | Projekt anfragen | Admin gibt Idee von A frei · B: Idee → „Mitmachen anfragen“ | B: „Anfrage gesendet“; A: B unter „Offene Anfragen“ |
| J2 | Annehmen | A: annehmen | B: „Du bist Mitglied“ + Team; A: Team mit B |
| J3 | Außenstehend | C: Idee öffnen | nur „1 Mitglied“, **keine** Namen |
| J4 | Austreten | B: „Projekt verlassen“ | B: „Ausgetreten“; Anzahl 0 |
| J5 | Profil-Mitgliedschaft | B: Profil öffentlich + Projekte · C öffnet B | Mitgliedschaft sichtbar (nach J2, vor J4) |
| B1 | Bestenlisten leer | A: `/games` (unter den Spiel-Kacheln) | zwei Listen „Papierflug – Top 10“ / „Brückenläufer – Top 10“ mit „Noch keine Einträge“; Haken „In Bestenlisten anzeigen“ aus |
| B2 | Bestwert | A: `/games/bridge-runner` eine Runde | unter dem Spiel „Neuer Bestwert gespeichert: X“ (keine Liste auf der Spielseite); auf `/games` „Dein Bestwert: X“, A noch **nicht** in der Liste |
| B3 | Zustimmung | A: `/games` Haken an | A erscheint mit Vorname + „Du“; B sieht A nach Neuladen (nur Vorname + Punkte) |
| B4 | Niedriger | A: schlechtere Runde | keine Meldung, Bestwert bleibt |
| B5 | Andere Person | B: Runde + Haken an | beide in der Liste; bei gleichen Punkten gleicher Platz |
| B6 | Spiele getrennt | A: `/games` Papierflug-Liste | Brückenläufer-Werte erscheinen dort nicht |
| B7 | Abgemeldet | abmelden, `/games` und ein Spiel öffnen | `/games`: ein Hinweis „Melde dich an …“ statt Listen; Spiel: kurzer Hinweis, Spielen geht trotzdem |
| B8 | Zustimmung aus | A: `/games` Haken aus | A verschwindet nach Neuladen bei B |
| C0 | Chat aus | A: `/chat` | „Der Chat ist noch nicht freigeschaltet.“ |
| C1 | Einschalten | Admin: `/chat/moderation` → Einstellungen → einschalten (Begründung) | A sieht danach die 4 Themenräume |
| C2 | Raum | A: Raum beitreten, „Hallo zusammen“ senden · B: beitreten | B sieht die Nachricht **ohne Neuladen** (Realtime) mit Name + Zeit |
| C3 | Wortfilter | A: „Du bist ein Arschloch!“ | gespeichert/angezeigt „Du bist ein ***!“; A sieht Hinweis |
| C4 | Kontaktdaten | A: Nachricht mit E-Mail-Adresse | abgelehnt mit verständlicher Meldung |
| C5 | Anfrage | B: Profil öffentlich · A: Profil von B → „Nachricht senden“ | B: Reiter „Nachrichtenanfragen 1“; A kann keine zweite Anfrage senden |
| C6 | Annehmen | B: annehmen, antworten | beide sehen das Gespräch; C findet es nicht (Suche, Link) |
| C7 | Ablehnen + Wartezeit | neue Anfrage C → B (C öffentlich) · B lehnt ab · C fragt erneut | „… ab <Datum> möglich“ |
| C8 | Reaktion + Suche | B: 👍 auf Nachricht von A; Suche „hallo“ | A sieht 👍 1 ohne Neuladen; Treffer nur aus erlaubten Räumen/Chats |
| C9 | Melden + Moderation | B meldet Nachricht · Admin: Meldungen → Zusammenhang, löschen, A 1 h sperren | Audit-Protokoll zeigt alle Schritte; A kann lesen, aber nicht schreiben |
| C10 | Blockieren | B blockiert A | Gespräch für beide weg; A kann B keine Anfrage senden |
| C11 | Handy | alles oben einmal auf einem echten Handy | Bedienung, Lesbarkeit, Tastatur deckt Eingabe nicht dauerhaft ab |
| G1 | Gruppe vor Freigabe | A: neue Idee einreichen (wartet auf Admin) → Ideenseite → „Projektgruppe im Chat anlegen“ | Hinweis „… erst erstellt werden, nachdem ein Admin …“ erst **nach** dem Klick; keine Gruppe entsteht |
| G2 | Gruppe nach Freigabe | Admin gibt die Idee frei · A: erneut anlegen | Gruppe entsteht, A landet im Gruppenraum; zweiter Versuch → dieselbe Gruppe |
| G3 | Community-Gruppen | A und Projektmitglied B: `/community/groups` | Gruppe sichtbar (Filter „Projektgruppen“); C sieht sie **nicht** |
| G4 | Eventgruppe | Moderation: `/chat/moderation` → Räume → Event wählen → „Anlegen“ | nur veröffentlichte Events wählbar; Angemeldete sehen die Gruppe unter `/community/groups` |

Ergebnisse → `docs/INTEGRATION_PROGRESS.md` (Spalte „DB-getestet“ bzw. „Browser-getestet“).

## Phase 3.1 · Staging am 31.12.2026 (Ankara)

Die additive Migration `021_personalization.sql` ist auf Staging angewendet. Abhängigkeiten sind die vorhandenen Profile, Events und Anmeldungen, das Archiv aus 008, der Kontocheck aus 012 sowie Projektanfragen aus 013. Die Nachhilfefunktionen verwenden 011 unverändert. Keine Änderung an 014, 018, 019 oder 020. Eine Ausführung auf anderen Umgebungen ist nicht freigegeben.

- Vor 021 war der Stand mit 35 von 35 Katalogprüfungen bestätigt. Verschlüsselte Sicherung vom 30.12.2026 um 21:00 UTC, Verzeichnis `staging-2026-12-30T21-00-34-383Z`. Der Eigentümer hat für diesen Lauf die geprüfte lokale Sicherung freigegeben. Die zusätzliche externe Kopie dieses Stands steht aus.
- Restore über isoliertes PostgreSQL 17 mit 65 erfolgreichen Vergleichen. Die bestehenden Positionslücken und der WAL-Zähler wurden erneut geprüft. Bei den zwei CHECK-Constraints für Nachhilfesprachen und Anfragetexte waren jeweils nur zusätzliche Klammern um die ersten beiden UND-Bedingungen unterschiedlich. Die Prüfung glich ausschließlich diese beiden konkreten, gleichwertigen Schreibweisen an.
- Lokal bestand 021 einschließlich anonymer und kontofremder Zugriffsversuche, Idempotenz, Import nach Entfernung, Projektentscheidungen und Eventänderung. Nach Anwendung auf Staging bestanden die sieben Katalogprüfungen zu RLS, Tabellenrechten, RPC-Rechten, Trigger und fehlender Chatinstallation.
- Echte Auth-/PostgREST-Tests mit zwei fiktiven Konten und drei getrennten Chrome-Kontexten gegen einen lokal bereitgestellten Staging-Build. Geprüft wurden Anmeldung, Profilfreigabe und Rücknahme, Lesezeichen, Fortschritt nach Verbindungsfehler, Projektannahme und -ablehnung, Lesestatus und Kontotrennung. Nachhilfe wurde über die API geprüft. Temporäre Testprojekte und Nachhilfeeinträge wurden entfernt. Beide Entwicklerkonten bleiben privat. Registrierung bleibt aus.
- Bei Fehlern zuerst die vorherige Frontend-Version benutzen und den Datenbankstand erhalten. Kein automatischer Restore und keine Löschung der neuen Tabelle. Die Sicherung enthält keine nach 021 angelegten Konten oder späteren Änderungen. Details in [PERSONALIZATION.md](PERSONALIZATION.md).

## Phase 4 · Staging am 31.12.2026

- Vor 014/020 erstellte verschlüsselte Sicherung `staging-2026-12-31T11-40-50-141Z` einschließlich 021. Alle drei aus dem privaten Drive zurückgeladenen Dateien stimmen per SHA-256 mit dem Manifest überein. Das frühere Backup vor 021 ist ein anderer Stand. Das gemeinsame Drive-Konto bleibt ein Ausfallrisiko. Passphrase getrennt halten.
- PostgreSQL 17 im isolierten Restore, 66 von 66 Vergleichen vor und nach Wiederherstellung sowie ohne Abweichung unmittelbar vor der Migration. Chat- und 021-SQL-Prüfungen lokal erfolgreich, einschließlich 40 paralleler Ladevorgänge über dblink am lokalen Socket. Nur die beiden Tests zur ausgeschlossenen 018 entfielen. Für `020_pilot_local_test.sql` ausschließlich den geprüften isolierten Restore mit `connected.local_restore=verified` verwenden. Die älteren SQL-Skripte brauchen dort fiktive Konten, eine explizite Chat-Moderation und eine passende Pilotliste.
- 014 und 020 wurden auf `zjwygmvzezjofoxaofhv` mit gemeinsamem Commit und beiden Selbstprüfungen installiert. Vier Themenräume, 15 Signal-Trigger, ausschließlich `dc_live` neu in der Realtime-Publikation. Nicht erneut ausführen. 018 und 019 bleiben ausgeschlossen.
- Pilot auf Lina und Mert beschränkt. Keine Vollmoderation vergeben. Ein verifizierter Staging-Admin hat ausschließlich die widerrufbare Rolle `reviewer`. Die neue Rolle wurde im Restore gegen fremde Fälle, Nachbarnachrichten, Löschversuche und Widerruf geprüft. Keine Anmeldung als echte Adminperson. Siehe [Chatbetrieb und Abschaltung](CHATROOM.md).
- Getrennte Chrome-Kontexte mit dem Staging-Build und echtem Auth, PostgREST und Realtime. Geprüft wurden Kontaktfreigabe und Rücknahme, eindeutiges Senden, Geräteabgleich, Wiederverbindung, Projektanfrage und Beitritt, Austritt mit sofortigem Zugriffsverlust, Eventzugang, Meldung, Blockierung, Abmeldung und Kontowechsel. Nach Austritt verweigert PostgREST den Direktaufruf des Raums mit P0002 sowie Verlauf und Mitglieder mit DC042.
- Vor einer Schulerweiterung müssen Zuständigkeiten, Reaktionszeiten, Aufbewahrung, Eskalationsweg und Datenschutzfreigabe geklärt sein. Der Pilot begründet keine Produktionsfreigabe.

## Phase 5 · Staging am 01.01.2027

- [Netzdiagnose und alternative Hosts](REGIONAL_ACCESS.md), [Release und Rückkehr](RELEASE_3.md). Keine Migration, Änderung der Rollen, Auth-Konfiguration oder Produktivzugriffe. Der Pilot bleibt auf Lina und Mert beschränkt.
- Am 01.01. war das Formular aus, Auth meldete noch `disable_signup=false`. Korrektur und Nachweis in Phase 5.1.
- Lokaler Preview-Build mit echtem Staging-Dienst in Chrome, Desktop 1366 und mobile Emulation 390. Login, geräteübergreifende Änderung und Rücknahme eines Fortschrittsschritts, private Profile, Fremdzugriffsschutz, Realtime-Hinweis, Zustellung, Lesestatus, Entfernung des Texts, Moderationssperren, Abmeldung mit Kanalabbau und Kontowechsel geprüft. Beim ersten Signaltest wurde der erwartete Zustand nicht rechtzeitig beobachtet. Nach bestätigter Verbindung waren Signal und gezielte Nachladung messbar.
- Fiktive Chat-Testtexte entfernt. Löschmetadaten und Lesestatus bleiben systembedingt erhalten. Nachhilfe per API angelegt, angefragt, angenommen, geschlossen, für das zweite Konto verborgen und über das Eigentümerkonto entfernt. Projekt- und Eventlisten mit eingeschränkten Testfiltern geladen. Ungültige Beitrittsziele abgewiesen. Positive Teilnahme zuletzt in Phase 4 geprüft. Kein aktueller Test mit echten Schulprofilen oder als Moderator.

## Phase 5.1 · Staging am 02.01.2027

Der Projektverantwortliche hat [Allow new users to sign up](https://supabase.com/docs/guides/auth/general-configuration) auf Staging ausgeschaltet. Über den geprüften Staging-Endpunkt wurden folgende Ergebnisse bestätigt.

| Prüfung | Ergebnis |
|---|---|
| Auth Settings | `disable_signup=true`, `external.anonymous_users=false`, `external.email=true` |
| Direkter POST an `/auth/v1/signup` ohne Sitzung, fiktive E-Mail und Passwort | HTTP 422 mit `signup_disabled` |
| Direkter POST ohne Sitzung und ohne Identität | HTTP 422 mit `anonymous_provider_disabled` |
| Bestehende Konten | Lina und Mert konnten sich mit Passwort anmelden. Test-Sitzungen einzeln abgemeldet. |

Keine neuen Konten. Ein beliebiger 4xx-Fehler, etwa `validation_failed`, wäre kein Nachweis der Sperre. Für die wiederkehrende Kontrolle nutzt `npm run check:region` nur die öffentlichen Auth-Einstellungen. Direkte Registrierungsversuche gehören nicht zum automatischen Netztest.

Der authentifizierte Staging-API-Test prüfte je Konto die Personalisierung, die Ablehnung fremder Einstellungen, Nachhilfe- und Mitgliedschaftsabfragen, die Ablehnung eines fehlenden Projekts, den gemeinsamen Pilot-Chat, den Posteingang und abgewiesene Moderationsrechte. Keine aktive Projektmitgliedschaft vorhanden. Die letzten positiven Schreibtests aus den früheren Phasen gelten weiter. Ein neuer authentifizierter Test direkt in der Vercel-Preview steht wegen SSO und fehlender Browseranbindung aus.

Browser-Fixtures prüfen beide Betriebsarten. Bei deaktiviertem Chat dürfen Projektmitglieder ihr Team sehen und austreten. Projektseiten und direkte Chatlinks fragen keine Chatlisten, Räume oder Gesprächsdetails ab. Rollen, Pilot und Datenbankschema bleiben unverändert. [Netztest für Kerem und Ege](REGIONAL_ACCESS.md) · [Erstfreigabe ohne Chat](RELEASE_3.md).
