# Sporen Vergelijken

Oefen met krassporen en hulzen onder een nagebootste vergelijkingsmicroscoop: schuif of draai twee sporen tot de lijnen doorlopen en trek een conclusie. Elk antwoord wordt meteen nagekeken.

*English: practise comparing striated toolmarks and cartridge cases under a simulated comparison microscope, with an answer key for every exercise. Use the English button at the top right.*

<!-- screenshots:start -->
<picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/overview-dark.png"><img src="docs/screenshots/overview.png" alt="Twee krassporen naast elkaar in Sporen Vergelijken, met de overeenkomende lijnen aangegeven" width="1200"></picture>

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/cases-dark.png"><img src="docs/screenshots/cases.png" alt="Een gevonden huls en een proefhuls naast elkaar" width="1200"></picture>
<!-- screenshots:end -->

**Alle sporen en hulzen zijn door het programma gemaakt. Er zit niets uit echte zaken in.**

## Gebruiken

1. Download `Toolmark-Practice.html` bij [Releases](../../releases/latest).
2. Dubbelklik op het bestand. Het opent in je browser.
3. Kies bovenaan een soort oefening.

Installeren is niet nodig.

## Wat het kan

- **Lijnen tellen:** klik de lijnen aan die over de scheidslijn doorlopen en bepaal of ze voldoen aan het CMS-criterium (*consecutive matching striae*).
- **Krassporen:** schuif het proefspoor tot het past en kies identificatie, geen uitsluitsel, uitsluiting of ongeschikt.
- **Hulskenmerken:** benoem de vorm van de slagpinindruk, het patroon van de stootbodem en de plek van de uitwerper.
- **Hulzen:** draai de proefhuls tot de stootbodemafdrukken doorlopen en trek een conclusie.
- **Licht:** draai de lichtbron en zie hoe lijnen verschijnen en verdwijnen.
- **Drie niveaus:** op het hoogste niveau zijn sporen klein en ruw, en komt er gereedschap uit dezelfde serie voor met dezelfde bewerkingslijnen (subklassekenmerken).
- **Codes:** een code zoals `T2-4821` geeft altijd dezelfde oefening, zodat je die kunt delen.

## Hoe de sporen ontstaan

Elk gereedschap is een lijst met richels en groeven. Voor ieder spoor vallen er lijnen weg, komen er lijnen bij en verschuift alles een klein beetje. Daaruit maakt het programma een hoogtekaart, die het van opzij belicht. Het antwoord komt uit de lijst en niet uit het plaatje, dus het staat vast, ook als het spoor slecht is.

Bij verschillend gereedschap zoekt het programma de stand waarin de sporen toevallig het best passen. Zo zie je dat losse overeenkomsten ook dan voorkomen.

## Waar je op moet letten

- Dit is oefenmateriaal, geen opleiding tot deskundige. Gebruik het niet voor zaken.
- Het beeld is eenvoudiger dan echt: de lijnen zijn recht en regelmatig. Indruksporen van gereedschap, kamersporen, sporen van de rand van het slagpingat en kogels zitten er niet in.
- De vier conclusies komen uit de Amerikaanse AFTE-schaal. Het NFI schrijft conclusies als waarschijnlijkheid.
- Het CMS-criterium wordt niet door alle onderzoekers gebruikt. Bij hulzen geeft het programma alleen het aantal gelijke lijnen.
- Eigen keuzes van dit programma: lijnen zijn gelijk binnen 0,012 mm, een identificatie telt alleen als de sporen binnen 0,025 mm of 2,5° goed liggen, en de verdeling van de soorten zaken.
- Oefeningen waarin ander gereedschap toevallig aan het CMS-criterium voldoet, worden overgeslagen. In het echt kan dat voorkomen.
- Getest in Chromium, op computerformaat en telefoonformaat. Niet getest in Firefox en Safari, en niet beoordeeld door een deskundige.

## Internet en updates

Alles gebeurt op je eigen apparaat; ook je resultaten blijven daar. Het programma kijkt hoogstens één keer per dag bij GitHub of er een nieuwe versie is; uitzetten kan bij *Uitleg*. Met *Bijwerken* vervangt het zichzelf in Chrome en Edge. In andere browsers download je zo het nieuwe bestand.

## Bronnen

- [NIJ: AFTE Range of Conclusions](https://nij.ojp.gov/nij-hosted-online-training-courses/firearms-examiner-training/module-13/afte-range-conclusions), voor de vier conclusies
- [NIJ: Pattern Identification](https://nij.ojp.gov/nij-hosted-online-training-courses/firearms-examiner-training/module-13/pattern-identification), voor het CMS-criterium van Biasotti en Murdock (1997)
- [NIJ: Physical Characteristics](https://nij.ojp.gov/nij-hosted-online-training-courses/firearms-examiner-training/module-09/physical-characteristics) en [Possible Toolmarks](https://nij.ojp.gov/nij-hosted-online-training-courses/firearms-examiner-training/module-09/possible-toolmarks), voor klasse-, subklasse- en individuele kenmerken en sporen op hulzen
- [National Academies: Ballistic Imaging, hoofdstuk over vuurwapens en munitie](https://www.nap.edu/read/12162/chapter/4), voor de vormen van slagpin, stootbodem en uitwerper
- [Franklin en Morris (2024)](https://dr.lib.iastate.edu/entities/publication/06439249-f94e-457c-92ec-5054dd95a56a), over subklassekenmerken op stootbodems
- [NFI: vakbijlage Vergelijkend spraakonderzoek](https://www.forensischinstituut.nl/sites/default/files/bijlage/2025-12/Vakbijlage-Vergelijkend-Spraakonderzoek-v1-okt2016.pdf), voor de waarschijnlijkheidstermen

## Voor ontwikkelaars

JavaScript in één HTML-bestand, omdat je er dan zonder installatie mee kunt oefenen, ook op een telefoon. Er zijn geen dependencies. `marks.js` maakt en belicht de sporen, `exercise.js` maakt en scoort de oefeningen, `view.js` is de microscoop en `app.js` de rest van het scherm. De bestanden die met `kit` beginnen komen uit [tool-starter](https://github.com/svgbml/tool-starter).

```
node --test       # tests
node build.js     # maakt dist/Toolmark-Practice.html
node look.js      # maakt de oefeningen in een browser en bewaart schermafbeeldingen (heeft Playwright nodig)
```

Een wijziging in `marks.js` of `exercise.js` kan bestaande codes een andere oefening geven.

Nieuwe versie uitbrengen: verhoog `version` in `tool.js`, pas `release-notes.md` aan en start bij *Actions* de workflow *Release*. Die maakt de release en zet het programma op de branch `program`, waar de updater kijkt. De updater werkt alleen als de repository openbaar is.
