export type Point = { x: number; y: number };

export type DrawingMode = 'pan' | 'calibrate' | 'line' | 'polygon' | 'curve';

export type Calibration = {
  pixelLength: number;
  realLength: number;
  unit: string;
};

export type Settings = {
  zoomSpeed: number;
  moveSpeed: number;
  lineWidth: number;
  fillOpacity: number;
  showNames: boolean;
  nameFontSize: number;
  nameColor: string;
};

export type MeasurementShape = {
  id: string;
  name: string;
  type: 'line' | 'polygon' | 'shape-with-curves';
  points: Point[];
  controlPoints?: Point[];
  isClosed: boolean;
  color: string;
};

export type ProjectData = {
  version: number;
  imageData: string | null;
  calibration: Calibration | null;
  shapes: MeasurementShape[];
  settings: Settings;
};