# Connected – CI, Reviews und Vercel

## Ablauf für Änderungen

1. Vom aktuellen `main` einen Arbeitsbranch anlegen. Änderungen auf diesen Branch pushen und einen Pull Request (PR) nach `main` öffnen.
2. Unter **Checks** beide Jobs prüfen. Der [Workflow](../.github/workflows/ci.yml) läuft bei Branch-Pushes außerhalb von `main` und bei PRs nach `main`. Bei einem offenen PR können zwei Läufe erscheinen. Der PR-Lauf prüft das gemeinsame Ergebnis mit dem Zielbranch. Ein neuer Stand ersetzt ältere Läufe desselben Ereignisses und Git-Refs.
3. Bei Fehlern den roten Schritt öffnen, lokal korrigieren und erneut auf den Arbeitsbranch pushen. Die andere Plattform läuft auch nach einem Fehler weiter.
4. Preview und Änderungen prüfen lassen. Erst nach Freigabe und erfolgreichen Checks über den PR mergen. Vercel baut den Stand von `main` mit den Production-Einstellungen neu. GitHub Actions veröffentlicht keine Dateien.

## GitHub einmalig einrichten

Im Repository unter **Settings → Actions → General** prüfen, dass Actions sowie `actions/checkout` und `actions/setup-node` erlaubt sind. Für CI werden keine Repository-Secrets benötigt. Den Arbeitsbranch mit dem Workflow pushen, einen PR nach `main` öffnen und die Checks einmal durchlaufen lassen.

Unter **Settings → Rules → Rulesets** ein aktives Branch-Ruleset für `main` anlegen. Vor dem ersten Merge prüfen, dass es wirklich auf `main` greift.

- **Require a pull request before merging** mit mindestens einer Freigabe durch eine andere berechtigte Person. Dafür muss ein zweiter Reviewer verfügbar sein. Alte Freigaben bei neuen Änderungen verwerfen und offene Diskussionen vor dem Merge klären.
- **Require status checks to pass** mit den beiden ausgeführten Checks aus GitHub Actions. Bei der Auswahl die Namen im PR abgleichen.
  - `Connected (ubuntu-latest)`
  - `Connected (windows-latest)`
- **Require branches to be up to date before merging** einschalten. Force-Pushes und Löschen blockieren. Keine allgemeinen Bypass-Rechte vergeben.
- Bei Änderungen am Workflow die Prüfkommandos und Berechtigungen im Review kontrollieren. Beim Umbenennen der Jobs auch das Ruleset anpassen.

Beim ersten PR unter **Checks** und im Merge-Bereich kontrollieren, dass vor der Freigabe kein Merge möglich ist. Ohne aktives Ruleset erzwingt die Workflow-Datei allein keinen Review.

## Vercel einmalig prüfen

- Im bestehenden Projekt unter **Git** die Verbindung mit dem richtigen GitHub-Repository prüfen. In **Environments** ausschließlich `main` als Production Branch festlegen. Andere Arbeitsbranches sollen Preview-Deployments erhalten. Projektstamm mit `vercel.json`, Build `npm run build`, Ausgabe `dist`.
- Unter **Environment Variables** die Bereiche Production und Preview einschließlich branchspezifischer Überschreibungen getrennt prüfen. Echte Produktionswerte ausschließlich Production zuweisen. Keine Zugangsdaten in PRs, Logs oder Git speichern. Alle `VITE_*`-Werte sind im Browser sichtbar.
- Für eine reine UI-Preview die drei CI-Werte aus dem Workflow im Bereich Preview setzen. Der Build verlangt den freigegebenen öffentlichen Host. Der Schlüssel ist ein ungültiger Platzhalter, die Registrierung ist deaktiviert. Login und Mitgliederdaten sind damit nicht testbar. Die Preview kann den öffentlichen Host dennoch kontaktieren. Keine echten Anmeldedaten eingeben. Für Backend-Tests braucht es ein getrenntes Testprojekt und eine ausdrücklich angepasste Build-Freigabe. Auch das frühere Staging-Projekt ist heute produktiv.
- Preview-Zugriff über Deployment Protection beschränken. Beim Test-PR die Vorschau-URL und den zugehörigen Commit prüfen. In Vercel muss der neue Stand als **Preview** erscheinen und die Produktionsdomain beim bisherigen Deployment bleiben.
- Eine Preview kann bereits während der CI entstehen. Keine Test-Previews manuell nach Production befördern. Rechte für direkte Production-Deployments und Promotions begrenzen, da diese das GitHub-Ruleset umgehen können.

## Lokale Prüfung

Die Version aus [`.nvmrc`](../.nvmrc) und das mitgelieferte npm verwenden. `npm ci` ersetzt das lokale `node_modules` und installiert den Lockfile-Stand. In einem frischen Checkout die drei `VITE_*`-Werte aus dem Workflow sowie `CI=true` nur im aktuellen Prozess setzen. Dann die folgenden Kommandos einzeln in dieser Reihenfolge ausführen.

```sh
npm ci
npm test
npm run check:public
npm run build
```

Unter Windows bei gesperrtem PowerShell-Skript `npm.cmd` verwenden. Der Build prüft zusätzlich die erzeugten Dateien. Das Test-Bundle in `dist/` ist nur für die lokale Prüfung gedacht. Bei Updates die Node-Version und die auf vollständige Commit-IDs festgelegten Actions gemeinsam prüfen.

Weitere Hinweise stehen in der [Build-Dokumentation](PUBLIC_BUILD.md), den [GitHub-Regeln](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/available-rules-for-rulesets), der [Vercel-GitHub-Integration](https://vercel.com/docs/git/vercel-for-github) und der [Vercel-Dokumentation zu Umgebungsvariablen](https://vercel.com/docs/environment-variables).
