function relic(id, name, glyph, effect, effectKey) {
  return { id, name, glyph, effect, effectKey };
}

export const RELICS = [
  relic("brass-escapement", "Brass Escapement", "⚙", "Your Crashes deal +2 damage.", "crashDamageBonus"),
  relic("chime-resonator", "Chime Resonator", "♬", "Your Intercepts deal +2 damage and grant Guarded to the intercepting ally.", "interceptDamageAndGuard"),
  relic("gilded-mainspring", "Gilded Mainspring", "↻", "Your first shunt each round refunds 1 cooldown on the skill that caused it.", "firstShuntCooldownRefund"),
  relic("pendulum-boots", "Pendulum Boots", "⇥", "Allies gain +1 MV in round 1.", "firstRoundMovement"),
  relic("iron-counterweight", "Iron Counterweight", "◆", "Allies take 1 less ranged damage and are immune to grid knockback.", "rangedReductionAndKnockbackImmunity"),
  relic("canal-compass", "Canal Compass", "✥", "Each ally's first canal entry each round costs 1 MV.", "firstCanalEntryDiscount"),
  relic("brazier-screen", "Brazier Screen", "▧", "Allies take 2 less damage from resonance brazier blasts.", "brazierDamageReduction"),
  relic("watchmans-key", "Watchman's Key", "⚿", "The first ally to break an enemy intent each round gains Guarded.", "firstEnemyIntentBreakGuard"),
  relic("flank-spur", "Flank Spur", "✦", "The first allied flank hit each round deals +2 damage.", "firstFlankDamageBonus"),
  relic("ledge-chain", "Ledge Chain", "∞", "Allies take 3 less fall damage from gear chasms.", "fallDamageReduction"),
  relic("menders-weight", "Mender's Weight", "✚", "The first heal received by an ally each round restores 2 extra HP.", "firstAllyHealBonus"),
  relic("hush-pinion", "Hush Pinion", "◈", "The first allied unit to suffer Burn each battle immediately clears that Burn.", "firstAllyBurnCleanse"),
  relic("echo-chamber", "Echo Chamber", "◉", "Your Echoes deal 6 true damage instead of 4.", "echoDamageOverride"),
  relic("rail-grease", "Rail Grease", "⇢", "Your shunts gain +1 distance.", "shuntDistanceBonus"),
  relic("twin-clapper", "Twin Clapper", "♮", "The first Crash each round deals +3 extra true damage to the occupant.", "firstCrashOccupantDamage"),
];
