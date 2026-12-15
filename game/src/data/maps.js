function map(id, name, par, cap, terrain, counts, objective = "Defeat all hostiles.") {
  const roster = Object.entries(counts).map(([id, count]) => ({ id, count }));
  return { id, name, par, cap, terrain, roster, objective };
}

export const MAPS = [
  map(1, "Sunken Courtyard", 4, 8, "Central H2 bridge over twin H0 canals, four pillars, and one central chime-pad.",
    { "bell-militia": 2, ironward: 1, "crossbow-sexton": 2 }),
  map(2, "Pendulum Viaduct", 5, 9, "Two narrow H2 catwalks over a central chasm, two pillars, and one chime-pad.",
    { "bell-militia": 2, ironward: 1, "crossbow-sexton": 1, "censer-pyre": 1, "tick-hound": 1 }),
  // Base HP from ENEMIES: 2 × 22 + 14 + 16 + 15 + 12 = 101.
  map(3, "Foundry Bell-Steps", 5, 9, "Stepped H0, H1, and H2 terraces, four pillars, and three resonance braziers.",
    { ironward: 2, "crossbow-sexton": 1, "censer-pyre": 1, "chime-acolyte": 1, "tick-hound": 1 }),
  map(4, "Clockwork Cloister", 6, 10, "Symmetric colonnade with eight pillars, a raised H2 east dais, and flank alleys.",
    { "bell-militia": 2, ironward: 1, "crossbow-sexton": 2, "chime-acolyte": 1, "bell-breaker": 1 },
    "Defeat the Bell-Breaker and its garrison."),
  map(5, "Astral Spire Ramparts", 6, 10, "H0 moat, H1 outer ring, and H2 inner keep, with two chime-pads and two braziers.",
    { ironward: 2, "censer-pyre": 2, "tick-hound": 1, "chime-acolyte": 1, "bell-breaker": 1, "rail-lancer": 1 }),
  map(6, "The Twelfth Belfry", 7, 12, "Octagonal clock face with an H2 outer gallery, H1 dial, H0 gear pits, and four braziers.",
    { vesper: 1, ironward: 2, "crossbow-sexton": 1, "censer-pyre": 1, "chime-acolyte": 1 },
    "Defeat Vesper and clear the Belfry."),
  map(7, "Drowned Arcade", 6, 10, "Broad H0 canals with narrow H1 walkways between two H2 landings.",
    { "drowned-ringer": 2, "canal-stalker": 2, "longbow-sexton": 1, "rustward": 1 }),
  map(8, "Gearworks Descent", 6, 10, "A chain of chasm crossings joins H2 platforms and an H1 gear floor.",
    { "chasm-lurker": 2, "gear-sexton": 2, "rustward": 1, "twin-tick-hound": 2 }),
  map(9, "The Thirteenth Bell", 7, 12, "Clock-face arena with H2 galleries and an H1 dial ringed by pillars.",
    { vesper: 1, "bell-breaker": 2 }, "Defeat Vesper and both Bell-Breakers."),
  map(10, "Ember Cloister", 6, 10, "H1 cloister aisles with H2 side galleries and braziers at the aisle intersections.",
    { "censer-pyre": 2, "foundry-golem": 1, "belfry-chorister": 1, "bell-militia": 2 }),
  map(11, "Shattered Nave", 6, 10, "A chasm splits the nave. H1 crossings pass broken pillars below H2 balconies.",
    { "chasm-lurker": 2, "pendulum-knight": 1, "longbow-sexton": 2, "astral-warden": 1 }),
  map(12, "Lowtide Foundry", 7, 11, "H0 channels cut through an H1 work floor beneath H2 loading docks.",
    { "drowned-ringer": 2, "canal-stalker": 2, "foundry-golem": 2, "gear-sexton": 1 }),
  map(13, "Glass Belfry", 7, 11, "Open H2 balconies overlook an H1 nave with sparse pillars and paired chime-pads.",
    { "belfry-chorister": 2, "astral-warden": 2, "longbow-sexton": 1, "pendulum-knight": 1 }),
  map(14, "Ironwood Ramparts", 7, 11, "Pillar-lined H1 approaches climb to H2 ramparts above an H0 moat.",
    { rustward: 2, "pendulum-knight": 2, "gear-sexton": 2, "astral-warden": 1 }),
  map(15, "The Fifteenth Bell", 7, 12, "Three paths through H1 masonry converge on an H2 bell dais with two chime-pads.",
    { "bell-breaker": 2, "belfry-chorister": 2, "foundry-golem": 1, "chime-acolyte": 1 },
    "Defeat both Bell-Breakers and their garrison."),
  map(16, "Echo Arcade", 7, 11, "Offset H1 arcades link H2 chime-pads above shallow H0 channels.",
    { "echo-sexton": 2, "chime-mimic": 1, "gear-sexton": 1, "drowned-ringer": 1, "astral-warden": 1 }),
  map(17, "Railworks Crossing", 7, 12, "Parallel H2 walkways cross a chasm at an H1 junction with two resonance braziers.",
    { "rail-lancer": 2, "echo-sexton": 1, "chime-mimic": 1, "chasm-lurker": 1, "rustward": 1 }),
  // The Belfry clears only when all seven hostiles fall. Vesper occupies two Beats.
  {
    ...map(18, "The Resonance Belfry", 8, 12, "An H1 clock face sits between H2 galleries and H0 canals. Two chime-pads flank the dial.",
      { vesper: 1, "echo-sexton": 1, "rail-lancer": 1, "chime-mimic": 1, "bell-breaker": 2, "belfry-chorister": 1 },
      "Slay Vesper and clear the Belfry during Bell-Quake."),
    mechanics: ["bell-quake"],
  },
];
