import { useState } from 'react';
import type { DrawingMode, Calibration, Point, MeasurementShape, Settings } from '../types';
import { Ruler, Trash2, Settings2, Download, Upload } from 'lucide-react';
import { realLength, realArea, polygonPerimeter, shoelaceArea, euclideanDistance, curvePerimeter, curveArea } from '../math';

type Props = {
  mode: DrawingMode;
  onModeChange: (mode: DrawingMode) => void;
  calibration: Calibration | null;
  pendingCalLine: { pixelLength: number; points: [Point, Point] } | null;
  onSetCalibration: (realLength: number, unit: string) => void;
  onClearCalibration: () => void;
  shapes: MeasurementShape[];
  selectedShapeId: string | null;
  onSelectShape: (id: string | null) => void;
  onDeleteShape: (id: string) => void;
  onRenameShape: (id: string, name: string) => void;
  onSetShapeColor: (id: string, color: string) => void;
  settings: Settings;
  onSettingsChange: (s: Settings) => void;
  onSave: () => void;
  onLoad: (e: React.ChangeEvent<HTMLInputElement>) => void;
};

const tools: { mode: DrawingMode; label: string }[] = [
  { mode: 'pan', label: 'Pan' },
  { mode: 'calibrate', label: 'Calibrate' },
  { mode: 'line', label: 'Line' },
  { mode: 'polygon', label: 'Polygon' },
  { mode: 'curve', label: 'Curve' },
];

const units = ['m', 'cm', 'ft', 'in'];

const COLOR_PALETTE = [
  '#4ade80', '#60a5fa', '#f472b6', '#fbbf24', '#fb923c',
  '#a78bfa', '#34d399', '#f87171', '#2dd4bf', '#e879f9',
  '#f97316', '#06b6d4', '#84cc16', '#d946ef', '#14b8a6',
];

export default function Sidebar({
  mode, onModeChange, calibration, pendingCalLine,
  onSetCalibration, onClearCalibration,
  shapes, selectedShapeId, onSelectShape, onDeleteShape, onRenameShape,
  onSetShapeColor, settings, onSettingsChange, onSave, onLoad,
}: Props) {
  const [realLengthInput, setRealLengthInput] = useState('');
  const [unit, setUnit] = useState('m');
  const [showSettings, setShowSettings] = useState(false);

  const handleSubmit = () => {
    const val = parseFloat(realLengthInput);
    if (!val || val <= 0) return;
    onSetCalibration(val, unit);
    setRealLengthInput('');
    setUnit('m');
  };

  return (
    <aside className="w-72 h-full bg-gray-800 border-r border-gray-700 flex flex-col">
      <div className="p-4 border-b border-gray-700 flex items-center justify-between">
        <h1 className="text-lg font-bold text-white">Floorplan Measure</h1>
        <button
          onClick={() => setShowSettings(!showSettings)}
          className={`p-1.5 rounded-lg transition-colors ${showSettings ? 'bg-blue-600 text-white' : 'text-gray-400 hover:text-white hover:bg-gray-700'}`}
        >
          <Settings2 className="w-4 h-4" />
        </button>
      </div>

      {showSettings ? (
        <div className="p-4 border-b border-gray-700 space-y-4">
          <h2 className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Settings</h2>

          <div>
            <label className="text-xs text-gray-400">Zoom Speed</label>
            <input
              type="range"
              min="1.01"
              max="1.5"
              step="0.01"
              value={settings.zoomSpeed}
              onChange={(e) => onSettingsChange({ ...settings, zoomSpeed: parseFloat(e.target.value) })}
              className="w-full"
            />
            <span className="text-xs text-gray-500">{settings.zoomSpeed.toFixed(2)}</span>
          </div>

          <div>
            <label className="text-xs text-gray-400">Move Speed</label>
            <input
              type="range"
              min="1"
              max="50"
              step="1"
              value={settings.moveSpeed}
              onChange={(e) => onSettingsChange({ ...settings, moveSpeed: parseInt(e.target.value) })}
              className="w-full"
            />
            <span className="text-xs text-gray-500">{settings.moveSpeed}</span>
          </div>

          <div>
            <label className="text-xs text-gray-400">Line Width</label>
            <input
              type="range"
              min="1"
              max="10"
              step="0.5"
              value={settings.lineWidth}
              onChange={(e) => onSettingsChange({ ...settings, lineWidth: parseFloat(e.target.value) })}
              className="w-full"
            />
            <span className="text-xs text-gray-500">{settings.lineWidth}</span>
          </div>

          <div>
            <label className="text-xs text-gray-400">Fill Opacity</label>
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={settings.fillOpacity}
              onChange={(e) => onSettingsChange({ ...settings, fillOpacity: parseFloat(e.target.value) })}
              className="w-full"
            />
            <span className="text-xs text-gray-500">{settings.fillOpacity.toFixed(2)}</span>
          </div>

          <div>
            <label className="text-xs text-gray-400">Name Font Size</label>
            <input
              type="range"
              min="8"
              max="48"
              step="1"
              value={settings.nameFontSize}
              onChange={(e) => onSettingsChange({ ...settings, nameFontSize: parseInt(e.target.value) })}
              className="w-full"
            />
            <span className="text-xs text-gray-500">{settings.nameFontSize}</span>
          </div>

          <div>
            <label className="text-xs text-gray-400">Name Color</label>
            <input
              type="color"
              value={settings.nameColor}
              onChange={(e) => onSettingsChange({ ...settings, nameColor: e.target.value })}
              className="w-full h-8 rounded cursor-pointer bg-gray-700 border border-gray-600"
            />
          </div>

          <label className="flex items-center gap-2 text-sm text-gray-300 cursor-pointer">
            <input
              type="checkbox"
              checked={settings.showNames}
              onChange={(e) => onSettingsChange({ ...settings, showNames: e.target.checked })}
              className="rounded"
            />
            Show room names
          </label>

          <div className="flex gap-2 pt-2">
            <button
              onClick={onSave}
              className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 bg-green-600 text-white text-xs font-medium rounded-lg hover:bg-green-500"
            >
              <Download className="w-3.5 h-3.5" /> Save
            </button>
            <label className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 bg-blue-600 text-white text-xs font-medium rounded-lg hover:bg-blue-500 cursor-pointer">
              <Upload className="w-3.5 h-3.5" /> Load
              <input type="file" accept=".json" onChange={onLoad} className="hidden" />
            </label>
          </div>
        </div>
      ) : (
        <>
          <div className="p-4 border-b border-gray-700">
            <h2 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3">Tools</h2>
            <div className="flex flex-col gap-1">
              {tools.map((tool) => (
                <button
                  key={tool.mode}
                  onClick={() => onModeChange(tool.mode)}
                  className={`w-full text-left px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                    mode === tool.mode
                      ? 'bg-blue-600 text-white'
                      : 'text-gray-300 hover:bg-gray-700'
                  }`}
                >
                  {tool.label}
                </button>
              ))}
            </div>
          </div>

          <div className="p-4 border-b border-gray-700">
            <h2 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3">Scale</h2>
            {calibration ? (
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-green-400">
                  <Ruler className="w-4 h-4" />
                  <span className="text-sm font-medium">Calibrated</span>
                </div>
                <p className="text-gray-400 text-xs">
                  {calibration.pixelLength.toFixed(1)} px = {calibration.realLength} {calibration.unit}
                </p>
                <p className="text-gray-500 text-xs">
                  Scale: {(calibration.realLength / calibration.pixelLength).toFixed(6)} {calibration.unit}/px
                </p>
                <button
                  onClick={onClearCalibration}
                  className="text-xs text-red-400 hover:text-red-300 mt-1"
                >
                  Clear calibration
                </button>
              </div>
            ) : pendingCalLine ? (
              <div className="space-y-3">
                <p className="text-gray-400 text-xs">
                  Line: {pendingCalLine.pixelLength.toFixed(1)} px
                </p>
                <input
                  type="number"
                  step="any"
                  min="0"
                  placeholder="Real length"
                  value={realLengthInput}
                  onChange={(e) => setRealLengthInput(e.target.value)}
                  className="w-full px-3 py-2 bg-gray-700 text-white text-sm rounded-lg border border-gray-600 focus:outline-none focus:border-blue-500"
                />
                <div className="flex gap-2">
                  <select
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    className="flex-1 px-3 py-2 bg-gray-700 text-white text-sm rounded-lg border border-gray-600 focus:outline-none focus:border-blue-500"
                  >
                    {units.map((u) => (
                      <option key={u} value={u}>{u}</option>
                    ))}
                  </select>
                  <button
                    onClick={handleSubmit}
                    disabled={!realLengthInput || parseFloat(realLengthInput) <= 0}
                    className="px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Set
                  </button>
                </div>
              </div>
            ) : (
              <p className="text-gray-500 text-xs">
                {mode === 'calibrate' ? 'Click two points on the canvas to draw a reference line.' : 'Switch to Calibrate tool to set scale.'}
              </p>
            )}
          </div>
        </>
      )}

      <div className="p-4 flex-1 overflow-y-auto">
        <h2 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3">Rooms</h2>
        {shapes.length === 0 ? (
          <p className="text-gray-500 text-sm">No measurements yet.</p>
        ) : (
          <div className="space-y-2">
            {shapes.map((shape) => {
              const isSelected = shape.id === selectedShapeId;
              let lengthStr = '';
              let areaStr = '';
              if (calibration) {
                if (shape.type === 'line' && shape.points.length === 2) {
                  const d = euclideanDistance(shape.points[0], shape.points[1]);
                  lengthStr = `${realLength(d, calibration).toFixed(2)} ${calibration.unit}`;
                } else if (shape.type === 'shape-with-curves') {
                  const perim = curvePerimeter(shape.points, shape.controlPoints ?? [], shape.isClosed);
                  const area = curveArea(shape.points, shape.controlPoints ?? [], shape.isClosed);
                  lengthStr = `${realLength(perim, calibration).toFixed(2)} ${calibration.unit}`;
                  if (shape.isClosed) areaStr = `${realArea(area, calibration).toFixed(2)} ${calibration.unit}²`;
                } else if (shape.isClosed) {
                  const perim = polygonPerimeter(shape.points);
                  const area = shoelaceArea(shape.points);
                  lengthStr = `${realLength(perim, calibration).toFixed(2)} ${calibration.unit}`;
                  areaStr = `${realArea(area, calibration).toFixed(2)} ${calibration.unit}²`;
                }
              }

              return (
                <div
                  key={shape.id}
                  onClick={() => onSelectShape(isSelected ? null : shape.id)}
                  className={`rounded-lg p-3 border cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-gray-700 border-yellow-500'
                      : 'bg-gray-750 border-gray-700 hover:border-gray-500'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <div className="flex items-center gap-2 flex-1 min-w-0">
                      <div className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: shape.color }} />
                      <input
                        value={shape.name}
                        onChange={(e) => onRenameShape(shape.id, e.target.value)}
                        onClick={(e) => e.stopPropagation()}
                        className="bg-transparent text-white text-sm font-medium focus:outline-none focus:text-blue-400 border-b border-transparent focus:border-blue-500 w-full min-w-0"
                      />
                    </div>
                    <button
                      onClick={(e) => { e.stopPropagation(); onDeleteShape(shape.id); }}
                      className="text-gray-500 hover:text-red-400 transition-colors shrink-0 ml-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  {isSelected && (
                    <div className="flex flex-wrap gap-1.5 mt-2 mb-1.5">
                      {COLOR_PALETTE.map((c) => (
                        <button
                          key={c}
                          onClick={(e) => { e.stopPropagation(); onSetShapeColor(shape.id, c); }}
                          className={`w-5 h-5 rounded-full border ${shape.color === c ? 'border-white ring-1 ring-white' : 'border-transparent'}`}
                          style={{ backgroundColor: c }}
                        />
                      ))}
                    </div>
                  )}
                  {lengthStr && (
                    <p className="text-gray-400 text-xs">Perimeter: {lengthStr}</p>
                  )}
                  {areaStr && (
                    <p className="text-gray-400 text-xs">Area: {areaStr}</p>
                  )}
                  {!lengthStr && !areaStr && (
                    <p className="text-gray-500 text-xs">Need calibration</p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </aside>
  );
}