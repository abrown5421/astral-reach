# 0055 — How departments run tasks

Status: Accepted, completed by [0097](0097-department-details.md)
Date: 2026-12-12
Area: Design
Resolves: Q46; part of Q41 (department heads aging)
Builds on: [0023](0023-departments.md), [0045](0045-ship-to-civilization.md), [0046](0046-logistics-timing-and-alien-nutrition.md)

## Decision

### 46a: task slots
- **One task at a time per department at the start.** More slots unlock as the department grows (46e).
- Early decisions come from running **several departments in parallel.**

### 46b: queues
- Each department can **queue about 3 tasks**, which start automatically one after another. Queued tasks resolve lazily like any timer, so the ship keeps working while the player is offline.

### 46c: department heads
- Each department has a **head**: a character with a **benefit and a drawback** that affect speed, quality, or risk.
- Heads **age, retire, or die**, and are replaced by choosing **1 of 3 crew candidates** (a small version of succession).
- Bios are written by the writing layer ([0035](0035-ai-characterization.md)).

### 46d: crew assignment
- The Commander **moves crew between departments**; a transfer takes some time.
- **More crew makes a department's tasks faster.** Crew lost to death or injury slow a department; they don't stop it.
- **Woken passengers can be trained as crew.** Waking passengers costs food but adds hands, making the NT-7 clock a tradeoff, not just a penalty.

### 46e: department levels
- Departments have **levels 1 to 5.** Raising a level needs a **milestone** plus **materials** for structures (a lab, a sickbay, a refinery, …).
- Levels add **task slots, speed, and quality.** For example, Science's level sets **survey capability** ([0054](0054-exploring-a-system.md)).

### 46f: task duration
- **Duration = base time × crew assigned × head's traits × department level × crew morale**, each factor bounded so no task becomes near-instant or endless. The player can see every factor.

### 46g: joint tasks
- Some tasks need a **lead department plus a supporting one**, using a slot in each. Examples: a ground survey (Science, with Tactical as escort); raiding the derelict (Tactical and Engineering); curing an Enclave's outbreak (Medical and Communications).

### 46h: later in the game
- Once holdings exist, **each holding has its own local capacity, run by its governor.** Departments become civilization-wide offices: research, policy, and the flagship's own tasks.

## Consequences
- Numbers (slots per level, queue length, factor limits, transfer and training times) are tuned in playtesting.
- Recipes for department structures belong to Q72; which milestone unlocks which level belongs to Q49.
