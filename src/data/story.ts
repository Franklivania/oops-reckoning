/**
 * The scroll, measured in screens. `length` is how many viewport heights a
 * section takes; the GL timeline reads the same numbers, so change them here only.
 */
export const sections = [
  { id: 'morning', length: 2 },
  { id: 'tremor', length: 2 },
  { id: 'water', length: 2.2 },
  { id: 'nine', length: 1.4 },
  { id: 'ink', length: 4.2 },
  { id: 'books', length: 4 },
  { id: 'question', length: 2.4 },
] as const;

export type SectionId = (typeof sections)[number]['id'];

export const starts = sections.reduce(
  (acc, s) => {
    acc.map[s.id] = acc.at;
    acc.at += s.length;
    return acc;
  },
  { at: 0, map: {} as Record<SectionId, number> },
);

export const totalScreens = starts.at;

/** A line of copy and the part of its section, in screens, when it is on screen. */
export interface Beat {
  section: SectionId;
  from: number;
  to: number;
  text: string;
  kind?: 'line' | 'quote' | 'clock';
  place: 'low' | 'middle' | 'high' | 'left' | 'right';
  tone: 'ink' | 'paper';
}

export const beats: Beat[] = [
  { section: 'morning', from: 0.5, to: 1.1, text: 'It was just like any other day.', place: 'low', tone: 'ink' },
  { section: 'morning', from: 1.2, to: 1.95, text: 'It was peaceful.', place: 'high', tone: 'ink' },
  { section: 'tremor', from: 0.1, to: 0.85, text: 'Then the water moved.', place: 'high', tone: 'ink' },
  { section: 'tremor', from: 1.05, to: 1.8, text: '“What is that?”', kind: 'quote', place: 'high', tone: 'ink' },
  { section: 'water', from: 0.0, to: 0.75, text: 'The sky was empty.', place: 'high', tone: 'paper' },
  { section: 'water', from: 1.2, to: 2.1, text: 'The water wasn’t.', place: 'low', tone: 'paper' },
  { section: 'nine', from: 0.2, to: 0.85, text: '9:00', kind: 'clock', place: 'middle', tone: 'paper' },
  { section: 'ink', from: 0.45, to: 1.35, text: 'Our soldiers went out to meet it.', place: 'left', tone: 'paper' },
  { section: 'ink', from: 1.75, to: 2.55, text: '“Threat level: barbaric.”', kind: 'quote', place: 'right', tone: 'paper' },
  { section: 'ink', from: 2.95, to: 3.75, text: 'The last line of defense.', place: 'low', tone: 'paper' },
  { section: 'question', from: 0.7, to: 1.65, text: 'Is it all going well?', place: 'low', tone: 'ink' },
];

/** Story time shown in the corner. `at` is in screens from the top. */
export const clock = [
  { at: 0, time: '8:51' },
  { at: 1, time: '8:54' },
  { at: 2, time: '8:57' },
  { at: 3.4, time: '8:58' },
  { at: 5, time: '8:59' },
  { at: 6.4, time: '9:00' },
  { at: 7.4, time: '9:00:02' },
  { at: 8, time: '9:30' },
  { at: 9, time: '9:35' },
  { at: 10, time: '11:00' },
  { at: 11, time: '11:45' },
];

export interface Volume {
  id: 'one' | 'two';
  number: string;
  title: string;
  body: string;
  from: number;
  to: number;
}

export const volumes: Volume[] = [
  {
    id: 'one',
    number: 'Volume One',
    title: 'The day of encounter',
    body: 'A drive through downtown, a shape in the mirror, and the last of the color.',
    from: 0.55,
    to: 1.65,
  },
  {
    id: 'two',
    number: 'Volume Two',
    title: 'Day of invasion',
    body: 'It opens at 9:00, in black ink. Streets are rubble, reports are unclear, and the sergeant is still out there.',
    from: 1.85,
    to: 2.95,
  },
];

export const links = {
  x: 'https://x.com/opsreckoning',
  vania: 'https://vaniacorp.com',
};
