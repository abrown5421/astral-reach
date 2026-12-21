# Materials: the master list

Status: **Canon** ([0043](../decisions/0043-material-list-size.md), [0044](../decisions/0044-material-list-additions.md), [0074](../decisions/0074-master-material-list.md)). Numbers (yields, rarity weights, recipes) are provisional (Q99, Q103).
Related: [resources](../mechanics/resources.md), [medicine](../mechanics/medicine.md), [Nutrillium](../story/nutrillium.md)

## How to read this

- **43 raw materials:** 35 real, 8 invented. **Nutrillium** (ore and NT-1 to NT-9) is listed separately and doesn't count toward the 43.
- **Raw** is what's collected. **Refined** materials and **components** are made from raw ones (lists below).
- **Rarity** also sets regrowth speed: Common regrows fastest, Very Rare slowest. Deposits renew rather than run out; only **Relic Alloy** is finite ([0073](../decisions/0073-regrowth.md)).

| Rarity | Where it's typically found |
|--------|----------------------------|
| **Common** | Every starting region (guaranteed basics) |
| **Uncommon** | Most regions; not every system |
| **Rare** | Farther from starting regions |
| **Very Rare** | Far out, or only in special places |

- **Found** is driven by physics: what a world is made of follows from its type, temperature, gravity, and star.

## Nutrillium (outside the 43)

| Material | Notes |
|----------|-------|
| **Nutrillium Ore** | Mined; residual ore exists in every system. Comes in grades and is refined by a settings search ([0060](../decisions/0060-refining.md)). Regrows, and nobody knows why ([0073](../decisions/0073-regrowth.md)) |
| **NT-7, NT-8, NT-9** | Refined from ore. The valuable behaviors: cryo, in-system travel, jumps |
| **NT-1 to NT-6** | Refined from ore. Can be stockpiled; low value for now, room for future uses |

## Real raw materials (35)

### Volatiles and gases (8)

| # | Material | Found | Rarity | Refines into | Used for |
|---|----------|-------|--------|--------------|----------|
| 1 | **Water Ice** | Icy moons, comets, polar craters, outer belts; **every arrival system** ([0088](../decisions/0088-repair-pool.md)) | Common | Water; Oxygen and Hydrogen (by electrolysis); Deuterium | Drinking water, life support, fuel, farming |
| 2 | **Hydrogen** | Gas giants, water | Common | Hydrogen fuel; Deuterium | Fuel, chemistry, industrial gas |
| 3 | **Helium-3** | Gas giants; airless regolith near active stars | Rare | Fusion fuel | Power |
| 4 | **Nitrogen** | Atmospheres, ices of cold outer worlds | Common | Breathing mix; Ammonia | Life support, fertilizer, industrial gas |
| 5 | **Methane** | Gas giants, cold moons with hydrocarbon lakes | Common | Methyl stock; fuel | Silicone, plastics, fuel |
| 6 | **Ammonia** | Gas giants, icy moons | Uncommon | Coolant; fertilizer; nitrogen stock | Cooling, farming, aramid |
| 7 | **Carbon Dioxide** | Atmospheres of rocky and volcanic worlds, ices | Common | Oxygen and carbon (by reduction) | Farming, life support, carbon source |
| 8 | **Argon** | Atmospheres; trace in gas giants | Uncommon | Shielding gas | Welding, industrial gas |

### Metals and minerals (22)

| # | Material | Found | Rarity | Refines into | Used for |
|---|----------|-------|--------|--------------|----------|
| 9 | **Iron Ore** | Rocky worlds, metallic asteroids | Common | Iron, steel | Structure, hulls |
| 10 | **Nickel Ore** | Metallic asteroids, rocky worlds | Uncommon | Nickel | Stainless steel, alloys |
| 11 | **Chromite** | Rocky worlds with volcanic history | Uncommon | Chromium | Stainless steel, coatings |
| 12 | **Bauxite** | Weathered rocky worlds (water once present); **every arrival system** | Uncommon | Aluminum | Light structure |
| 13 | **Ilmenite** | Volcanic worlds, regolith of airless moons | Uncommon | Titanium; oxygen as a byproduct | Titanium alloys |
| 14 | **Copper Ore** | Volcanic and hydrothermal worlds; **every arrival system** | Uncommon | Copper | Wiring, electronics, solder |
| 15 | **Tin Ore** | Rocky worlds with granite crust | Uncommon | Tin | Solder |
| 16 | **Cobalt Ore** | Metallic asteroids, deep crust | Rare | Cobalt | Batteries, high-temperature alloys |
| 17 | **Lithium Brine** | Dry lakebeds, salty worlds | Rare | Lithium | Batteries |
| 18 | **Rare Earth Ore** | Volcanic and old crustal worlds | Rare | Rare earth metals | Magnets, electronics, sensors |
| 19 | **Native Silver** | Hydrothermal veins, often with lead and zinc | Rare | Silver | Electronics, lead-free solder, antimicrobial coatings; trade value |
| 20 | **Galena** (lead ore) | Hydrothermal veins in rocky worlds | Uncommon | Lead | Radiation shielding, batteries |
| 21 | **Sphalerite** (zinc ore) | Hydrothermal veins in rocky worlds | Uncommon | Zinc | Galvanizing steel, brass, batteries, medical |
| 22 | **Native Gold** | Hydrothermal veins, metallic asteroids | Rare | Gold | Electronics, contacts; trade value |
| 23 | **Platinum-Group Ore** | Metallic asteroids | Very Rare | Platinum, palladium | Catalysts, electronics, refining |
| 24 | **Uranium Ore** | Old rocky worlds | Uncommon | Fission fuel | Power |
| 25 | **Silica Sand** | Nearly every rocky world | Common | Silicon, glass | Electronics, solar, windows, silicone |
| 26 | **Graphite** | Rocky worlds, carbon-rich asteroids | Uncommon | Carbon | Carbon fiber, electrodes, carbon stock |
| 27 | **Sulfur** | Volcanic worlds and moons | Uncommon | Sulfuric acid | Refining, batteries, chemistry |
| 28 | **Phosphate Rock** | Rocky worlds with water history | Uncommon | Phosphorus | Fertilizer, medicine |
| 29 | **Halite** (rock salt) | Dry seas, salty worlds | Common | Sodium, chlorine, potash | Chemistry, water treatment, food, fertilizer |
| 30 | **Basalt** | Volcanic worlds, most rocky crusts | Common | Basalt fiber; building stone | Construction, composites |

### Hydrocarbons and regolith (2)

| # | Material | Found | Rarity | Refines into | Used for |
|---|----------|-------|--------|--------------|----------|
| 31 | **Hydrocarbon Tar** | Cold moons with hydrocarbon chemistry; carbon-rich asteroids | Uncommon | Polymers, resins, lubricants | Plastics, composites, lubrication |
| 32 | **Regolith** | Every airless surface | Common | Low-grade oxygen, silicon, metals; sintered bricks, regocrete | The guaranteed fallback: poor yield, available everywhere |

### Biological (3)

| # | Material | Found | Rarity | Refines into | Used for |
|---|----------|-------|--------|--------------|----------|
| 33 | **Timber** | Worlds with land plant life | Uncommon | Usable as harvested; cellulose | Building, fuel, fiber |
| 34 | **Plant Biomass** | Worlds with life; farms | Common where life exists | Food, medical extracts, biofuel | Food, the biological ingredient in medicine |
| 35 | **Fauna Harvest** | Hunting native fauna and Ferals | Varies | Food, hides, bone, medical extracts | Food, medicine |

## Invented raw materials (8)

Each is grounded in a physical setting so it feels real.

| # | Material | Found | Rarity | What it is | Used for |
|---|----------|-------|--------|------------|----------|
| 36 | **Lumenite** | Surfaces of worlds bathed in radiation from active stars | Rare | A crystal that absorbs and stores radiant energy in its lattice | Lumenite Cells (power), sensors, lighting. Recharges under starlight |
| 37 | **Hadalite** | Deep crusts of very high-gravity worlds | Very Rare | A mineral crushed into an ultra-dense lattice that only forms under extreme pressure | Armor, ballast, radiation shielding; jump stage 4 |
| 38 | **Nullstone** | Worlds orbiting pulsars and other stellar remnants | Very Rare | A stone that soaks up radiation, formed under constant bombardment | Shielding, reactor housings |
| 39 | **Phase Ice** | Deep-cold rogue bodies and the far edges of systems | Rare | An exotic, high-pressure phase of ice that stays stable at extreme cold | Superior coolant for machinery (superconductors, reactors). Cryostasis stays NT-7's job |
| 40 | **Zephyrium** | Storm bands of gas giants | Rare | A heavy gas compound formed by lightning in gas giant storms; superconducting when chilled | Superconductors, power transmission; jump stage 4. Forms fast in storms |
| 41 | **Ferasilk** | Harvested from Ferals (certain swarm and web-spinning species); can be cultivated by ranching or Genetics | Uncommon | Natural fiber stronger than aramid | Composites, armor, rope and cable |
| 42 | **Solace Lichen** | Damp, dim worlds with life | Rare | An alien lichen full of bioactive compounds | The better ingredient for Antivirals, Antibacterials, Antifungals (a standard recipe uses common biomass) |
| 43 | **Relic Alloy** | Salvage only: ancient alien wrecks and ruins | Very Rare | Metal from a lost civilization that no one can yet reproduce. Doesn't regrow. | High-end components, research, trade value |

## Refined materials (made from the raw list)

Not counted in the 43. Each comes from a raw material through a process; some raw materials branch.

| Refined | From | Process |
|---------|------|---------|
| Water | Water Ice | Melt and filter |
| Oxygen | Water (electrolysis), Carbon Dioxide, Ilmenite, Regolith | Several routes |
| Hydrogen fuel, Deuterium | Water, Hydrogen | Electrolysis, separation |
| Fusion fuel | Helium-3 + Deuterium | Processing |
| Sintered bricks, regocrete | Regolith | Sintering, mixing |
| Building stone | Basalt | Cutting |
| Fission fuel | Uranium Ore | Enrichment |
| Iron, Steel | Iron Ore (+ Carbon) | Smelting |
| Stainless steel | Iron + Chromium + Nickel | Alloying |
| Aluminum | Bauxite | Refining, then smelting (power hungry) |
| Titanium, titanium alloys | Ilmenite (+ Aluminum) | Reduction, alloying |
| Copper | Copper Ore | Smelting |
| Solder | Tin + Silver + Copper (or Tin + Lead) | Alloying |
| Silver, Lead, Zinc | Native Silver, Galena, Sphalerite | Smelting |
| Brass | Copper + Zinc | Alloying |
| Galvanized steel | Steel + Zinc | Coating |
| Silicon | Silica Sand + Carbon | Reduction |
| Glass | Silica Sand | Melting |
| **Silicone** | Silicon + methyl stock (from Methane) | Chemical synthesis |
| **Polymers (plastics)** | Hydrocarbon Tar or Methane | Cracking, polymerization |
| Resins | Hydrocarbon Tar | Synthesis |
| Carbon fiber | Graphite or Hydrocarbon Tar | Spinning, baking |
| Aramid fiber | Polymers + Ammonia | Synthesis |
| Basalt fiber | Basalt | Melt spinning |
| Lubricants | Hydrocarbon Tar | Refining |
| Coolants | Ammonia; Phase Ice (superior) | Processing |
| Industrial gases | Argon, Nitrogen, Oxygen, Hydrogen | Separation, compression |
| Fertilizer | Phosphate Rock + Ammonia + potash (from Halite) | Processing |
| Batteries stock | Lithium + Cobalt (+ Sulfuric acid) | Processing |
| Magnets | Rare earth metals + Iron | Alloying |
| Food (rations) | Plant Biomass, Fauna Harvest | Processing |
| Medical extracts | Plant Biomass, Fauna Harvest (standard); Solace Lichen (better) | Extraction |

The silica example: **Silica Sand → Silicon** (for electronics) or **→ Glass**; **Silicon + Methane → Silicone.** Plastics come from hydrocarbons, not silica, so the "double refine" chain runs through methane or tar.

## Components

Built from refined materials at a Fabricator ([0069](../decisions/0069-structures-and-colony-building.md)): Structural Frame, Hull Plating, Habitat Panels and Seals, Wiring, Circuit Boards, Sensors, Machinery, Power Cells, Coolant Systems, Shielding, Superconductors, Medical Supplies, Weapon Systems, Jump Drive Parts. Recipes are Q99.

## Open

- **Q99:** recipes for components and structures.
- **Q103:** regrowth rates and yields.
- Q99: component and structure recipes. Q77: starting amounts.
