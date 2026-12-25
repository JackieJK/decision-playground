// RTS squad commander · 30 fields
import type { Preset } from './common'
import { e, b, int } from './common'

function squadSchema() {
  const schema: Record<string, unknown> = {};
  for (let u = 1; u <= 10; u++) {
    schema[`unit_${u}_order`] = e(['attack', 'move', 'hold', 'retreat', 'heal'], `Order for unit ${u}; follow the unit rules.`);
    schema[`unit_${u}_target`] = e(['none', 'E1', 'E2', 'E3', 'E4', 'E5', 'A', 'B', 'C', 'D'],
      `Enemy id when unit ${u} attacks, waypoint A-D when it moves or retreats, none when it holds or heals.`);
  }
  Object.assign(schema, {
    formation: e(['line', 'wedge', 'column', 'scatter'], 'wedge when attacking with most units, scatter under artillery fire, line when holding.'),
    stance: e(['aggressive', 'defensive', 'passive'], 'aggressive when we outnumber the visible enemy, defensive otherwise.'),
    build: e(['none', 'barracks', 'tower', 'refinery', 'hospital'], 'refinery when gold < 200; hospital when 3+ units are below 40 health; otherwise none.'),
    train: e(['none', 'soldier', 'archer', 'medic'], 'medic when no medic is alive; otherwise soldier if gold >= 100; otherwise none.'),
    rally_point: e(['A', 'B', 'C', 'D'], 'The waypoint closest to the enemy base.'),
    call_artillery: b('true only when 3 or more enemies stand at the same waypoint.'),
    use_smoke: b('true when any unit retreats.'),
    request_reinforcements: b('true when fewer than 6 of our units have health above 40.'),
    scout: e(['none', 'north', 'south', 'east', 'west'], 'The direction of the last known enemy sighting that no unit can see now; none if all are visible.'),
      alert_level: int(0, 5, 1, 'Number of enemies within range of our base, capped at 5.'),
  });
  return schema;
}

export const squadCommander: Preset = {
  id: 'squad', name: 'RTS squad commander · 30 fields',
  blurb: 'Orders for ten units plus base management: the big-JSON case.',
  instructions: `You command ten units in a real-time strategy game. Waypoints: A (our base, west), B (center), C (north ridge), D (enemy base, east).
Unit rules, applied in order:
1. A medic (units 3 and 8) heals when any unit at its waypoint is below 50 health; otherwise it holds.
2. Any unit below 25 health retreats to A.
3. A unit attacks the weakest visible enemy at its own waypoint.
4. A unit with no enemy at its waypoint moves to the waypoint with the most enemies.
5. Otherwise it holds.`,
  schema: squadSchema(),
  context: `gold: 140
enemy base distance from our base: far
units (id,type,health,waypoint):
1,soldier,90,B
2,soldier,20,B
3,medic,70,B
4,archer,65,C
5,archer,15,C
6,soldier,100,A
7,soldier,80,B
8,medic,95,A
9,archer,35,C
10,soldier,55,B
enemies (id,health,waypoint): E1,60,B  E2,30,B  E3,90,C  E4,100,B  E5,45,B
enemies within range of our base: 1
last sighting not visible now: none`,
};
