import { useState, useCallback, useEffect, useRef } from 'react';
import Sidebar from './components/Sidebar';
import CanvasBoard from './components/CanvasBoard';
import type { DrawingMode, Calibration, Point, MeasurementShape, Settings, ProjectData } from './types';

const DEFAULT_SETTINGS: Settings = {
  zoomSpeed: 1.1,
  moveSpeed: 10,
  lineWidth: 2,
  fillOpacity: 0.2,
  showNames: true,
  nameFontSize: 14,
  nameColor: '#ffffff',
};

const ROOM_COLORS = [
  '#4ade80', '#60a5fa', '#f472b6', '#fbbf24', '#fb923c',
  '#a78bfa', '#34d399', '#f87171', '#2dd4bf', '#e879f9',
];

let nextId = 1;

export default function App() {
  const [mode, setMode] = useState<DrawingMode>('pan');
  const [calibration, setCalibration] = useState<Calibration | null>(null);
  const [pendingCalLine, setPendingCalLine] = useState<{ pixelLength: number; points: [Point, Point] } | null>(null);
  const [shapes, setShapes] = useState<MeasurementShape[]>([]);
  const [selectedShapeId, setSelectedShapeId] = useState<string | null>(null);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [imageDataUrl, setImageDataUrl] = useState<string | null>(null);
  const loadInputRef = useRef<HTMLInputElement>(null);

  const handleCalibrationLine = (pixelLength: number, points: [Point, Point]) => {
    setPendingCalLine({ pixelLength, points });
  };

  const handleSetCalibration = (realLength: number, unit: string) => {
    if (!pendingCalLine) return;
    setCalibration({ pixelLength: pendingCalLine.pixelLength, realLength, unit });
    setPendingCalLine(null);
    setMode('pan');
  };

  const handleClearCalibration = () => {
    setCalibration(null);
    setPendingCalLine(null);
  };

  const handleAddShape = useCallback((shape: Omit<MeasurementShape, 'id' | 'name' | 'color'>) => {
    const id = `shape-${nextId++}`;
    setShapes((prev) => [
      ...prev,
      { ...shape, id, name: `Room ${prev.length + 1}`, color: ROOM_COLORS[prev.length % ROOM_COLORS.length] },
    ]);
    setSelectedShapeId(id);
  }, []);

  const handleDeleteShape = useCallback((id: string) => {
    setShapes((prev) => prev.filter((s) => s.id !== id));
    setSelectedShapeId((prev) => (prev === id ? null : prev));
  }, []);

  const handleRenameShape = useCallback((id: string, name: string) => {
    setShapes((prev) => prev.map((s) => (s.id === id ? { ...s, name } : s)));
  }, []);

  const handleSetShapeColor = useCallback((id: string, color: string) => {
    setShapes((prev) => prev.map((s) => (s.id === id ? { ...s, color } : s)));
  }, []);

  useEffect(() => {
    if (mode !== 'pan') {
      setSelectedShapeId(null);
    }
  }, [mode]);

  const handleSave = useCallback(() => {
    const data: ProjectData = {
      version: 1,
      imageData: imageDataUrl,
      calibration,
      shapes,
      settings,
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'floorplan-measurement.json';
    a.click();
    URL.revokeObjectURL(url);
  }, [imageDataUrl, calibration, shapes, settings]);

  const handleLoad = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const data: ProjectData = JSON.parse(ev.target?.result as string);
        if (data.imageData) setImageDataUrl(data.imageData);
        if (data.calibration) setCalibration(data.calibration);
        if (data.shapes) {
          setShapes(data.shapes);
          const maxId = data.shapes.reduce((max, s) => {
            const num = parseInt(s.id.replace('shape-', ''), 10);
            return isNaN(num) ? max : Math.max(max, num);
          }, 0);
          nextId = maxId + 1;
        }
        if (data.settings) setSettings(data.settings);
      } catch {
        alert('Invalid file format');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  }, []);

  return (
    <div className="w-screen h-screen flex bg-gray-900 overflow-hidden">
      <Sidebar
        mode={mode}
        onModeChange={setMode}
        calibration={calibration}
        pendingCalLine={pendingCalLine}
        onSetCalibration={handleSetCalibration}
        onClearCalibration={handleClearCalibration}
        shapes={shapes}
        selectedShapeId={selectedShapeId}
        onSelectShape={setSelectedShapeId}
        onDeleteShape={handleDeleteShape}
        onRenameShape={handleRenameShape}
        onSetShapeColor={handleSetShapeColor}
        settings={settings}
        onSettingsChange={setSettings}
        onSave={handleSave}
        onLoad={handleLoad}
      />
      <CanvasBoard
        mode={mode}
        calibration={calibration}
        pendingCalLine={pendingCalLine}
        onCalibrationLine={handleCalibrationLine}
        shapes={shapes}
        selectedShapeId={selectedShapeId}
        onSelectShape={setSelectedShapeId}
        onAddShape={handleAddShape}
        onDeleteShape={handleDeleteShape}
        settings={settings}
        imageDataUrl={imageDataUrl}
        onImageDataUrl={setImageDataUrl}
      />
      <input
        ref={loadInputRef}
        type="file"
        accept=".json"
        onChange={handleLoad}
        className="hidden"
      />
    </div>
  );
}