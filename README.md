# Helicopter Transport

A browser prototype: SnowRunner's job loop, with the difficulty in flying a helicopter and its sling load.

- `npm run build`, then `npm start`, serves the game at http://localhost:8080. A phone on the same network can open it at your computer's address.
- `npm test` flies the helicopter headlessly, including every job from start to finish.
- `npm install && npm run build` packs `src/` into `play/helicopter.js`, which the page loads, and writes `dist/helicopter-transport.html`, one file that runs by double-clicking.

Raise the number in `src/version.js` and `package.json` with every update, then build. It is shown on screen, and the build stamps it into `index.html` so browsers never mix two builds.

Pause, then Test flights, jumps straight to a job stage or a practice situation without touching saved progress. The list is in `src/scenarios.js`, grouped by job.

The main screen starts the story or the developer path, and Pause, then Main screen, goes back to it at any time to change between them. The flight in hand waits as it is.

Main screen, then Saves and backups, has any number of story saves, each from the beginning, and the developer path with everything open. A story can be copied, renamed and deleted, and the last one deleted can be brought back. A backup file holds every save, all notes and test results, and the controls. Restoring one adds what is missing and writes over nothing. Start over, beside the save in hand, clears only that one; notes, test results and settings always stay.

In the story, Pause, then Story notes, or the key left of 1, keeps notes with the moment they were written. The testing shortcuts are off there.

If something goes wrong in the story: pause, then Developer override. It finishes, restarts or puts away the mission in hand, goes to any part of it, counts loads as delivered, goes back to an earlier moment, sets any mission to passed, not passed, open or locked, skips or rewinds the story to a mission, hands over helicopters, and shows the raw values inside a mission. The moment before each change is kept.

On the developer path: pause, then Developer tools, speeds up testing: rate a mission and note what you think, go to the next untested one, jump to the target, finish with any medal, change the game speed, set what is passed, or play from any mission. The key left of 1 opens it. J, L and N jump, start over and go to the next test flight, and a controller button can be set for each under Controls.

Every mission has a fixed number, listed in `src/numbers.js` and used on screen, in the test plan and in test results. Numbers never change and are never used again. A new mission takes the next free number of its map.

Pause, then Codex, explains every kind of mission: how the work is done in the real world, a true example, what the game changes, and the sources.

Pause, then Music, has three songs for each map, which by themselves follow the map you are on, one running into the next. Any of them can be picked, looped or stopped. The same screen plays internet radio, a pasted stream address, and, on the flat screen only, a YouTube link.

Pause, then Time of day, turns day into night. At night every helicopter can switch on its light (H, the Light button, or hold the right stick button): the Wren has a narrow, long beam, the Mule a wide floodlight. I puts infrared goggles on or takes them off. Twenty-four hidden things are scattered over the maps, some found with the light, some on foot, some by landing. Pause, then Free flight, leaves the job in hand to look for them: only there do odd things in the landscape get a message, and a few never do. Pause, then Notebook, or the main button in free flight, opens the Notebook, which lists the missions you can fly now and keeps the clues.

In the valley, Ada's notebook is a trail: each page leads to the next, and the last step is a ring in which three stones have to be flown into the right places.

A new player starts as a flight instructor: the first job teaches Robin one control at a time, and with it the player. You take a control over by moving it, and Robin gets it back when you let go. In the circuits that come later, the main button says what is wrong. The lesson can be skipped under Jobs and medals.

Pause, then Practice area, has four drills to fly as often as you like, in any of your helicopters: hold a hover, slow down to a hover, line up with the mirror, and lift a load that lies off to the side without a swing. A coach watches your controls and says after each try what your hands could do better. Show me lets the coach fly it first. During a try, Ask the coach stops everything and says what goes wrong, and from there the coach can take over right where you are, in slow motion. How it is done lists the steps of each technique. Every drill has four levels; 80 points bring the next one. Your own flight waits exactly as it was.

Pilot license course, on the main screen and under Pause, has the flying of the FAA checkride for the private helicopter rating (FAA-S-ACS-15) on a training airfield, in knots and feet: hovering, the traffic pattern, takeoffs and approaches, confined area and pinnacle, autorotations and vortex ring recovery, with steep turns and ground reference maneuvers as extras. Each is judged to the test limits, or to twice as wide while learning, with the same coach as the practice area. It lists what the test asks for that the game cannot show.

Between jobs you are always in free flight in the valley. Jobs come to you: Robin calls on the radio, and the main button takes the job. Not now? It waits in the Notebook as long as you like. Four jobs have no call: fly about and look for somebody who needs help, then land and talk to them. Pause, Jobs and medals, still has every job, to start or to fly again.

Some work is done on foot: carrying a box, strapping it down, bringing guests to the door. In VR your hands do it. Squeeze both grips at the sides of a box to lift it and let go to set it down, take the end of the strap and pull, and wave a raised hand.

Beside the sawmill is a rigging yard, where two cranes lift whatever you have strapped up, so you see at once how it hangs. It opens after the ridge helipad.

With a load hooked up on the ground, a readout shows how much loose line is left. The controller ticks over the last meter and buzzes as the line takes the weight.

What hangs under the helicopter stays as it is after a job. A job that needs the cargo hook brings it, and between jobs the Hangar puts it on or takes it off.

The bar at the top shows what uses up the lift: fuel, people, the hook, bucket or saw, water and the load. Fuel is weight, so in the Hangar, parked on a pad, you can have the tank set to 25, 50, 75 or 100%, and switch off that the crew fills it after every landing.

The Mule can wear floats, fitted in the Hangar, and land on water with them. Coast guard jobs lend them.

## VR

Open the page in the browser of a Quest 3, or in Chrome or Edge on a computer with a headset connected, and press Fly in VR. The button is there only when the browser has a headset. VR needs an https page, so the one-file build cannot start it.

- Squeeze a grip to take hold of a control. The right hand holds the cyclic: move your hand forward, back or sideways to tilt, twist it for the pedals. Under Settings, Controls, VR, it can follow your wrist instead. The left hand pulls the collective up and pushes it down.
- Cyclic: let go and it stays where you left it, as in a light helicopter with friction on the stick. A trims the lean where you hold it, which puts the finest control there, and holding A centers the stick. B works the hook. The thumbstick nudges the trim.
- Under Settings, Controls, VR, the cyclic can have force trim instead, as in most large helicopters: a spring pulls it back to its trim. Hold A to let the spring go, move the stick, and release A to trim it there. Press the thumbstick to take the trim off. Differs by helicopter gives the Wren friction and the other three force trim.
- The controller clicks for the forces on the stick: a light rub for friction, faster taps as the spring stretches. Cyclic: forces you feel sets how strong, or off.
- Collective: X freezes the helicopter in a steady hover, and flies on from it. Hold X to take the pedal trim off. Y turns the sling screen on and off. The thumbstick trims the pedals. Hold the trigger and it aims the searchlight or the camera instead; press it then to point straight ahead.
- Hold B or Y and move that thumbstick to change settings in flight, such as sensitivity or vibration: up and down pick one, left and right change it, the lower button puts it back. The value shows above the panel.
- Settings on the tablet, or the light blue button beside the collective, opens every VR setting while you fly. Point at the tablet and use that hand's thumbstick to scroll; pull the trigger on a slider and drag it.
- With an empty hand, tap B or Y for the menu, or hold it and use the thumbstick to change settings, on foot too.
- On foot, look at your left wrist to see the tablet. The left thumbstick walks and the right one turns, smoothly or in steps. The speed is a setting.
- To rig a load, touch a strap place and pull the trigger: that clips a strap on or takes it off. With your hand on a strap, A or X makes it shorter and B or Y longer. Or squeeze the grip there and pull down for shorter, let up for longer.
- A card beside each control names its buttons. Controls, VR, has a switch for the cards.
- White on the torque gauge is torque, green is rotor speed. The climb gauge has 0 at 9 o'clock. The digits in the height gauge are the height above the ground.
- Left of the climb gauge, the input gauge shows the collective from bottom to top and the cyclic from above, forward up. White is what you give, blue is the trim.
- Pause, Settings, VR gauge layout lets you put the gauges where you want them: reach for one or point at it, squeeze, move it and let go. It starts in the FAA standard order.
- Not sure whether the controls are too sensitive or you need practice? Pause, Settings, VR calibration guide, in the headset, measures how still your hands are, how far they reach, and how closely you follow a moving dot with your own setting, finer ones and a coarser one. Then it suggests settings, which you can take one by one and put back.
- Settings, Controls, VR has control presets at the top, from Extra steady to Quick. Pick one, tune it further with the sliders, and go back to your own settings with one button. Steady hand makes slow moves of the cyclic finer and leaves big ones normal.
- To press a cockpit button, put a fingertip on it and pull the trigger. The orange and blue ones beside the collective set its height and the seat's.
- The panel carries what you need in flight: the strip on top shows what to do now or a warning, the screen below it fuel, load, how far the job is and the last message. The compass has a gold mark for the target and blue waves for where the swell comes from.
- The tablet comes with the menus. The Tablet button on the panel keeps it in view while you fly. Touch it or point at it, and pull a trigger. The Screen button hides the second screen.
- The yellow lamp on top of the panel is a handle: hold it and point your hand to aim the searchlight or the camera. The thumbstick on the collective does the same while you hold its trigger. The trigger switches the light. The Infrared button puts infrared goggles on or takes them off, in any job, and both work at the same time.
- A mirror ahead of the nose shows what is under you. The blue knob at the right end of the panel aims it, and its trigger folds the mirror away.

Settings, Controls, General, Cyclic in the middle can be As in a real helicopter. Then no place of the stick means level by itself: speed and wind need it held into them, power a little left, passengers a little forward. Watch the horizon, and use the trim.

Pause, Settings, Units switches between metric, imperial and aviation units, or any mix of them.

Pause, then Settings, has the controls, the feel, the sling view, wind and sound. Controls there has a tab each for general settings, controller, touch and keyboard, and VR, with the switches, buttons and sliders of each.

Pause, Settings, then Tune the feel, has presets and a slider for almost everything about the helicopter and the missions, plus an export. Flight numbers live in `src/tuning.js`; the sliders, control defaults and presets are in `src/feel.js`. To make an export the new default, copy its `tune.flight` values into `tuning.js`, `tune.feel` into `FEEL_DEFAULTS`, and the rest into `defaults()` in `controls.js`.

| File | What it holds |
| --- | --- |
| `src/flight.js` | Power, tilt, ground effect, vortex ring state |
| `src/aircraft.js` | The four helicopters, as multipliers on `tuning.js` |
| `src/suits.js` | Which helicopter suits each job and why, for the job board and the Hangar |
| `src/craftmedals.js` | The separate medal each suited helicopter can win on a job |
| `src/wind.js` | Mountain wind: shelter, rising and sinking air, the canyon |
| `src/steady.js` | Freeze: working out a steady hover, stopping in it and flying on. K on a keyboard |
| `src/tours.js` | Passenger and hospital flights, and comfort |
| `src/comfort.js` | What people on board notice, the warning before it costs comfort, and medals lost to it |
| `src/callout.js` | The readouts beside the helicopter: height above the ground, thermometer, comfort |
| `src/game.js` | Contact, sling line, pads, saving |
| `src/jobs.js` | The jobs, their branches, medals and old saves |
| `src/student.js` | Flying as an instructor: the student, their mistakes, who has which control, and both lessons |
| `src/story.js` | The people of the story: their names, their sound and their lines |
| `src/calls.js` | The open world of the valley: calls on the radio, people noticed from the air, talking to them, the truck on the road; drawn by `src/callsview.js` |
| `src/errands.js` | The box: carrying, loading, strapping and handing it over, with the button or with real hands, and the two jobs with it |
| `src/guests.js` | The first tourists: waving them over, keeping them out of the zone by the tail rotor |
| `src/truckjobs.js` | Trucks on the valley road: landing on a flatbed, parked and moving, and loading a flatbed and a logging truck; drawn by `src/trucksview.js` |
| `src/goats.js` | The ranch in the meadow: goats that run from the rotor wind and follow the one with the bell, and the missing kid; drawn, with the pen and the grass, by `src/ranchview.js` |
| `src/treetop.js` | The model helicopter stuck in a tree, which the passenger grabs from the door; drawn by `src/treetopview.js` |
| `src/cityjobs.js` | Organ courier between roofs, and the news camera; drawn by `src/cityjobsview.js` |
| `src/overboard.js` | Finding and lifting a sailor out of the sea at night; drawn by `src/cityjobsview.js` |
| `src/floats.js` | Floats on the Mule's skids: the swell, landing and sliding on water, floats that dig in |
| `src/coastguard.js` | Coast guard rescues: a capsized crew, a life raft at night, and a flight home too weak to hover; drawn, with the sea and its swell, by `src/coastview.js` |
| `src/northjobs.js` | Herding reindeer, and resting on thin ice; drawn by `src/northjobsview.js` |
| `src/junglejobs.js` | Scanning for ruins, the sleeping tapir, the flood; drawn by `src/junglejobsview.js` |
| `src/heavyjobs.js` | Jobs only the Bison can do: long loads on two hooks, lost aircraft, the rear ramp on a ledge, and the wildfire |
| `src/followups.js` | Follow-up jobs for the Wren: hot spots, the ski lift rope and a doctor's visit; drawn by `src/followupsview.js` |
| `src/heavyview.js` | The Bison, its hooks and loads, the rebuilt village, the lost aircraft and the mountain refuge |
| `src/valleyjobs.js` | More valley jobs: campers cut off by a fire, a water tank for a mountain fire, seeding, and infrared along the power line; drawn by `src/valleyjobsview.js` |
| `src/joinedjobs.js` | Two kinds of work in one: avalanche charges then a rescue, a diver flown low, and a satellite scouted by one helicopter and lifted by another; drawn by `src/joinedjobsview.js` |
| `src/foot.js` | Getting out of the helicopter anywhere, walking, and hooking a load up by hand |
| `src/marshal.js` | The ground crew at each load: signals to the pilot and what they say; drawn by `src/crewview.js` |
| `src/rigging.js` | Rigging a load with straps by hand: how they decide the way it hangs; drawn by `src/riggingview.js` |
| `src/yard.js` | The rigging yard beside the sawmill: four loads to learn on, lifted by one or two cranes; drawn by `src/yardview.js` |
| `src/missions.js` | Water bucket, fire, rescue by winch or on a rope |
| `src/field.js` | Night search, police chase, orchard frost; drawn by `src/fieldview.js` |
| `src/school.js` | Flight school: the ten lessons and how they are graded |
| `src/practice.js` | The practice area: four drills, how each try is judged, what the coach says and how the coach flies it; drawn by `src/practiceview.js` |
| `src/license.js` | The pilot license course: the checkride maneuvers, how each is judged and how the coach flies it |
| `src/airfield.js`, `src/airfieldview.js` | The training airfield of the course, and drawing it |
| `src/saw.js` | Tree saw and power line; drawn by `src/sawview.js` |
| `src/lineman.js` | Live power line: the lineman, the bond to the wire, exact contact with the wires; drawn by `src/linemanview.js` |
| `src/weights.js` | What everything on board weighs, for the load bar, and how full the crew makes the tank |
| `src/loadbar.js` | Drawing the load bar, on the page and on the VR panel |
| `src/logging.js` | Heli-logging: logs that tip up, fuel pumped out for lift; drawn by `src/logview.js` |
| `src/codex.js` | The codex: every kind of work in the real world, with its sources |
| `src/codexview.js` | The codex screen: chapters, entries and links to the missions |
| `src/messages.js` | Pop-up messages: how long they stay, and the log |
| `src/slingview.js` | Where the sling view looks from: game camera or mirror |
| `src/crew.js` | People on the ground around a job |
| `src/findlist.js` | The hidden things on every map: where they are, how they are found, clues and stories |
| `src/finds.js` | Rules for finding them with a light, on foot, by landing or from high above, hints in free flight, and the light switch; drawn by `src/findsview.js` |
| `src/trail.js` | The ring at the end of Ada's trail: three stones to fly into a pattern |
| `src/scenarios.js` | Test flights |
| `src/numbers.js` | The fixed number of every mission and test flight, and what to look for when testing it |
| `src/devtools.js`, `src/devpanel.js` | Developer tools: rules for setting progress, jumping, finishing and test results; their screens |
| `src/paths.js`, `src/savespanel.js` | The story saves and the developer path, backups, and what happens to a save from before v0.59; the Saves screen |
| `src/override.js`, `src/overridepanel.js` | The developer override: putting a story save into any state; its screen |
| `src/past.js` | Earlier moments of a story save, and copying a game in the middle of a mission |
| `src/storynotes.js` | Notes written while playing the story: rules and screen |
| `src/tuning.js`, `src/feel.js`, `src/tune.js` | Flight numbers; sliders and presets; the Tune screen |
| `src/songs.js`, `src/music.js` | The songs of each map as notes; which one plays when, and the synthesised instruments |
| `src/radio.js`, `src/musicpanel.js` | Internet radio stations and pasted links; the Music screen |
| `src/version.js` | The version on screen |
| `src/releases.js` | The release notes shown in the game, newest first |
| `src/maps.js` | The list of maps: pads, edges, and what the player stands on or runs into |
| `src/worldmap.js` | The world map screen: medals per map, what is open and what opens the rest |
| `src/world.js` | What every map's ground is made of: height grid, trees, solid boxes |
| `src/terrain.js` | The autumn valley, the canyon, the Narrows, the lake country and the trees |
| `src/lakeview.js` | Drawing the lake country: the lodge, the waterfall and the power station |
| `src/city.js` | The harbor city, loading dock and oil rig; drawn by `src/cityview.js` |
| `src/ship.js` | The harbor pilot job and its moving ship |
| `src/arctic.js` | The frozen north: village, lift, ridge and ice station; drawn by `src/arcticview.js` |
| `src/snow.js` | Whiteout, lift towers, heli-skiing, avalanche charges and the beacon search |
| `src/jungle.js` | The deep jungle: canopy, temple, villages, gorge and bridge site; drawn by `src/jungleview.js` |
| `src/rain.js` | Downpours, the long line, medicine on ice, pouring concrete |
| `src/input.js`, `src/controls.js`, `src/menu.js` | Touch, controller, keyboard, trim, remapping |
| `src/cockpit.js` | VR: taking hold of controls, stick, twist pedals, collective, trim, buttons and what the hands feel |
| `src/cockpitview.js` | VR: the cockpit around the pilot, its gauges, buttons and screens, and the hands |
| `src/cabin.js` | Where the pilot's eyes and the seats are in each helicopter, who sits in them, and what tourists do at a photo stop |
| `src/panel.js`, `src/gaugepanel.js` | Where the gauges stand on the VR panel: the two layouts, moving gauges by hand or with a pointer; the screen for it |
| `src/presets.js` | The VR control presets, how they are picked, and the way back to the player's own settings |
| `src/calibrate.js`, `src/calibratepanel.js`, `src/calibrateview.js` | The VR calibration guide: measuring the player's hands and what it suggests; its screen; the sign and the dot to follow in the cockpit |
| `src/cockpits.js` | What makes each helicopter's cockpit its own: paint, window frames, panel and gauges |
| `src/gauges.js` | The scales of the cockpit gauges in every unit, where their needles point, and the digits of the radar altimeter |
| `src/units.js` | Units of measure: what can be picked, and turning every readout and text into them |
| `src/cabinview.js` | Drawing the cabin, its passengers and the second set of controls, in first person and in VR |
| `src/tablet.js` | VR: the tablet, which shows the job or any open menu of the page |
| `src/vr.js` | VR: starting and ending, reading the headset, seating the player, drawing |
| `src/dualsense.js` | Trigger resistance on a DualSense, over WebHID |
| `src/view.js`, `src/parts.js` | Drawing, and the shapes models are built from |
| `src/landview.js` | Drawing that every map shares: ground, trees, pads, windsocks |
| `src/main.js`, `src/audio.js` | Page and readouts, sound |

`vendor/three.min.js` is three.js 0.186.1, minified with `npm run vendor`.
