# 0069 — Structures and colony building

Status: Accepted
Date: 2026-12-15
Area: Design
Resolves: Q72
Related: [0038](0038-resources-and-materials.md), [0055](0055-department-mechanics.md), [0062](0062-no-win-audit-floors.md), [0065](0065-the-home-world.md), [0066](0066-milestones.md), [0067](0067-hands-on-play.md), [0068](0068-logistics.md)

## Context
Q72 asked what can be built and what it needs. Since it was opened, the home world (regions, workers, habitability), milestones, hands-on play and logistics have all been settled, and each feeds into building.

## Decision

### The umbrella (developer's vision)
- **Colony building is one of the largest facets of the game: the feel of a modern city-builder, in space.** The Commander builds societies in a strange new galaxy, on worlds unlike Earth, and builds each colony the way they like.
- **A real civilization, not only an industry.** Beyond power, mining, refining, farming, hunting and stations, colonies need the services of a real society: **medical care, police and security, fire and hazard response, education for children, death care**, utilities, culture, commerce and government.
- **Every department is supported by structures.** Each department has buildings for its work, and the colony's services cradle a growing civilization.
- **Many worlds, not one build area.** The Commander can build on **any celestial body that isn't already inhabited**: planets, moons, asteroids, stations in orbit.
- **Specialization and interdependence.** Worlds differ, so colonies specialize and depend on each other through Logistics ([0068](0068-logistics.md)). For example: a small moon that can't grow food runs a mining and refining colony and ships ore to a farming world; the farming world ships food back. Supply sharing between a Commander's own colonies runs on supply routes and stock rules.

### 72a. Where structures go
- Each **region** of a world has build space set by its size and terrain. Each body has a few **orbital slots** for stations.
- The vessel has **fixed module slots** (onboard refinery, fabricator, lab) that are upgraded, never built.
- Hostile worlds and asteroids take outposts only.

### 72b. Who builds, and how
Engineering builds, as a timed task. **Materials must be at the site**, so building far away means hauling first. More crew can speed big builds.

### 72c. Staffing
Colony structures need **workers**. Outposts with no population run only **automated** structures (extractors, refineries, depots) at lower output. Understaffed structures run slower; they never simply stop.

### 72d. Power
Each site has a **power balance**: generators against consumers, calculated, not stored. Running short slows structures; it never shuts them off.

### 72e. Upkeep
Light maintenance in common materials, plus power. Unpaid upkeep slowly degrades output. Nothing breaks while the Commander is offline.

### 72f. Tiers
Structures have **Mark I–III**, upgraded in place, unlocked by department levels and milestones, needing rarer components. **A department's level structure is its building:** Science level 3 means a Mark III Lab.

### 72g. Damage
States: **Operational, Damaged, Disabled.** Repairs take materials and time. **Essential structures can never be destroyed** (the home world's colony modules, first habitats and farms); when disabled they return through time-only emergency repair ([0062](0062-no-win-audit-floors.md)). Structures at a lost holding become salvage.

### 72h. Hands-on layer: colony layout
- Puzzle type: **placement with neighbor effects.** Structures affect their neighbors (a power plant boosts an adjacent refinery; a refinery's pollution hurts a farm beside it; homes near hazards lose favor). Terrain shifts results (geothermal vents, unstable ground).
- A **projection** shows a site's output, power, favor and risk before building.
- **Baseline: A.R.I. Standard Layout** places structures automatically, decently.
- **Artifact:** a saved **Layout template**, reusable on similar regions across holdings.
- Component prototyping (swapping alternate materials into a recipe) is parked for later.

### 72i. Components
About 14 generic components, made at a **Fabricator** (the vessel has a small one): Structural Frame, Hull Plating, Habitat Panels and Seals, Wiring, Circuit Boards, Sensors, Machinery, Power Cells, Coolant Systems, Shielding, Superconductors, Medical Supplies, Weapon Systems, and Jump Drive Parts (special).

### 72j. Structures (expanded at the developer's request)
The full list lives in [colonies](../mechanics/colonies.md). It covers housing, utilities (water, air, climate, waste), power, food, health, safety (security, fire and hazard response, shelters), education, death care, culture and morale, commerce, industry, transport, logistics, government, communications, science, genetics, defense, orbital structures and terraforming, with a building for every department. Names are working names.

## Alternatives considered
- **One build area per Commander:** loses the specialization between worlds that makes Logistics matter.
- **Industry-only structures:** a colony would be a factory, not a society.
- **Structures that stop when short of staff, power or upkeep:** creates offline death spirals (rule 11).

## Consequences
- New mechanics doc: [colonies](../mechanics/colonies.md).
- The colony simulation needs its own design pass (Q100): build-space granularity, zoning versus direct placement, citizen needs and service coverage, and what unmet needs do.
- Recipes, build times, build space, power numbers and upkeep go to Q99, after the materials list (Q76).
- Ships and squads are built at the Shipyard and Barracks; their types are Q90.
