# Departments

Status: Canon for the department list and responsibilities. Items marked *(proposed)* are not yet agreed.
Decisions: [0023](../decisions/0023-departments.md), [0024](../decisions/0024-additional-departments.md), [0040](../decisions/0040-food-medicine-logistics.md), [0045](../decisions/0045-ship-to-civilization.md)

The Commander acts through the expedition vessel's departments. Each department owns a set of responsibilities and the actions that go with them.

## The departments

| Department | Responsible for |
|------------|-----------------|
| **Engineering** | Ship movement and the machinery behind it: NT-8 and NT-9 reserves, the jump drive, life support, and other ship systems. |
| **Science** | Research and development (R&D); surveying planets, systems, and stars; categorizing species; planetary readings. |
| **Medical** | Healing injured or sick crew; healing NPCs as an act of diplomacy; medical supplies (Medpacs, Antivirals, Antibacterials, Antifungals); advancements that build the population's resistance to infection ([medicine](medicine.md)). |
| **Telemetry** | Navigation: star mapping, system knowledge, orbital dynamics, understanding of sectors. |
| **Admin** | Crew handling: living quarters on board, distribution of food and resources to the crew (from ship stores). |
| **Communications** | Diplomacy, first contact, treaties, chat and comms range, distress beacons ([0101](../decisions/0101-finishing-the-tickets-and-defaults.md)). |
| **Mining and Refining** | Harvesting ore and minerals from planets; refining them, including Nutrillium ore into NT behaviors. |
| **Tactical** | Combat engagements, battle strategy, and defense. Sets and carries out **doctrine** ([combat](combat.md)). |
| **Logistics** | Moving materials between the vessel and holdings: haulers, supply routes, logistics networks and stock rules; designing Routes through fold currents ([0068](../decisions/0068-logistics.md)). **Unlocks at founding.** (Admin distributes supplies to the crew aboard; Logistics moves materials between places.) |
| **Hunting** | Hunts on planets and harvests Ferals and native fauna for food and materials. Available from the start. Hunting and eating alien meat carry disease risk. |
| **Farming** | Grows food and plant materials. **Unlocks at founding.** |
| **Genetics** | Sequencing species, treatment and resistance research, crop engineering, gene therapy for colonists, hybrids, and engineered pathogens. **Unlocks at a milestone after founding**, once the first sample is collected ([0063](../decisions/0063-genetics.md)). |

## Departments grow with the civilization ([0045](../decisions/0045-ship-to-civilization.md))

- **A department exists once there's something for it to do.** Nine at the start; Farming and Logistics join at founding; Genetics joins at a later milestone ([0063](../decisions/0063-genetics.md)) ([0046](../decisions/0046-logistics-timing-and-alien-nutrition.md)).
- **Departments keep their names and widen their scope:** ship → home world → holdings across systems.
- **Control shifts from tasks to policies:** early, the Commander gives specific orders; later, they set priorities that department heads, governors, and standing orders carry out.

## Engineering vs. Telemetry ([0101](../decisions/0101-finishing-the-tickets-and-defaults.md))

Both relate to navigation:
- **Telemetry decides where and how:** charts, plotted courses, jump calculations, orbital dynamics.
- **Engineering makes it happen:** powers the drives, manages and spends NT-8 and NT-9, keeps the jump drive working.

A jump is then a joint action: Telemetry plots it, Engineering executes it.

## Departments in the opening arc

| Opening arc step | Department |
|------------------|------------|
| The call reporting the broken jump drive; diagnosis | Engineering |
| Surveying the arrival system; finding Nutrillium ore | Science |
| Mining the ore and refining NT-9 for the containment chamber | Mining and Refining |
| Navigation calibration of the jump drive | Telemetry |
| Picking up the derelict's distress beacon | Communications |
| Facing the derelict's threat | Tactical |
| Keeping the crew fed and housed while confined to one system | Admin |
| Injuries from the derelict's threat | Medical |

## Supply chain

Science finds the ore → Mining and Refining extracts and refines it → Engineering stores and spends NT-8 and NT-9 → Telemetry plots where it takes you.

## How departments work ([0055](../decisions/0055-department-mechanics.md))

- **Task slots:** one task at a time per department at the start; more as the department levels up. Departments run in parallel.
- **Queues:** about 3 tasks per department, started automatically one after another, so work continues while the player is offline.
- **Heads:** a character with a benefit and a drawback. Heads age, retire, or die; the replacement is chosen from 3 crew candidates. Until the Commander chooses, a **Deputy** (no benefit or drawback) runs the department; the game never chooses for them ([0097](../decisions/0097-department-details.md)).
- **Starting crew:** a default split across the nine departments with small seeded variation; reassign any time (transfers take time).
- **Cancelling:** queued tasks are removed for free; a cancelled running task loses its time but refunds its inputs in full.
- **Crew:** moved between departments by the Commander (transfers take time). More crew, faster tasks. Losses slow a department; they don't stop it. **At zero crew, the head (or a stand-in) still runs one task slot at minimum speed** ([0062](../decisions/0062-no-win-audit-floors.md)). Woken passengers can be trained as crew.
- **Levels 1–5:** each needs a milestone plus materials for a structure (lab, sickbay, refinery, …). Levels add slots, speed, and quality; Science's level sets survey capability.
- **Duration** = base × crew × head traits × level × crew morale, each factor bounded and visible to the player.
- **Joint tasks** use a slot in a lead and a supporting department (e.g. ground survey: Science + Tactical).
- **Later:** each holding has local capacity run by its governor; departments become civilization-wide offices.

## Open

