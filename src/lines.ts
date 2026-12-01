// Fixed, readable metro lines. Each line is an ordered list of station names;
// trains run back and forth along it. Several stations sit on more than one line
// (interchanges), e.g. Grand Market and Misty Hollow (Red/Purple), Deepvale
// (Blue/Purple), Lantern Row and Twin Pines (Green/Purple).

import { stationId } from './stations.js';

export interface Line {
  id: string;
  name: string;
  color: string;
  speed: number;        // world px per second
  stationIds: string[]; // ordered route
}

function line(id: string, name: string, color: string, speed: number, names: string[]): Line {
  return { id, name, color, speed, stationIds: names.map(stationId) };
}

export const LINES: Line[] = [
  line('red', 'Red Line', '#e0564e', 100, [
    'Center Town', 'Easton Gate', 'Riverbend', 'Ironhill', 'Greystone',
    'Misty Hollow', 'Grand Market', 'Silver Ridge', 'Elmstead', 'Sunset Harbor',
  ]),
  line('blue', 'Blue Line', '#4c8ff0', 60, [
    'Pinewatch', 'Redmoor', 'Bramble Bay', 'Crystal Bridge', 'New Ember',
    'Hollowfield', 'Windmere', 'Northpoint', 'Deepvale', 'Moonlight Crossing',
  ]),
  line('green', 'Green Line', '#4cc26a', 40, [
    'Endstone Terminal', 'Twin Pines', 'Lantern Row', 'Stormfield', 'Blue Haven',
    'Goldenreach', 'Nightshade Junction', 'Driftwood Docks',
  ]),
  line('purple', 'Purple Line', '#a877e0', 70, [
    'Grand Market', 'Misty Hollow', 'Deepvale', 'Kingsway', 'Oakspire',
    'Lantern Row', 'Twin Pines',
  ]),
];

export const WAIT_SECONDS = 2;   // dwell time at each station
export const SIM_MINUTES_PER_SECOND = 1; // clock: 1 real second = 1 sim minute
