# SSG Rendering Benchmark

Forschungsprojekt (FH Campus Wien, 3. Semester): Replikation des SSG-Benchmarks von [bebraw/ssg-benchmark](https://github.com/bebraw/ssg-benchmark), erweitert um eine Client-Side-Rendering-Variante (CSR) und eine Content-Variante mit 10-fachem Umfang.

- **Verglichen werden:** SSG (`vanilla`), SSR (`edge`), ISR (`edge-with-isr`) und CSR (`csr`), jeweils mit Standard-Content und mit 10-fachem Content (`/x10/`)
- **Deployment:** Cloudflare Pages, https://ssg-benchmark-6ct.pages.dev
- **Ergebnisse:** [`results/`](./results). Lighthouse-Audits als CSV, 5 Läufe pro Variante und Seite (Index/Post)
- **Design-Entscheidungen und Abweichungen:** [ERWEITERUNG-CSR.md](./ERWEITERUNG-CSR.md)

## Ausführen

```
npm install
npm run cf:deploy      # Build + Deploy auf Cloudflare Pages
npm run cf:clear-isr   # ISR-Cache vor jeder Messung leeren
npm run playwright     # Lighthouse-Messungen
```

Die vollständige Anleitung des Original-Repos steht [dort im README](https://github.com/bebraw/ssg-benchmark#readme).
