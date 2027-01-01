# ConnectED 3.0 · Freigabe und Wiederanlauf

**NO-GO für Produktion.** Stand 02.01.2027. Dieser Plan führt keine SQL-Befehle aus. Keine Abfrage der produktiven Datenbank oder der produktiven Website. [Staging-Protokoll](STAGING_RUNBOOK.md) und [Netztests](REGIONAL_ACCESS.md) getrennt beurteilen.

## Entscheidung für den ersten Schulbetrieb

Ein begrenzter Start **ohne Chat** ist technisch sinnvoll. Nach den Freigaben zunächst nur den vereinbarten Teilnehmerkreis zulassen. Projektanfragen, Mitgliedschaften, Eventanmeldungen, Nachhilfe, Merklisten und deren Benachrichtigungen bleiben ohne Chat nutzbar. Keine Direktnachrichten, Gruppenräume oder Chat-Anfragen. Den eingeschränkten Umfang vorab erklären. Keine Erweiterung auf weitere Konten, bis die Zugriffs- und Wiederanlaufprüfungen bestanden sind.

- Vor der Freigabe den authentifizierten Test auf der geschützten Preview und den [Mobiltest in der Türkei](REGIONAL_ACCESS.md) abschließen. Für einen positiven Projekttest ein freigegebenes fiktives Projekt verwenden. Den Chat-Pilot auf Staging unverändert lassen.
- Erst mit separater Produktionsfreigabe den tatsächlichen Katalog mit dem Inventar vergleichen, Wiederherstellung bestätigen und nur fehlende kompatible Stufen installieren. Für die vollständigen Live-Hinweise auch bei ausgeschaltetem Chat 014 und 020 einplanen. 020 benötigt die Chat-Objekte und liefert zugleich die Signale für Projekte, Nachhilfe und Personalisierung. Bei fehlender Genehmigung für diese Objekte die Freigabe anhalten.
- In der isolierten Generalprobe nach 014 und erneut nach 020 die nachstehende reine Leseprüfung als berechtigter Betreiber durchführen. Beide Ergebnisse müssen wahr sein. In der aktiven Staging-Pilotkonfiguration wäre das absichtlich nicht der Fall.

```sql
select exists (
  select 1 from public.chat_config
  where id = 1 and enabled is false
    and cardinality(pilot_users) = 0 and pilot_reviewer is null
) as chat_off,
not exists (select 1 from public.chat_moderators) as no_staff_override;
```

- In der Generalprobe mit regulärem fiktivem Konto muss `chat_status()` deaktiviert und Rolle `user` melden. `chat_list_rooms()` muss mit `DC040` scheitern, Moderationszugriff mit `42501`. Bei direkten Chatlinks nur den Sperrhinweis anzeigen. Projektteam und Austrittsaktion müssen erhalten bleiben. Prüfen, dass ein Kontowechsel keine fremden Benachrichtigungen zeigt und kein Chat-Inhalt über Realtime geliefert wird.
- Die schulischen Entscheidungen speziell zu Chatmoderation, Kontakt und Aufbewahrung sind Vorbedingungen für eine **spätere Chat-Freischaltung**. Für den ersten Start bleiben schulische Freigaben für die tatsächlich genutzten Module, Zugangsbeschränkung, Datenschutz und Störungsbehandlung erforderlich. Bestätigte Staging-Einstellungen sind kein Nachweis für Produktion.

## Softwarestand und Inventar

Vergleich mit `origin/main` bei `f93ec22`. Geändert sind im SQL-Verzeichnis 011, 012, 013, 014, 017 und 020. 021 ist neu. 001–010 sind im Git-Vergleich unverändert. Der aktive Production-Commit und das produktive Schema sind offen. Die Anwesenheit einer Datei belegt keine Installation. Für den geprüften Release-Commit mit `git ls-tree <Commit>:supabase/migrations` die exakten Dateiversionen festhalten. Keine pauschale Übernahme von Staging-Inhalten, Testkonten oder Rollen.

Vor einem separat autorisierten Lauf durch den Betreiber nur Metadaten und aggregierte Konfliktzahlen vergleichen. Migrationshistorie, Tabelle/Spalte/Typ/Default, Constraints, Indizes, Trigger, Funktionssignaturen und Definitionen, Eigentümer, RLS, Grants, Extensions, Publikation und Cron abgleichen. Auch ohne Migrationstabelle ist der Katalog maßgeblich. Eine gleiche Nummer bei anderer Definition erfordert eine geprüfte Differenzmigration. Fehlende Basisteile oder widersprüchliche Objekte stoppen die Freigabe. Kein `db push`, kein automatisches Wiederholen.

**Erwartete Basis**, in Abhängigkeitsreihenfolge, unter `supabase/migrations/`. In Staging wurden die Wirkungen beobachtet. Dies ist keine Anweisung zur Neuinstallation.

| Datei | Nachweis |
|---|---|
| 001_initial_schema.sql | Schulen, Profile, Events, Anmeldungen, Ideen und Unterstützung, Auth-Verknüpfungen und RLS |
| 002_restrict_registration_update.sql | Nur Anmeldestatus änderbar |
| 003_public_school_info.sql | Nur erlaubte öffentliche Schulspalten |
| 004_ideas_moderation.sql | Statusregeln für Ideen und Unterstützungen |
| 005_admin_role.sql | admins und is_admin() |
| 006_admin_events_ideas.sql | Admin-RPCs, Kapazitäts- und Anmeldetrigger |
| 007_admin_delete_idea.sql | admin_delete_idea(uuid) |
| 008_event_archiving.sql | archived_at, cancelled_at, archive_finished_events() |
| 009_event_archiving_cron.sql | pg_cron und genau ein genehmigter Archivjob, Staging Minute 7 stündlich. Ersetzt gleichnamigen Job, daher nicht blind ausführen. |
| 010_admin_overview_stats.sql | admin_get_overview_stats() |

**Kandidat für eine nachweislich passende 001–010-Basis** in der auf Staging erprobten Reihenfolge. Bereits äquivalent vorhandene Stufen verifizieren und überspringen. Jede Datei besitzt eigene Transaktionsgrenzen. Vor dem nächsten Schritt Ergebnis und Rechte prüfen. Die historischen Staging-Prüfzähler gelten nur dort, keine Staging-SQL-Tests auf Produktion umleiten.

| Reihenfolge | Voraussetzungen im Code | Freigabekriterium nach der Stufe |
|---|---|---|
| 011_tutoring.sql | 001 profiles, schools, auth.uid() | Drei Nachhilfetabellen mit RLS, Kontaktprüfung für authenticated, Anfragen nur per RPC, geschlossene Einträge verborgen. Staging 11/11. |
| 012_profiles_stats.sql | 001 plus Nachhilfestatistik und Schulprüfung aus 011 | dc_verified_account, ersetzte dc_school_visible, private Freigabewerte, list_visible_ideas und restriktive Direktabfrage. 17/17. |
| 013_project_members.sql | Ideen aus 001, Freigabe und Verifikation aus 012, Schulprüfung | idea_members ohne Client-Direktzugriff, eindeutige Anfrage und erneute Statusprüfung, project_my_memberships. 26/26. |
| 017_game_leaderboards.sql | 001 und 012, unabhängig von 014 | game_scores, game_runs, game_leaderboard_optin geschützt, game_leaderboard nur mit freigegebenen Namen. 35/35. |
| 021_personalization.sql | Profile, archivierte Events und Anmeldungen, 012 Verifikation, 013 Mitglieder | dc_preferences nur über dc_personalization(uuid,jsonb,boolean), events.dc_changed_at und dc_event_change. 7 historische Prüfungen vor Chat. |
| 014_chat.sql | 001, 005 Admin, 008 Archivstatus, 011 Kontaktfilter, 012 Freigaben, 013 Mitgliedschaft | Vier Themenräume und Filter, RPC-Rechte und Selbstprüfung, Konfiguration **aus**, keine zugewiesenen Rollen. Bestehende Räume gegen geänderte Ziel-Constraint prüfen. |
| 020_chat_read_state.sql | 014 Nachrichten und Berechtigungen, Events/Anmeldungen, 013, 011 und 021, PostgreSQL ab 13 für Snapshots | Selbstprüfung, chat_load_messages, chat_mark_read, chat_inbox_state, 15 dc_signal-Trigger einschließlich dc_preferences, nur dc_live neu in supabase_realtime, RLS je Konto, keine Nachrichten publizieren. |

**Warum 021 vor 020?** Die Triggerschleife von 020 überspringt fehlende Tabellen. Bei umgekehrter Reihenfolge fehlt das Präferenzsignal trotz erfolgreichen SQL-Laufs. 020 erstellt u. a. dc_live, 021 erstellt dc_preferences und eine Eventspalte ohne Wiederholungsschutz. Fehlt die Realtime-Publikation, fügt 020 die Tabelle nicht hinzu. Das ist ein Freigabefehler. 015/016 existieren nicht und werden nicht benötigt. **018_event_auto_delete und 019_event_auto_delete_cron immer ausschließen**. Sie löschen Events automatisch bzw. ersetzen den Archivjob.

## Vorbereitung und Ablauf für die verantwortlichen Betreiber

1. Beide Schulen bestätigen Verantwortliche, rechtliche und organisatorische Voraussetzungen, Auftragsverarbeitung, Datenflüsse, Freigaben für Konten, Nachhilfe, öffentliche Profile, Gruppen und Opt-in-Bestenlisten. Netztests auf zugelassenen Anschlüssen und echten Mobilgeräten bestehen. Release-Verantwortliche, Wartungsfenster, Abbruchzeitpunkt, akzeptierte Ausfallzeit und maximalen Datenverlust vorab festlegen. Chat separat entscheiden.
2. Aktive Vercel-Version, DNS, Rückkehrversion, Auth-Konfiguration und SQL-Stand protokollieren. Geschützte Generalprobe mit gleichwertigem Schema und fiktiven Daten. Nebenläufige Anmeldungen/Beitritte, Rechte, Sperrzeiten, alte Tabs, neue Version und Rückkehrversion prüfen. 012 beschränkt direkte Ideenabfragen auf eigene Einträge. Ältere Clients können dadurch fremde sichtbare Ideen verlieren. Umgekehrt erfordert der neue Client die aktualisierte RPC. Drop/Create kann bestehende Abhängigkeiten treffen. Bei inkompatiblem alten Client vorab kompatiblen Rückkehr-Build bereitstellen oder Schreibzugriffe während des Wechsels pausieren. Additive Tabellen allein garantieren keine Rückwärtskompatibilität.
3. **Eigene Produktionssicherung nach separater Genehmigung.** Verfügbarkeit und Wiederherstellungspunkt der Anbieter-Backups prüfen. Schreibpause für einen konsistenten Stand. Autorisierter Betreiber sichert Schema, Daten inklusive Auth und Identitäten, Sequenzen, Rollen ohne Rollenpasswörter, Eigentümer, Rechte, Policies, Trigger, Funktionen, Extensions, Jobs sowie getrennt Storage-Objekte, Auth-/SMTP-Konfiguration und Schlüsselzuordnung. Zur Datenbankversion passende PG-Tools, verschlüsselter Stream, Prüfsummen, zugriffsbeschränkte und organisatorisch unabhängige Zweitkopie, Wiederherstellungsschlüssel separat. Keine produktiven Daten in Staging oder auf Entwicklergeräte. Die Staging-Skripte sind an Staging gebunden und dafür ungeeignet.
4. Isolierte Wiederherstellungsprobe unter Kontrolle der Schule, ausgehende E-Mails, Webhooks, Cron und externe Zugriffe sperren. Archiv und Entschlüsselung, Rollen/Grants, validierte Constraints, Auth-Zuordnung, Sequenzstände, aggregierte Tabellenzahlen, Inventar und Wiederherstellungsdauer prüfen. Keine echten Anmeldungen. Vor Wechsel Frische bestätigen. Ohne belegten Restore abbrechen.
5. **Konfiguration im Vier-Augen-Prinzip.** Vercel-Systemwerte und Scope prüfen. Production nur `https://ycyqdqmiawhzzrduxupe.supabase.co`, zugehöriger Publishable Key, bestehendes explizites Signup-Flag beibehalten. Preview nur `https://zjwygmvzezjofoxaofhv.supabase.co`, geprüfter Staging-Key, Signup false. Keine geteilten oder konkurrierenden Overrides. Die App prüft den öffentlichen Produktions-Key auf Format und schließt den bekannten Staging-Key aus. Die positive Zuordnung zu Production muss der Betreiber bestätigen. Keine Secrets in VITE-Werten. Auth-Registrierung serverseitig getrennt prüfen.
6. Site URL pro Projekt auf die jeweilige genehmigte kanonische HTTPS-Origin setzen. In der [Supabase Redirect-Liste](https://supabase.com/docs/guides/auth/redirect-urls) nur exakt diese Origin mit `/login` und `/reset-password`, bei Staging gegebenenfalls zusätzliche einzeln genehmigte stabile Test-Origins. Keine Preview-Wildcards im Produktivprojekt. Bestätigungsmail und Recovery-Template, SMTP und frische Einmallinks mit Testkonten vorab prüfen. Direkte GETs müssen die SPA liefern. SSO darf den Rückkehrpfad und das Tokenfragment nicht verlieren. Niemals Links mit Token protokollieren.
7. Erst nach schriftlicher Freigabe die nötigen Dateien einzeln in obiger Folge anwenden. Nach jedem Commit Katalog, Self-Checks, Sperren, Schema-Cache und Fehler prüfen. Bei Abweichung stoppen. Frontend erst auf vollständig passendes Schema schalten, aus geprüftem Commit für Production neu bauen. Kein Staging-Artefakt hochstufen. App-Ziel im Bundle kontrollieren. Assets atomar wechseln, alte gehashte Dateien für laufende Sitzungen verfügbar halten.
8. Smoke-Test mit freigegebenen synthetischen Konten im vereinbarten Rahmen. Root und Direktlinks neu laden, Anmeldung, Logout, Reset, Sprachen und mobile Navigation, privates Profil verborgen, fremde Daten gesperrt, Eventkapazität, Ideen, Projektanfrage, geschlossene Nachhilfe, anonymes Ranking, persistente Einstellungen und Benachrichtigungen nach Reconnect prüfen. Chat und Moderation bleiben gesperrt. Aggregierte 4xx/5xx, Auth-Fehler, JS-Ladefehler, Latenz, Sperren und WebSocket-Abbrüche gegen Ausgangswerte prüfen. Keine Inhalte, Tokens oder Kontodaten in Telemetrie.
9. **Abbruch und Rückkehr.** Bei Zielabweichung, Datenschutzfehler, defektem Auth oder Datenverlust sofort Freigabe stoppen, Zugriffe eingrenzen und zuständige Stellen informieren. Offene Transaktion zurückrollen. Nach Commit Schema und Daten erhalten, nur getesteten kompatiblen Client zurückschalten. Andernfalls Wartungsmodus und geprüfte Vorwärtskorrektur. Kein pauschales Down-SQL. Bei Datenkorruption Schreibstopp, aktuellen Zustand sichern, isolierten Restore/PITR und Abgleich seit Snapshot durchführen. Umschaltung und eventueller Datenverlust brauchen neue Freigabe. Nach Rückkehr Kontrollen wiederholen.

## Schalter und Chat

- `VITE_ENABLE_SIGNUP` steuert nur das Formular beim Build. Serverseitige Zulassung separat regeln. Profilfreigaben und Bestenlisten bleiben freiwillig. 021 hat einen Altmodus ohne RPC, dieser ersetzt keine Abnahme. Für andere Module gibt es keinen allgemeinen Kill-Switch. Zugriff in der Datenbank durchsetzen.
- **Staging bleibt ausschließlich Lina und Mert.** Nur die bestehende widerrufbare Prüfrolle darf Pilotmeldungen bearbeiten. Kein allgemeiner Lesezugriff. Keine Übernahme dieser Identitäten oder Berechtigungen. In Produktion `chat_config.enabled=false`, `pilot_users='{}'` (NULL hebt die Liste auf), `pilot_reviewer=NULL`, keine Einträge in `chat_moderators`. Die Staff-Prüfung kann den Enabled-Schalter umgehen. Allgemeiner App-Admin allein genügt nicht. Aktivitätssignale bleiben auch bei gesperrtem Chat für andere Bereiche relevant.
- Vor echten Teilnehmern müssen beide Schulen schriftlich klären, wer Konten und Schulzugehörigkeit bestätigt, welche Altersgruppen und Schulen Kontakt haben dürfen, ob Direktanfragen zulässig sind, wie Zustimmung, Ablehnung, Blockierung und Beschwerden funktionieren und wer bei Missbrauch erreichbar ist. Bestätigte E-Mail allein belegt keine Schulzugehörigkeit. Fehlende Kontaktgrenzen vor Freigabe serverseitig umsetzen und testen. Keine Erweiterung per NULL.
- Moderationsdienst mit Vertretung, Reaktionsfristen, Eskalationsweg und Widerruf festlegen. Nur berichtete Inhalte, Protokollierung mit Zeitpunkt, Grund, Fall, Maßnahme und verantwortlicher Rolle. Rechte und Protokolle unabhängig kontrollieren. Die beschränkte Reviewer-Rolle prüft genau zwei Pilotkonten. Volle Staff-Rechte reichen weiter und sind kein Ersatz für eine genehmigte Schullösung.
- Fristen und Löschverfahren für Nachrichten, Reaktionen, Metadaten, Meldungsbelege, Audit-Logs und Backups getrennt genehmigen. Eigene Nachrichtenlöschung leert den Text und lässt Löschmetadaten stehen. Meldungsbelege können weiterbestehen. Kein nachgewiesener automatischer Fristablauf. Auskunft, Löschung, Einspruch und Beweissicherung regeln und testen.
- Bei Vorfall neue Kommunikation sperren, Liste leeren, Prüf- und Staff-Rechte entziehen, aktive Sitzungen und Rechte erneut prüfen. Keine pauschale Löschung. Minimal erforderliche Nachweise schützen, Schulleitung und Datenschutz-/Schutzverantwortliche nach vereinbartem Verfahren einbeziehen. Wiederöffnung nur nach Ursachenbehebung, Test und neuer Genehmigung. [Chatbetrieb](CHATROOM.md).

## Release Notes und Messwerte

Fünf Hauptbereiche, personalisierte Merklisten und Fortschritt, opt-in Profile und Bestenlisten, Projektteams, Nachhilfe und Benachrichtigungen. Echtzeit-Chat technisch vorbereitet, für reale Konten gesperrt. Keine automatische Löschung von Events.

Lokale Staging-Builds vor/nach Phase 5, Bytes mit gzip je Datei. Start-JS 210.414 → 210.030, aufgeteilt auf App 66.902, React/Router 83.625 und Supabase 59.503. CSS 14.847 unverändert. Alle JS-Dateien zusammen 333.898 → 335.050. Die Aufteilung erlaubt bei unveränderten Dateihashes bis zu 143.128 Bytes Bibliotheken aus dem Browsercache. Kein gemessener Gewinn an Startzeit. Deutsche Texte und Auth-Callback sind früh verfügbar, weitere Sprachen und Unterseiten laden nach Bedarf. Bei einer Präferenzänderung wurden Personalisierung und Nachhilfe aktualisiert, ohne Events, Ideen und Projektlisten neu zu laden. Verbindungsrückkehr löst eine vollständige Aktualisierung aus. Reale iOS- und Netztests bleiben ausstehend.
