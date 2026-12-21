# 0070 — The colony simulation

Status: Accepted
Date: 2026-12-15
Area: Design
Resolves: Q100
Amends: [0069](0069-structures-and-colony-building.md) (build space becomes a grid; "uninhabited" clarified)
Related: [0041](0041-disease-and-medicine.md), [0061](0061-no-unwinnable-states.md), [0062](0062-no-win-audit-floors.md), [0065](0065-the-home-world.md), [0067](0067-hands-on-play.md), [0068](0068-logistics.md)

## Context
[0069](0069-structures-and-colony-building.md) made colony building a city-builder in space, with a full society's services. Q100 asked how the simulation underneath works.

## Decision

### Where you can build
"Any uninhabited body" means any **region not held by an Enclave or another Commander**. A world with a Pre-spacefaring Enclave can still be shared under [0065](0065-the-home-world.md) 10p: the Commander builds only in free regions.

### 100a. A build grid in each region
Each region has a **build grid** of hex **plots**. Structures take one or more plots; neighbor effects ([0069](0069-structures-and-colony-building.md) 72h) work across the grid. The world map itself stays at the region level.

### 100b. Zoning plus direct placement
- The Commander places **services, industry and utilities directly.**
- **Housing and commerce grow in zones** the Commander marks out, driven by **demand**: people move in when there's food, jobs and services.

### 100c. Needs and coverage
- Colonists have **needs**: housing, food, water, air, power, health, safety, education, death care, leisure, faith and culture.
- Service structures **cover an area of the grid** with a capacity. Coverage shows as an **overlay**.

### 100d. Unmet needs
- Each unmet need raises a specific risk: **crime** (security), **fires and breaches** (hazard response), **outbreaks** (health), **unrest** (leisure and culture), and favor loss.
- **Rule 11:** these events are capped while the Commander is offline, like outbreaks ([0062](0062-no-win-audit-floors.md)), and none can cascade to collapse without warning.

### 100e. Education
Educated workers unlock **skilled jobs** (labs, electronics plants, academies) and raise output. An uneducated colony still works, lower on the tech curve.

### 100f. Death care
- Deaths need handling, or health and favor suffer.
- **How the dead are honored is a cultural choice**: burial, cremation, bio-reclamation, remembrance. Each has different land use and favor effects.
- The Hall of Remembrance can honor those lost on the exodus and on the derelict.

### 100g. Supply sharing between a Commander's own colonies
Automatic through stock rules once a route exists ([0068](0068-logistics.md)). No trade or currency between a Commander's own colonies: they share one civilization's stockpile network.

## Alternatives considered
- **Coarse slots per region:** too little room for a city-builder or for the layout puzzle.
- **Placing every building directly:** micromanagement at scale; zones let the colony grow itself.
- **Pure zoning:** takes away the Commander's hand in services and industry.
- **Uncapped unmet-need events:** offline death spirals (rule 11).

## Consequences
- The colony view is a hex grid per region, with zone painting and coverage overlays.
- Solvability: offline caps on crime, fire and unrest events; no cascade to collapse without warning.
- Numbers (grid sizes, plot footprints, demand, need weights, coverage radii and capacities, risk rates, education levels, death-care land use and favor) join Q99.
