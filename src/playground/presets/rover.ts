// Warehouse robot · 10 fields
import type { Preset } from './common'
import { e, b, int } from './common'

export const rover: Preset = {
  id: 'rover', name: 'Warehouse robot · 10 fields',
  blurb: 'Obstacle, battery and task state to a motion command.',
  instructions: `You drive a warehouse robot on a grid. Obstacles block a direction when their distance is under 1.0 m.
Priorities: 1) avoid collisions, 2) dock to charge when battery < 20%, 3) finish the current task.
speed: 0 when stopped, 0.5 near people (under 3 m), otherwise 1.5 (m/s).
lift: raise only at a pickup shelf, lower only at the drop zone, otherwise hold.
beacon: flashing whenever moving near people, solid when stopped, off otherwise.`,
  schema: {
    direction: e(['north', 'south', 'east', 'west', 'stop'], 'Move toward the goal along an unblocked direction; stop if every useful direction is blocked.'),
    speed_mps: {type: 'number', minimum: 0, maximum: 1.5, step: 0.5, description: 'Speed per the rules.'},
    goal: e(['task', 'charger'], 'What the robot is heading to.'),
    lift: e(['raise', 'lower', 'hold'], 'Fork lift.'),
    beacon: e(['off', 'solid', 'flashing'], 'Warning beacon.'),
    horn: b('Sound the horn when a person is under 1.5 m in the travel direction.'),
    report_blocked: b('true when the direct direction to the goal is blocked.'),
    reroute: b('true when the robot takes a direction other than the direct one.'),
    battery_warning: b('true when battery is below 20%.'),
    eta_s: int(0, 120, 20, 'Estimated seconds to the goal at the chosen speed (distance / speed, rounded to 20 s, capped at 120; 0 when stopped).'),
  },
  context: `position: (12, 4)
task: pick up from shelf S7 at (12, 14), direct direction north, distance 10 m
charger: (0, 4), direction west, distance 12 m
battery: 64%
obstacles: north 0.6 m (pallet), west 0.8 m (rack), south 0.9 m (cart), east clear
the only way around the pallet is east
people: worker at 2.4 m east`,
};
