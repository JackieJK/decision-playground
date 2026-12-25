// Smart home · 18 fields
import type { Preset } from './common'
import { e, b, int } from './common'

export const home: Preset = {
  id: 'home', name: 'Smart home · 18 fields',
  blurb: 'A night routine for a whole house from one sentence and sensor state.',
  instructions: `You control a smart home. Apply the user's request to every device, using the sensor state.
Night routine: lights off everywhere except the hallway at 20% until 23:30 (then off); outdoor lights on motion; bedroom blinds closed;
living-room blinds closed; front door locked; garage closed; alarm in night mode; TV off; music stopped;
thermostat heat to 19 C when outdoor temperature is below 12 C, otherwise off.
Start the dishwasher only if it is loaded and it is after 22:00. Dock the robot vacuum at night.
Notify the user only when something could not be done or is unsafe (a window left open, a door that will not lock).`,
  schema: {
    living_lights: e(['off', 'dim', 'on'], 'Living room lights.'),
    kitchen_lights: e(['off', 'dim', 'on'], 'Kitchen lights.'),
    bedroom_lights: e(['off', 'dim', 'on'], 'Bedroom lights.'),
    hallway_brightness: {type: 'number', minimum: 0, maximum: 100, step: 20, description: 'Hallway brightness in percent, on a 20% grid.'},
    outdoor_lights: e(['off', 'motion', 'on'], 'Outdoor lights mode.'),
    living_blinds: e(['open', 'half', 'closed'], 'Living room blinds.'),
    bedroom_blinds: e(['open', 'half', 'closed'], 'Bedroom blinds.'),
    thermostat_mode: e(['off', 'heat', 'cool', 'auto'], 'Thermostat mode.'),
    target_temp_c: int(16, 28, 2, 'Target temperature in Celsius, on a 2 degree grid.'),
    front_door: e(['locked', 'unlocked'], 'Front door lock.'),
    garage_door: e(['open', 'closed'], 'Garage door.'),
    alarm_mode: e(['disarmed', 'home', 'away', 'night'], 'Alarm mode.'),
    tv_on: b('Whether the TV stays on.'),
    music: e(['play', 'pause', 'stop'], 'Whole-home audio.'),
    start_dishwasher: b('Start the dishwasher now.'),
    robot_vacuum: e(['start', 'dock', 'idle'], 'Robot vacuum.'),
    notify_user: b('Send the user a notification.'),
    notify_reason: e(['none', 'window_open', 'door_jammed', 'device_offline'], 'Why the user is notified; none if not notified.'),
  },
  context: `User: "I'm heading to bed, get the house ready for the night."
time: 22:41
outdoor_temp_c: 8
sensors: kitchen_window=open, front_door=unlocked, garage=open
devices: tv=on, music=playing, dishwasher=loaded, robot_vacuum=cleaning
lights: living=on, kitchen=on, bedroom=dim, hallway=on`,
};
