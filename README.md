# Real Food UNC

A student-built case for cutting cosmetic and needless additives and refined seed oils from
**UNC Chapel Hill (Carolina Dining Services)**, and bringing back whole foods, backed by a full
catalogue of every dish served this semester.

Live site: **https://neilp211.github.io/realfood-unc/**

![Real Food UNC](docs/preview.png)

## The argument, in one line

We are not asking the dining hall to make dessert healthy. Cereal is cereal and cake is cake.
We are asking that the food that is *supposed* to be real (the chicken, the beef, the rice, and
the oil everything is cooked in) actually be real food, not a label full of additives.

The case is built to be **fair on purpose**: it praises the proteins Carolina Dining already does
honestly, and it openly lists the additives that are benign and should be left alone. That fairness
is what makes the real flags land.

## What is in here

- A **scrollable site** (`index.html`, `style.css`, `app.js`) in a bold "receipts" style:
  - **The receipts**: tiered additive flags pulled from Carolina Dining's own published ingredient
    labels (strong flags, worth-a-mention, do-not-attack, and credit-where-due).
  - **The oil**: a breakdown of the 90/10 refined-seed-oil blend and the most defensible
    processing arguments, with the contested biochemistry kept clearly labeled as theory.
  - **The catalogue**: a searchable, filterable table of every whole-food dish served this term.
- A **scraper** (`scripts/scrape.mjs`) that builds the dish inventory.
- The generated data (`data/dishes.json`, `data/meta.json`) and the verified claim copy
  (`data/claims.json`).

## Data and scope

- **Source**: the public Carolina Dining menu feed (via eatunc.com's data payloads). No login,
  no scraping of anything private.
- **Scope**: Spring 2026. The public feed only retains data from the start of the spring semester
  (2026-01-04) through early May, so that is the honest window. There is no full year to pull.
- **Coverage**: 117 menu days across Chase and Lenoir, 1,474 distinct dishes, 902 of them
  whole foods (proteins, dairy and animal products, rice/potatoes/beans, fruit, and vegetables).
  Ultra-processed items by nature (cereal, pastries, desserts, sodas, packaged convenience foods)
  are catalogued but excluded from the whole-food view, because reforming them is not the ask.

## Rebuilding the data

```bash
node scripts/scrape.mjs    # refetches the menu feed (cached under data/raw/) and rebuilds data/
```

## On the claims

Every additive and seed-oil claim on the site was run through an adversarial fact-check: each
claim was stress-tested by independent reviewers trying to refute it on both mechanism and
evidence/regulatory grounds. Claims that survived are stated plainly; contested mechanism claims
(deep PUFA and LDL-subfraction theory) are clearly marked as theory rather than settled fact.

This is a good-faith review by students who eat here, not an accusation of wrongdoing.
