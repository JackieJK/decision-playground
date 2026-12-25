// Robot arm · JSON Schema · 8 fields
import type { Preset } from './common'

export const arm: Preset = {
  id: 'arm', name: 'Robot arm · JSON Schema · 8 fields',
  blurb: 'The same engine fed a standard JSON Schema: integer and multipleOf number fields, scored on a coarse grid.',
  instructions: `You command a 4-axis pick-and-place arm. Joint angles are in degrees; the gripper opening is in cm.
To pick an object: rotate the base to the object's bearing, lower the shoulder to the object's reach angle,
open the gripper 1 cm wider than the object's width, and keep the wrist level (0) unless the object is tilted
(then match its tilt). Speed: slow for fragile objects, normal otherwise.`,
  schema: {
    type: 'object',
    properties: {
      base_deg: {type: 'integer', minimum: -90, maximum: 90, multipleOf: 30, description: 'Base rotation: the object bearing, to the nearest 30 degrees.'},
      shoulder_deg: {type: 'integer', minimum: 0, maximum: 90, multipleOf: 30, description: 'Shoulder angle: the reach angle, to the nearest 30 degrees.'},
      wrist_deg: {type: 'integer', minimum: -45, maximum: 45, multipleOf: 45, description: 'Wrist tilt: 0, or the object tilt.'},
      gripper_cm: {type: 'number', minimum: 0, maximum: 12, multipleOf: 2, description: 'Opening: object width + 1, on a 2 cm grid.'},
      speed: {enum: ['slow', 'normal'], description: 'slow when fragile.'},
      vacuum: {type: 'boolean', description: 'Use the suction cup instead of the gripper for flat objects under 0.5 cm thick.'},
      confirm_with_camera: {type: 'boolean', description: 'true when the object confidence is below 0.8.'},
      action: {enum: ['pick', 'wait', 'abort'], description: 'abort if the object is out of reach (bearing beyond +-90), wait if a person is in the cell.'},
    },
  },
  context: `object: glass vial, fragile
bearing: -32 deg, reach angle: 57 deg, tilt: 12 deg
width: 3.5 cm, thickness: 3.5 cm
detection confidence: 0.74
cell: no people`,
};
