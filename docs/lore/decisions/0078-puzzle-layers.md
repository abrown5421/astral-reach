# 0078 — Puzzle layers for surveying, terraforming, genetics and medicine

Status: Accepted, completed by [0100](0100-surveying-details.md) (surveying)
Date: 2026-12-17
Area: Design
Resolves: Q98
Amends: [0067](0067-hands-on-play.md) (terraforming plans aren't reusable), [0054](0054-exploring-a-system.md), [0063](0063-genetics.md), [0065](0065-the-home-world.md), [0041](0041-disease-and-medicine.md)
Related: [0060](0060-refining.md), [0061](0061-no-unwinnable-states.md), [0062](0062-no-win-audit-floors.md), [0068](0068-logistics.md), [0070](0070-colony-simulation.md), [0073](0073-regrowth.md), [0074](0074-master-material-list.md)

## Context
[0067](0067-hands-on-play.md) requires every major system to have an A.R.I. standard baseline plus a seeded discovery puzzle, each system with its own kind of puzzle. Refining, logistics and combat were done; Q98 asked for the other four.

## Decision

### 98a. Surveying: triangulating deposits
- **Baseline:** the A.R.I. standard survey levels ([0054](0054-exploring-a-system.md)), unchanged: estimates with ranges, enough to place an extractor.
- **Puzzle:** during a detailed or ground survey, the player gets a budget of **scan points** (about 5–8, ~15–30 minutes each). Each is placed on the body's map (its regions and plots, [0070](0070-colony-simulation.md)) and tuned to a **band**: metals, volatiles, biological or exotic. It returns a **signal strength** that falls off with distance from the deposit, with noise. The player triangulates the vein's center, size and direction. Department level lowers the noise.
- **Payoff:** exact amounts; the **best plots** (an extractor on a vein's core yields more); finds the baseline misses: hidden seams ([0073](0073-regrowth.md)), small rare deposits and anomalies.
- **Artifacts:** a **Survey Chart** of the body (tradeable, like all survey data) and a **Signature Profile**: how a material reads on a type of world, which sharpens every later scan for it on that world type.

### 98b. Terraforming: balancing a coupled world model
- **The model:** a world's factors are linked. Warming melts ice and adds water vapor, which warms further (a **runaway greenhouse**); cooling grows reflective ice, which cools further (a **snowball**); organisms take in CO₂ and release oxygen within a temperature range. Each world has seeded hidden values for how strongly these links push, plus its hidden ceilings ([0065](0065-the-home-world.md)).
- **Levers:** greenhouse gases; reflectivity (orbital mirrors or shades, surface changes); water import (comets); atmosphere processors; radiation shielding; **biological organisms designed in Genetics**.
- **Genetics and Terraforming cooperate:** a terraforming organism is a **Genome Design** with terraforming traits (CO₂ uptake, temperature range, spread rate). Its traits set its strength as a lever; its flaws carry the mutation and spread risk. Until Genetics unlocks, only engineering levers exist. Gene therapy (adapting the people) is a Genetics matter, outside this model.
- **Puzzle:** the player builds a **Terraforming Plan** (a sequence of one-factor projects, each with its levers and intensity), and Science runs a **projection**: each factor's predicted path with an uncertainty band. Each committed step (days to weeks) returns what actually happened, which narrows the hidden values and ceiling hints. The skill is pushing fast without crossing a tipping point.
- **Rule 11 floor:** a runaway is costly to reverse and can stall progress, but **can never drop the home world below its tier at founding**, nor leave any other world worse than before terraforming began.
- **Baseline:** the **A.R.I. standard program**: small safe steps, never runs away, stops a safe margin below each ceiling. Slow, expensive, never the best result. It's also how a Commander handles worlds they don't want to solve by hand.
- **No reusable template (exception to 0067 P2):** every world is its own puzzle; the reward is a habitable world. The plan is saved **for its own world** (kept through succession) and can't be applied elsewhere. What carries across worlds is know-how: Genome Designs for terraforming organisms, and department levels that sharpen projections. P2's purpose, never redoing the same puzzle at every holding, still holds: no two worlds are the same puzzle.

### 98c. Genetics: hidden trait interactions and test cultures
- **Puzzle:** traits have listed costs against the stability budget ([0063](0063-genetics.md)), plus **hidden trait interactions**, seeded per galaxy: some pairs work together (cheaper, or a bonus), some clash (hidden stress that becomes flaws).
- **Test cultures:** before the full growing period (days), the player grows a small, cheap **test culture** (a few hours). Its readout shows the stability margin left, which traits took, and flaw warnings that point at the stressed pair, vague at first and sharper with department level. Adjust, test again, then commit the full grow.
- **Scope:** hybrids, engineered crops, terraforming organisms (98b) and **gene therapy** (a human budget, one harsh factor at a time; still no human–alien hybrids).
- **Baseline:** **standard designs**: safe, conservative trait sets that rarely flaw. A standard gene therapy eases a penalty less than a tuned one.
- **Artifact:** a **Genome Design**, which regrows the strain at any facility. Tradeable.

### 98d. Medicine: deducing the pathogen
- **Puzzle:** a new outbreak starts from an **unknown pathogen** with a short list of candidate profiles, narrowed for free by symptoms and the source of exposure. The player orders **lab tests** from a menu (culture, stain, sequencing panel, exposure tracing, treatment trial); each costs time (~30–60 minutes) and supplies, and rules candidates out or reveals a trait. When confident, the player **names the pathogen**.
- **Payoff:** a correct identification cuts treatment research time sharply and gives a **targeted treatment** that needs fewer doses. A wrong guess costs only the time and doses of the trial.
- **Baseline:** broad research by infection type (full time), the standard treatment recipe ([0074](0074-master-material-list.md)), and Medpacs meanwhile. Standing medical orders run the baseline offline; outbreaks still never rise above Serious while the victim is offline ([0062](0062-no-win-audit-floors.md)).
- **Artifacts:** a **Pathogen Profile** and a **Treatment Protocol**. Both tradeable, and valuable to an Enclave in an outbreak.

### 98e. Shared rules
- Hidden values are **seeded per galaxy** (signatures per world type, terraforming values per world, trait interactions per species pair, pathogens per galaxy), so artifacts trade within a galaxy and outside guides can't spoil them.
- **Departments help, never solve:** higher levels sharpen readouts; a Science "analyze" task narrows the search.
- Server-checked, asynchronous, never required to survive ([0067](0067-hands-on-play.md) P4).

## Alternatives considered
- **Sliders for every system:** one puzzle reskinned four times; 0067 P3 forbids it.
- **Reusable terraforming plans:** turns each new world into a copy-paste; the developer wants every world to be its own puzzle.
- **Puzzles replacing the survey levels or treatment research:** would make puzzles mandatory, against rule 11.
- **Fatal runaways:** a mistake could ruin a home world, against rules 8 and 11.

## Consequences
- 0067's P3 table is complete: every listed system has its puzzle.
- UI: a scan map, a terraforming projection view, a test-culture readout and a lab test board.
- Generator: material signatures per world type, terraforming values per world, trait interactions, pathogen candidate sets.
- Solvability tests: no runaway sequence drops a world below its floor.
- New terms: Scan Point, Band, Signal Strength, Survey Chart, Signature Profile, Terraforming Plan, Projection, Runaway, A.R.I. Standard Program, Trait Interaction, Test Culture, Standard Design, Genome Design, Lab Test, Pathogen Profile, Treatment Protocol.
- Numbers go to Q105.
