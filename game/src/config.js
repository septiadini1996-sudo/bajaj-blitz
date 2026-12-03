// ENGINE No. 9 — fire-truck street racing. Every tuning number, colour and piece of
// text the game shows lives here, so the dossier numbers always match the code.
export const VIEW = { width: 1280, height: 800 };
export const STEP = 1 / 60;
export const LAPS = 3;
export const RACER_COUNT = 6;
// Championship points for 1st..6th, shown in the menu and the results table.
export const POINTS = [25, 18, 15, 12, 10, 8, 6, 5, 4, 3, 2, 1, 0, 0, 0, 0, 0, 0];
export const MEDALS = ['GOLD', 'SILVER', 'BRONZE'];
export const FONT = '"Arial Black", "Segoe UI", system-ui, sans-serif';
export const FONT_BODY = '"Segoe UI", system-ui, sans-serif';

export const PALETTE = {
  cream: '#FFF3D6',
  ink: '#1B130C',
  orange: '#FF7A1A',
  orangeDeep: '#E85D04',
  teal: '#2EC4B6',
  tealDark: '#0E7C74',
  sky: '#F7C873',
  panel: 'rgba(20, 12, 6, 0.82)',
  panelEdge: '#FF7A1A',
  asphalt: '#3A3A42',
  asphaltAlt: '#34343C',
  grass: '#5E8C4A',
  grassAlt: '#547F43',
  sand: '#C9A86A',
  sea: '#2E6E8E',
  rumble: '#F2EFE6',
  line: '#FFE9A8',
  warn: '#FF3B30',
  gold: '#FFC93C',
};

// Pseudo-3D road constants (world units; one segment is 20 metres of road).
export const SEG_LEN = 200;
export const SEG_METRES = 20;
export const ROAD_HALF = 2200;
export const CAM_HEIGHT = 720;
export const CAM_DEPTH = 0.84;
export const DRAW_DISTANCE = 150;
export const CENTRIFUGAL = 0.31;
export const OFFROAD_LIMIT = 1.15;

export const BEST_KEY = 'engine-no9.best';
export const CHAMP_KEY = 'engine-no9.champ';
