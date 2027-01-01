// Game rules: contact, sling line, jobs, saving. No rendering in here.
import { TUNE as T } from './tuning.js';
import { AIRCRAFT, specOf } from './aircraft.js';
import { newHeli, stepHeli, massOf, hoverMass } from './flight.js';
import { windAt } from './wind.js';
import { aimsLamp, aimsLight, fieldOf, stowHeat } from './field.js';
import { newCrew, stepCrew } from './crew.js';
import { cutsOf, restoreCuts, stepWires } from './saw.js';
import { setUp, borrow, giveBack } from './school.js';
import { drillButton, drillLabel, setDrill } from './practice.js';
import { JOBS, LOADS, MEDALS, flying, jobIndex, jobOf, isOpen, openJobs, allOpen, mapOpen, placeName, newRun, judge, upgrade } from './jobs.js';
import { board, endTour, stepTour, tourWaiting, tourTarget, tourBrief } from './tours.js';
import { RIGS, patientGoes, suits, rigFor, needsNoLine, newFires, resetRig, fit, laySaw, slidePole, rigsFor, rigLoad, rigLine, rigFloor, rigButton, rigLabel, stepRig, rigTarget, rigBrief, rigDone, stowed } from './missions.js';
import { LODGE, MILL, MULE_SPOT } from './terrain.js';
import { groundHeight, groundSlope, treesNear, treeReach, useWorld, WATER } from './world.js';
import { newRain, stepRain, digBrief } from './rain.js';
import { newSnow, stepSnow, stepBolts, boltBrief } from './snow.js';
import { stepLogs, canPump, pump, pumpLabel, fuelNote, logBrief, logTarget, logsLeft } from './logging.js';
import { stepTank } from './weights.js';
import { hooksMiss, partsOf, turnLoad } from './heavyjobs.js';
import { lendFloats, onFloats, stepFloats, surfaceAt } from './floats.js';
import { besideRig, strip, tie } from './rigging.js';
import { canGetOut, footBrief, footButton, footLabel, footReady, footTarget, getOut, holdHook, stepWalk } from './foot.js';
import { stepMarshals } from './marshal.js';
import { findTarget, stepFinds, welcome } from './finds.js';
import { AT_BASE, accept, afterJob, callTarget, newCalls, openMap, ringing, stepCalls } from './calls.js';
import { atHome, freeLoads, noStones } from './trail.js';
import { award, noteCraft, readWings } from './craftmedals.js';
import { MAPS, deckUnder, floorAt, walls } from './maps.js';

export { JOBS, jobIndex } from './jobs.js';
export const STEP = 1 / 120;
/** A load can be a little sturdier than others of its grade. */
const hardy = ({ soft, tough }, k = 1) => ({ soft: soft * k, tough: tough / k });
// Jobs whose crew talks the pilot through a carry.
const TALK = { towers: boltBrief, canopy: digBrief, logging: logBrief };

export class Game {
  constructor(saved) {
    this.options = { fuel: true, damage: true, wind: 'light', night: false };
    this.finds = []; this.seek = null; // hidden things found so far, and the one the marker leads to
    this.calls = newCalls(saved?.calls); this.guests = null; // the radio and the people of the open world (calls.js), and tourists to fetch (guests.js)
    this.free = false; this.stones = noStones(); // flying about without a job, and the stones of the ring (trail.js)
    this.tank = 1; this.autoFuel = true; this.pumping = false; // how full the crew makes the tank, whether they do it unasked after every landing, and an order they are still busy with (weights.js)
    this.floats = false; this.lent = false; // floats for the helicopter that takes them, and whether they came with a job
    this.light = false; // the helicopter's own light, for when it is dark
    this.map = 'valley'; this.movers = []; this.snow = newSnow(); this.rain = newRain(); useWorld(this.place.world);
    this.time = 0; this.job = 0; this.crashes = 0; this.flown = 0; this.lastPad = 'base'; this.rig = 'hook'; this.hook = {}; this.fires = newFires();
    this.craft = 'small'; this.fleet = {}; this.tour = null; this.loan = null; this.schooled = false;
    this.drill = null; this.drills = { ...saved?.drills }; this.wait = 0; // the drill being flown, how the player did in each so far, and s before a held flight starts (practice.js)
    this.done = []; this.medals = {}; this.wings = {}; this.best = {}; this.run = newRun();
    this.kept = { jobs: [], craft: [] }; // opened under older rules, so it stays open
    this.fault = null; // where the player's saw has cut into the power line, a list (wireCuts in saw.js)
    this.marshals = []; this.events = []; this.crashed = 0; this.carry = null; this.walk = null; // the pilot, while out of the helicopter
    this.wind = { x: 0, y: 0, z: 0 };
    if (saved) saved = upgrade(saved);
    this.openAll = !!saved?.openAll; // for play-testing: every job, helicopter and attachment
    if (saved) {
      this.finds = [...saved.finds ?? []];
      this.free = !!saved.free && !saved.job; if (saved.stones?.length === this.stones.length) this.stones = [...saved.stones];
      this.tank = saved.tank ?? 1; this.floats = !!saved.floats; this.lent = !!saved.lent;
      this.kept = saved.kept; this.fault = saved.fault ?? null;
      this.done = JOBS.map(j => j.id).filter(id => saved.done?.includes(id)); this.medals = { ...saved.medals }; this.wings = readWings(saved); this.best = { ...saved.best };
      const j = jobOf(saved.job);
      // A job that has moved to another map since takes the player along.
      this.map = j?.map ?? (saved.map in MAPS ? saved.map : 'valley'); useWorld(this.place.world);
      this.job = j && j.kind !== 'lesson' && isOpen(this, j) ? jobIndex(j.id) : JOBS.length; Object.assign(this.run, saved.run);
      this.crashes = saved.crashes; this.flown = saved.flown; this.lastPad = saved.lastPad;
      if (saved.craft in AIRCRAFT && this.owns(saved.craft)) this.craft = saved.craft;
      if (rigsFor(this).includes(saved.rig)) this.rig = saved.rig;
      for (const k in AIRCRAFT) if (saved.fleet?.[k]) this.fleet[k] = saved.fleet[k];
      this.fires.forEach((f, i) => { f.heat = saved.fires?.[i] ?? f.heat; });
    }
    this.loadCargo();
    if (saved?.cut) restoreCuts(this.field, saved.cut);
    if (saved) this.cargo.forEach((c, i) => { const was = saved.cargo?.[i]; if (was && (!c.kind || !was.straps?.length || !c.straps || was.straps.length === c.straps.length)) Object.assign(c, was); if (c.straps) tie(c); });
    const run = this.run;
    this.placeAtPad();
    this.run = run; // coming back to a save is not a new attempt
    if (!this.current) this.moveOn();
  }

  /** True once a job has been finished at least once. */
  did(id) { return this.done.includes(id); }
  /** The map in use, and its first pad. */
  get place() { return MAPS[this.map]; }
  get home() { const p = this.place.pads[0]; return { x: p.x, z: p.z, y: groundHeight(p.x, p.z) }; }
  /** Jobs finished at least once, lessons left out. */
  get flownJobs() { return this.done.filter(id => flying(jobOf(id))).length; }
  owns(craft) { return this.openAll || this.flownJobs >= AIRCRAFT[craft].after || this.kept.craft.includes(craft); }

  // Between jobs, the player picks the next one unless only one is left.
  get choosing() { return !this.current && !this.free && !this.tour && (this.schooled || allOpen(this).length > 0); }
  /** Nothing is left to do on this map for now, but there is on another one. */
  get awayNext() { return this.choosing && !this.schooled && !openJobs(this).length; }
  /** What the controls of both seats show while a student flies too, or null when the player's own hands are all there is. */
  get given() { return this.field?.hands ?? null; }
  /** Flight school or the practice area: nothing counts, and the button starts over. */
  get inLesson() { return !!this.drill || this.current?.kind === 'lesson'; }
  /** Parked on the map's first pad. */
  get atBase() { const h = this.heli, p = this.home; return h.y - groundHeight(h.x, h.z) < 0.5 && Math.hypot(h.vx, h.vy, h.vz) < 1 && Math.hypot(h.x - p.x, h.z - p.z) < this.place.pads[0].r; }
  get canPick() { return !this.walk && (!(this.carry || this.heli?.cabin) || this.inLesson) && !this.aboard && !this.tour && !this.crashed; }
  // With one job left to do, it starts by itself.
  moveOn(open = allOpen(this)) {
    // In the valley nothing starts by itself: the player flies about until they say yes to somebody. What hangs underneath stays as it is.
    if (openMap(this.map)) { const w = this.walk; this.free = true; this.job = JOBS.length; this.loadCargo(); this.walk = w; return; }
    if (!this.free && open.length === 1 && open[0].map === this.map) { this.begin(open[0].id); this.dress(); } else { this.job = JOBS.length; this.loadCargo(); }
  }
  /** Leaves the job in hand to fly about, on this map or another. In the valley that is how it is between jobs anyway. Only here do hidden things give hints. */
  startFree(id = this.map) {
    if (!this.canPick || !(id in MAPS) || (id !== this.map && !mapOpen(this, id))) return false;
    this.free = true; this.seek = null;
    if (id !== this.map) this.travel(id, true); else { this.schooled = false; this.run = newRun(); this.job = JOBS.length; if (this.loan) giveBack(this); this.loadCargo(); }
    this.told = {}; this.emit('free', welcome(this));
    return true;
  }
  /** Moves to another map's first pad, helicopter and all, and leaves the current job. */
  travel(id, free = false) {
    if (!this.canPick || !(id in MAPS) || !mapOpen(this, id) || (id === this.map && !this.inLesson)) return false;
    this.free = free; this.schooled = false; this.run = newRun(); this.job = JOBS.length;
    if (this.loan) giveBack(this);
    this.loadCargo();
    if (id !== this.map) this.moveTo(id);
    this.moveOn(openJobs(this));
    return true;
  }
  moveTo(id) {
    const kept = this.heli;
    this.map = id; useWorld(this.place.world); this.lastPad = 'base'; this.movers = []; this.fires = newFires();
    // Every helicopter comes along.
    if (kept) this.stable();
    if (!this.owns(this.craft)) { this.craft = 'small'; this.heli = null; }
    if (!rigsFor(this).includes(this.rig)) this.rig = 'none';
    this.loadCargo(); this.placeAtPad();
    if (kept && this.fleet[this.craft]) Object.assign(this.heli, this.fleet[this.craft]);
  }
  /** Starts a job from the top, whether it is new or a replay for a better medal. */
  begin(id) {
    if (jobOf(id).kind === 'lesson' && !this.loan) borrow(this);
    this.free = false; this.guests = null; this.calls.ring = null; this.job = jobIndex(id); this.run = newRun(); this.schooled = false; lendFloats(this);
    if (this.loan && !this.inLesson) giveBack(this);
    if (!this.inLesson && this.current && this.current.map !== this.map) this.moveTo(this.current.map); else this.loadCargo();
    if (this.inLesson) return this.placeAtPad();
    if (this.rig === 'saw' && this.current?.kind !== 'saw') this.rig = 'none'; // the pole is for the power line only
    if (this.current?.kind === 'fire') this.fires = newFires();
  }
  pick(id) {
    const j = jobOf(id);
    if (!j || !this.canPick || !isOpen(this, j)) return false;
    // Robin gets in at the base, never in mid air. From another map the helicopter arrives there anyway.
    if (j.kind === 'teach' && j.map === this.map) {
      if (this.current === j) this.placeAtPad('base');
      else if (!this.atBase) { this.emit('miss', AT_BASE); return false; }
    }
    this.seek = null; this.begin(id); this.dress();
    return true;
  }
  /** The line comes off for a job that has no use for it, and goes on by itself for one that needs it, whatever was there before. */
  dress() {
    if (needsNoLine(this) && this.rig !== 'none') fit(this, 'none');
    else if (this.current && !needsNoLine(this) && this.rig !== rigFor(this) && ['hook', 'hoist', 'rope'].includes(rigFor(this)) && rigsFor(this).includes(rigFor(this))) fit(this, rigFor(this));
  }
  /** For test flights: as if everything before this job had been flown. */
  skipTo(id) {
    // Flight school asks for nothing first, so it is tried out as a new player would find it.
    const done = new Set(JOBS.slice(0, jobIndex(id)).filter(j => j.branch !== 'school' && jobOf(id)?.kind !== 'lesson').map(j => j.id)), add = j => j?.needs.forEach(n => { if (!done.has(n)) { done.add(n); add(jobOf(n)); } });
    add(jobOf(id));
    this.done = [...done];
    // Enough other jobs for the helicopter it takes.
    const j = jobOf(id); if (j?.craft) for (const o of JOBS) if (!this.owns(j.craft) && o !== j && !o.craft && flying(o) && !done.has(o.id)) this.done.push(o.id);
    if (jobOf(id)) this.begin(id); else { this.job = JOBS.length; this.loadCargo(); }
  }
  get spec() { return specOf(this.craft); }
  // Each helicopter keeps its own fuel, damage and wear while it is parked.
  stable() { const { fuel, health, wear } = this.heli; this.fleet[this.craft] = { fuel, health, wear }; }

  save() {
    // A lesson is not saved, only its medal. The player's own helicopter and job are.
    const own = this.loan ?? this;
    if (!this.loan) this.stable();
    return {
      v: 7, calls: { rung: this.calls.rung, seen: this.calls.seen, heard: this.calls.heard, roam: this.calls.roam }, map: own.map, kept: this.kept, fault: this.fault, openAll: this.openAll, craft: own.craft, fleet: own.fleet, done: this.done, medals: this.medals, wings: this.wings, best: this.best, drills: this.drills, finds: this.finds, free: this.free, stones: this.stones, floats: this.floats, lent: this.lent, tank: this.tank, run: this.loan ? {} : this.run, job: this.loan ? this.loan.job : this.current?.id ?? null, crashes: this.crashes, flown: this.flown, lastPad: own.lastPad, rig: own.rig, fires: this.fires.map(f => f.heat), cut: cutsOf(this.field),
      cargo: (this.loan ? [] : this.cargo).map(({ x, y, z, yaw, delivered, health, straps, best }) => ({ x, y, z, yaw, delivered, health, straps, best })),
    };
  }

  emit(type, text, more) { this.events.push({ type, text, ...more }); }
  get current() { return this.drill ?? JOBS[this.job] ?? null; }

  loadCargo() {
    this.parked = null; this.lampLock = null;
    useWorld(this.place.world);
    this.cargo = (this.current?.cargo ?? freeLoads(this)).map((c, i) => ({
      ...c, ...atHome(this, c, i), ...(c.kind === 'logs' && { tall: 1.2 }), ...hardy(LOADS[c.grade ?? 'normal'], c.hardier), home: { x: c.x, z: c.z, yaw: c.yaw }, yawV: 0, vx: 0, vy: 0, vz: 0, delivered: false, health: 100, lost: 0,
    }));
    for (const c of this.cargo) c.y = groundHeight(c.x, c.z);
    this.crew = newCrew(this.current); this.walk = null; if (this.heli) this.heli.salt = 0;
    this.movers = []; this.snow = newSnow(); this.rain = { ...newRain(), here: this.rain.here }; this.field = fieldOf(this)?.start(this) ?? null; stowHeat(this); this.lampOff = false;
  }

  returnCargo() {
    this.carry = null;
    for (const c of this.cargo) if (!c.delivered) this.sendHome(c);
  }
  sendHome(c) {
    if (c.kind === 'skystone') this.stones[this.cargo.indexOf(c)] = null;
    Object.assign(c, { x: c.home.x, z: c.home.z, y: groundHeight(c.home.x, c.home.z), vx: 0, vy: 0, vz: 0, yaw: c.home.yaw, yawV: 0, health: 100, lost: 0 }); if (c.straps) strip(c);
  }
  letGo() {
    const c = this.carry;
    this.carry = null; c.grace = 0;
    Object.assign(this.hook, { x: c.x, y: c.y + (c.tall ?? 1.2) + 0.4, z: c.z, vx: c.vx, vy: c.vy, vz: c.vz });
  }

  placeAtPad(where = this.lastPad) {
    useWorld(this.place.world);
    const p = this.place.pads.find(p => p.id === where && p.open(this)) ?? this.place.pads[0];
    const { health = 100, wear = 0 } = this.heli ?? this.fleet[this.craft] ?? {};
    const y = groundHeight(p.x, p.z), c = this.carry;
    if (c) Object.assign(c, { y: groundHeight(c.x, c.z), vx: 0, vy: 0, vz: 0 }); // set down where it was, not dropped
    this.carry = null; this.walk = null;
    // Crews fill the tank and patch a wreck up enough to fly. Wear stays until the workshop sees it.
    this.heli = Object.assign(newHeli(p.x, y, p.z, 0, this.craft), { health: Math.max(60, health), wear, floats: onFloats(this) }); this.tuck = 0; this.pumping = false;
    if (!this.loan) this.heli.fuel *= this.tank;
    this.held = false;
    if (this.tour) endTour(this);
    this.hook = { x: p.x + 3, y, z: p.z - 1, vx: 0, vy: 0, vz: 0 }; laySaw(this);
    resetRig(this);
    this.crashed = 0;
    // A patient or passengers start over with you. Cargo and fires do not.
    if (['tour', 'rescue'].includes(this.current?.kind)) this.run = newRun();
    if (fieldOf(this)?.restart) { this.run = newRun(); this.field = fieldOf(this).start(this); }
    if (this.inLesson) { this.run = newRun(); (this.drill ? setDrill : setUp)(this); }
  }

  crash(why) {
    if (this.crashed) return;
    this.crashed = 2.6; this.crashes++; this.run.crashes++; if (this.carry) this.carry.grace = 0; this.carry = null;
    // A load that goes down with you is battered but can still be collected.
    for (const c of this.cargo) if (c.lost) Object.assign(c, { lost: 0, health: 10 });
    this.emit('crash', why);
  }

  hurt(amount, what) {
    if (!this.options.damage) return this.emit('hit', what);
    this.heli.health -= amount;
    if (this.heli.health <= 0) return this.crash(what + ' finished off a damaged helicopter.');
    this.emit('hit', what);
  }

  /** The load a slow enough hook could grab right now. */
  hookable() { return this.hookPace > Math.max(T.hookSpeed, this.current?.hookPace ?? 0) ? null : (c => (c && !hooksMiss(this, c) ? c : null))(this.loadInReach()); }
  // Both ends of the line count, so neither a fast pass nor a wildly swinging hook can snatch a load.
  get hookPace() { return Math.max(Math.hypot(this.heli.vx, this.heli.vz), Math.hypot(this.hook.vx ?? 0, this.hook.vz ?? 0)); }
  loadInReach() {
    if (this.carry || this.rig !== 'hook') return null;
    return this.cargo.find(c => !c.delivered && !c.lost && Math.hypot(c.x - this.hook.x, c.y + (c.tall ?? 1.2) - this.hook.y, c.z - this.hook.z) < T.hookReach) ?? null;
  }

  /** On night jobs the hook button puts infrared on and off. */
  get lampOn() { return aimsLamp(this) && !this.heli.grounded; }
  /** The middle of the view aims something: a searchlight or a camera. */
  get aiming() { return this.lampOn || aimsLight(this) || (!!fieldOf(this)?.camera && (fieldOf(this).searching?.(this.field) ?? true) && !this.heli.grounded); }
  /** The hook button works a lamp, a saw or something else the job needs. */
  get toolOn() { return this.lampOn || !!fieldOf(this)?.tool?.(this, this.field) || (this.rig === 'saw' && this.current?.kind === 'saw' && !this.heli.grounded); }
  /** A line that only gets in the way can also be let go in the air. */
  get canDropLine() { return !!this.field && !this.current.rig && !this.lampOn && this.rig !== 'none'; }
  /** How well the job is going for whoever it is done for, 0 to 100, or null before that starts. */
  get care() { const j = this.current; return this.tour ? this.mood : this.field ? (fieldOf(this).gauge(this, this.field) ? fieldOf(this).care(this, this.field) : null) : j?.kind === 'rescue' && this.aboard ? this.comfort : null; }
  // Parked on a pad with equipment, the hook button swaps what hangs underneath.
  // During a job only the right equipment is on offer, so nobody flies off with something it has no use for.
  // In free flight nothing is needed, so the button stays free for getting out, and the Hangar has the hook.
  get canRefit() {
    return !this.free && (!this.current || this.nextRig !== this.rig) && this.atCrew && rigsFor(this).length > 1;
  }
  /** In free flight the player has the cargo hook put on or taken off in the Hangar, parked on a pad. */
  get canFitHook() { return this.free && !this.walk && !this.crashed && this.atCrew; }
  fitHook() { if (!this.canFitHook) return false; fit(this, this.rig === 'none' ? 'hook' : 'none'); return true; }
  /** Parked at a fuel crew with nothing and nobody on board. */
  get atCrew() { return !!this.pad?.fuel(this) && this.heli.grounded && this.heli.lever < 0.25 && !this.carry && !this.aboard && !this.heli.cabin && !this.tour; }
  get nextRig() {
    const all = rigsFor(this), job = rigFor(this), want = all.includes(job) ? job : 'hook';
    return this.rig !== want || this.current ? want : all[(all.indexOf(this.rig) + 1) % all.length];
  }
  // Any pad with a fuel crew can also bring out another helicopter.
  get canSwitch() {
    return !this.walk && !!this.pad?.fuel(this) && this.heli.grounded && this.heli.lever < 0.25 && !this.carry && !this.aboard && (!this.heli.cabin || !!fieldOf(this)?.swap?.(this, this.field)) && !this.tour && !this.crashed;
  }
  /** Until the ridge is built, the Mule is only found at the sawmill. */
  isHere(craft) { return craft !== 'medium' || this.did('lumber') || this.openAll || !!this.test || this.pad?.id === 'mill'; }
  /** Standing next to the Mule on the job that needs it. */
  get offered() { return this.canSwitch && this.current?.id === 'lumber' && this.craft === 'small' && this.isHere('medium'); }
  /** Climbing into the Mule on foot: it starts where it stands, and the Wren stays where you left it. */
  takeMule() {
    const walk = this.walk, { x, z, yaw, craft } = this.heli;
    this.walk = null;
    if (!this.switchTo('medium')) { this.walk = walk; return false; }
    const y = groundHeight(MULE_SPOT.x, MULE_SPOT.z);
    Object.assign(this.heli, { x: MULE_SPOT.x, z: MULE_SPOT.z, y, yaw: MULE_SPOT.yaw });
    Object.assign(this.hook, { x: MULE_SPOT.x + 3, y: groundHeight(MULE_SPOT.x + 3, MULE_SPOT.z - 1), z: MULE_SPOT.z - 1 });
    this.parked = { craft, x, z, yaw };
    return true;
  }
  switchTo(craft) {
    if (!this.canSwitch || !this.owns(craft) || !this.isHere(craft) || craft === this.craft) return false;
    this.stable();
    this.parked = null;
    const { x, z, yaw } = this.heli;
    this.craft = craft;
    this.heli = Object.assign(newHeli(x, groundHeight(x, z), z, yaw, craft), this.fleet[craft], { floats: onFloats(this) });
    if (!rigsFor(this).includes(this.rig)) this.rig = this.current && rigFor(this) === 'hook' ? 'hook' : 'none';
    Object.assign(this.hook, { x: x + 3, y: groundHeight(x + 3, z - 1), z: z - 1, vx: 0, vy: 0, vz: 0 }); laySaw(this);
    resetRig(this);
    this.emit('switch', `You are flying the ${AIRCRAFT[craft].name}`);
    return true;
  }

  /** Parked beside a load that only the pilot can rig, so getting out comes first. */
  get mustRig() { return canGetOut(this) && besideRig(this); }
  /** Getting out is possible, but the main button has something else to do. */
  get canStepOut() { return canGetOut(this) && this.buttonLabel !== 'Get out'; }
  /** A free flight with nothing to hook up anywhere near. */
  get idle() { return this.free && this.rig === 'hook' && !this.carry && !this.cargo.some(c => Math.hypot(c.x - this.heli.x, c.z - this.heli.z) < 80); }
  get buttonLabel() {
    if (this.drill) return drillLabel(this);
    if (this.inLesson) return 'Start over';
    if (this.walk) return footLabel(this);
    if (this.mustRig) return 'Get out';
    if (ringing(this)) return 'Take the job';
    if (this.choosing && !this.carry) return this.awayNext ? 'World map' : 'Pick a job';
    if (tourWaiting(this)) return 'Board';
    if (this.offered) return 'Get out';
    if (this.toolOn) return fieldOf(this).label(this, this.field);
    if (canPump(this)) return pumpLabel(this);
    if (this.canRefit) return this.nextRig === 'none' ? 'Take line off' : 'Fit ' + RIGS[this.nextRig].name.split(' ')[1];
    if (this.canDropLine) return 'Take line off';
    if (this.field && !this.current.rig) return canGetOut(this) ? 'Get out' : ''; // nothing to hook on these jobs
    if (this.free && this.rig !== 'hook' && canGetOut(this)) return 'Get out';
    if (this.rig !== 'hook') return rigLabel(this) || (canGetOut(this) ? 'Get out' : this.free ? 'Notebook' : '');
    if (this.idle) return canGetOut(this) ? 'Get out' : 'Notebook';
    return this.carry ? 'Release' : canGetOut(this) && !this.hookable() ? 'Get out' : 'Hook up';
  }
  get buttonReady() {
    if (this.inLesson) return this.held && !!this.drill;
    if (this.walk) return footReady(this);
    if (this.mustRig || ringing(this)) return true;
    if (this.choosing && !this.carry) return true;
    if (tourWaiting(this) || this.offered) return true;
    if (this.toolOn) return fieldOf(this).ready?.(this, this.field) ?? false;
    if (canPump(this)) return false;
    if (this.canRefit) return this.rig !== rigFor(this) && !(suits(this) && this.rig === 'rope');
    return this.rig === 'bucket' ? this.water > 60 : this.rig === 'hoist' ? !!rigLabel(this) : !!(this.carry || this.hookable());
  }
  get slungMass() { return this.rig === 'hook' ? T.hookMass + (this.carry?.mass ?? 0) : rigLoad(this).mass; }

  /** Kilograms of load this helicopter can hover with at height y, after its own weight, the fuel and people aboard, and the hook. */
  canLift(y = this.heli.y) { return Math.max(0, hoverMass(y, this.spec, this.heli.wear, this.place.air, this.heli.salt) - massOf(this.heli) - (RIGS[this.rig].mass ?? T.hookMass)); }
  /** What hangs below right now, without the hook or bucket itself. */
  get payload() { return this.rig === 'hook' ? this.carry?.mass ?? 0 : Math.max(0, rigLoad(this).mass - RIGS[this.rig].mass); }
  /** Tied to a load that will not leave the ground. */
  get tooHeavy() { const c = this.carry; return !!c && c.onGround && this.lineTaut && !this.heli.grounded && c.mass > this.canLift(); }
  weigh(c) {
    const can = Math.floor(this.canLift() / 10) * 10, name = AIRCRAFT[this.craft].name;
    return c.mass > can ? `At ${c.mass} kg it is too heavy: the ${name} can lift ${can} kg with this much fuel.` : `${c.mass} kg of the ${can} kg the ${name} can lift right now.`;
  }

  toggleHook() {
    if (this.crashed) return;
    if (this.drill) return drillButton(this);
    if (this.inLesson) return this.placeAtPad();
    if (this.walk) return footButton(this);
    if (this.buttonLabel === 'Get out') return getOut(this);
    if (ringing(this)) return accept(this, ringing(this));
    if (this.choosing && !this.carry) return this.emit('pick', '');
    if (this.buttonLabel === 'Notebook') return this.emit('notebook', '');
    const waiting = tourWaiting(this);
    if (waiting) return board(this, waiting);
    if (this.toolOn) return fieldOf(this).button(this);
    if (canPump(this)) return pump(this);
    if (this.canRefit) return fit(this, this.nextRig);
    if (this.canDropLine) return fit(this, 'none');
    if (this.rig !== 'hook') return rigButton(this);
    if (this.carry) {
      this.letGo();
      this.emit('release', 'Released');
      return;
    }
    const c = this.hookable();
    if (!c) return this.emit('miss', hooksMiss(this, this.loadInReach()) || this.loadInReach() ? hooksMiss(this, this.loadInReach()) || 'Too fast to hook up. Slow to a hover over the load' : 'Bring the hook closer to a load');
    this.attach(c);
  }
  /** Joins the hook to a load beside it. */
  attach(c) {
    this.carry = c;
    // The hook grabs from a few meters off, so the line starts that much longer and takes
    // itself in, instead of snatching the load into the air.
    this.slack = Math.max(0, Math.hypot(this.heli.x - c.x, this.heli.y + 0.3 - c.y - (c.tall ?? 1.2), this.heli.z - c.z) - this.line);
    c.grace = T.pickupGrace;
    c.vx = this.hook.vx; c.vy = Math.max(0, this.hook.vy); c.vz = this.hook.vz;
    this.emit('attach', `Hooked ${c.name}${c.grade ? `, ${c.grade}` : ''}. ${this.weigh(c)}`);
  }

  /** The coach flies, so the player only watches. */
  get coaching() { return !!this.drill && !!this.field?.demo; }
  /** m of sling line that are still loose while the load is on the ground, or null when there is nothing to lift. Climb this much above the load and it takes the weight. */
  get lineLeft() {
    const c = this.carry, h = this.heli; if (!c?.onGround || this.rig !== 'hook' || h.grounded || stowed(this)) return null;
    return Math.max(0, this.line + this.slack - Math.hypot(h.x - c.x, h.y + 0.3 - c.y - (c.tall ?? 1.2), h.z - c.z));
  }
  /** How long the line is now. After a job with a longer one it is reeled in, not snatched. */
  get line() { return this.rig === 'hook' ? Math.max(this.reel ?? 0, rigLine(this)) : rigLine(this); }
  // One end of the line is the helicopter, the other the hook or the hooked load.
  stepLine(dt) {
    const h = this.heli, b = this.carry ?? this.hook;
    const load = this.rig === 'hook' ? null : rigLoad(this), mass = this.slungMass, line = this.line + (this.carry ? this.slack : 0);
    this.reel = Math.max(rigLine(this), this.line - 4 * dt);
    this.slack = Math.max(0, (this.slack ?? 0) - 0.8 * dt);
    // Bumps while a load is leaving the ground are forgiven until it has been clear of it for a moment.
    if (this.carry?.grace > 0 && this.carry.y - floorAt(this, this.carry.x, this.carry.z, this.carry.y) > 1.5) this.carry.grace -= dt;
    const top = load ? load.top : this.carry ? this.carry.tall ?? 1.2 : 0;
    if (stowed(this)) {
      Object.assign(b, { x: h.x, y: h.y, z: h.z, vx: h.vx, vy: h.vy, vz: h.vz, onGround: false });
      this.lineTaut = true;
      return { x: 0, y: h.grounded ? 0 : -T.gravity * mass, z: 0 };
    }
    const dx = h.x - b.x, dy = h.y + 0.3 - (b.y + top), dz = h.z - b.z;
    const len = Math.hypot(dx, dy, dz) || 1e-6;
    const pull = { x: 0, y: 0, z: 0 };
    let fx = 0, fy = -T.gravity * mass, fz = 0;
    // The saw hangs on a stiff pole, so it pushes back as well as pulls, once it is off the ground.
    const stiff = this.rig === 'saw' && !b.onGround && !this.heli.grounded;
    if (len > line || stiff) {
      const nx = dx / len, ny = dy / len, nz = dz / len;
      const rate = (h.vx - b.vx) * nx + (h.vy - b.vy) * ny + (h.vz - b.vz) * nz;
      const t = Math.max(stiff ? -mass * 60 : 0, mass * (T.lineStiffness * (len - line) + T.lineDamping * rate));
      fx += t * nx; fy += t * ny; fz += t * nz;
      pull.x = -t * nx; pull.y = -t * ny; pull.z = -t * nz;
    }
    this.lineTaut = len > line || stiff; this.tension = Math.hypot(pull.x, pull.y, pull.z);
    const area = load ? load.area : this.carry ? this.carry.area ?? 2.2 : 0.3;
    const rx = b.vx - this.wind.x, rz = b.vz - this.wind.z;
    const d = 0.6 * area * Math.hypot(rx, b.vy, rz) + mass * T.swingDrag;
    fx -= d * rx; fy -= d * b.vy; fz -= d * rz;
    b.vx += fx / mass * dt; b.vy += fy / mass * dt; b.vz += fz / mass * dt;
    if (b.long) turnLoad(this, b, dt);
    slidePole(this, dt); this.moveBody(b, dt, !!load);
    if (this.carry) Object.assign(this.hook, { x: b.x, y: b.y + (b.tall ?? 1.2), z: b.z, vx: b.vx, vy: b.vy, vz: b.vz });
    return pull;
  }

  moveBody(b, dt, floats = false) {
    b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
    // Water this deep swallows a load.
    if (this.place.deep && b.kind && !b.floats && !b.lost && !b.delivered && b.y < WATER - 1) return this.sink(b);
    const parts = partsOf(b), bed = Math.max(...parts.map(p => floorAt(this, p.x, p.z, b.y))), g = floats ? rigFloor(this, bed) : bed;
    b.onGround = b.y <= g + 0.02;
    // Only loads and patients can be hurt. An empty hook or bucket shrugs it off.
    const frail = b.kind || (b === this.hook && this.aboard);
    b.shaken = Math.max(0, (b.shaken ?? 0) - dt);
    if (!b.onGround && !b.lost) for (const p of parts) { if (frail) this.bump(b, p); this.fend(b, frail, p); }
    if (b.y < g) {
      if (frail) { const s = b.long ? { x: 0, z: 0 } : groundSlope(b.x, b.z, b.y); this.knock(b, (b.vx * s.x + b.vz * s.z - b.vy) / Math.hypot(1, s.x, s.z), 'the ground'); }
      if (b.vy < -3 && b.kind) this.emit('thud', '');
      b.y = g; b.vy = Math.max(0, b.vy);
      // A moving deck takes it along.
      const on = this.movers.length ? deckUnder(this, b.x, b.z, b.y) : null, f = Math.exp(-(on ? 40 : 7) * dt), ax = on?.vx ?? 0, az = on?.vz ?? 0;
      b.vx = ax + (b.vx - ax) * f; b.vz = az + (b.vz - az) * f;
    }
  }

  sink(b) {
    this.run.worst = b.health = 0; b.lost = 3;
    if (b === this.carry) this.letGo();
    this.emit('cargo-lost', `The ${b.name} sank. A replacement will be waiting at ${this.storeOf(b)}.`);
  }
  storeOf(b) { return this.place.stores.find(([p]) => Math.hypot(b.home.x - p.x, b.home.z - p.z) < 60)?.[1] ?? 'base'; }
  /** Walls push whatever hangs on the line back out. */
  fend(b, frail, at = b) {
    for (const { s, nx, nz, deep } of walls(this, at.x, at.z, b.y, frail ? 1.1 : 0.3, b.tall ?? 1.2)) {
      const into = -((b.vx - (s.vx ?? 0)) * nx + (b.vz - (s.vz ?? 0)) * nz);
      if (deep) { b.x += nx * 0.1; b.z += nz * 0.1; }
      if (into <= 0) continue;
      b.vx += nx * into * 1.3; b.vz += nz * into * 1.3;
      if (frail) this.knock(b, into, s.name);
    }
  }
  // A load swinging into a tree, a building or a rock.
  bump(b, at = b) {
    const y = b.y + 0.6, against = (x, z, r, what) => {
      const dx = at.x - x, dz = at.z - z, d = Math.hypot(dx, dz) || 0.01;
      if (d > r) return false;
      const nx = dx / d, nz = dz / d, into = -(b.vx * nx + b.vz * nz);
      if (into <= 0) return false;
      b.vx += nx * into * 1.3; b.vz += nz * into * 1.3;
      this.knock(b, into, what);
      return true;
    };
    for (const t of treesNear(at.x, at.z)) { const [x, z, height, ground, crown] = t; if (y < ground + height && against(x, z, crown ? 1 + treeReach(t, y) : 1.3 + 1.6 * (1 - Math.max(0, y - ground) / height), 'a tree')) return; }
    for (const o of this.place.obstacles) if (y < groundHeight(o.x, o.z) + o.h && against(o.x, o.z, o.r + 1, o.name ?? 'the hangar')) return;
  }
  knock(b, speed, what) {
    if (speed <= T.cargoSoft * (b.soft ?? 1) || b.shaken || b.lost || b.delivered || (b.grace > 0 && what === 'the ground') || !this.options.damage) return;
    const harm = (speed - T.cargoSoft * (b.soft ?? 1)) * 9 * (b.tough ?? 1);
    b.shaken = 0.5;
    if (!b.kind) { this.comfort = Math.max(0, this.comfort - harm * 2 * T.discomfort); return this.emit('cargo-hit', `The patient hit ${what}`); }
    if (harm * T.cargoFragile < 0.5) return;
    b.health = Math.max(this.crashed ? 10 : 0, b.health - harm * T.cargoFragile);
    this.run.worst = Math.min(this.run.worst, b.health);
    if (b.health > 0) return this.emit('cargo-hit', `The ${b.name} hit ${what}: ${Math.ceil(b.health)}% left`);
    b.lost = 3;
    if (b === this.carry) this.letGo();
    this.emit('cargo-lost', `The ${b.name} hit ${what} and ${/s$/.test(b.name) ? 'are' : 'is'} wrecked. ${b.again ?? `A replacement will be waiting at ${this.storeOf(b)}.`}`);
  }

  step(input, dt = STEP) {
    useWorld(this.place.world);
    this.time += dt;
    const t = this.time, h = this.heli;
    if (this.crashed) {
      this.crashed -= dt;
      for (const c of this.cargo) if (!c.delivered) { c.vy -= T.gravity * dt; this.moveBody(c, dt); }
      if (this.crashed <= 0) { this.placeAtPad(); this.emit('respawn', this.inLesson ? 'Mistakes are free here. From the top.' : 'Back at the pad. Your cargo is where it fell.'); }
      return;
    }
    h.air = this.place.air ?? 1; h.floats = onFloats(this) && !this.loan;
    this.wind = windAt(h.x, h.y, h.z, t, this.options.wind);

    if (this.walk) input = stepWalk(this, input, dt); else if (fieldOf(this)?.hands) input = fieldOf(this).hands(this, this.field, input, dt); // a student flies too
    stepRain(this, dt);
    if (!h.grounded) { this.flown += dt; this.run.time += dt; }
    if (this.options.wind === 'off') this.run.calm = true;
    h.lever = Math.min(1, Math.max(0, input.lever));
    const fuelBefore = h.fuel, wearBefore = h.wear, pull = this.stepLine(dt); holdHook(this);
    const ground = floorAt(this, h.x, h.z, h.y);
    const wasV = { x: h.vx, y: h.vy, z: h.vz };
    h.real = !!this.realCenter;
    stepHeli(h, input, dt, Math.max(ground, h.floats ? surfaceAt(this, h.x, h.z).y : WATER), pull, this.wind, t);
    if (!this.options.fuel || this.walk) h.fuel = Math.max(h.fuel, fuelBefore);
    if (!this.options.damage) h.wear = wearBefore;
    if (h.wear > wearBefore && (this.wearTold ?? -99) < t - 8) { this.wearTold = t; this.emit('wear', 'Over-torque is wearing the gearbox. Ease off the collective.'); }
    if (h.escaping) this.slid = true;
    if (!h.vrs) { if (this.slid) this.emit('escape', 'Clean sideways escape. You kept most of your height.'); this.slid = false; }
    this.contact(wasV, dt);
    if (this.crashed) return;

    // The mountains around the valley push you back in.
    for (const a of ['x', 'z']) {
      const [lo, hi] = this.place.edges[a], over = Math.max(lo - h[a], h[a] - hi);
      if (over > 0) { h['v' + a] += (h[a] < lo ? 1 : -1) * Math.min(12, over * 0.6) * dt; this.outside = true; } else if (over > -40) this.outside = false;
    }

    for (const c of this.cargo) {
      if (c === this.carry || c.delivered || c.held) continue; // a crane may have it
      c.vy -= T.gravity * dt; this.moveBody(c, dt);
      if (c.lost && (c.lost -= dt) <= 0) this.sendHome(c);
    }
    this.service(dt);
    stepRig(this, dt);
    stepCrew(this, dt); stepMarshals(this, dt);
    stepSnow(this, dt);
    stepLogs(this, dt);
    if (this.current?.bolted) stepBolts(this, dt);
    stepWires(this, dt);
    if (this.crashed) return;
    if (this.current?.medal.par && (this.run.work || this.carry)) this.run.work += dt;
    if (this.field) fieldOf(this).step(this, this.field, dt);
    stepTour(this, dt);
    stepFinds(this, dt); stepCalls(this, dt);
    noteCraft(this);
    this.checkJob();
  }

  contact(v, dt) {
    const h = this.heli, wet = stepFloats(this, v, dt), g = floorAt(this, h.x, h.z, h.y);
    if (this.crashed) return;
    if (!wet && g < WATER && h.y < WATER + 0.3) return this.crash(`You went into ${this.place.water}.`);
    const was = h.grounded;
    if (!wet) h.grounded = h.y <= g + 0.02;
    if (h.y < g) {
      const s = groundSlope(h.x, h.z, h.y), on = this.movers.length ? deckUnder(this, h.x, h.z, h.y) : null, ax = on?.vx ?? 0, az = on?.vz ?? 0;
      const into = -(v.y - v.x * s.x - v.z * s.z);
      const tilt = Math.max(Math.abs(h.pitch), Math.abs(h.roll)), slope = Math.atan(Math.hypot(s.x, s.z));
      if (!was) {
        this.touchdown = Math.max(into, 0);
        if (into > T.crashSpeed) return this.crash('You hit the ground too fast.');
        if (slope > 0.42 && h.lever < 0.35) return this.crash('The slope was too steep to land on.');
        if (tilt > 0.42 && into > 2) return this.crash('The rotor struck the ground.');
        // Running on with the nose along the way it slides is a real way to land. Sideways, a skid digs in.
        const run = this.slide(ax, az), slip = Math.max(0, run.side - 4) + Math.max(0, run.ahead - T.skidSlide - 3), hard = Math.max(0, into - T.softTouch) * 11 + slip * 4;
        if (hard > 1) this.hurt(hard, slip > into - T.softTouch ? (run.side > 4 ? 'Landing sideways' : 'A landing at speed') : 'A hard landing');
        else this.emit('touch', '');
        if (this.crashed) return;
      }
      h.y = g; h.vy = Math.max(0, h.vx * s.x + h.vz * s.z);
      // Weight on the skids holds the machine still; a light machine slides.
      const weight = Math.max(0, 1 - h.thrust / (T.gravity * massOf(h)));
      const f = Math.exp(-(0.4 + 6 * weight) * dt);
      h.vx = ax + (h.vx - ax) * f; h.vz = az + (h.vz - az) * f;
      if (was && weight < 0.6) {
        const foot = AIRCRAFT[h.craft].wheels ? 'wheel' : 'skid';
        // A skid that drags or digs in scrapes first. Only a big lean goes all the way over.
        const lean = Math.abs(h.roll - Math.atan(s.x * Math.cos(h.yaw) - s.z * Math.sin(h.yaw))), { ahead, side } = this.slide(ax, az);
        if (lean > T.rollover * 1.5) return this.crash('One ' + foot + ' stuck and the helicopter rolled over. Lift off level.');
        this.scrape = (this.scrape ?? 0) + ((Math.max(0, side - 1.2) + Math.max(0, ahead - T.skidSlide)) * 5 + Math.max(0, lean - T.rollover * 0.6) * 60) * T.scrape * dt;
        if (this.scrape > 4) { const n = this.scrape; this.scrape = 0; this.hurt(n, side > 1.2 ? `The ${foot}s scraped sideways` : lean > T.rollover * 0.6 ? `One ${foot} dug in` : `The ${foot}s slid too fast`); if (this.crashed) return; }
      }
      const settle = Math.min(1, 7 * weight * dt), cy = Math.cos(h.yaw), sy = Math.sin(h.yaw);
      h.pitch += (-Math.atan(s.x * sy + s.z * cy) - h.pitch) * settle;
      h.roll += (Math.atan(s.x * cy - s.z * sy) - h.roll) * settle;
      if (weight > 0.3) { h.yawV *= Math.exp(-8 * dt); if (slope > 0.42) return this.crash('The helicopter rolled down the slope.'); }
    }
    this.cooldown = Math.max(0, (this.cooldown ?? 0) - dt);
    if (this.cooldown) return;
    const twin = AIRCRAFT[h.craft].rotors, R = twin?.radius ?? this.spec.rotorRadius;
    // Where the rotors are. Two of them reach far ahead and behind.
    for (const o of twin ? [-twin.apart, twin.apart] : [0]) { this.strikes({ x: h.x + Math.sin(h.yaw) * o, y: h.y - Math.sin(h.pitch) * o, z: h.z + Math.cos(h.yaw) * o }, R); if (this.crashed || this.cooldown) return; }
  }
  /** How fast the skids slide over the ground or a deck: along the nose, and across it. */
  slide(ax = 0, az = 0) { const h = this.heli, x = h.vx - ax, z = h.vz - az, s = Math.sin(h.yaw), c = Math.cos(h.yaw); return { ahead: Math.abs(x * s + z * c), side: Math.abs(x * c - z * s) }; }
  /** Trees, buildings and masts in the way of a rotor at p. */
  strikes(p, R) {
    const h = this.heli;
    const strike = (x, z, r, top) => {
      const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz) || 0.01;
      if (d > r + R * 0.85 || p.y > top) return;
      const speed = Math.hypot(h.vx, h.vy, h.vz);
      if (speed > T.crashSpeed) return this.crash('You flew into an obstacle.');
      h.vx = dx / d * 4; h.vz = dz / d * 4;
      this.cooldown = 0.7;
      this.hurt(18, 'A rotor strike');
    };
    for (const t of treesNear(p.x, p.z)) { strike(t[0], t[1], treeReach(t, p.y + 1.5), t[3] + t[2] - 1.5); if (this.crashed) return; }
    for (const o of this.place.obstacles) { strike(o.x, o.z, o.r, groundHeight(o.x, o.z) + o.h); if (this.crashed) return; }
    for (const { s, nx, nz, deep } of walls(this, p.x, p.z, p.y, R * 0.85, 3.4 * R / T.rotorRadius)) {
      if (deep || Math.hypot(h.vx - (s.vx ?? 0), h.vy, h.vz - (s.vz ?? 0)) > T.crashSpeed) return this.crash(`You flew into ${s.name}.`);
      h.vx = (s.vx ?? 0) + nx * 4; h.vz = (s.vz ?? 0) + nz * 4;
      this.cooldown = 0.7;
      return this.hurt(18, 'A rotor strike');
    }
  }

  padUnder() {
    const h = this.heli;
    return h.grounded ? this.place.pads.find(p => p.open(this) && Math.hypot(h.x - p.x, h.z - p.z) < p.r) ?? null : null;
  }

  service(dt) {
    const h = this.heli, p = this.padUnder();
    this.pad = this.loan ? null : p; // the school's helicopter is not refueled, swapped or refitted
    this.servicing = '';
    if (this.loan) return;
    if (!p) {
      if (h.fuel <= 0 && h.grounded) { this.emptyFor = (this.emptyFor ?? 0) + dt; if (this.emptyFor > 3) { this.emptyFor = 0; this.placeAtPad(); this.emit('respawn', 'Out of fuel, so you were towed back to the pad.'); } }
      return;
    }
    if (this.lastPad !== p.id && !['shop', 'hospital'].includes(p.id)) { this.lastPad = p.id; this.emit('pad', p.name + ' is now your restart point'); }
    if (h.lever > 0.25) return;
    const says = p.fuel(this) ? stepTank(this, dt) : '';
    if (says) this.servicing = fuelNote(this, says);
    if (p.repair && (h.health < 100 || h.wear > 0)) {
      this.servicing = h.health < 100 ? 'Repairing the damage' : 'Rebuilding the gearbox';
      if (h.health < 100) h.health = Math.min(100, h.health + T.repairRate * dt); else h.wear = Math.max(0, h.wear - T.repairRate * 0.6 * dt);
      if (h.health >= 100 && !h.wear) this.emit('pad', 'Good as new');
    }
  }

  checkJob() {
    const j = this.current;
    if (!j || j.kind === 'tour') return;
    const f = fieldOf(this);
    if (f) { if (f.done(this, this.field)) this.finishJob(f.result(this, this.field), f.care(this, this.field)); return; }
    if (j.kind) { if (rigDone(this)) this.finishJob(j.kind === 'rescue' ? `Patient comfort: ${Math.round(this.comfort)}%.` : '', this.comfort); return; }
    for (const c of j.bolted ? [] : this.cargo) {
      if (c.delivered || c === this.carry || !c.onGround || c.lost) continue;
      const drop = this.spot;
      if (Math.hypot(c.vx, c.vz) < 0.4 && Math.hypot(c.x - drop.x, c.z - drop.z) < drop.r) {
        c.delivered = true;
        if (Math.hypot(c.x - drop.x, c.z - drop.z) > drop.r / 2) this.run.inside = false;
        const left = this.cargo.filter(c => !c.delivered).length;
        if (left) this.emit('delivered', `Delivered at ${Math.ceil(c.health)}%. ${left} more to go.`);
      }
    }
    if (this.cargo.every(c => c.delivered) && !this.carry) {
      if (j.medal.par) return this.finishJob(`All loads in ${Math.floor(this.run.work / 60)}:${String(Math.floor(this.run.work % 60)).padStart(2, '0')}.`);
      const whole = Math.ceil(this.cargo.reduce((n, c) => n + c.health, 0) / this.cargo.length);
      this.finishJob(`${whole > 99 ? 'Not a scratch on it.' : `Cargo arrived at ${whole}%.`}`);
    }
  }

  finishJob(text, care, forced) {
    const j = this.current, first = !this.did(j.id), medal = forced ?? judge(j, this.run, care), before = new Set(allOpen(this)), waiting = Object.keys(AIRCRAFT).filter(id => !this.owns(id)), maps = Object.keys(MAPS).filter(id => !mapOpen(this, id)), old = this.medals[j.id] ?? 0;
    if (j.kind === 'rescue') { resetRig(this); this.heli.cabin = 0; }
    if (first) this.done.push(j.id);
    if (!this.inLesson) { this.tank = 1; this.pumping = false; } // the next mission starts with a full tank again, unless the player asks for less
    const won = award(this, j, medal);
    this.medals[j.id] = Math.max(old, medal);
    if (this.inLesson) this.best[j.id] = Math.max(this.best[j.id] ?? 0, Math.floor(care));
    else if (medal >= old) this.best[j.id] = Math.min(medal > old ? Infinity : this.best[j.id] ?? Infinity, Math.round(this.run.time));
    const fresh = allOpen(this).filter(o => !before.has(o)).map(o => o.title + (o.map === this.map ? '' : ` (${MAPS[o.map].name})`)), reached = maps.filter(id => mapOpen(this, id));
    const news = [won, first ? j.done : medal > old ? 'Your best so far.' : '', ...waiting.filter(id => this.owns(id)).map(id => AIRCRAFT[id].arrives), ...reached.map(id => `You can now fly to ${placeName(id)}.`), fresh.length ? `New: ${fresh.join(', ')}.` : ''];
    this.emit('job', [`${MEDALS[medal]} medal.`, text, ...news].filter(Boolean).join(' '), { result: { title: j.title, id: j.id, medal, lines: [text, ...news].filter(Boolean) } });
    if (!this.inLesson) { this.moveOn(); if (openMap(this.map)) afterJob(this); return; }
    // After a lesson the player picks what comes next, even if only one job is open.
    this.job = JOBS.length; giveBack(this); this.loadCargo(); this.schooled = true;
  }

  get brief() { return this.walk && !besideRig(this) ? footBrief(this) : this.tour || this.current?.kind === 'tour' ? tourBrief(this) : this.current?.kind ? rigBrief(this) : this.talks ? TALK[this.current.id](this) : this.current?.spots ? this.current.brief + (this.spot ? ` Next: ${this.spot.name}.` : '') : this.current?.brief; }

  /** The crew has something to say about this job, or about what hangs on the hook. */
  get talks() { return (this.current?.id in TALK); }
  floorBelow(b) { return floorAt(this, b.x, b.z, b.y); }

  // The ring on the ground, if the job has one right now.
  get zone() {
    if (this.tour) { const t = tourTarget(this), at = t.zone ?? t; return { x: at.x, z: at.z, r: at.r ?? 9 }; }
    if (fieldOf(this)?.zone) return fieldOf(this).zone(this, this.field);
    return this.resting ? { x: LODGE.x, z: LODGE.z, r: 9 } : this.aboard ? patientGoes(this) : this.spot;
  }
  /** Where the next load goes. Some jobs have a place for each one. */
  get spot() { const j = this.current; return j?.spots ? j.spots[this.cargo[0]?.long ? this.cargo.indexOf(this.carry ?? this.cargo.find(c => !c.delivered)) : this.cargo.filter(c => c.delivered).length] ?? null : j?.drop ?? null; }

  // Where the player should go next.
  /** One extra reading for the top of the screen, for jobs that have a running score. */
  get gauge() {
    if (this.current?.medal.par && this.run.work) return { name: 'Time', text: `${Math.floor(this.run.work / 60)}:${String(Math.floor(this.run.work % 60)).padStart(2, '0')}`, bad: this.run.work > this.current.medal.par[0], ...(this.current.logs && { extra: logsLeft(this) }) };
    return this.field ? fieldOf(this).gauge(this, this.field) : null;
  }

  target() {
    const j = this.current;
    if (this.seek && !this.carry && !this.aboard && findTarget(this)) return findTarget(this);
    if (this.walk && !besideRig(this)) return footTarget(this);
    if (this.tour || j?.kind === 'tour') return tourTarget(this);
    if (!j) return callTarget(this);
    if (j.kind) return rigTarget(this);
    if (this.rig !== 'hook') return { ...this.home, label: 'Land to fit the cargo hook' };
    if (j.id === 'lumber' && this.craft === 'small' && !this.carry) return { x: MILL.x, z: MILL.z, y: MILL.y, label: this.offered ? 'Get out and walk to the Mule' : 'Land here and take the Mule' };
    if (this.carry) return { x: this.spot.x, z: this.spot.z, y: groundHeight(this.spot.x, this.spot.z), label: j.bolted ? 'Set it on the footing' : this.spot.name ? `Drop at ${this.spot.name}` : 'Drop here' };
    if (j.logs) return logTarget(this);
    let best = null, bd = Infinity;
    for (const c of this.cargo) {
      const d = Math.hypot(c.x - this.heli.x, c.z - this.heli.z);
      if (!c.delivered && d < bd) { bd = d; best = c; }
    }
    return best && { x: best.x, y: best.y + (best.tall ?? 1.5), z: best.z, label: `Pick up ${best.name}, ${best.mass} kg${best.grade === 'fragile' ? ', fragile' : ''}`, heavy: best.mass > this.canLift() };
  }
}
