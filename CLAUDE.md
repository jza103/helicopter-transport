# Guide for Claude

@README.md

The README above has the commands and the file map. Use the map to open only the files a task needs. Never read `vendor/three.min.js`, `play/` or `dist/`; they are large and generated.

## How the code fits together

- Plain JavaScript modules, no framework. three.js is the only library.
- Rules never draw and drawing never decides rules. `flight.js`, `game.js`, `field.js`, `saw.js`, `lineman.js`, `logging.js`, `school.js`, `practice.js`, `crew.js`, `ship.js`, `snow.js`, `rain.js`, `comfort.js`, `missions.js`, `cityjobs.js`, `overboard.js`, `floats.js`, `coastguard.js`, `northjobs.js`, `junglejobs.js`, `suits.js`, `heavyjobs.js`, `rigging.js`, `yard.js`, `foot.js`, `marshal.js`, `finds.js`, `trail.js`, `codex.js`, `cockpit.js`, `steady.js`, `tours.js`, `cabin.js`, `student.js`, `calls.js`, `errands.js`, `guests.js`, `truckjobs.js`, `treetop.js`, `paths.js`, `past.js`, `override.js`, `weights.js`, `units.js`, `gauges.js`, `cockpits.js` and `story.js` run without a browser, which is how the tests fly whole jobs.
- `Game` in `game.js` holds all state. The other rule files are functions that take a `Game`.
- Jobs flown with nothing on the hook, or with their own state, are entries in `FIELD` in `field.js`.
- Units are SI. Every flight number belongs in `tuning.js`.

## Maps

- A `Game` is on one map (`g.map`, `g.place`) and calls `useWorld` for it, so `groundHeight` and the rest always measure the map in use. Code that measures the ground while a file loads must call `useWorld` first, as `terrain.js` does.
- Each job names its map (`map` in `jobs.js`, the valley when left out). Medals are kept by job id, so a job can move between maps.
- Solids are boxes: you can land on them, hit their sides, and fly under them when they have a `bottom`. Use `floorAt(g, x, z, y)` for what something stands on; it includes moving decks in `g.movers`.
- Adding a map: a land file like `city.js`, an entry in `maps.js` whose first pad has the id `base`, and a view like `cityview.js`, listed in `VIEWS` in `view.js`.
- A map entry can set `air` (density, 1 is the valley; cold air lifts more, hot air less) and `loose` (snow the rotor blows up, which turns on whiteouts).
- `rain: true` on a map sends downpours across it; `storm: true` on a job keeps it raining.
- A tree with a fifth value is a jungle tree: a bare trunk under a crown that wide (`treeReach` in `world.js`).
- A sling job can have its own `line` length, `spots` (one drop place per load) and `bolted` (each load is held until the crew has fixed it).
- Progression is the `needs` of each job in `jobs.js`, and they cross maps on purpose: jobs on one map open jobs on others. A map opens with the first of its jobs. The Mule and the Atlas arrive after a number of finished jobs on any map (`after` in `aircraft.js`), so there must be enough jobs that the Wren can fly before the Mule; a test counts them. `craft` on a job names a helicopter it cannot be done without. Medals never block anything.
- Helicopters differ by noise (`loud`), downwash (`blow`) and real kilograms. Ask `loudness(craft)`, `downwash(craft)` and `weightOn(heli)`, never the helicopter's id. `suits.js` says how each helicopter does on each job; a new job or helicopter needs its lines there, and a test checks that.
- A job keeps its own medal (`g.medals`) and one for each helicopter that suits it (`g.wings`, `craftmedals.js`). A helicopter wins its medal only if it did all the work (`run.by`). A new job whose progress `underway` cannot see needs a line there. These medals open nothing: Jason wants no cosmetic unlocks for now.
- The Bison (`tandem`) has two rotors (`rotors` in `aircraft.js`), so rotor contact is checked at both, and no tail rotor. A load with `long` needs its two hooks, has a `yaw`, and rests on its middle or either end.
- A field job can bring its own fires (`g.field.fires`); ask `fires(g)` in `missions.js`, not `g.fires`. A load with `floats` does not sink.
- The pilot can get out (`g.walk` in `foot.js`) wherever the helicopter is parked, except in lessons, and hook up or let go of any load by hand. While the pilot walks, `Input` is `onFoot` and the helicopter idles. Keep each step something a hand could do, for VR.
- Water has a surface that moves: ask `surfaceAt(g, x, z)` in `floats.js`, for rules and drawing alike. `swell: { high, from }` on a job makes waves out at sea; the harbor stays calm.
- Floats: `floats: true` on a helicopter means it can wear them, on a job that it lends them. `h.floats` is fitted, `h.afloat` is resting on water (then `h.grounded` is true too), `g.tuck` runs to 1 as they dig in. `onWater` on a job needs floats. `h.salt` is the share of engine power lost to spray.
- A load with straps is a shape in `SHAPES` in `rigging.js`: where it balances, where straps clip on, one hook or two. `tie` works out how it hangs; ask `shapeOf(c)` and `load(g)`, never `g.cargo[0]`. The rigging yard (`yard.js`, job `rigyard`) must keep every load solvable for gold in 0.2 m steps; a test rigs them all. The winch beam has only one pair of places that keeps both cranes under `craneLimit`. Loads marked `two` in `LOADS` use both cranes and may become their own lesson (Jason's plan); the `bonus` one counts for nothing. Cranes are red and blue and never cross (`craneOf`).
- In VR a hand on a strap place decides which strap is worked (`touching` in `cockpit.js`, passed on as `g.walk.at`), otherwise it is the one nearest to the feet.
- Weight: `loadSheet` in `weights.js` lists everything on board for the load bar, and a test checks that it adds up to what the flight model lifts. A new thing with weight needs its part there. `g.tank` is how full the crew makes the tank (back to 1 when a mission is finished), `g.autoFuel` whether they do it unasked. Use `setTank`.
- Tree saw: each tree in `g.field.trees` has `limbs`, and anything along the lowest `BLADES` meters of the pole cuts (`poleAt`). A cut wire goes into `g.fault`, a list (`wireCuts`), and opens the repair. Jason wants no stuck blade for now; it was in v0.67 (`snag` in `saw.js`) and may return in an expert mode after gold.
- A job with `onFoot: true` is no helicopter's work: no helicopter medals, no lines in `suits.js`, and wind and crashes do not count.
- From the air, lining up the hook and pressing the button stays: it stands for the ground crew (`g.marshals` in `marshal.js`), who signal at every load. A load with `straps`, or with `byHand: true` in `jobs.js`, has nobody there and must be hooked up on foot. Jason picks which loads get `byHand`.
- Every helicopter has a light (`beam` in `aircraft.js`, ask `lightOf(craft)`): the Wren narrow and long, the Mule wide. Never lock a light or a find to one helicopter. `options.night` is the player's time of day; ask `darkness(g)`, because some jobs bring their own.
- VR (`vr.js`): hands work the same `Input` numbers as every other device, in `cockpit.js`, and `game.js` does not know about the headset. The page stays in charge of menus and readouts: the tablet mirrors whichever `.sheet` is open and clicks its buttons, and the panel shows the texts of the readouts, so a new menu or readout works in VR without more code. Add a flight number that must be read at a glance as a gauge in `cockpitview.js`. `view.cam` always stands where the player's head is, but the headset renders with `vr.cam`.
- Light and infrared are separate: `g.lampOff` is the light switched off on a job that has one (`switchLamp`), `g.ir` is infrared, `g.goggles` says the player put it on, so that a job does not take it off. Use `wearHeat`, `stowHeat` and `heatLabel` in `field.js`. In the headset infrared is a changed tone mapping (`vr.js`), and materials with `toneMapped: false` keep their color.
- Jason found that the tablet and the second screen hid too much. In flight the tablet shows only with a menu or its button, on foot at a look at the wrist. What the player must know goes on the panel: `say` in `vr.js` fills the strip (`warn`, `brief`) and the mission screen (`data`, `title`, `text`) in `cockpitview.js`.
- A controller the headset cannot see leaps when it is found again. `caughtUp` in `cockpit.js` takes that leap out of whatever is held.
- In VR a cockpit button needs a fingertip on it and the trigger. New thumb buttons go in `tap` in `cockpit.js` and in `guide` in `cockpitview.js`, which names them beside the control. Settings the thumbstick can change are listed in `ADJUSTS`.
- The pause menu holds what belongs to missions and this flight; settings go in `settingsPanel`, saves on the main screen (`openHome` in `main.js`). Jason found it cluttered, so put a new entry in a group and not loose. The Notebook is always there, also during a mission, and lists the missions open now; the world map lists them too (Jason wants both). Buttons in a `.menu` stand in pairs, on the tablet too, and a controller moves over them as they look (`moveGrid`).
- Every setting that belongs to one device goes in that device's section of `SECTIONS` in `menu.js` (switches, and slider groups of `feel.js`). That feeds the Controls screen and the settings while flying, in VR too.
- Units: rules and texts are written in metric only. `num` in `main.js` and `callout.js`, cards, messages, codex and sliders pass their text through `inUnits` (`units.js`), which rewrites “12 m” or “30 km/h”. A new screen, or text drawn on a canvas, must do that too. Exact readouts use `speedText`, `climbText`, `lengthText` and `mass`. Write a number, a space and the unit, or it is not found. What Jason typed is never rewritten.
- Gauge scales are in `gauges.js`, one for each unit. Level flight points to 9 o'clock on the climb gauge (Jason's wish). The panel goes by what Jason uses most: climb in the middle, inputs and compass beside it, horizon and torque outward.
- Each helicopter has its own `CockpitView`, built when it is first flown (`board` in `vr.js`). Its looks are in `COCKPITS` in `cockpits.js`, which also dress the cabin in every first-person view; what only one has is in `dress`. Keep controls, buttons and gauges where they are in all four. A new helicopter needs its looks there.
- The trigger of the hand on the collective shifts its thumbstick to the light or camera (`aim` in `cockpit.js`, Jason's wish). In VR a film job goes by the second screen, never by the middle of the view: `monitor` in `vr.js` says what is drawn over its picture, `follow` in `cityjobs.js` keeps the camera on a story, and `g.sight.screen` tells texts that a hand aims. Jobs with `noLight` go by the gaze until the thumbstick takes over (`steered`).
- Things a hand aims (lamp, mirror) use `aimOf` in `cockpit.js`, which points where the hand points. Do not split the turn into angles.
- Draw calls cost the most in the headset. `settle` in `parts.js` joins scenery that never moves, per piece of land, and leaves alone what a view object refers to by a property. So keep a reference to any part of a map that you move, hide or recolor later. In the cockpit, plain moving marks go through `Bits` and panel texts through `Sheet`.
- The cockpit's own pictures (sling screen, mirror) go through `picture` in `vr.js`, each on its own frame. `warm` makes their shaders before flying, so nothing stutters when one starts.
- `freeze` in `steady.js` stops the world (`g.frozen`) in a hover it works out with the real flight model.
- The cabin (`cabin.js`, `cabinview.js`) is shared by first person and VR. The pilot's eyes and every seat are in `CABINS`. A job that carries people says who they are in `PARTY`, or they sit there as `survivor`s, one for each 85 kg. Everything in it that moves goes through `box`, `limb` or `balls`, two meshes for all of it, so more people cost no more draw calls. Seat 0 is beside the pilot; `controls` draws its cyclic, collective and pedals, which move along with the pilot's.
- To check VR without a headset, load npm's `iwer` in Playwright before the page, with `installRuntime({ forceInstall: true })`, and move `device.controllers`. It cannot show how anything feels, or the frame rate on a Quest.
- Hidden things are entries in `FINDS` in `findlist.js`, found with a light, on foot or by landing. A new one goes at the end of its map's list and needs a model in `findsview.js`, a start in `NEARBY` in `scenarios.js`, the next free 8xx number, and a row in the test plan. Landing finds are lookouts: they let the world map show the way to the others. Finds open nothing.
- `openAll` opens everything for play-testing. Jason uses it, so it must keep working beside the real progression.
- When `needs` or `after` change, players keep what they had: `kept` in the save holds what an older build had opened, and the save's version number (`v`) says which build's rules to use (`keep28` in `jobs.js`).
- A field job with `camera: true` films the middle of the view, and `restart: true` starts over after a crash.
- Anything people on board can mind goes through `mind` in `comfort.js`, with a name, a tip and a limit. That feeds the meter beside the helicopter (`callout.js`), which warns before it costs. Comfort never ends a flight at zero, except for the patient of the hospital flight; it caps the medal instead.
- `tips` on a job are shown once before it starts, and stay in the message log. Put what the player must know to succeed there.
- A hook laid on the ground from the air is fetched by the ground crew (`marshal.js`). Loads with `tough` survive higher drops.
- The view keeps one perspective in every job, also when its middle aims a light or a camera.
- Hidden things give hints only in free flight (`g.free`, `startFree` in `game.js`), never during a job. `quiet` ones give none there either, and a `secret` one has no clue at all.
- A trail (`TRAILS` in `findlist.js`) is a line of finds with the same `trail`: each `clue` is what the page before it says, and `ring` is the hollow a page marks. No marker ever leads to a step. Keep the last step unsolvable without the others. `nook` landing finds are no lookouts.
- To draw or measure under a roof, pass a height to `groundHeight` or use `floorAt`; without it you get the roof.
- Jason loves how the autumn valley looks. Leave its look alone.
- The valley goes on in the north: the river runs through the Narrows (z -560 to -1150) to a lake with a lodge pad. Nine jobs go there or have a second leg, because Jason found missions too short; the fire (107) is the length he liked. Trees up there come last in the list, so the old ones stay where they were.
- The ground and the forest are drawn in patches of 600 to 700 m (`landview.js`), and patches out of view cost nothing. Keep new scenery in groups that can be culled, for the headset.

- Story: every person's name, sound and lines are in `PEOPLE` in `story.js`, and they speak through `says(g, who, line)`. Never write a name elsewhere; use `STUDENT`. All names are placeholders. Robin is meant to come back in later jobs, first as the voice on the radio.
- Open world, valley only so far (`openMap` in `calls.js`): between jobs `g.free` is true there and nothing starts by itself. Jason wants to judge it before other maps follow. Every open valley job becomes a call (`CALLS` holds Robin's line and the caller's answer; others get a plain line), at most three wait, and they wait forever. `accept` starts a job from anywhere, also on foot. Test flights keep the radio quiet unless they have `radio: true`.
- Nothing puts equipment on or takes it off when a job ends or free flight starts: what hung underneath stays (`g.rig`). `dress` fits the hook (or the winch or rope basket) when a job needs it, and the player does it in the Hangar (`fitHook`). Jason's wish.
- A job with `found: true` is never announced: `PLACES` says who needs it, where, and what the radio mentions much later. It opens once it is in `g.calls.seen`. Jason's firm wish: every job, found ones included, can be picked on the board with everything open, and finished jobs can always be flown again without losing anything.
- Things done with hands on foot (`errands.js`, `guests.js`) read `g.walk.hands`, both hands in the world, which `main.js` fills in VR. The same step always has a button too. Where someone could help, a replay offers it from the cabin (`tool` of a field job).
- A finished valley job leaves something to see (`callsview.js`).
- A photo stop takes its landmark out of either side window. Passengers are never made to cross behind the tail (`behind` in `guests.js`). The Mule is taken on foot at the sawmill (`muleWaits`), never swapped by a button.
- Trucks (`truckjobs.js`): a truck's position is the middle of its bed and its nose points to -z. Its bed is a row of small boxes in `g.movers`, so it can stand at any angle; ask `onTruck` for a place on it. A load with a `yaw` on one hook is turned by the crew's tag lines (`help`) once it hangs low and still.
- What a passenger reaches for (`treetop.js`) is measured from `handOf(g)`. The cabin draws the passenger in first person and VR, `treetopview.js` draws them from outside.
- A `teach` job starts only with the helicopter parked on the base pad (`atBase`, checked in `pick`), so that Robin never appears in mid air. A screen that offers one says so (`AT_BASE`).
- Instructor jobs (kind `teach`, `student.js`): each control belongs to the player, the student or a steady hold. A field job with `hands` decides what reaches the rotor (`g.given`), and `sync` runs before the input every frame, so the player's collective starts from where the student has it. A new mistake is an entry in `FAULTS`. A mistake nobody corrects must never end in a crash; a test flies both lessons without any help.
- Practice area (`practice.js`): a drill is no job and has no medal. `startPractice` makes a `Game` of its own with `g.drill`, and the player's flight waits in `parked` in `main.js`, untouched. The records (`g.drills`) belong to the player's save and are shared with the drill by reference. Each drill in `RULES` has `live` (what the coach says now), `review` (points lost and tips, from the notes of the controls taken every tenth of a second), `want` (how the coach would fly it, used by Show me and by the tests) and `levels`. Each tip says what the hands did and what to do instead. Jason wants the difficulty of slowing to a hover kept, so a drill never adds flying aids. Drills are numbered with the flight school (5xx), without a letter.
- Saves (`paths.js`): the developer path keeps the key every older build used, the first story the key of v0.59 (`-story`), further stories `-story-<number>`, listed in `-story-list`. Jason's test results (`-tests`) and story notes (`-story-notes`) live only in the browser: never rename those keys, never clear them, and never let starting over, deleting or restoring touch them. `-copy` is a copy of the save and notes from before v0.59; leave it alone. Something new that belongs to the player also goes in `backup` and `restore`, and a restore never writes over anything.
- The developer tools change progress only on the developer path; in a story the developer override does (`override.js`). `past.js` keeps the moment before each change and each step of a mission, by copying the whole `Game` (`copyOf`). So keep state inside `Game` as plain data. A step of a mission is `g.field.phase` for most kinds: a new kind with phases needs its row in `PHASES`, and its test flights become the parts one can go to.
- The live page loads the whole game as `play/helicopter.js`, never single files from `src/`: Jason's ad blocker refused `logview.js`, and v0.60 did not start.
- The script at the top of `index.html` watches the start: when a file is missing or two builds are mixed it fetches all files afresh once, and otherwise shows the error and offers the stored data as a file. It must not need any other file, and never writes to what is stored. `main.js` calls `gameStarted` at its very end.
- `game()` in `paths.js` starts a new story in the first lesson. A plain `new Game()` starts with nothing chosen.

## When you add something

- A new job needs the next free number of its map in `src/numbers.js`, with a question for the play-test. Numbers never change and are never used again, because Jason's test plan and notes refer to them. A new test flight goes at the end of its job's list in `scenarios.js`, because its letter comes from its place there. Leave `{ retired: true }` where one was taken out. Add new missions to the test plan document too (its link is in project memory).
- A job or mechanic needs a test in `test/game.test.js` and a test flight in `src/scenarios.js`.
- A new kind of mission needs an entry in `src/codex.js`, and a mission of a known kind goes in that entry's `jobs`. State only facts you have read in a source, and list the source. A test checks that no mission is missing.
- A job with a medal or timer must show the criteria for each medal on screen.
- A tunable number needs a slider in `src/feel.js` with a plain description.
- A new source file needs a row in the README's file map.
- The camera never turns by itself while the player controls it.

## Check

- `npm ci` once, then `npm test` (two to three minutes).
- While fixing a failure, run only that test: `node --test --test-name-pattern="part of its name"`.
- `npm test` also flies with simulated VR hands (`test/vr.test.js`).
- For anything visible, build and open `dist/helicopter-transport.html` in Playwright. Check desktop, phone upright (390x780) and phone sideways (844x390). `window.heliGame` gives access to the running game.

## Release

1. Raise the version in `src/version.js` and `package.json`, and add the build's notes at the top of `src/releases.js`. Jason's standing wish (2026-12-30): every build has release notes in the game, appended and never rewritten, for quick reference while play-testing. Plain words, mission numbers first. A test checks that the newest entry matches the version.
2. Run `npm run build`, then `npm test`. The build writes `play/helicopter.js`, which the live page loads, and stamps the version into `index.html`, so commit both. `dist/` is not committed.
3. `main` is what players get: GitHub Pages serves it at https://jza103.github.io/helicopter-transport/. Jason wants every finished build live without being asked (2026-12-27): once the tests pass, push your branch, open a pull request into `main` and merge it yourself.
4. Check that GitHub deployed your merge commit (`gh api repos/jza103/helicopter-transport/commits/main/check-runs`, the `deploy` run), because cloud threads may not be able to open the page itself. Then send Jason that link and name the version.

A change to documents only needs no new version.
