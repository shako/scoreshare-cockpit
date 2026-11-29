# ScoreShare Cockpit

Persoonlijke, actiegedreven Cockpit bovenop **GitHub Project 1** (*ScoreShare & RoutinePass*) over alle drie de repo's (`shako/FootShare`, `shako/scoreshare_website`, `shako/ScoreShareCloudFunctions`).

- **Live URL:** https://shako.github.io/scoreshare-cockpit/
- **Demo (zonder token):** https://shako.github.io/scoreshare-cockpit/?demo=1
- **Architectuur:** 100% statische PWA op GitHub Pages (€0 hosting). De browser praat rechtstreeks met de GitHub GraphQL & REST API via een persoonlijke token die uitsluitend lokaal in `localStorage` staat. Geen backend, geen secrets in deze repo.

## Functies

- **Jouw Acties (`Wacht op = Human`):** Gegroepeerd op actie (`Prototype kiezen`, `Testen & goedkeuren`, `Klaar voor release`), met exacte statusspecifieke 1-klik acties.
- **Split-view met live prototype:** Klik een `Prototype`-ticket aan en bekijk het klikbare HTML-prototype direct rechts in de iframe, inclusief `Goedkeuren & bouwen` of directe feedback.
- **Ideeën & `#later`-parkeerzone:** Snel ideeën loggen (standaard direct opgepikt, of met `#later` geparkeerd) en direct schakelen tussen direct prototypen en later.
- **Team / Pipeline overzicht:** Compact live zicht op wat AI/MacBook/Mac mini op dit moment bouwt of in QA heeft staan.
- **Desktop & iPhone PWA:** Split-view op Mac, master-detail + *Zet op beginscherm* op iPhone.
