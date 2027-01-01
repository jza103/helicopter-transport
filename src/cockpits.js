// What makes each cockpit its own: paint, seats, window frames, the shape of the panel and its gauges. Read by cabinview.js, for
// every first-person view, and by cockpitview.js, for the panel in VR. Where controls, buttons and gauges are is the same
// everywhere, so that a hand finds them without looking.

/**
 * The cabin: `walls`, `floor`, `roof`, `cloth` of the seats, `frame` with its `bar` thickness in meters, and `nose`, how the
 * windows are built. The panel: `panel` and `hood` paint, `edge` for its trim, `print` for names on it, `shape` and `corner`
 * of the plate, `face` of the gauges with `ring`, `square` for screens instead of dials, and `digits` for the lit numbers.
 */
export const COCKPITS = {
  // A little sports machine: cream paint, tan leather and a glass bubble right over the head.
  small: {
    nose: 'bubble', bar: 0.02, frame: 0xd8c7a3, walls: 0xe3d3b2, floor: 0x7a5c40, roof: 0xe3d3b2, cloth: 0xa8683a,
    panel: 0xffe6ae, hood: 0x6b4428, edge: 0xe0a526, post: 0xc9b88f, shape: 'round', corner: 0.055, print: '#3a2a1e', faint: '#8a7857',
    face: '#241c17', ring: '#e0a526', square: false, digits: 0xffb347, screen: '#1d1713',
  },
  // A workhorse: khaki walls, canvas seats, red frames, and a padded roll along the top of the panel.
  medium: {
    nose: 'plain', bar: 0.034, frame: 0x8f2f22, walls: 0x8b8467, floor: 0x4a4a42, roof: 0x77715a, cloth: 0x5d6a3f,
    panel: 0x23272a, hood: 0xa6382a, edge: 0xd9412b, post: 0x3b3f3a, shape: 'plain', corner: 0.012, print: '#fff6e6', faint: '#7b878d',
    face: '#10161a', ring: '#aeb8bc', square: false, digits: 0xff6a4d, screen: '#10161a',
  },
  // Heavy machinery: teal steel with bolts, thick frames, orange seats and switches over the head.
  heavy: {
    nose: 'heavy', bar: 0.046, frame: 0x2c5f6b, walls: 0x6f8f94, floor: 0x3a4447, roof: 0x4e7278, cloth: 0xc2662a,
    panel: 0x4f7f88, hood: 0x1f4650, edge: 0xe8782a, post: 0x2c5f6b, shape: 'cut', corner: 0.045, print: '#f4fbfb', faint: '#9fbcc1',
    face: '#0c1f24', ring: '#e9f0f2', square: false, digits: 0x8ff0c0, screen: '#0c1f24',
  },
  // A modern giant: dark blue, pale walls, screens instead of dials, and a panel as wide as the cabin.
  tandem: {
    nose: 'wide', bar: 0.038, frame: 0x262e4c, walls: 0xb4bccb, floor: 0x343a50, roof: 0x8e98b0, cloth: 0x3f4b7c,
    panel: 0x1c2340, hood: 0x141931, edge: 0x5a6ea3, post: 0x262e4c, shape: 'plain', corner: 0.02, print: '#dfe8ff', faint: '#6c789d',
    face: '#060a18', ring: '#5aa9ff', square: true, digits: 0x7fe3ff, screen: '#060a18',
  },
};
