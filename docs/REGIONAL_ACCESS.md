# ConnectED in Ankara und Deutschland

Stand 02.01.2027 · Staging · [Release-Freigabe](RELEASE_3.md)

## Kurztest für Kerem und Ege in der Türkei

Testet gemeinsam alle vier Kombinationen mit derselben [geschützten Staging-Preview](https://connected-git-feat-connected-3-interactions-kerem-sirakaya.vercel.app/). Das Projektteam bestätigt vorher den Commit und den Zugang. Während des Tests keinen neuen Build starten. Wer welches Gerät übernimmt, könnt ihr tauschen.

| Test | WLAN | Mobile Daten |
|---|---|---|
| Kerem · iPhone mit Safari | offen | offen |
| Ege · Android mit Chrome | offen | offen |

1. Verwendet eure normalen, erlaubten Anschlüsse. Im WLAN prüfen, dass das Gerät wirklich WLAN nutzt. Für den Mobiltest WLAN ausschalten. Bei Sperrhinweis oder Zertifikatswarnung abbrechen und die zuständige IT informieren. Keine Umgehung versuchen.
2. Öffnet die Preview und ladet sie neu. Bei Vercel-Login ohne eigene Berechtigung **SSO** eintragen und aufhören. Mit Zugang muss **STG** oder **STAGING** sichtbar sein. Fehlt die Kennzeichnung, nicht anmelden.
3. Öffnet direkt [Login](https://connected-git-feat-connected-3-interactions-kerem-sirakaya.vercel.app/login) und [Community](https://connected-git-feat-connected-3-interactions-kerem-sirakaya.vercel.app/community). Neu laden und Navigation antippen. Prüft, ob die App reagiert und keine öffentliche Registrierung anbietet.
4. Nur mit zugewiesenem Testkonto anmelden. Mein Bereich, Benachrichtigungen, Nachhilfe und Projekte öffnen. Bei einem Fehler nur den Schritt und Fehlercode notieren. Abmelden. Kein eigenes Konto anlegen.
5. Für jede Tabellenzelle getrennt melden, z. B. `Datum/Uhrzeit TRT | Stadt | Gerät/Browser | WLAN oder Mobilfunk | Seite | Login | Daten | Fehlercode`. Fehlende Tests als offen markieren. Keine Zugangsdaten, IPs, Nachrichten, Token-Links oder Kontoscreenshots teilen.

Für die Freigabe müssen alle vier Kombinationen die App samt Daten laden. Ein SSO-Hinweis bestätigt nur den Zugriffsschutz. Bei Ausfällen das Ergebnis mit dem gleichen Commit an einem genehmigten Kontrollanschluss vergleichen.

## Was wir wissen

Auf dem Windows-Testgerät sind Standort, Zugangsnetz und ein eventueller Proxy unbekannt. Die Beobachtungen aus Ankara (unterschiedliche Erreichbarkeit, TLS-Fehler) und Deutschland (zuverlässig) sind Nutzerberichte. Für **keinen** der Anbieter liegt hier eine kontrollierte Messreihe aus beiden Ländern vor.

Messung 17:22 UTC mit `npm run check:region` auf dem Feature-Branch vor dem Push:

| Schicht | Vercel-Branch | Supabase Staging |
|---|---|---|
| DNS | 2 A, AAAA ENODATA, Windows IPv4 | 2 A, AAAA ENODATA, Windows IPv4 |
| HTTPS mit Hostnamenprüfung | TLS 1.3, Zertifikat gültig bis 31.03.2027, Edge cdg1 | TLS 1.3, gültig bis 20.02.2027, Edge CDG |
| Erste Verbindung inklusive DNS/TCP bis TLS / erste Antwort | 67 / 108 ms, HTTP 302 zu Vercel SSO | 30 / 71 ms, HTTP 401 ohne Key auf Auth Health |
| Anwendung | Auch Login, Reset, Community und Chat hinter SSO. Kein anonymer Asset-Test möglich. | Auth Settings 200, PostgREST HEAD ohne Zeilen 200, WebSocket mit Phoenix-Heartbeat bestätigt |

Das sind Einzelmessungen. Die Edge-Kürzel deuten auf Paris hin, sie lokalisieren weder Nutzer noch Datenbank. Die Antworten belegen keinen nativen IPv6-Pfad. Bei fehlendem AAAA auf einem Anschluss kann ein anderer Resolver andere Antworten liefern. Ein IPv6-only-Netz braucht für reine IPv4-Ziele funktionierende Übersetzung. Ein 302 zum Zugriffsschutz ist eine gültige HTTPS-Antwort, aber kein erfolgreicher Seitenaufruf.

**Staging am 02.01.2027.** Die ursprünglich offene Anmeldung neuer Konten wurde in Supabase gesperrt. E-Mail-Login bleibt möglich. Beide direkten Registrierungsversuche wurden serverseitig abgelehnt. [Prüfprotokoll](STAGING_RUNBOOK.md#phase-51--staging-am-02012027).

[İFÖD dokumentiert für vercel.app eine BTK-Entscheidung vom 27.03.2024](https://ifade.org.tr/engelliweb/vercel-erisime-engellendi-2/) und [eine frühere vom 06.12.2023](https://ifade.org.tr/engelliweb/vercel-erisime-engellendi/). Auch [netlify.app](https://ifade.org.tr/engelliweb/netlify-erisime-engellendi/) und [pages.dev](https://ifade.org.tr/engelliweb/cloudflare-pages-erisime-engellendi-2/) waren betroffen. Das belegt ein gemeinsames Risiko bei Anbieter-Domains. Aktuelle Geltung, Ursache eines konkreten Fehlers und Anschluss des Betroffenen sind offen. [Supabase beschreibt vergleichbare Netzprobleme](https://supabase.com/blog/navigating-regional-network-blocks) ohne damit einen Ausfall dieses Projekts in der Türkei zu belegen.

Ein Abbruch vor dem ersten HTTP-Dokument liegt vor dem Start von React. Mögliche Ursachen sind lokale Namensauflösung, Schulfilter, TLS-Inspektion, Zertifikatskette oder Gerätezeit, Routing oder eine regionale Beschränkung. Lädt die Seite, aber die Anmeldung scheitert, zuerst Auth, anschließend REST und WSS getrennt beurteilen. Ein Wechsel der Frontend-Domain ändert weder zwingend das CDN-Netz noch den Supabase-Endpunkt.

### Technische Diagnose für das Team

Node laut `.nvmrc` und `npm ci`. `npm run check:region` nutzt ausschließlich obigen Branch-Alias und den festen Staging-Host. Kein Redirect, Login oder Kanalbeitritt. DNS über Windows und DNS-Abfragen, TLS je angebotener Adressfamilie und fünf HTTP-Pfade. Bei freiem Zugriff prüft es den SPA-Einstieg, JS-MIME, Startdateien und Projektmarker. Für Auth/REST/Realtime ist die geprüfte lokale Staging-Datei erforderlich. Exit 0 bedeutet Transport und SPA ok, 2 bedeutet Backend erreichbar und Frontend hinter SSO. Beide Ergebnisse erfordern gesperrte Registrierung, deaktivierte anonyme Konten und aktivierten E-Mail-Login. Exit 1 bedeutet Abweichung oder unvollständige Prüfung. Ein Heartbeat prüft keine RLS-Zustellung.

| Beobachtung | Nächster erlaubter Prüfschritt |
|---|---|
| NXDOMAIN, Timeout, unerwartete Antworten | IT prüft Resolver und Richtlinien des Anschlusses. CDN-Adressen dürfen variieren. |
| A/AAAA vorhanden, TLS scheitert | Gerätezeit, Zertifikatsaussteller und Hostnamen durch IT prüfen. TCP-Timeout und TLS-Fehler getrennt erfassen. |
| TLS ok, 302 / 403 / 451 | SSO-Ziel oder formellen Sperrhinweis einordnen. [Vercel-Diagnose](https://vercel.com/docs/domains/troubleshooting). |
| HTML 200, JS 404 oder HTML statt JS | Prüfen, ob HTML und Assets gemeinsam veröffentlicht sind. HTML neu validieren, nur gehashte Assets lange cachen. |
| Auth ok, REST fehlerhaft oder WSS bricht ab | HTTP-Status, Projektzuordnung und Berechtigung prüfen. IT prüft WebSocket-Unterstützung. Keine Policies lockern. |

## Auswahl eines zweiten Hosts

Alle Kandidaten können statische Vite-Dateien über HTTPS/CDN ausliefern. Für eine eigene Schul-Subdomain braucht es die Zustimmung der Schule, DNS-Zuordnung, Eigentumsprüfung und ein gültiges Zertifikat beim Anbieter. Schätzung für einen kleinen Test innerhalb der Kontingente jeweils **0 zusätzliche Hostingkosten**. Domain, Backend, Zugriffsschutz, Protokollierung und Mehrverbrauch separat kalkulieren. Vor Einrichtung Konditionen, Trägerschaft und Limits erneut bestätigen.

| Option | Freikontingent und Betrieb | Einordnung für Ankara / Deutschland |
|---|---|---|
| Vercel, eigene Domain | [Hobby, 100 GB Fast Data Transfer](https://vercel.com/docs/plans/hobby), Git-Previews, vorhandene SPA-Regel. [Nutzungsbedingungen](https://vercel.com/legal/terms) für institutionelle Nutzung klären. | Geringster Umbau. Deutscher Nutzerbericht positiv, Türkei ungeklärt. Eine eigene Domain garantiert keinen anderen Netzpfad. |
| Cloudflare Pages | [500 Builds/Monat, 20.000 Dateien](https://developers.cloudflare.com/pages/platform/limits/), [statische Abrufe frei](https://developers.cloudflare.com/pages/functions/pricing/). Git, [SPA ohne oberste 404.html](https://developers.cloudflare.com/pages/configuration/serving-pages/). | Einfach zu betreiben. Dokumentiertes Domainrisiko in TR, DE ungemessen. |
| Netlify | [Neue Free-Tarife](https://docs.netlify.com/manage/billing/billing-for-credit-based-plans/credit-based-pricing-plans/) mit 300 Credits/Monat, u. a. 15 je Site-Produktionsdeploy und 20/GB. Git, Rewrite in `netlify.toml`. | Viele Releases verbrauchen das Kontingent. Dokumentiertes Domainrisiko in TR, DE ungemessen. |
| Firebase Hosting (Spark) | [10 GB Speicher, 10 GB Transfer/Monat](https://firebase.google.com/docs/hosting/usage-quotas-pricing), statisch, CI/CLI, [Rewrite](https://firebase.google.com/docs/hosting/full-config). | Anderer Anbieter als Vercel. Kleiner Vergleichstest möglich. TR/DE offen, Zugriffsschutz separat lösen. |
| Azure Static Web Apps | [Free, 100 GB/Monat, 500 MB Speicher, 2 Domains](https://learn.microsoft.com/azure/static-web-apps/quotas). GitHub Actions, [navigationFallback](https://learn.microsoft.com/en-us/azure/static-web-apps/configuration) auf index.html, Assets ausnehmen. | Interessant bei vorhandenem Schulkonto mit zentraler Zugriffsverwaltung. Zusätzliche CI-Konfiguration. Beide Länder ungemessen. |

**Empfehlung.** Bestehende geschützte Vercel-Preview behalten. Wenn ein autorisiertes Schulkonto vorhanden ist, zuerst Azure mit geschütztem Testzugang vergleichen, alternativ Firebase Hosting mit nachgewiesenem Zugriffsschutz. Dieselben Assets und denselben Staging-Dienst verwenden. Erst nach Netztests und Genehmigung einen Anbieter wählen. Keine zweite Site eingerichtet. Ein Wechsel erfordert u. a. Prüfung von CDN-/Zugriffslogs, IP-Verarbeitung, Region, Unterauftragnehmern, Aufbewahrung, Zugriffsschutz und Schulverträgen. Der statische Host braucht keine Datenbankpasswörter.

## Konfiguration

- Vercel nutzt `npm run build:vercel` und `dist`. Systemvariablen einschalten. `VERCEL=1`, `VERCEL_ENV=preview|production`, optional gleiches `VERCEL_TARGET_ENV`. Kein DC-Override. Public ausschließlich über die drei Prozesswerte laut [Public Build](PUBLIC_BUILD.md). Kein lokaler Datei-Fallback.
- Alternative Anbieter nur als eigene, zugriffsgeschützte Staging-Site mit Build `npm run build:portable`, Ausgabe **dist-staging**. Niemals das allgemeine `dist` oder das Repository veröffentlichen. Keine Veröffentlichung aus fremden PRs. Im Anbieter selbst ausschließlich den freigegebenen Branch erlauben und automatisch erzeugte Neben-URLs ebenfalls schützen.
- Genau `DC_DEPLOY_TARGET=staging`, `VITE_SUPABASE_URL=https://zjwygmvzezjofoxaofhv.supabase.co`, `VITE_SUPABASE_PUBLISHABLE_KEY` aus diesem Projekt und `VITE_ENABLE_SIGNUP=false`. Keine globalen Überschreibungen. Der Build prüft zusätzlich den SHA-256-Fingerabdruck des bekannten öffentlichen Staging-Keys. Bei Rotation zuerst die Zuordnung unter Projektkontrolle prüfen, dann den Fingerabdruck in `scripts/deploymentEnv.mjs` im Review ändern und neu bauen. Keine privaten Schlüssel im Frontend.
- Netlify setzt [Kontext und Branch](https://docs.netlify.com/build/configure-builds/environment-variables/) selbst. Auch der Standardzweig der **separaten Staging-Site** heißt `feat/connected-3-interactions`. Pages liefert [CF_PAGES und CF_PAGES_BRANCH](https://developers.cloudflare.com/pages/configuration/build-configuration/). Andere CI setzt `DC_BUILD_BRANCH` aus dem tatsächlich ausgecheckten vertrauenswürdigen Branch, niemals als pauschale Konstante. Firebase nur mit explizitem separatem Projekt und `firebase.staging.json`. Keine Default-Projektbindung. Lokal `npm run build:staging` aus `.env.staging.local` ohne Shell-Overrides.
- HTML kurz cachen, gehashte Assets unveränderlich ausliefern. Für neue Hosts vorab exakte HTTPS-Origins und Pfade für Auth laut [Releaseplan](RELEASE_3.md) freigeben. Direkte Links, Neuladen und die tatsächlich ausgelieferten Dateien erneut prüfen. Eine SPA-Regel ersetzt keine Zugangskontrolle.
