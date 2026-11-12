# Erweiterung: Client-Side Rendering (CSR)

Dieses Repository stammt aus Vepsäläinen, Hellas & Vuorimaa (2023), *Implications of Edge Computing for Static Site Generation* (arXiv:2309.05669, Referenz [10]). Es vergleicht SSG, Edge-SSR und Edge-SSR mit ISR. Wir ergänzen eine **CSR-Variante** und ändern die Methodik des Papers dabei so wenig wie möglich.

## Was gleich bleibt (Methodik von [10])

| Aspekt | Paper [10] | CSR-Erweiterung |
|---|---|---|
| Testseite | Blog: Übersicht mit 100 Links und Einzelseiten | identisch (`content.ts`, 100 Posts) |
| HTML-Markup | ES-Templates (`templates/vanilla.ts`) | dieselben Template-Funktionen, nur im Browser ausgeführt |
| Styling, Bilder | keine | keine |
| Simulierte Server-Logik | feste Verzögerung von 100 ms pro Server-Request | die CSR-Daten-API hat dieselbe Verzögerung von 100 ms und dieselbe Datenabfrage (`/api/posts`) wie die SSR-Routen |
| Hosting | Cloudflare Pages (Static Hosting und Functions) | Cloudflare Pages: HTML-Gerüst statisch, API als Pages Function |
| Lighthouse | Playwright + Lighthouse, Formfaktor `mobile` (gedrosselt), 5 Läufe, Übersichtsseite und Einzelseite | identisch (`tests/blog.spec.js`) |
| Kennzahlen | FCP und Server Response Time, Lauf 1 separat, Median und Durchschnitt über Läufe 2–5 | identisch; LCP wird zusätzlich ausgegeben |
| Autocannon | 30 s pro Variante, Übersichtsseite, Latenz-Perzentile | identisch; bei CSR zusätzlich die Daten-API |

## Aufbau der CSR-Variante

- `csr/build.ts` erzeugt `dist/csr/`:
  - `app.js`: das Client-Bundle, gebaut mit esbuild, minifiziert. Es enthält dieselben Template-Funktionen wie SSG und SSR.
  - `posts/index.html` und `posts/<id>/index.html`: ein leeres HTML-Gerüst mit gleichem `<head>`, aber leerem `<body>`.
- `csr/client.ts` lädt die Daten von der API, rendert mit dem Template und ersetzt den `<body>`. Das entstehende DOM ist damit identisch mit dem der SSG- und SSR-Seiten.
- `functions/api/csr/posts/index.ts` liefert `[{id, title}]` für die Übersichtsseite. Das sind genau die Felder, die das Übersichts-Template nutzt.
- `functions/api/csr/posts/[id].ts` liefert einen einzelnen Post.

## Designentscheidungen (in der Arbeit begründen)

1. **Gerüst an denselben Pfaden wie SSG statt SPA-Rewrite.** Das HTML-Gerüst wird für jede Route als statische Datei geschrieben, so wie bei SSG. Es gibt keine `_redirects`-Regel und keine Function vor dem Gerüst. Ein Unterschied zu SSG kann also nicht vom Ausliefern kommen, sondern nur von der Rendering-Art.
2. **Leerer `<body>`.** Echte CSR zeigt nichts an, bis der Client gerendert hat. Ein "Loading…"-Text würde den FCP künstlich verbessern.
3. **100 ms Verzögerung in der API.** In [10] hat jede Variante, die zur Laufzeit Server-Logik ausführt, 100 ms Verzögerung. Bei CSR läuft die Server-Logik in der Daten-API.
4. **Keine clientseitige Navigation.** Lighthouse lädt jede gemessene URL ohnehin komplett neu. Ein Client-Router würde die Messung nicht verändern.
5. **CSR nur auf Cloudflare.** Auf Netlify bräuchte das Gerüst eine API auf einem anderen Server (Cross-Origin). Das wäre eine zusätzliche Störgröße. Die Netlify-Messung in [10] diente nur dem Plattformvergleich bei SSG.

## Interpretation der Kennzahlen

- **Server Response Time (SRT)** misst nur das erste HTML-Dokument. Bei CSR ist das das statische Gerüst. Die SRT von CSR wird deshalb ähnlich wie bei SSG ausfallen und sagt **nicht** aus, wann Inhalt sichtbar ist.
- **FCP und LCP** enthalten bei CSR das Laden von `app.js`, den API-Aufruf mit 100 ms Verzögerung und das Rendern. Das sind die entscheidenden Kennzahlen für den Vergleich.
- **Autocannon:** "CF CSR shell" entspricht der Last auf dem statischen Host, "CF CSR API" der Last auf der Server-Logik. Die API ist mit "CF SSR" vergleichbar.

## Abweichungen vom Original-Code

- **Median-Berechnung korrigiert.** Das Original nahm den mittleren Wert der Läufe 2–5 in der Reihenfolge, in der sie liefen, ohne vorher zu sortieren. Das ist kein Median. Jetzt wird vorher sortiert. Das betrifft auch die alten Varianten. Für einen Vergleich mit den Zahlen aus [10] sollte das in der Arbeit erwähnt werden.
- `range()` in `tests/utils.js` hatte keinen Standardwert, deshalb brach `printCSV()` ab. Das ist behoben.
- Run-Dateien werden numerisch sortiert, damit Lauf 10 nicht vor Lauf 2 kommt.
- Die Ziel-URLs lassen sich über `CF_URL` und `NETLIFY_URL` einstellen. Standard sind die Deployments der Autoren, die **keine** CSR-Variante enthalten.
- Die CSR-Spalte hängt **hinten** an der CSV- und LaTeX-Ausgabe. Die ursprünglichen Spalten bleiben an ihrer Position.

## Ablauf

```bash
nvm use                      # Node 16 laut .nvmrc
npm install

# Lokal testen (Cloudflare Pages Dev-Server mit Functions)
npm run preview              # baut dist/ (SSG + CSR) und startet http://127.0.0.1:8788
#   /vanilla/posts/   SSG
#   /edge/posts/      SSR
#   /edge-with-isr/posts/  ISR (braucht KV-Namespace PAGE_CACHE)
#   /csr/posts/       CSR

# Deployen (eigenes Cloudflare-Konto, Gratis-Plan reicht)
npx wrangler login           # einmalig, öffnet den Browser
npm run cf:setup-kv          # legt COMMENTS + PAGE_CACHE an, schreibt IDs in wrangler.toml
npm run cf:create-project    # legt das Pages-Projekt "ssg-benchmark" an (einmalig)
npm run cf:deploy            # baut dist/ und lädt dist/ + functions/ hoch
# Danach einmalig im Dashboard (Workers & Pages > ssg-benchmark > Settings > Functions):
#   - KV namespace bindings (Production): COMMENTS -> worker-COMMENTS,
#                                         PAGE_CACHE -> worker-PAGE_CACHE
#   - Compatibility date (Production): 2023-01-12
# Wrangler 2 liest für Pages die Bindings NICHT aus wrangler.toml.
# Nach dem Ändern der Settings einmal neu deployen (npm run cf:deploy).

# Messen (vor jedem Lauf den ISR-Cache leeren!)
npm run cf:clear-isr
CF_URL=https://<projekt>.pages.dev NETLIFY_URL=none npm run playwright
CF_URL=https://<projekt>.pages.dev NETLIFY_URL=none npm run autocannon
```

## Grenzen (wie in [10])

- Gemessen wird von einem einzigen Standort aus, also nicht global.
- Das Szenario ist künstlich: kein CSS, keine Bilder, 100 Posts.
- Die Plattform ist eine Black Box.

Für unsere Forschungsfrage kommen danach zwei Variablen hinzu: Anzahl der Posts (`getPosts(n)`) und Last (gleichzeitige Verbindungen bei Autocannon). Das ist die nächste Erweiterung.
