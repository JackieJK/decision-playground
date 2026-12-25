// Arena combat · 5 fields
import type { Preset } from './common'
import { e, b, int } from './common'

export const arena: Preset = {
  id: 'arena', name: 'Arena combat · 5 fields',
  blurb: 'The game controller from the arena: aim, fire, move and dodge.',
  instructions: `Choose controls to defeat the enemy and survive.
fire: true whenever aim_deviation_degrees is 10 or less, even while turning; otherwise false.
turn_dir: aim_deviation_direction; hold only when aim_deviation_degrees is 0.
turn_angle: aim_deviation_degrees, capped at 90.
movement: approach the enemy along a clear direction when far; stay when close.
stance: stand unless a bullet is incoming; jump or crouch to evade it.
Global pixels: right +x, left -x, up -y, down +y. Heading: 0 right, 90 down, 180 left, 270 up.
Observation rows use these column orders:
you: x,y,heading,health,fire_cooldown_ms,jump_cooldown_ms
enemy: x,y,bearing_degrees,screen_direction
blocked: up,down,left,right (1 = blocked)
aim: aim_deviation_degrees,aim_deviation_direction`,
  schema: {
    movement: e(['up', 'down', 'left', 'right', 'stay'], 'Approach using global positions: enemy x greater than yours -> right; smaller -> left. Stay if movement is unnecessary.'),
    turn_dir: e(['left', 'right', 'hold'], 'Use aim_deviation_direction; hold only when aim_deviation_degrees is 0.'),
    turn_angle: int(0, 90, 10, 'aim_deviation_degrees, capped at 90, to the nearest 10 degrees; 0 when aligned.'),
    fire: b('true when aim_deviation_degrees is 10 or less, even while turning; otherwise false.'),
    stance: e(['stand', 'jump', 'crouch'], 'Stand normally; jump or crouch only to dodge an incoming bullet.'),
  },
  context: `you:150,250,330,100,0,0
enemy:610,273,3,right
blocked:0,0,0,0
aim:33,right`,
};
