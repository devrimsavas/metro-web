// The 30 stations, with coordinates carried over 1:1 from the original C# map
// (StaticStations.cs). Positions are in "world" units; the view scales them to fit.

export interface Station {
  id: string;
  name: string;
  x: number;
  y: number;
}

function s(name: string, x: number, y: number): Station {
  return { id: name.toLowerCase().replace(/\s+/g, '-'), name, x, y };
}

export const STATIONS: Station[] = [
  s('Center Town', 10, 180),
  s('Easton Gate', 400, 200),
  s('Riverbend', 700, 220),
  s('Ironhill', 1000, 240),
  s('Greystone', 1300, 260),
  s('Misty Hollow', 1600, 280),
  s('Grand Market', 1900, 160),
  s('Silver Ridge', 2200, 320),
  s('Elmstead', 2300, 400),
  s('Sunset Harbor', 2100, 480),
  s('Deepvale', 1800, 560),
  s('Northpoint', 1500, 600),
  s('Windmere', 1200, 620),
  s('Hollowfield', 900, 640),
  s('Crystal Bridge', 600, 760),
  s('Redmoor', 300, 780),
  s('Pinewatch', 200, 860),
  s('Bramble Bay', 500, 920),
  s('New Ember', 800, 840),
  s('Moonlight Crossing', 2000, 990),
  s('Oakspire', 1400, 800),
  s('Kingsway', 1700, 820),
  s('Goldenreach', 2000, 860),
  s('Driftwood Docks', 2300, 880),
  s('Nightshade Junction', 2200, 960),
  s('Blue Haven', 1900, 1000),
  s('Stormfield', 1600, 1040),
  s('Lantern Row', 1300, 1080),
  s('Twin Pines', 1000, 1120),
  s('Endstone Terminal', 700, 1150),
];

export const STATION_BY_ID = new Map(STATIONS.map((st) => [st.id, st]));

export function stationId(name: string): string {
  return name.toLowerCase().replace(/\s+/g, '-');
}
