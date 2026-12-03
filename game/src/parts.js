// The 24 parts of the REDLINE workshop: six per slot (engine, horn,
// tyres, aero). Parts are earned by driving — medals, feats and finishes —
// and one part per slot bolts onto the player's car, with a real bonus
// the physics applies. The catalogue is the game's second collection,
// alongside the 54 medals of the three cups.
export const PART_SLOTS = ['ENGINE', 'HORN', 'TYRES', 'AERO'];

export const PARTS = [
  // ENGINE — top speed and acceleration.
  { id: 'e1', slot: 'ENGINE', name: 'POLISHED INTAKE', topKmh: 1, accel: 0, grip: 0, earn: 'Finish any race' },
  { id: 'e2', slot: 'ENGINE', name: 'TWIN TURBO KIT', topKmh: 2, accel: 0, grip: 0, earn: 'Win any race' },
  { id: 'e3', slot: 'ENGINE', name: 'RACE CAMSHAFT', topKmh: 0, accel: 0.03, grip: 0, earn: '5 overtakes in one race' },
  { id: 'e4', slot: 'ENGINE', name: 'LIGHTWEIGHT FLYWHEEL', topKmh: 0, accel: 0.04, grip: 0, earn: 'Bronze Cup complete' },
  { id: 'e5', slot: 'ENGINE', name: 'NITROUS PUMP LINE', topKmh: 3, accel: 0, grip: 0, earn: 'Beat an Ace' },
  { id: 'e6', slot: 'ENGINE', name: 'GOLD CUP MOTOR', topKmh: 2, accel: 0.03, grip: 0, earn: 'Gold Cup complete' },
  // HORN — the traffic-parting reach and the boost it pays.
  { id: 's1', slot: 'HORN', name: 'CHROME HORN', topKmh: 0, accel: 0, grip: 0, earn: '20 horn clearances in one race' },
  { id: 's2', slot: 'HORN', name: 'DUAL-TONE HORNS', topKmh: 0, accel: 0, grip: 0, earn: '35 horn clearances in one race' },
  { id: 's3', slot: 'HORN', name: 'AMPLIFIED ARRAY', topKmh: 0, accel: 0, grip: 0, earn: '50 horn clearances in one race' },
  { id: 's4', slot: 'HORN', name: 'TRUMPET PAIR', topKmh: 0, accel: 0, grip: 0, earn: 'Podium in the rain' },
  { id: 's5', slot: 'HORN', name: 'AIR-HORN ARRAY', topKmh: 0, accel: 0, grip: 0, earn: 'Win a cup final' },
  { id: 's6', slot: 'HORN', name: 'THE ACE\u2019S HORN', topKmh: 1, accel: 0, grip: 0, earn: 'Beat all three Aces' },
  // TYRES — grip, which is corner speed.
  { id: 't1', slot: 'TYRES', name: 'STREET COMPOUND', topKmh: 0, accel: 0, grip: 0.02, earn: 'Finish any race' },
  { id: 't2', slot: 'TYRES', name: 'RAIN GROOVES', topKmh: 0, accel: 0, grip: 0.03, earn: 'Finish a rain race' },
  { id: 't3', slot: 'TYRES', name: 'DUST TREADS', topKmh: 0, accel: 0, grip: 0.03, earn: 'Finish a dust race' },
  { id: 't4', slot: 'TYRES', name: 'FOG SLICKS', topKmh: 0, accel: 0, grip: 0.03, earn: 'Finish a fog race' },
  { id: 't5', slot: 'TYRES', name: 'CERAMIC BRAKES', topKmh: 0, accel: 0, grip: 0.04, earn: '3 drift boosts in one race' },
  { id: 't6', slot: 'TYRES', name: 'CHAMPION COMPOUND', topKmh: 0, accel: 0, grip: 0.05, earn: 'Win the championship' },
  // AERO — the lean: drift and bump behaviour.
  { id: 'l1', slot: 'AERO', name: 'FRONT SPLITTER', topKmh: 0, accel: 0.01, grip: 0, earn: 'Go airborne once' },
  { id: 'l2', slot: 'AERO', name: 'SIDE SKIRTS', topKmh: 0, accel: 0, grip: 0.02, earn: '3 smooth bumps in one race' },
  { id: 'l3', slot: 'AERO', name: 'REAR DIFFUSER', topKmh: 0, accel: 0, grip: 0.02, earn: 'Win at Summit Pass' },
  { id: 'l4', slot: 'AERO', name: 'ACTIVE AERO', topKmh: 0, accel: 0, grip: 0.03, earn: 'Silver Cup complete' },
  { id: 'l5', slot: 'AERO', name: 'CARBON WING', topKmh: 1, accel: 0, grip: 0.02, earn: 'S grade in any race' },
  { id: 'l6', slot: 'AERO', name: 'THE LONG WING', topKmh: 1, accel: 0.02, grip: 0.02, earn: 'Collect 20 parts' },
];

/**
 * Which parts a finished race earns, judged from the race's own record.
 * `ownedIds` are the parts already in the workshop; `extras` carries what
 * only the championship knows: { cupComplete: 'BRONZE'|'SILVER'|'GOLD'|null,
 * champion: boolean, chiefsBeaten: number }. Returns the NEW parts only.
 */
export function awardParts(race, ownedIds, extras = {}) {
  const s = race.stats;
  const place = race.results?.playerPlace ?? 99;
  const owned = new Set(ownedIds);
  const chief = race.racers.find((r) => r.isChief);
  const beatChief = !!chief && place < (race.results?.order.indexOf(chief) ?? 99) + 1;
  const won = (id) => PARTS.find((p) => p.id === id);
  const earned = [];
  const give = (id) => {
    if (!owned.has(id)) {
      owned.add(id);
      earned.push(won(id));
    }
  };
  if (race.results) {
    give('e1'); give('t1');
    if (race.track.weather === 'RAIN') give('t2');
    if (race.track.weather === 'DUST') give('t3');
    if (race.track.weather === 'FOG') give('t4');
  }
  if (place === 1) give('e2');
  if (s.overtakes >= 5) give('e3');
  if (s.hornClears >= 20) give('s1');
  if (s.hornClears >= 35) give('s2');
  if (s.hornClears >= 50) give('s3');
  if (place <= 3 && race.track.weather === 'RAIN') give('s4');
  if (s.launches >= 1) give('l1');
  if (s.smoothBumps >= 3) give('l2');
  if (s.driftBoosts >= 3) give('t5');
  if (place === 1 && race.track.id === 'summit-pass') give('l3');
  if (place === 1 && s.launches === 0) give('l5');
  if (beatChief) give('e5');
  if (extras.cupComplete === 'BRONZE') give('e4');
  if (extras.cupComplete === 'SILVER') give('l4');
  if (extras.cupComplete === 'GOLD') give('e6');
  if (extras.cupComplete && place === 1) give('s5');
  if ((extras.chiefsBeaten ?? 0) >= 3) give('s6');
  if (extras.champion) give('t6');
  if (owned.size >= 20) give('l6');
  return earned;
}

/** The combined bonus of a set of equipped part ids. */
export function partsBonus(equippedIds) {
  const bonus = { topKmh: 0, accel: 0, grip: 0 };
  for (const part of PARTS) {
    if (!equippedIds.includes(part.id)) continue;
    bonus.topKmh += part.topKmh;
    bonus.accel += part.accel;
    bonus.grip += part.grip;
  }
  return bonus;
}
