# Persönliche Aktivitäten in ConnectED 3.0

## Daten und Grenzen

Start und Entdecken nutzen die gefilterten Kontodaten. Eigene oder bereits belegte Angebote sowie ausgeblendete, abgelaufene und geschlossene Inhalte kommen nicht in die Auswahl. Pro passendem Interesse gibt es fünf Punkte, je Thema aus der bisherigen Aktivität zwei. Passende Nachhilfe erhält acht Punkte, gemeinsame freigegebene Profilthemen je vier. Zuerst wird je Kategorie ein Treffer gezeigt. Gleichstände werden nach Kategorie, Termin oder Erstellungsdatum und ID aufgelöst. Die Spiele sind eine allgemeine Pausenoption, bei sozialem Interesse wird das gemeinsame Schachspiel vorgeschlagen.

Das Verzeichnis nutzt ausschließlich `list_public_profiles`. Nur zurückgegebene Interessen und Schulen werden gefiltert. Es gibt keine Klassenstufe im Verzeichnis. Die Checkliste schreibt keine Freigaben. Sie erscheint auf der Startseite während der ersten sieben Tage nach Kontoerstellung und bleibt unter „Mein Bereich“ erreichbar.

## Hinweise und Merkliste

Die Glocke zeigt den letzten vollständig geladenen Stand. Beim Öffnen über die Glocke und beim Aktualisieren lädt die App neu. Es gibt keine Hintergrundzustellung. Bei Teilausfällen entfällt die Zahl. Die Liste enthält aktuelle Vorgänge und ist kein Verlauf. Einzelne Meldungen können gelesen oder ungelesen markiert werden.


### Ab Migration 021

- Die RPC `dc_personalization` prüft die erwartete Konto-ID gegen `auth.uid()` und das bestätigte Profil. Die Tabelle `dc_preferences` ist durch RLS und entzogene direkte Tabellenrechte gesperrt. Die Funktion verarbeitet nur Zustände des eigenen Kontos. Sie gibt keine Texte oder Namen aus anderen Konten aus.
- Die Datenbank speichert Lesemarkierungen, Lesezeichen für Events und Ideen sowie Checklistenmarkierungen einschließlich „Später“. Die Anwendung sendet den gewünschten Zustand pro Schlüssel. Gleichzeitige Änderungen an verschiedenen Einträgen bleiben bestehen, beim gleichen Schlüssel gilt die zuletzt in der Datenbank ausgeführte Änderung. Eine explizite Entfernung bleibt für den Import älterer Browserdaten vermerkt.
- Der Client lädt beim Anmelden, bei erneutem Fensterfokus, bei wiederhergestellter Verbindung und beim Aktualisieren neu. Lokale Änderungen werden kontogetrennt zwischengespeichert und bei Fehlern erneut angeboten. Kein Hintergrund-Polling für die Personalisierung. Ohne Browserspeicher können noch nicht bestätigte Änderungen beim Neuladen verloren gehen.
- Frühere lokale Einträge können nur unter der gleichen Domain mit demselben Konto übernommen werden. Bei fehlender Funktion bleibt der bisherige lokale Modus verfügbar. Nur aktuell sichtbare und aktive Inhalte werden als Lesezeichen angezeigt.
- Projektentscheidungen werden aus 013 mit ihrem Entscheidungszeitpunkt ermittelt. Es ist keine vorherige Beobachtung einer Anfrage erforderlich. Die aktuelle Zeile bestimmt den Zustand. Eine erneute Anfrage ersetzt die vorherige Entscheidung. Die Nachhilfe verwendet weiterhin 011 für Kontakte und gespeicherte Angebote.
- Änderungszeitpunkte für Termin, Dauer, Ort, Online-Format und Status werden ab Installation durch den Event-Trigger gepflegt. Der Client zeigt pro Event den relevanten aktuellen Hinweis. Die Erinnerung für registrierte Events greift in den kommenden sieben Tagen. Ein neuer Stand hat eine eigene Lesemarkierung.
- Die Community verlinkt weiterhin alle bisherigen Chatpfade. Ohne 014 fehlen Chat und Gruppenräume, ohne 020 entfällt die Ungelesen-Markierung. Die Navigation markiert auch auf direkten Chatpfaden Community.

Die Tests in `tests/activity.test.js`, `tests/personalization.test.js` und `e2e/` verwenden fiktive Daten. Die SQL-Probe `supabase/tests/021_personalization_test.sql` ist nur für die verifizierte lokale Wiederherstellung vorgesehen. Für Screenshots der Testoberfläche kann `CONNECTED_SHOTS` auf ein Verzeichnis außerhalb des Repositorys zeigen.
