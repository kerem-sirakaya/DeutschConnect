# Persönliche Aktivitäten in ConnectED 3.0

## Daten und Grenzen

Start und Entdecken nutzen die gefilterten Kontodaten. Eigene oder bereits belegte Angebote sowie ausgeblendete, abgelaufene und geschlossene Inhalte kommen nicht in die Auswahl. Pro passendem Interesse gibt es fünf Punkte, je Thema aus der bisherigen Aktivität zwei. Passende Nachhilfe erhält acht Punkte, gemeinsame freigegebene Profilthemen je vier. Zuerst wird je Kategorie ein Treffer gezeigt. Gleichstände werden nach Kategorie, Termin oder Erstellungsdatum und ID aufgelöst. Die Spiele sind eine allgemeine Pausenoption, bei sozialem Interesse wird das gemeinsame Schachspiel vorgeschlagen.

Das Verzeichnis nutzt ausschließlich `list_public_profiles`. Nur zurückgegebene Interessen und Schulen werden gefiltert. Es gibt keine Klassenstufe im Verzeichnis. Die Checkliste schreibt keine Freigaben. Sie erscheint auf der Startseite während der ersten sieben Tage nach Kontoerstellung und bleibt unter „Mein Bereich“ erreichbar.

## Hinweise und Merkliste

Die Glocke zeigt den letzten vollständig geladenen Stand. Beim Öffnen über die Glocke und beim Aktualisieren lädt die App neu. Es gibt keine Hintergrundzustellung. Bei Teilausfällen entfällt die Zahl. Die Liste enthält aktuelle Vorgänge und ist kein Verlauf. Einzelne Meldungen können gelesen oder ungelesen markiert werden.

- Events nutzen die vorhandenen Anmeldungen, den Termin und den Status. Erinnerungen gelten für die kommenden sieben Tage. Änderungen beziehen sich auf zuvor beobachtete Termine und Status.
- Nachhilfe verwendet die eigenen Anfragen und die vorhandene Merkliste aus 011.
- Projekte verwenden 013. Die Teamabfrage für eigene offene Projekte beschränkt sich auf Zeitpunkte offener Anfragen. Bei eigenen Mitgliedschaften ist nur das Anfragedatum verfügbar. Ablehnungen werden nur angezeigt, wenn eine zuvor in diesem Browser beobachtete Anfrage durch `project_get_overview` als abgelehnt bestätigt wird.
- Im Browserspeicher stehen pro Ziel und Konto nur Kennungen, Zeitangaben und Zustandsmarkierungen. Keine Namen, Nachrichtentexte oder Profildaten. Beim Löschen des Speichers sowie auf einer anderen Preview-Domain sind lokale Lesemarkierungen, Event- und Ideenmerkliste, Vergleichsstände und Checkliste nicht verfügbar. Lokale Daten sind keine Zugriffsberechtigung. In der Merkliste werden nur aktuell sichtbare, aktive Inhalte aufgelöst.

Keine neue Migration oder Änderung der Berechtigungen. Die Tests in `tests/activity.test.js` und `e2e/activity.spec.js` verwenden ausschließlich fiktive Daten und simulierte Schnittstellen. Für lokale Screenshots der Testoberfläche kann `CONNECTED_SHOTS` auf ein Verzeichnis außerhalb des Repositorys zeigen.
