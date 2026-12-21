# Colonies: structures and building

Status: Canon (structure names working; numbers in Q99)
Decisions: [0065](../decisions/0065-the-home-world.md), [0067](../decisions/0067-hands-on-play.md), [0068](../decisions/0068-logistics.md), [0069](../decisions/0069-structures-and-colony-building.md), [0070](../decisions/0070-colony-simulation.md)
Related: [home world](home-world.md), [resources](resources.md), [departments](departments.md), [materials](../world/materials.md)

Colony building is one of the largest facets of the game: the feel of a modern city-builder, in space. The Commander builds societies on strange worlds, the way they like, with the services a real civilization needs.

## Principles

- **Build on any uninhabited body:** planets, moons, asteroids, and stations in orbit. No single build area. "Uninhabited" means any region not held by an Enclave or another Commander.
- **Specialize and connect.** A moon that can't grow food mines and refines; a farming world feeds it; Logistics carries ore one way and food the other ([0068](../decisions/0068-logistics.md)).
- **A society, not a factory:** medical care, security, fire and hazard response, education, death care, utilities, culture, commerce and government sit beside industry.
- **Every department has buildings.** A department's level structure is its building (Mark I–III).

## How building works

- **Build grid:** each region has a hex grid of **plots**, sized by its area and terrain; structures take one or more plots. Each body also has a few orbital slots; the vessel has fixed module slots, upgraded only.
- **Engineering builds** as a timed task. Materials must be at the site.
- **Workers** staff colony structures; outposts run automated structures only, at lower output.
- **Power balance** per site; shortfalls slow, never stop.
- **Upkeep:** light maintenance plus power; unpaid upkeep degrades output, never breaks anything offline.
- **Tiers:** Mark I–III, upgraded in place.
- **Damage:** Operational, Damaged, Disabled. Essential home world structures can't be destroyed and return through time-only emergency repair.
- **Layout (hands-on layer):** neighbor effects and terrain shape output; a projection previews a site; A.R.I. Standard Layout is the baseline; good layouts save as **Layout templates**.

## The colony simulation ([0070](../decisions/0070-colony-simulation.md))

- **Placement:** the Commander places services, industry and utilities directly. **Housing and commerce grow in zones**, driven by demand: people move in when there's food, jobs and services.
- **Needs:** housing, food, water, air, power, health, safety, education, death care, leisure, faith and culture. Service structures cover an area of the grid with a capacity, shown as **overlays**.
- **Unmet needs** raise specific risks: crime, fires and breaches, outbreaks, unrest, and favor loss. These events are capped while you're offline and never cascade to collapse without warning.
- **Education** unlocks skilled jobs and raises output; an uneducated colony still works.
- **Death care:** deaths must be handled. How the dead are honored (burial, cremation, bio-reclamation, remembrance) is a cultural choice with different land use and favor effects.
- **Your own colonies** share supplies automatically through stock rules once a route exists. No trade or currency between them.

## Components

Made at a **Fabricator**: Structural Frame, Hull Plating, Habitat Panels and Seals, Wiring, Circuit Boards, Sensors, Machinery, Power Cells, Coolant Systems, Shielding, Superconductors, Medical Supplies, Weapon Systems, Jump Drive Parts (special).

## Structures

**From:** L = Landfall; a number = milestone. **Dept.** = that department's level building. *(Working names and timing.)*

### Housing
| Structure | Notes | From |
|---|---|---|
| Habitat (low, medium, high density) | Open-air housing | L / 4 / 8 |
| Sealed Habitat | Housing on Marginal and Harsh worlds | L |
| Crew Quarters | Housing for crew at holdings | L |
| Arcology | A self-contained city block | 13 |
| Habitat Ring | Housing in orbit | 15 |

### Utilities
| Structure | Notes | From |
|---|---|---|
| Water Extractor, Ice Melter | Water supply | L |
| Water Treatment Plant | Clean water; less disease | L |
| Waste Reclamation | Sewage and waste; recovers materials | L |
| Recycling Center | Recovers common materials | 4 |
| Waste Storage | Holds what can't be reclaimed | L |
| Life Support Plant | Air for sealed habitats | L |
| Climate Regulator | Heating or cooling on hot and cold worlds | L |

### Power
| Structure | Notes | From |
|---|---|---|
| Solar Array | Weak around dim stars | L |
| Wind Turbines | Worlds with atmosphere | L |
| Geothermal Plant | Needs vents | L |
| Fission Reactor | Uranium | L |
| Lumenite Cells | Stored radiant energy | 7 |
| Fusion Reactor | Helium-3 and Deuterium | 11 |
| Battery Bank | Power storage | 4 |
| Power Relay | Moves power between regions | 6 |

### Food
| Structure | Notes | From |
|---|---|---|
| Farm | Dept. (Farming); outdoor | L |
| Greenhouse, Enclosed Farm | Marginal and Harsh worlds | L |
| Livestock Ranch | Native or hybrid livestock | 4 |
| Aquaculture | Water worlds | 4 |
| Food Processor | Harvest into rations | L |
| Granary | Food storage | L |
| Hunting Lodge | Dept. (Hunting) | L |

### Health
| Structure | Notes | From |
|---|---|---|
| Clinic | Local care | L |
| Medical Center | Dept. (Medical) | L |
| Quarantine Ward | Contains outbreaks | 4 |
| Pharmaceutical Plant | Medpacs and treatments | 6 |
| Research Hospital | Advanced treatment research | 12 |

### Safety
| Structure | Notes | From |
|---|---|---|
| Security Post | Policing | L |
| Security Headquarters | Wider coverage, investigations | 7 |
| Detention Center | Holds offenders (and, later, prisoners) | 7 |
| Fire and Hazard Response Station | Fires, hull and dome breaches, chemical spills, containment failures | L |
| Emergency Shelter | Protects people in raids and storms | 4 |
| Hazard Monitoring Station | Weather, quakes, radiation storms | 6 |

### Education
| Structure | Notes | From |
|---|---|---|
| Nursery and Primary School | Children | 4 |
| Secondary School | Older children | 7 |
| Trade School | Skilled workers | 7 |
| Academy | Higher learning; feeds Science and leadership | 9 |
| Training Center | Turns workers into crew | 4 |
| Archive | Records and knowledge | 8 |

### Death care
| Structure | Notes | From |
|---|---|---|
| Morgue | Required once people die | L |
| Crematorium | | 4 |
| Cemetery or Memorial Garden | Land-based burial and remembrance | 4 |
| Bio-Reclamation Center | Returns remains to the soil | 7 |
| Hall of Remembrance | Honors the dead, including those lost on the exodus | 8 |

### Culture and morale
| Structure | Notes | From |
|---|---|---|
| Park, Green Dome | Green space; domes on sealed worlds | 4 |
| Recreation Center | Leisure | 4 |
| Public Square | Gathering place | 4 |
| Sanctuary | Faith and reflection, open to any belief | 7 |
| Cultural Center, Theater | Arts | 8 |
| Monument | Marks milestones and events | 8 |

### Commerce
| Structure | Notes | From |
|---|---|---|
| Market | Local goods and services | 4 |
| Trade Exchange | Trade with Enclaves and currencies | 6 |
| Credit Office | A.R.I. Credits and exchange | 6 |
| Warehouse | Commercial storage | 4 |

### Industry
| Structure | Notes | From |
|---|---|---|
| Extractor | Ore, ice, regolith deposits | L |
| Deep Core Mine | Deep and dense deposits | 11 |
| Gas Harvester | Atmospheres and gas giants (orbital) | 6 |
| Nutrillium Extractor | Ore deposits | L |
| Smelter | Metals | L |
| Chemical Plant | Gases, polymers, resins, fertilizer | L |
| Fiber Works | Carbon, aramid, basalt fiber | 7 |
| Nutrillium Refinery | Dept. (Mining and Refining); runs saved Processes | L |
| Fabricator | Components; Dept. (Engineering) | L |
| Electronics Plant | Circuit boards, sensors | 7 |
| Heavy Assembly | Large components | 9 |

### Transport
| Structure | Notes | From |
|---|---|---|
| Roads, Tunnels | Ground links within a region | L |
| Transit Line | Trams or tube links between districts | 6 |
| Landing Pad | Comes with the colony modules | L |
| Spaceport | Large traffic to orbit | 9 |
| Mass Driver | Launches cargo from low-gravity bodies | 11 |
| Space Elevator | Cheap lift to orbit | 15 |

### Logistics
| Structure | Notes | From |
|---|---|---|
| Hauler Pad | Builds haulers | L |
| Logistics Hub | Dept. (Logistics); networks from 14 | L |
| Cargo Terminal | Route loading and unloading | 6 |
| Fuel Depot | Stores NT-8 and NT-9; refuels ships | 6 |
| Orbital Depot | Storage in orbit | 7 |
| Probe Launcher | Probes for fold currents | 6 |

### Government
| Structure | Notes | From |
|---|---|---|
| Capitol | Home world only; Dept. (Admin) | L |
| Administration Center | Dept. (Admin) at other colonies | 6 |
| Governor's Office | Needed at each holding | 6 |
| Courthouse | Justice; how it's run reflects how you rule | 7 |

### Communications
| Structure | Notes | From |
|---|---|---|
| Comms Array | Dept. (Communications) | L |
| Relay Station | Extends comms coverage | 6 |
| Broadcast Center | News, information and morale | 8 |

### Science
| Structure | Notes | From |
|---|---|---|
| Lab | Dept. (Science) | L |
| Sensor Station | Dept. (Telemetry) | L |
| Observatory | Better surveys and fold current readouts | 6 |
| Research Institute | Advanced research | 12 |

### Genetics
| Structure | Notes | From |
|---|---|---|
| Genetics Lab | Dept. (Genetics) | 6 |
| Gene Bank | Stores samples and Genomes | 6 |
| Growing Facility | Grows hybrids | 6 |
| Hybrid Containment | Holds hybrids; escape risk | 6 |
| Embryo Facility | Grows colonists from the embryo bank | 4 |

### Defense
| Structure | Notes | From |
|---|---|---|
| Barracks | Squads; Dept. (Tactical) | L |
| Command Center | Doctrine and coordination | 7 |
| Defense Battery | Ground and orbital fire | 4 |
| Fortifications | Prepared-position bonus | 4 |
| Bunker | Protects people and stockpiles | 7 |
| Early Warning Picket | Spots incoming threats | 6 |
| Orbital Defense Platform | | 11 |
| Planetary Shield | | 13 |

### Orbital
| Structure | Notes | From |
|---|---|---|
| Orbital Station | Orbital slots and docking | 7 |
| Shipyard | Large ships, warships | 7 |
| Drydock | Ship repair | 7 |

### Terraforming
| Structure | Notes | From |
|---|---|---|
| Atmosphere Processor | | 8 |
| Bio-Seeding Station | Engineered organisms | 8 |
| Climate Station | Monitors terraforming | 8 |
| Orbital Mirror or Shade | | 11 |
| Comet steering | A project, not a structure | 11 |

## Open

- **Q99:** recipes, build times, power numbers, upkeep, and the colony simulation's numbers.
