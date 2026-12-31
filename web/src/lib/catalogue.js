/**
 * What the shop knows about its products without asking the server: words, specifications and
 * pictures. Prices and stock belong to the Stock service. The prices here are only shown for the
 * moment until its answer arrives, so the shop is never empty while a sleeping server starts.
 */
export const CATEGORIES = [
  { name: 'Computer', text: 'Keyboards, screens and more', picture: 'keyboard' },
  { name: 'Audio', text: 'Headphones and speakers', picture: 'headphones' },
  { name: 'Furniture', text: 'Chairs and desks', picture: 'chair' },
  { name: 'Desk extras', text: 'Light, plants and mugs', picture: 'lamp' },
];

export const CATALOGUE = [
  {
    id: 'monitor', name: '27-inch monitor', category: 'Computer', price: 18999,
    description: 'Sharp 1440p panel with thin edges. One USB-C cable carries the picture and charges your laptop.',
    words: 'screen display lcd usb-c 1440p pc',
    points: ['One cable for picture, data and 65 W charging', 'Thin edges on all sides, so two fit side by side', 'Height and tilt move with one hand'],
    specs: { Screen: '27 inches, IPS', Resolution: '2560 × 1440', 'Refresh rate': '75 Hz', Ports: 'USB-C, HDMI, DisplayPort', Stand: 'Aluminium, height and tilt', Weight: '5.8 kg', Warranty: '3 years' },
    box: ['Monitor', 'Stand', 'USB-C cable', 'Power cable'],
    pairs: ['keyboard', 'webcam', 'speakers', 'laptop-stand'],
  },
  {
    id: 'headphones', name: 'Noise-cancelling headphones', category: 'Audio', price: 12999,
    description: 'Soft over-ear cushions and strong noise cancelling, for focused work in a loud place.',
    words: 'headset earphones music call bluetooth quiet',
    points: ['Noise cancelling with one button', '30 hours on one charge', 'Two microphones for clear calls'],
    specs: { Fit: 'Over the ear', Connection: 'Bluetooth 5.3 or 3.5 mm cable', Battery: 'Up to 30 hours', Charging: 'USB-C, 2 hours', Weight: '262 g', Warranty: '2 years' },
    box: ['Headphones', 'Soft pouch', 'USB-C cable', '3.5 mm cable'],
    pairs: ['speakers', 'webcam', 'mug', 'keyboard'],
  },
  {
    id: 'lamp', name: 'LED desk lamp', category: 'Desk extras', price: 2799,
    description: 'Warm to cool light with a dimmer, on an arm that stays where you put it.',
    words: 'light lighting bulb night reading',
    points: ['Warm light for the evening, cool light for the day', 'The arm holds its position without screws', 'A heavy base that does not tip'],
    specs: { Light: 'LED, 9 W, up to 700 lm', Colour: '2700 to 5000 K', Dimmer: 'Touch, without steps', Reach: '55 cm', Base: '19 cm, weighted steel', Warranty: '2 years' },
    box: ['Lamp', 'Power adapter'],
    pairs: ['desk', 'plant', 'mug', 'laptop-stand'],
  },
  {
    id: 'keyboard', name: 'Mechanical keyboard', category: 'Computer', price: 6499,
    description: 'Compact 75% layout with tactile switches and a solid metal plate. Works over USB-C or Bluetooth.',
    words: 'keys typing switches bluetooth pc',
    points: ['Tactile switches with a soft sound', 'Switch between three devices with one key', 'Metal plate, so nothing bends'],
    specs: { Layout: '75%, 84 keys', Switches: 'Tactile, can be swapped', Connection: 'USB-C or Bluetooth 5.1', Battery: 'Up to 6 weeks', Weight: '820 g', Warranty: '2 years' },
    box: ['Keyboard', 'USB-C cable', 'Key puller', '4 spare switches'],
    pairs: ['mouse', 'monitor', 'laptop-stand', 'mug'],
  },
  {
    id: 'chair', name: 'Ergonomic chair', category: 'Furniture', price: 15999,
    description: 'Breathable mesh back with adjustable lumbar support, arms and seat height.',
    words: 'seat office sitting back mesh',
    points: ['Mesh back that stays cool', 'Lumbar support moves up and down', 'Rolls quietly on hard floors and carpet'],
    specs: { Back: 'Mesh with lumbar support', Seat: 'Foam, 50 cm wide', 'Seat height': '44 to 54 cm', Base: 'Aluminium, five wheels', 'Holds up to': '130 kg', Weight: '14 kg', Warranty: '5 years' },
    box: ['Chair in 5 parts', 'Tools', 'Assembly guide, about 20 minutes'],
    pairs: ['desk', 'lamp', 'monitor', 'headphones'],
  },
  {
    id: 'desk', name: 'Standing desk', category: 'Furniture', price: 27999,
    description: 'Moves from sitting to standing at the press of a button and remembers two heights.',
    words: 'table standing workstation height wood',
    points: ['From sitting to standing in 15 seconds', 'Remembers two heights', 'Stops when it touches something'],
    specs: { Top: 'Oak, 140 × 70 cm', Height: '72 to 118 cm', Motor: 'Two motors, below 50 dB', 'Holds up to': '100 kg', Weight: '34 kg', Warranty: '5 years' },
    box: ['Table top', 'Frame with motors', 'Tools', 'Assembly guide, about 40 minutes'],
    pairs: ['chair', 'monitor', 'lamp', 'plant'],
  },
  {
    id: 'speakers', name: 'Desktop speakers', category: 'Audio', price: 5499,
    description: 'A small pair with full sound. Connect by cable or Bluetooth, with the volume knob on the front.',
    words: 'sound music bluetooth stereo audio',
    points: ['Wooden cases for a warm sound', 'Volume knob where you can reach it', 'Play from two devices in turn'],
    specs: { Power: '2 × 20 W', Drivers: '3.5 inch and 0.75 inch', Connection: 'Bluetooth 5.0, 3.5 mm, optical', Size: '14 × 18 × 23 cm each', Weight: '4.1 kg for the pair', Warranty: '2 years' },
    box: ['Two speakers', 'Speaker cable', '3.5 mm cable', 'Power cable'],
    pairs: ['monitor', 'headphones', 'desk', 'keyboard'],
  },
  {
    id: 'mouse', name: 'Wireless mouse', category: 'Computer', price: 1899,
    description: 'Quiet clicks and a shape that suits both hands. One charge lasts for weeks.',
    words: 'mice pointer click bluetooth pc',
    points: ['Quiet buttons for shared rooms', 'Works on glass and wood', 'Charges with the cable of your phone'],
    specs: { Sensor: '800 to 4000 dpi', Buttons: '5', Connection: 'Bluetooth or USB receiver', Battery: 'Up to 8 weeks, USB-C', Weight: '78 g', Warranty: '2 years' },
    box: ['Mouse', 'USB receiver', 'USB-C cable'],
    pairs: ['keyboard', 'laptop-stand', 'monitor', 'webcam'],
  },
  {
    id: 'laptop-stand', name: 'Aluminium laptop stand', category: 'Desk extras', price: 1999,
    description: 'Lifts the screen to eye level and lets air flow under the laptop. Folds flat.',
    words: 'notebook macbook riser holder',
    points: ['Brings the screen to eye level', 'Rubber pads protect the laptop', 'Folds flat for a bag'],
    specs: { Material: 'Aluminium', Fits: 'Laptops from 11 to 16 inches', Height: '9 to 26 cm', 'Holds up to': '8 kg', Weight: '1.1 kg', Warranty: '2 years' },
    box: ['Laptop stand'],
    pairs: ['keyboard', 'mouse', 'webcam', 'lamp'],
  },
  {
    id: 'webcam', name: 'Full HD webcam', category: 'Computer', price: 4299,
    description: 'Clear 1080p video in a dim room, two microphones and a cover for the lens.',
    words: 'camera video call meeting zoom',
    points: ['Clear picture in a dim room', 'A cover for the lens when you are done', 'Clips to a screen or stands on the desk'],
    specs: { Video: '1080p at 60 frames per second', View: '78 degrees', Microphones: '2', Connection: 'USB-C, 1.8 m cable', Weight: '148 g', Warranty: '2 years' },
    box: ['Webcam with stand', 'Lens cover', 'USB adapter'],
    pairs: ['headphones', 'monitor', 'lamp', 'laptop-stand'],
  },
  {
    id: 'plant', name: 'Desk plant', category: 'Desk extras', price: 799,
    description: 'An easy snake plant in a clay pot. Needs little light and water every two weeks.',
    words: 'green flower pot snake nature',
    points: ['Fine in a room with little light', 'Water it every two weeks', 'The clay pot is included'],
    specs: { Plant: 'Snake plant (Sansevieria)', Height: 'About 40 cm with pot', Pot: 'Clay, 14 cm', Light: 'Low to bright, no direct sun', Water: 'Every two weeks' },
    box: ['Plant in its pot', 'Care card'],
    pairs: ['mug', 'lamp', 'desk', 'speakers'],
  },
  {
    id: 'mug', name: 'Ceramic mug', category: 'Desk extras', price: 499,
    description: 'Holds 350 ml, keeps its heat and survives the dishwasher.',
    words: 'cup coffee tea drink',
    points: ['Thick walls keep the drink warm', 'A handle with space for four fingers', 'Safe for dishwasher and microwave'],
    specs: { Material: 'Glazed stoneware', Holds: '350 ml', Size: '9 × 9.5 cm', Weight: '340 g', Care: 'Dishwasher and microwave' },
    box: ['One mug'],
    pairs: ['plant', 'lamp', 'headphones', 'keyboard'],
  },
];

const byId = new Map(CATALOGUE.map((product) => [product.id, product]));
const position = new Map(CATALOGUE.map((product, index) => [product.id, index]));

/** Words and pictures of a product. A product that an admin added has none, and the pages allow that. */
export const detailsOf = (id) => byId.get(id);
export const featuredFirst = (a, b) => (position.get(a.id) ?? 99) - (position.get(b.id) ?? 99);

/** A ready-made choice for the front page. The price is always the sum of the live prices. */
export const SETUP = ['laptop-stand', 'keyboard', 'mouse', 'lamp'];
