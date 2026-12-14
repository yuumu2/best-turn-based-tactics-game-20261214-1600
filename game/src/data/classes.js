function active(slot, id, name, dmg, minRange, maxRange, hitType, shunt, kb, cooldown, effect, accuracy) {
  return { slot, id, name, dmg, minRange, maxRange, hitType, shunt, kb, cooldown, effect,
    ...(accuracy === undefined ? {} : { accuracy }) };
}

function variant(replacesSlot, ...stats) {
  const { slot, ...ability } = active(replacesSlot, ...stats);
  return { ...ability, replacesSlot };
}

function hero(id, name, pilot, hp, mv, spd, arm, passiveId, passiveName, effect, abilities) {
  const passive = { id: passiveId, name: passiveName, kind: "passive", effect };
  return { id, name, pilot, hp, mv, spd, arm, passive, abilities: [...abilities.slice(0, 3), passive, ...abilities.slice(3)] };
}

export const CLASSES = [
  hero("vanguard", "Vanguard", "Ser Corvin", 28, 4, 6, 3, "bulwark", "Bulwark",
    "Adjacent allies gain +1 ARM.", [
      active(1, "pendulum-mace", "Pendulum Mace", 9, 1, 1, "melee", 1, 0, 0, "Strike one enemy."),
      active(2, "bell-shield-bash", "Bell-Shield Bash", 8, 1, 1, "melee", 2, 1, 2, "Push the target one tile."),
      active(3, "beat-anchor", "Beat Anchor", 0, 0, 0, "arcane", 0, 0, 3, "Place an Anchor on an empty Beat. It counts as an allied token for Intercepts and is immune to damage."),
      variant(2, "rampart-blow", "Rampart Blow", 6, 1, 1, "melee", 1, 1, 2, "Gain Guarded after the strike."),
      variant(3, "aegis-toll", "Aegis Toll", 0, 0, 0, "arcane", 0, 0, 3, "Grant Guarded to self and adjacent allies."),
    ]),
  hero("halberdier", "Halberdier", "Lyra Vane", 22, 4, 8, 2, "sweep-edge", "Sweep Edge",
    "Ignore 1 ARM on range-2 thrusts.", [
      active(1, "escapement-pike", "Escapement Pike", 9, 1, 2, "melee", 0, 0, 0, "Thrust at one enemy."),
      active(2, "pendulum-cleave", "Pendulum Cleave", 10, 1, 1, "melee", 2, 0, 2, "Strike enemies in a two-tile arc.", 90),
      active(3, "sundering-hook", "Sundering Hook", 8, 2, 2, "melee", 0, 0, 3, "Pull the target one tile toward you and apply Exposed."),
      variant(2, "crossbar-thrust", "Crossbar Thrust", 8, 1, 2, "melee", 3, 0, 2, "Thrust at one enemy."),
      variant(3, "watch-pike", "Watch Pike", 7, 1, 2, "melee", 0, 0, 2, "Apply Pinned to one enemy."),
    ]),
  hero("arbalest", "Arbalest", "Toren Holt", 18, 4, 9, 1, "perch-sight", "Perch Sight",
    "Gain +1 maximum range while on H2.", [
      active(1, "clockwork-bolt", "Clockwork Bolt", 9, 2, 5, "ranged", 0, 0, 0, "Shoot one enemy."),
      active(2, "pinning-shunt", "Pinning Shunt", 10, 2, 5, "ranged", 2, 0, 2, "Apply Pinned."),
      active(3, "overwatch-snare", "Overwatch Snare", 8, 1, 4, "ranged", 1, 0, 3, "Arm a four-tile cone. Fire on the first enemy to move through it."),
      variant(2, "ratchet-bolt", "Ratchet Bolt", 7, 2, 5, "ranged", 3, 0, 2, "Shoot one enemy."),
      variant(3, "sightline-mark", "Sightline Mark", 6, 2, 5, "ranged", 0, 0, 2, "Apply Exposed."),
    ]),
  hero("horologist", "Horologist", "Mireille Oren", 17, 4, 10, 0, "metronome", "Metronome",
    "Start every map at B1 or B2.", [
      active(1, "chronal-spark", "Chronal Spark", 7, 1, 4, "arcane", 1, 0, 0, "Strike one enemy."),
      active(2, "rewind-gear", "Rewind Gear", 0, 1, 4, "arcane", -2, 0, 2, "Rewind an ally by two Beats or swap Beats with them."),
      active(3, "chime-pulse", "Chime Pulse", 5, 1, 3, "arcane", 2, 0, 3, "Strike and shunt enemies in a five-tile cross. Heal allies in the cross for 6 HP."),
      variant(2, "advance-dial", "Advance Dial", 0, 1, 4, "arcane", 1, 0, 2, "Shunt one ally and grant them Guarded."),
      variant(3, "reset-spring", "Reset Spring", 0, 1, 3, "arcane", 0, 0, 3, "Heal one ally for 8 HP and clear Jammed."),
    ]),
  // Bombardier leads the Map 5 squad ahead of the Hound's SPD 12.
  hero("bombardier", "Bombardier", "Bram Kettle", 20, 3, 13, 2, "arc-shell", "Arc Shell",
    "Attacks lob over pillars and ignore Half Cover.", [
      active(1, "brass-mortar", "Brass Mortar", 8, 2, 4, "arcane", 0, 0, 0, "Lob a shell that splashes adjacent tiles for 4 damage."),
      active(2, "concussion-bell", "Concussion Bell", 7, 2, 4, "arcane", 1, 0, 2, "Strike in a five-tile cross and apply Burn."),
      active(3, "crater-charge", "Crater Charge", 12, 2, 3, "arcane", 2, 0, 3, "Strike one tile. Destroy a pillar or detonate a brazier on it."),
      variant(2, "cinder-pot", "Cinder Pot", 5, 2, 4, "arcane", 0, 0, 2, "Apply Burn to enemies in a five-tile cross."),
      variant(3, "hammer-shell", "Hammer Shell", 9, 2, 3, "arcane", 1, 1, 3, "Knock one enemy back one tile."),
    ]),
  hero("chronoblade", "Chronoblade", "Sable Kestrel", 19, 5, 11, 1, "slipstream", "Slipstream",
    "Gain +3 extra flank damage, for +6 total flank damage.", [
      active(1, "twin-escapement", "Twin Escapement", 8, 1, 1, "melee", 0, 0, 0, "Apply Exposed."),
      active(2, "step-slip", "Step-Slip", 7, 1, 3, "melee", 2, 0, 2, "Teleport to the empty tile behind the target, then strike."),
      active(3, "midnight-sever", "Midnight Sever", 11, 1, 1, "melee", 1, 0, 3, "Deal +4 damage against Staggered or Exposed targets."),
      variant(2, "vanishing-cut", "Vanishing Cut", 6, 1, 1, "melee", 1, 0, 2, "After striking, step one tile directly away if that tile is open."),
      variant(3, "second-hand", "Second Hand", 9, 1, 1, "melee", 2, 0, 3, "Apply Pinned if the strike flanks the target."),
    ]),
  hero("bellwright", "Bellwright", "Iona Brass", 21, 3, 7, 2, "damping-rim", "Damping Rim",
    "Adjacent allies take 2 less damage from Timeline Crashes.", [
      active(1, "tuning-hammer", "Tuning Hammer", 8, 1, 1, "melee", 1, 0, 0, "Strike one enemy."),
      active(2, "forked-peal", "Forked Peal", 6, 1, 3, "arcane", 2, 0, 2, "Strike one enemy and apply Jammed."),
      active(3, "brace-the-bell", "Brace the Bell", 0, 0, 2, "arcane", 0, 0, 3, "Grant Guarded to one ally or self and clear Jammed from that unit."),
      variant(2, "backstroke", "Backstroke", 7, 1, 2, "arcane", -1, 0, 2, "Rewind one enemy by one Beat."),
      variant(3, "ringing-rivet", "Ringing Rivet", 8, 1, 2, "arcane", 0, 0, 3, "Apply Exposed to one enemy."),
    ]),
  hero("wayfinder", "Wayfinder", "Neris Wren", 16, 5, 10, 1, "canalwise", "Canalwise",
    "Entering a Sunken Canal tile costs 1 MV.", [
      active(1, "waymark-dart", "Waymark Dart", 7, 2, 4, "ranged", 0, 0, 0, "Shoot one enemy."),
      active(2, "tide-line", "Tide Line", 8, 2, 4, "ranged", 2, 0, 2, "Apply Jammed if the enemy stands on H0."),
      active(3, "survey-step", "Survey Step", 0, 1, 3, "arcane", 0, 0, 3, "Move to an empty passable tile in range, gain Guarded, and gain +10 HIT on your next attack."),
      variant(2, "bank-shot", "Bank Shot", 6, 2, 4, "ranged", 1, 1, 2, "Knock one enemy back one tile."),
      variant(3, "trail-signal", "Trail Signal", 0, 1, 3, "arcane", -1, 0, 3, "Rewind one ally and clear Pinned from them."),
    ]),
];

export const ABILITIES = CLASSES.flatMap(({ abilities }) => abilities);

export const LOADOUT = Object.fromEntries(CLASSES.map(({ id, abilities, passive }) => [
  id,
  {
    slots: Object.fromEntries(abilities.filter(ability => ability.slot).map(ability => [ability.slot, ability.id])),
    passive: passive.id,
    variants: abilities.filter(ability => ability.replacesSlot).map(ability => ({
      id: ability.id,
      replacesSlot: ability.replacesSlot,
    })),
  },
]));
