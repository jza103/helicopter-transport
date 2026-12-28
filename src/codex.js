// The codex: what each kind of work is in the real world, with a true example. No page code.
// Every fact here was read in the sources listed with it. Keep it that way: check before you add,
// and leave out what no source says. `game` says where the game differs from the real thing.
// `jobs` are the missions of that kind. Every mission belongs to exactly one entry; a test checks that.
export const CHAPTERS = { lift: 'Lifting', wires: 'Power lines', fire: 'Fire and frost', rescue: 'Rescue', care: 'Medical', people: 'People', nature: 'Snow and wild', skill: 'Flying' };

export const CODEX = [
  // Lifting
  {
    id: 'sling', chapter: 'lift', title: 'Sling loads', short: 'Cargo on a rope, to where no road goes', jobs: ['survey', 'lumber', 'fuel', 'power'],
    real: ['A sling load hangs from a swivel under the helicopter, on a rope and often in a net. It is how pumps, hoses, fuel and food reach places without roads, or where the drive would take too long or be too risky.', 'Flying with a rope and a heavy load takes special training.'],
    story: 'In Alaska, fire crews far from any road get their pumps, hoses and portable water tanks this way.',
    game: 'The load pulls and swings like a real one. If it falls, you can go back and pick it up again.',
    links: [['Alaska Wildland Fire Information', 'https://akfireinfo.com/2019/07/27/fire-facts-what-is-a-sling-load/']],
  },
  {
    id: 'longline', chapter: 'lift', title: 'The long line', short: 'Flying while looking straight down', jobs: ['canopy'],
    real: ['Lines of 30 to 75 m are typical for this work. The pilot looks out of the door and down at the load, not ahead at the horizon. They call it vertical reference.', 'One longline pilot calls looking down “the toughest thing about longline to get used to”.'],
    story: 'Pilots practice with lines of different lengths, for example 15 m and then 60 m, before they do it for a living.',
    game: 'Your line is 45 m. The sling view stands in for leaning out of the door.',
    links: [['Vertical Aviation International', 'https://verticalavi.org/magazine-articles/working-in-longline-operations/']],
  },
  {
    id: 'rigging', chapter: 'lift', title: 'Rigging by hand', short: 'Making something heavy hang straight', jobs: ['rigyard', 'jaguar'],
    real: ['For a level lift the hook has to be right above the center of gravity. Riggers get it there by moving the places where the slings are attached, or with slings of unequal length. They lift a few centimeters first, and if it is not level, they set it down and rig it again, several times if they have to.', 'A flat sling can hold less: in one safety guide the same sling goes from 2,000 pounds at 60 degrees to 1,154 at 30. When two cranes share a load, its weight and its center of gravity have to be known before anyone lifts.', 'Before a lift, somebody checks that the load is secure and balanced. The one who hooks it up under a hovering helicopter uses a grounding rod first, because the turning blades build up static electricity that can shock.', 'Hand signals keep the crew and the pilots together, because nobody can hear a word.'],
    story: 'In 2015 the New Mexico National Guard flew two dinosaur skulls in plaster out of a wilderness where vehicles are not allowed. Soldiers tipped them into cargo nets by hand. One weighed 2,000 kg, more than double the estimate. The other weighed 2,500 kg, and the crew had to burn off fuel before the helicopter could lift it.',
    game: 'You do the work of the ground crew yourself. There is no static shock. In the rigging yard you may get it wrong as often as you like.',
    links: [['Purdue University, crane and rigging safety', 'https://www.physics.purdue.edu/primelab/safety/Crane/Rigging/Rig-110.htm'], ['Michigan State University, hitches and crane loads', 'https://ehs.msu.edu/occ/rigging/hitch-use-crane-loads.html'], ['SafeWork NSW guide, multiple hoist lifting', 'https://www.nsw.gov.au/employment/dogging-and-rigging/guide/part-2-dogging-and-rigging-activities/multiple-hoist-lifting'], ['US National Guard, the fossils', 'https://www.nationalguard.mil/News/Article-View/Article/626979/new-mexico-national-guard-airlifts-baby-and-adult-dinosaur-fossils/'], ['US Army, sling load training', 'https://www.army.mil/article/283299']],
  },
  {
    id: 'rooftop', chapter: 'lift', title: 'Roofs and platforms', short: 'Where a crane cannot reach', jobs: ['rooftop', 'pump'],
    real: ['Air conditioning units for big roofs often arrive by helicopter. It is quick: on one building site, a helicopter set 17 units in less than an hour.', 'Heavy-lift companies fly cargo out to drilling platforms too, with loads of up to 20 tonnes.'],
    story: 'In Minneapolis, a helicopter from California put new heating and cooling equipment on top of the U.S. Bank tower, because a crane could not. The job needed permits from the police, the transit company and the aviation authority, and then it had to wait two and a half hours for fog.',
    game: 'Nobody closes the streets or asks for permits here.',
    links: [['CBS News Minnesota', 'https://cbsnews.com/minnesota/news/what-was-that-chopper-doing-in-downtown-minneapolis-all-sunday'], ['Construction Dive', 'https://www.constructiondive.com/news/setting-rtus-via-helicopter/45460/'], ['Titan Helicopter Group', 'https://www.offshore-technology.com/contractors/transport/titan-helicopter-group/']],
  },
  {
    id: 'station', chapter: 'lift', title: 'Supplying an ice station', short: 'When the ship cannot get through', jobs: ['icebase'],
    real: ['Stations in Antarctica live on what a ship brings. When the sea ice does not break up, the ship stops at its edge and helicopters fly the rest, on slings.'],
    story: 'In 2014 the ship for Australia’s Mawson station had to stop about 74 km away. Four helicopters needed more than 160 flights to carry over people, fuel and the most important of 70 tonnes of cargo.',
    game: 'Two loads instead of a hundred and sixty.',
    links: [['Australian Antarctic Program', 'https://www.antarctica.gov.au/news/2014/complex-aerial-mawson-resupply-nearly-complete/']],
  },
  {
    id: 'liftTowers', chapter: 'lift', title: 'Ski lift towers', short: 'A tower every four minutes', jobs: ['towers'],
    real: ['Concrete feet are poured first. Then a helicopter brings each tower and holds it still while a crew on the ground bolts it down.', 'Thin mountain air costs lift. A Skycrane that lifts more than 9 tonnes at sea level manages about half of that up there, so it carries as little fuel as it can.'],
    story: 'At Breckenridge in Colorado, a Skycrane was booked to set 71 towers in one week, about 3.5 tonnes each and up to 22 m tall. One of its two pilots sits facing backward and guides the tower into place. In a good hour they place 15.',
    game: 'Your towers are lighter, and you have more time for each one.',
    links: [['Summit Daily', 'https://www.summitdaily.com/news/towering-achievement/']],
  },
  {
    id: 'rope', chapter: 'lift', title: 'Stringing a cable', short: 'A light rope first, the heavy one after', jobs: ['haulrope'],
    real: ['Nobody drags a heavy cable from tower to tower. A light line goes first, over a pulley on each tower. Then it pulls the heavy cable through. Power line crews call the light line a “sock”.', 'The pull gets stronger as more line runs out.'],
    story: 'Helicopters have long done this for power lines. In 2019 a company in North Dakota showed that a large drone can do it too, with less risk and at lower cost.',
    game: 'Our rope is for a ski lift, but the work is the same.',
    links: [['AOPA', 'https://www.aopa.org/news-and-media/all-news/2019/november/11/pulling-socks-with-drones']],
  },
  {
    id: 'concrete', chapter: 'lift', title: 'Pouring concrete', short: 'A bucket at a time, straight into the hole', jobs: ['bridge'],
    real: ['Where no mixer truck can go, concrete flies in a bucket. The crew on the ground takes the bucket, empties it into the foundation, and sends the helicopter back for more.', 'The danger they watch for is being squeezed between the bucket and the ground.'],
    story: 'For a new ski lift at Snowmass in Colorado, a Black Hawk carried about 215 tonnes of concrete, 1,800 kg at a time. Nine tower foundations were done in one day.',
    game: 'You open the skip yourself and pour from the hover, while the helicopter gets lighter and wants to climb.',
    links: [['The Aspen Times', 'https://www.aspentimes.com/news/nearly-500000-pounds-of-concrete-dropped-by-helicopter-for-new-snowmass-lift']],
  },
  {
    id: 'trees', chapter: 'lift', title: 'Christmas tree harvest', short: 'The fastest sling work there is', jobs: ['harvest'],
    real: ['Every November, small helicopters lift bundled trees off steep farms in Oregon. A bundle is about a dozen trees and 270 kg, on a line of only 8 or 9 m.', 'The pilot does not stop for the hook. They slow down and put the line into the worker’s hand. The wind from the rotor even helps, because it shakes the dead needles out.'],
    story: 'At Noble Mountain near Salem, one pilot averaged 140 loads an hour. About 10,000 trees a day leave the hill this way. Helicopters began doing it in 1976.',
    game: 'The bundles weigh the same as the real ones. The game wants 8 loads in 5 minutes for gold, about two thirds of the real pace.',
    links: [['AOPA Pilot', 'https://www.aopa.org/news-and-media/all-news/2017/november/pilot/flying-christmas-trees']],
  },
  {
    id: 'logging', chapter: 'lift', title: 'Heli-logging', short: 'Timber without a road', jobs: ['logging'],
    real: ['Helicopters fetch logs from slopes too steep for machines, or from across a river. No road has to be cut, and the ground is not torn up.', 'The logs hang on about 30 m of steel cable and often travel less than half a kilometer. Up to 40 lifts an hour are possible.', 'Fuel is weight, so the crew takes little of it.'],
    story: 'One crew fills its Bell 204 to less than a third, 265 of 916 liters. That is enough for an hour. Then it lands for fuel, a check and a rest.',
    game: 'Pumping fuel out to lift more is the same idea.',
    links: [['AOPA Pilot', 'https://www.aopa.org/news-and-media/all-news/1998/november/pilot/timber-by-the-ton']],
  },
  {
    id: 'long', chapter: 'lift', title: 'Bridges and other long loads', short: 'Two hooks, so it cannot spin', jobs: ['homes'],
    real: ['The Chinook has three cargo hooks in a row. A long load hangs on the front and the rear one together, so it points where the helicopter points. The middle hook alone takes up to 11.8 tonnes, the pair 11.3.'],
    story: 'In March 2006, Chinooks of the Iowa National Guard moved the old iron Hale Bridge 26 km up its river, in three pieces. The heaviest weighed 8.9 tonnes, only 180 kg below what the helicopter could safely lift.',
    game: 'The Bison is our Chinook. Its loads are lighter, and flying a whole house is our own idea.',
    links: [['King Bridge Company Museum', 'https://www.kingbridgecompany.com/the-hale-bridge-airlift/'], ['Citizendium, the Chinook’s hooks', 'https://citizendium.org/wiki/H-47']],
  },
  {
    id: 'recovery', chapter: 'lift', title: 'Bringing home lost aircraft', short: 'A helicopter carrying a helicopter', jobs: ['recover'],
    real: ['An aircraft makes an awkward load, because it wants to fly. Crews take the rotor blades off first and work out the balance. A small parachute on the tail keeps it pointing the right way, like a rudder.'],
    story: 'In January 2019 a Canadian Chinook carried a damaged Griffon helicopter about 75 km to its base at Cold Lake. It flew at only 83 km/h, and it still took care to keep the load from swinging in the crosswind.',
    game: 'Your loads start to swing at about the same speed, 80 km/h. There is no parachute to help you.',
    links: [['Royal Canadian Air Force', 'https://www.canada.ca/en/department-national-defence/maple-leaf/rcaf/2019/04/chinook-retrieves-damaged-griffon-from-remote-training-area.html']],
  },
  {
    id: 'space', chapter: 'lift', title: 'Things that fell from space', short: 'The last few kilometers of a long trip', jobs: ['satellite'],
    real: ['When a capsule comes back from space, a helicopter often brings it in from the desert. The crew wraps it up, puts a harness around it and hangs it on a long line.'],
    story: 'On 24 September 2023, NASA’s OSIRIS-REx capsule landed in Utah with pieces of the asteroid Bennu. A helicopter carried it to a clean room, on a 30 m line.',
    game: 'Your line is almost the same length, 32 m. The thin ice, and a whole satellite in one piece, are made up.',
    links: [['NASA', 'https://science.nasa.gov/blogs/osiris-rex/2023/09/24/helicopter-transports-sample-capsule-to-clean-room']],
  },

  // Power lines
  {
    id: 'saw', chapter: 'wires', title: 'The aerial saw', short: 'Ten spinning blades on a long pole', jobs: ['saw'],
    real: ['Ten round saw blades, each 60 cm across, sit one above the other on a pole. The pole hangs about 25 m below a small helicopter, and an engine of its own drives the blades.', 'It trims the trees beside power lines and pipelines in country that is hard to reach on foot. One pass is rarely enough, and a crew on the ground clears up afterward.'],
    story: 'American Electric Power has used it since 1986 in the Appalachian mountains. Before, climbers did the work with hand tools. It is dangerous: the inventor, Randall Rogers, died in a crash while flying his saw in 1983.',
    game: 'Your pole is a little shorter, 18 m, and a jam only costs you the saw.',
    links: [['Wikipedia, Aerial saw', 'https://en.wikipedia.org/wiki/Aerial_saw']],
  },
  {
    id: 'lineman', chapter: 'wires', title: 'Live line work', short: 'Touching a wire with 230,000 volts', jobs: ['lineman'],
    real: ['Power companies can mend a line without switching it off. A lineman sits on the outside of the helicopter. They reach out with a metal wand until an arc jumps, then clamp a cable to the wire. Now the helicopter, the lineman and the wire all have the same voltage, and the lineman can touch it.', 'Fine steel thread in their suit leads any current around the body. The pilot holds the wire about 20 cm from the lineman’s chest.'],
    story: 'Michael Kurtgis, a power company’s chief pilot, proposed it in 1979, and the companies said no. In 1981 he was washing insulators in Saudi Arabia from a small Bell JetRanger when his crewman’s pole touched the live line. That was the first contact, by accident. Later crews have worked on lines with a million volts.',
    game: 'You get 1.2 m to play with instead of 20 cm.',
    links: [['Smithsonian Air & Space', 'https://www.smithsonianmag.com/air-space-magazine/high-tension-1946706/']],
  },
  {
    id: 'inspect', chapter: 'wires', title: 'Power line inspection', short: 'Finding the joint that is about to fail', jobs: ['inspect'],
    real: ['A loose or rusty joint resists the current and gets hot. An infrared camera sees that long before anyone would notice.', 'The helicopter also looks for broken insulators and for trees that grow too close.'],
    story: 'One operator checks up to 400 km of line in a day, flying 50 to 120 m above it at up to 140 km/h.',
    game: 'You fly much slower and closer, because you hold the camera and the helicopter at the same time.',
    links: [['Teledyne FLIR', 'https://flir.com/discover/instruments/aerial-inspection/power-line-inspections-140-kmh']],
  },

  // Fire and frost
  {
    id: 'bucket', chapter: 'fire', title: 'The water bucket', short: 'Dip, fly, drop, repeat', jobs: ['fire'],
    real: ['The bucket folds up, fills by itself when it is dipped, and has a valve that the pilot opens. It drops the water in one solid column, so less of it blows away or evaporates.', 'Sizes run from about 270 to 9,800 liters.'],
    story: 'Don Arney of Canada brought out the Bambi Bucket in 1982. Older buckets were stiff, did not fit inside the helicopter, and sprayed the water. His kind was later used to cool the damaged nuclear plant at Fukushima.',
    game: 'The ring on the ground that shows where the water will land is our help for you.',
    links: [['National Inventors Hall of Fame', 'https://invent.org/blog/inventors/bambi-bucket']],
  },
  {
    id: 'dip', chapter: 'fire', title: 'Dip tanks', short: 'Bring the lake to the fire', jobs: ['firetank'],
    real: ['The closer the water, the more drops in an hour. Where there is no lake, fire crews set up an open tank near the fire. Only one helicopter can use it at a time, and hitting it with the bucket takes practice.'],
    story: 'In Victoria, Australia, tanks made from shipping containers hold 25,000 to 30,000 liters. One air base manager timed it: 90 seconds to fill the bucket, and the helicopter was back about three minutes later.',
    game: 'Those tanks come by truck and are filled by truck. Yours flies up on the hook, and the crew fills it from a spring.',
    links: [['AirMed&Rescue', 'https://www.airmedandrescue.com/latest/long-read/tank-portable-water-sources-aerial-firefighting']],
  },
  {
    id: 'helitanker', chapter: 'fire', title: 'Heavy helitankers', short: 'Ten times the water', jobs: ['wildfire'],
    real: ['A Chinook with a tank drops 11,000 liters, about ten times as much as most fire helicopters. It fills up over a lake in 90 seconds.', 'A computer opens and closes the doors between two points on the map, which lays the drop in a nearly straight line. Unlike most, these crews also fly at night.'],
    story: 'Southern California tried it out with an 18 million dollar program. The Chinook had flown for the US Army in Afghanistan before.',
    game: 'The Bison carries three tons in a bucket, and you draw the line yourself.',
    links: [['CBS News, 60 Minutes', 'https://www.cbsnews.com/news/california-wildfires-helicopters-60-minutes-2021-09-26/']],
  },
  {
    id: 'trapped', chapter: 'fire', title: 'Trapped by a wildfire', short: 'When the only road is burning', jobs: ['evacuate'],
    real: ['Sometimes a fire closes the only way out. Then the choice is to wait beside water and hope for a helicopter.'],
    story: 'On the night of 5 September 2020, the Creek Fire in California cut off a campground at the Mammoth Pool reservoir. A Chinook and a Black Hawk landed there among the flames, in thick smoke, with night vision goggles, and flew out more than 200 people. A Chinook is meant for about 30. On one flight it carried 102.',
    game: 'Your campers leave a few at a time, by daylight, and water buys them time.',
    links: [['US Army, 40th Combat Aviation Brigade', 'https://www.dvidshub.net/news/printable/379034']],
  },
  {
    id: 'mopup', chapter: 'fire', title: 'Hunting hot spots', short: 'The fire after the fire', jobs: ['hotspots'],
    real: ['When the flames are out, heat stays hidden in roots and ash. Crews call the work after a fire mop-up. Infrared viewers show the hot places, also through smoke, on foot or from a helicopter 150 to 600 m up. Then people walk there and put them out.'],
    story: 'Today drones do much of the looking. One can spot a burning patch of 5 by 5 cm from 800 m away.',
    game: 'You fly lower, and your own downwash can wake the embers.',
    links: [['US Forest Service, infrared viewers', 'https://www.fs.usda.gov/t-d/pubs/htmlpubs/htm00512312/index.htm'], ['US Forest Service, drones', 'https://www.fs.usda.gov/about-agency/features/mechanized-birds-wildland-firefighting-drone-intelligence']],
  },
  {
    id: 'seeding', chapter: 'fire', title: 'Seeding burnt hills', short: 'Holding the soil before the rain', jobs: ['seeding'],
    real: ['With the plants gone, one storm can wash a hillside into the river. Helicopters spread seed or straw to hold the soil.', 'After the King Fire in California, each helicopter load was about a ton of straw, loaded and dropped in just over a minute.'],
    story: 'After the McBride Fire in New Mexico in 2022, the plan was to seed 136 hectares from a helicopter, with up to 56 kg on each. The mix was barley and two wild grasses.',
    game: 'Your spreader hangs on the hook, and even rows count.',
    links: [['InciWeb, McBride Fire', 'https://inciweb.wildfire.gov/incident-publication/nmlnf-mcbride-postfire-baer/baer-work-includes-aerial-seeding-operations-on-lincoln-national-forest'], ['CBS News Sacramento, King Fire', 'https://www.cbsnews.com/sacramento/news/forest-service-hopes-aerial-mulching-will-help-king-fire-area-during-weekend-storm']],
  },
  {
    id: 'frost', chapter: 'fire', title: 'Frost watch', short: 'Pushing warm air down onto the blossom', jobs: ['frost'],
    real: ['On a clear, still night, cold air sinks to the ground and warmer air lies above it. A helicopter flying slowly over an orchard pushes the warm air down.', 'Pilots carry a thermometer on the outside and fly at the height where it reads warmest, usually 20 to 30 m. They pass again every 30 to 60 minutes. One helicopter looks after 22 to 44 hectares.'],
    story: 'Some growers put lights at treetop height that a thermostat switches on, so the pilot can see where it is getting too cold. It costs a lot, so it is for valuable crops and emergencies.',
    game: 'The thermometer and the height come straight from the real job. Your trees cool much faster than real ones.',
    links: [['FAO, Frost protection', 'https://www.fao.org/4/y7223e/y7223e0d.htm']],
  },

  // Rescue
  {
    id: 'hoist', chapter: 'rescue', title: 'Mountain rescue', short: 'On a rope, or up on a winch', jobs: ['rescue'],
    real: ['There are two ways to lift someone from where you cannot land. With a winch, they are pulled up to the door. In a short-haul, a ranger and the patient hang on a fixed rope of 30 to 60 m and fly out below the helicopter. National parks like Grand Teton and Yosemite use the rope a lot. Their pilots have to train for it every 28 days.'],
    story: 'This mission comes from a real rescue. In June 2019 an injured hiker, 74 years old, was hoisted off Piestewa Peak in Phoenix, and the basket spun for more than half a minute. Two days later she was still too dizzy to walk, her husband said. The city denied any fault and agreed to pay up to 450,000 dollars.',
    storyName: 'Where the idea came from',
    game: 'That is why the spin counts here. The Wren uses the rope, but only as far as the lodge, the nearest place to land. The bigger helicopters use the winch.',
    links: [['US National Park Service', 'https://www.nps.gov/articles/wildland-fire-short-haul-capable-helicopter-crew-perform-rescue-grte.htm'], ['KTAR News, Phoenix', 'https://ktar.com/arizona-news/phoenix-agrees-to-pay-woman-450k-over-spinning-basket-mountain-rescue']],
  },
  {
    id: 'night', chapter: 'rescue', title: 'Searching at night', short: 'A warm shape in a cold forest', jobs: ['search'],
    real: ['An infrared camera shows a person as a bright shape among cold trees. Often the helicopter does not pick them up. It stays above and leads the people on the ground to the right place.'],
    story: 'One January evening around 9, a hiker was missing on a wooded mountain in Massachusetts. The state police helicopter found her with its infrared camera and talked the local firefighters to her. They walked her out.',
    game: 'The light has the same job: it shows the ground team where to go.',
    links: [['Teledyne FLIR', 'https://flir.com/news-center/public-safety/local-heroes-massachusetts-state-police-air-wing-rescue']],
  },
  {
    id: 'overboard', chapter: 'rescue', title: 'Lost overboard', short: 'One head in a dark sea', jobs: ['overboard'],
    real: ['A person in the water is very hard to see. Infrared helps, and so does what they wear: a lifejacket with a flashing light can be seen from far away.'],
    story: 'Off Vancouver Island, a sailor alone went over the side. About two and a half hours after the call, searchers saw their heat in the water with a new infrared camera. The sailor wore a dry suit and lived. In a night rescue off Dover, the helicopter crew saw a man’s strobe light while they were still on their way.',
    game: 'Your sailor has no light, so you need the infrared first and the searchlight second.',
    links: [['Global News, Vancouver Island', 'https://globalnews.ca/news/11570923/sailor-rescued-vancouver-island-going-overboard-alone/amp'], ['HM Coastguard, Dover', 'https://www.gov.uk/government/news/man-overboard-rescued-off-dover-was-wearing-lifejacket-with-good-strobe-light']],
  },
  {
    id: 'coastguard', chapter: 'rescue', title: 'Coast guard rescue', short: 'Landing on the sea, then and now', jobs: ['capsized', 'roughsea', 'liferaft'],
    real: ['Today a rescue swimmer goes down on the winch, or jumps, swims through the wind of the rotor to the person in the water, and both come up together.', 'It was not always like that. The US Coast Guard’s HH-52 had a hull like a boat. It landed on the water beside people, which was thought to be quicker than the winch.'],
    story: 'The HH-52 flew for 26 years, until 1989, and saved more than 15,000 people. After Hurricane Betsy in 1965 alone, it was 1,200.',
    game: 'You fly both ways: on a calm sea the Mule’s floats stand in for the hull, and in high waves you use the winch.',
    links: [['Popular Science, rescue swimmers', 'https://www.popsci.com/technology/search-rescue-training-mission-coast-guard-helicopter/'], ['Wikipedia, HH-52 Seaguard', 'https://en.wikipedia.org/wiki/Sikorsky_HH-52_Seaguard']],
  },
  {
    id: 'salt', chapter: 'rescue', title: 'Sliding onto the water', short: 'When there is no power left to hover', jobs: ['saltspray'],
    real: ['Slow, low flight in salt spray leaves a crust of salt in the engines, and they lose power.', 'A helicopter that is too weak to hover can still land with some speed. On floats, the pilot keeps the nose a little up and the power on until they are slower than about 9 km/h. Lower the lever too early, and the floats can dig in and tip it over.'],
    story: 'In 2014 the US aviation authority warned crews of the S-92 about this on search and rescue flights at sea. If the engine suddenly runs hotter: leave the spray first. Flying through rain can help to wash it off.',
    game: 'You lose much more power, much faster, than anybody would accept.',
    links: [['EASA and FAA bulletin', 'https://ad.easa.europa.eu/blob/NE1414.pdf/SIB_NE-14-14_1'], ['AvStop, float landings', 'http://avstop.com/ac/sea_plane/9-4.html']],
  },
  {
    id: 'beacon', chapter: 'rescue', title: 'Avalanche beacons', short: 'Listening for someone under the snow', jobs: ['beacon'],
    real: ['Skiers in avalanche country wear a small radio beacon. A helicopter can carry a receiver 3 to 5 m below it and listen from low above the snow. It covers in under 15 minutes what takes people on foot two or three hours. Then the diggers know where to start.'],
    story: 'Rescue teams in Utah were the first in the United States to use one, in 2007. They had tested it for a year.',
    game: 'You read the beacon as a number that falls as you get closer.',
    links: [['KSL, Utah', 'https://www.ksl.com/article/2326211']],
  },
  {
    id: 'safeSlope', chapter: 'rescue', title: 'Making a slope safe first', short: 'Blast now, rescue after', jobs: ['gullies'],
    real: ['After one avalanche, more snow often hangs above the same place. Before a team goes in, a helicopter may drop charges to bring it down.'],
    story: 'Near Park City in Utah, a police helicopter with three people from the ski patrols did this one Sunday, after an avalanche had buried a skier the day before. Only then did the search team go in.',
    game: 'You do both jobs in one flight, with the winch already on board.',
    links: [['FOX 13, Utah', 'https://fox13now.com/news/local-news/explosives-deployed-from-the-sky-help-avalanche-rescuers-on-the-ground']],
  },
  {
    id: 'pinnacle', chapter: 'rescue', title: 'The pinnacle landing', short: 'Two wheels on the mountain, the rest in the air', jobs: ['refuge'],
    real: ['Where there is no room to land, a Chinook lowers its rear ramp and rests only the back wheels on the slope. The pilots hold the rest of it in the air while people walk in. The front looks out over nothing, and the rear blades turn close to the snow.'],
    story: 'In July 2018 a Chinook of the Oregon National Guard did this near the top of Mount Hood, 3,400 m up, to bring down a climber and the rescue team. From outside, it seemed pinned to the snow.',
    game: 'The ramp view shows what a crew member at the back would tell the pilots.',
    links: [['The War Zone', 'https://www.twz.com/22167/watch-this-ch-47-chinook-stick-an-awesome-pinnacle-landing-during-mount-hood-rescue']],
  },
  {
    id: 'flood', chapter: 'rescue', title: 'Flood rescue', short: 'From roofs and trees', jobs: ['flood'],
    real: ['In a great flood, people climb onto whatever is left: roofs, trees, the last bit of high ground. Helicopters collect them one place at a time, and there are never enough.'],
    story: 'In 2000, floods covered the south of Mozambique. A South African air force crew lifted a mother and her daughter Rosita out of a tree, about an hour after the baby was born there. The government said it had a third of the aircraft it needed.',
    game: 'You have one village and one hill. The crews there had half a country.',
    links: [['The Irish Times', 'https://www.irishtimes.com/news/mother-and-her-baby-born-in-tree-saved-from-floodwaters-1.251142']],
  },

  // Medical
  {
    id: 'organ', chapter: 'care', title: 'Organ transport', short: 'Four hours for a heart', jobs: ['courier'],
    real: ['A donor heart is kept cold and should be beating again within about 4 hours. Special boxes hold it at 4 to 8 °C, cold but never frozen.'],
    story: 'In one reported case, a heart traveled 1,562 km through freezing winter weather in such a box and stayed near 5 °C. It took 4 hours and 54 minutes in all, longer than the guideline.',
    game: 'Your minutes stand for hours.',
    links: [['Case report, US National Library of Medicine', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC11191656']],
  },
  {
    id: 'hems', chapter: 'care', title: 'Air ambulance', short: 'Three to five times faster than the road', jobs: ['transport'],
    real: ['Helicopters became the usual way to move wounded soldiers in the wars in Korea and Vietnam. Hospitals took up the idea later. In Germany, a doctor and a paramedic fly along, so treatment starts before the hospital.'],
    story: 'Munich got its first permanent rescue helicopter, “Christoph 1”, in 1970. Denver’s Flight for Life followed in 1972, the first of its kind in the United States. Today more than 1,000 helicopters there fly about 400,000 patients a year.',
    game: 'That a rough ride makes the patient worse is our way to make you choose between speed and care.',
    links: [['Airbus, a history', 'https://www.airbus.com/en/newsroom/stories/2020-12-a-history-of-helicopter-emergency-medical-services']],
  },
  {
    id: 'bends', chapter: 'care', title: 'A diver with the bends', short: 'Why low is the safe way', jobs: ['bends'],
    real: ['A diver who comes up too fast gets bubbles in the blood. Higher up, the air presses less, and the bubbles grow. So diving doctors want an aircraft without a pressure cabin to stay low, if it can be done safely: no more than 150 m above the place where the diver was picked up.', 'The cure is a pressure chamber, and sooner is better.'],
    story: 'The advice is from an expert review of 2018, about what to do for a diver before they reach the chamber.',
    storyName: 'Where the rule comes from',
    game: 'Our limit is 20 m, much stricter, so that you fly between the waves and the roofs.',
    links: [['Mitchell and others, 2018', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC6467826']],
  },
  {
    id: 'cold', chapter: 'care', title: 'The cold chain', short: 'Vaccines that must not get warm', jobs: ['medicine'],
    real: ['Most vaccines have to stay between 2 and 8 °C from the factory to the patient. Without a road or electricity, that means cold boxes full of ice packs, carried by plane, motorbike, boat or on foot.'],
    story: 'In the North Fly district of Papua New Guinea there is no proper road network. Everything for the clinics comes by helicopter or small plane, and an order can take three weeks.',
    game: 'Your ice melts in minutes. Real cold boxes last much longer.',
    links: [['UNICEF Papua New Guinea', 'https://www.unicef.org/png/stories/delivering-hope-children-remote-corners-western-province'], ['Doctors Without Borders', 'https://msf.org.uk/article/cold-chain-lifesaving-journey-vaccine']],
  },
  {
    id: 'doctor', chapter: 'care', title: 'The flying doctor', short: 'The clinic comes to you', jobs: ['doctor'],
    real: ['In some places the doctor comes by air, once a month, to a clinic with its own small airstrip. Where not even a small plane can land, a helicopter sets down on the nearest flat ground.'],
    story: 'That is how it works in the mountains of Lesotho. Small planes serve the clinics, and for a few months each year helicopters take the health workers on to the most remote villages.',
    game: 'The sleeping baby who minds the noise is ours.',
    links: [['NPR', 'https://www.npr.org/2026/02/15/g-s1-108326/flying-doctors-lesotho']],
  },
  {
    id: 'relief', chapter: 'care', title: 'Food for cut-off villages', short: 'When the road is under water', jobs: ['relief'],
    real: ['After a flood or a storm, people can be healthy, close by, and still out of reach. Helicopters carry food until the roads are back.'],
    story: 'In March 2003, floods in Mozambique cut off 2,600 people around Javane. The World Food Programme sent one large Mi-8 helicopter, with at least 200 tons of food to bring in, trip by trip.',
    game: 'Three nets, three villages, and the storm is still on.',
    links: [['UN News', 'https://news.un.org/en/node/62302']],
  },

  // People
  {
    id: 'errands', chapter: 'people', title: 'Errands on foot', short: 'What happens beside the helicopter', jobs: ['stranded', 'watch'],
    real: ['Everybody who walks to a helicopter comes from the front, where the pilot can see them, and never goes near the rear. They wait for a sign from the pilot before they step under the rotor, and carry things low and level, never upright or on the shoulder.', 'Pilots brief their passengers before anyone boards: how the belts and the doors work, and which way to walk so that they stay away from the tail rotor.', 'Fire lookouts still live in their towers, sometimes for many days on end. Cameras help today, but the US Forest Service says people in towers still play an essential role.'],
    story: 'In an article by the US Forest Service, one lookout in California was spending her 42nd summer at the same work. Many towers now have a refrigerator, a stove and running water.',
    game: 'The orange sheet, the truck and the people are ours. So are the tired arms, although a 30 kg battery would see to that.',
    links: [['Civil Aviation Safety Authority, Australia', 'https://www.casa.gov.au/sites/default/files/2023-06/helicopter-safety-passenger-flyer.pdf'], ['Robinson Helicopter, carrying passengers', 'https://shop.robinsonheli.com/wp-content/uploads/2017/06/rhc_sn44.pdf'], ['US Forest Service, fire lookouts', 'https://fs.usda.gov/r05/newsroom/stories/standing-watch-ongoing-tradition-fire-lookouts']],
  },
  {
    id: 'tours', chapter: 'people', title: 'Scenic flights', short: 'The view, and the noise below it', jobs: ['scenic', 'canyon', 'peaks'],
    real: ['Sightseeing flights are big business in places like the Grand Canyon. They are also loud for everyone on the ground, so there are rules.'],
    story: 'Since 1988, flights over the Grand Canyon have had to keep to set routes and stay out of four zones without any tours. A law from 2012 says that every tour aircraft there must be of a quiet type by 2027.',
    game: 'You may fly where you like. Your passengers care about a smooth ride instead.',
    links: [['US National Park Service', 'https://www.nps.gov/grca/learn/nature/airoverflights_chrono.htm']],
  },
  {
    id: 'crewchange', chapter: 'people', title: 'Crew change on the rig', short: 'A commute to a small deck at sea', jobs: ['shuttle'],
    real: ['Oil workers go to work by helicopter. Small ones take 3 or 4 people, large ones up to 24. The deck may be only 18 m across, and on a floating rig it moves with the sea.'],
    story: 'Most of these pilots work 14 days and then have 14 days off, and they may make several such flights in a day. The weather decides whether they go.',
    storyName: 'A pilot’s month',
    game: 'Our deck is small, high and windy too, but it holds still.',
    links: [['gCaptain', 'https://gcaptain.com/a-commute-like-no-other-offshore-helicopter-flights']],
  },
  {
    id: 'pilot', chapter: 'people', title: 'The harbor pilot', short: 'Climbing aboard a ship that will not stop', jobs: ['ship'],
    real: ['Big ships take a local pilot on board to bring them in. By helicopter, the ship keeps its speed. The winch operator lowers the pilot about 11 m on a wire. Any longer, and they would swing too much.', 'In heavy seas the ship turns until the wind comes from ahead or behind, which steadies the deck.'],
    story: 'At the mouth of the Columbia River in Oregon they have done this since a trial in 1997. When it was described in 2014, the helicopter did about 70% of 3,500 transfers a year, and could have a pilot on a ship in about 12 minutes.',
    game: 'You fly and work the winch at the same time.',
    links: [['Professional Mariner', 'https://professionalmariner.com/helicopter-or-boat-for-bar-pilots-its-all-about-safe-transfers/']],
  },
  {
    id: 'news', chapter: 'people', title: 'The news helicopter', short: 'Live, from above', jobs: ['news'],
    real: ['A stabilized camera keeps the picture steady while the helicopter circles or hovers, sometimes for hours. The pilot avoids flying right over the story, because the camera is least steady when it looks straight down. They also keep the sun out of the picture.'],
    story: 'John Silva of the station KTLA in Los Angeles built the first one, the Telecopter. It flew on 3 July 1958. He had to get a ton of television equipment down to 167 kg.',
    game: 'Your camera films the middle of your view, so you aim it and fly at the same time.',
    links: [['Smithsonian Air & Space', 'https://www.smithsonianmag.com/air-space-magazine/zoom-shot-57396049/']],
  },
  {
    id: 'chase', chapter: 'people', title: 'Police pursuit', short: 'So the cars below can slow down', jobs: ['chase'],
    real: ['A helicopter that can see the car makes the chase on the ground unnecessary. It tells the officers where the driver is going. They can switch off their sirens, slow down, and be there when the car stops.'],
    story: 'That was the advice of a study for the US National Institute of Justice: once the helicopter has the car, the police cars should go back to the speed limit. The study also found that cost keeps many forces from having one.',
    storyName: 'What a study found',
    game: 'Keeping the light on the car is your part of the same idea.',
    links: [['US Office of Justice Programs', 'https://www.ojp.gov/ncjrs/virtual-library/abstracts/helicopters-and-their-use-police-pursuit-final-report-national']],
  },

  // Snow and wild
  {
    id: 'heliski', chapter: 'nature', title: 'Heli-skiing', short: 'Out of the door, onto the slope', jobs: ['heliski'],
    real: ['The hard part is seeing. In flat light, snow has no shape, and the pilot needs something dark on it to judge height. Deep snow is a trap of its own: the skids sink in, and the blades come close to the ground.', 'On ground too steep to land, a pilot can touch it with just the front of the skids while people step out. Fire crews train for that as “toe-in”.'],
    story: 'Hans Gmoser’s first helicopter ski trip was on 5 April 1965 in the Bugaboos, in Canada. Once he jumped out into flat light himself, so that his pilot, Jim Davies, had something to look at.',
    game: 'The whiteout and the toe-in are both here. The skiers wait politely until you hold still.',
    links: [['CMH Heli-Skiing', 'https://stories.cmhheli.com/heli-skiing/flying-lessons/'], ['US Bureau of Land Management, toe-in', 'https://www.nifc.gov/sites/default/files/blm/aviation/BLMhelicopters/STEP-Briefing.pdf']],
  },
  {
    id: 'avalanche', chapter: 'nature', title: 'Avalanche control', short: 'Setting it off before it sets itself off', jobs: ['blast'],
    real: ['Road crews and ski areas bring avalanches down on purpose, while nobody is below. From a helicopter, a blaster lights a slow fuse and throws the charge out of the door. The helicopter then leaves and watches from a distance.'],
    story: 'In Savoie, in the French Alps, three people fly: the pilot, the blaster and an assistant. The charges come in 2 kg packs with two fuses each. When the helicopter moves away, there are still two and a half minutes left.',
    game: 'You get 9 seconds. Please do not try that at work.',
    links: [['Airbus, Savoie Hélicoptères', 'https://www.airbus.com/en/newsroom/stories/2026-02-savoie-helicopteres-and-the-airbus-h125-precision-in-avalanche-control'], ['Stateline, avalanche roads', 'https://stateline.org/2023/01/20/with-howitzers-and-helicopters-states-trigger-road-clearing-avalanches/']],
  },
  {
    id: 'herding', chapter: 'nature', title: 'Herding reindeer', short: 'A very loud sheepdog', jobs: ['herd'],
    real: ['In the north of Norway, reindeer roam free over land with few roads. In autumn they are gathered to mark the calves’ ears. A helicopter looks for them from about 300 m up, then comes down and drives them home, low and very slowly.'],
    story: 'Sámi herders call in the company Helitrans for this. Its pilots come from the region and need more than 800 flight hours. One tells of meeting 10,000 animals at once.',
    game: 'Pushing from behind without causing panic is the real skill.',
    links: [['Airbus', 'https://www.airbus.com/en/newsroom/stories/2019-02-the-reindeer-shepherd']],
  },
  {
    id: 'thinIce', chapter: 'nature', title: 'Thin ice', short: 'Resting on it, but not trusting it', jobs: ['ice'],
    real: ['From the air, nobody can tell how thick ice is. A pilot can rest the skids lightly on it and let the rotor carry the weight. The danger comes when the full weight goes down. Ice that holds a landing may not hold a parked helicopter.', 'Thickness can also be measured in flight, with an instrument that hangs about 15 m below the helicopter.'],
    story: 'In 1996 in northern Canada, a pilot hovered with the skids light on a frozen bay while two people got out and checked it. Then he shut down, and the ice broke. It was 7 or 8 cm thick. One person died. The report warns that a parked helicopter needs twice the margin.',
    game: 'This is why holding part of the weight with the rotor is the whole job.',
    links: [['Transportation Safety Board of Canada', 'https://bst-tsb.gc.ca/eng/rapports-reports/aviation/1996/a96w0204/a96w0204.html'], ['The Antarctic Sun, measuring ice', 'https://antarcticsun.usap.gov/features/2952']],
  },
  {
    id: 'lidar', chapter: 'nature', title: 'Finding lost cities', short: 'A laser that sees through leaves', jobs: ['scan'],
    real: ['A laser under the aircraft sends out millions of pulses. Most hit leaves, but some find a gap and reach the ground. A computer then takes the trees away, and old walls, roads and canals appear. The aircraft has to keep to a planned path, height and speed.'],
    story: 'Helicopters with lasers mapped the jungle around Angkor in Cambodia in 2012 and 2015, with more than 16 pulses on every square meter. They showed whole cities 900 to 1,400 years old. A similar survey in Guatemala found more than 60,000 Maya buildings and roads that nobody had known about.',
    game: 'Straight lines at an even height and speed: that part is exactly the job.',
    links: [['European Commission, Cambodia', 'https://cordis.europa.eu/article/id/119560-laserequipped-helicopters-uncover-ancient-cambodian-cities'], ['National Geographic, Guatemala', 'https://www.nationalgeographic.com/history/article/maya-laser-lidar-guatemala-pacunam']],
  },
  {
    id: 'animals', chapter: 'nature', title: 'Moving wild animals', short: 'Asleep, and under a helicopter', jobs: ['tapir'],
    real: ['Black rhinos are flown to new homes to keep them safe from poachers and their families healthy. Where there is no road, they hang below a helicopter by their feet, upside down and asleep. The drugs are the greatest risk, because they slow the breathing. So the flight is short.'],
    story: 'Scientists from Cornell University thought that hanging upside down must be bad for them. In Namibia they tested 12 rhinos on a crane, and it was slightly better than lying on their side.',
    game: 'Our animal is a tapir in a net, and the danger is that it wakes up.',
    links: [['Cornell University', 'https://www.vet.cornell.edu/about-us/news/hang-tight-rhino-airlifting-endangered-creatures-safer-expected']],
  },

  // Flying
  {
    id: 'instructor', chapter: 'skill', title: 'Teaching someone to fly', short: 'Two sets of controls, one beginner', jobs: ['student', 'circuit'],
    real: ['A big advantage of the job is that a pilot can start with only about 200 hours in the air, after an instructor’s course.', 'Beginners get one control at a time, while the instructor works the others. They move the controls too much, notice a wrong attitude too late, and then correct it with too much.', 'Both pilots have to know who is flying. They agree on the words before the start, say them out loud, and then really let go.'],
    story: 'Philip Greenspun, who teaches hovering, takes the controls back as soon as the helicopter is more than 5 degrees off, puts it right, and hands them over again. That way his students spend more time in a good hover.',
    game: 'You take over by moving a control, without a word. While you teach one control, a steady hold works the others. A mistake that you miss is caught in time.',
    links: [['Philip Greenspun, teaching hovering', 'https://www.philip.greenspun.com/flying/teaching-hovering'], ['Pilot Institute, helicopter pilot jobs', 'https://pilotinstitute.com/helicopter-pilot-jobs/'], ['AOPA, who has the controls', 'https://aopa.org/news-and-media/all-news/2017/june/19/training-tip']],
  },
  {
    id: 'vrs', chapter: 'skill', title: 'Vortex ring state', short: 'Sinking in your own downwash', jobs: ['ring'],
    real: ['Three things together cause it: flying slower than about 10 to 15 knots, using power, and sinking faster than about 1.5 m/s. The helicopter falls into the air it has just pushed down, and more power does not help.', 'The old way out is to push the nose forward and fly out of it. The newer way is to slide out sideways with full power, which loses only 6 to 12 m.'],
    story: 'The sideways escape is named after the Swiss pilot Claude Vuichard. The American flying handbook took it up in October 2019.',
    game: 'The game is kinder. You can sink about four times as fast before it starts.',
    links: [['AOPA Pilot', 'https://www.aopa.org/news-and-media/all-news/2020/february/pilot/technique-escape-plan'], ['FAA Helicopter Flying Handbook', 'https://www.faa.gov/sites/faa.gov/files/regulations_policies/handbooks_manuals/aviation/helicopter_flying_handbook/hfh_ch11.pdf']],
  },
  {
    id: 'autorotation', chapter: 'skill', title: 'Landing without an engine', short: 'The rotor as a windmill', jobs: ['glide'],
    real: ['When the engine stops, the pilot lowers the collective at once. The air that now streams up through the rotor keeps it turning. Near the ground they raise the nose to slow down, and at the very end use the energy left in the blades to soften the landing.', 'There is only one try. Pull too early, and the energy is gone before you are down.'],
    story: 'It has a name, autorotation, and every helicopter is built for it: a clutch lets the rotor run on by itself as soon as the engine is slower than the blades.',
    storyName: 'How it is possible',
    game: 'The order of things is the same: lever down, glide, nose up, cushion.',
    links: [['FAA Helicopter Flying Handbook', 'https://www.faa.gov/sites/faa.gov/files/regulations_policies/handbooks_manuals/aviation/helicopter_flying_handbook/hfh_ch11.pdf']],
  },
];

export const entry = id => CODEX.find(e => e.id === id);
/** The entry that a mission belongs to. */
export const entryOf = job => CODEX.find(e => e.jobs.includes(job));
export const inChapter = c => CODEX.filter(e => e.chapter === c);
