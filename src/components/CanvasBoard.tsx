import { useState, useRef, useCallback, useEffect } from 'react';
import { Stage, Layer, Image as KonvaImage, Line, Circle, Text } from 'react-konva';
import Konva from 'konva';
import { Upload } from 'lucide-react';
import type { DrawingMode, Calibration, Point, MeasurementShape, Settings } from '../types';
import { euclideanDistance, getControlPoint, flattenCurveSegments } from '../math';

const CLOSE_THRESHOLD = 10;

type Props = {
  mode: DrawingMode;
  calibration: Calibration | null;
  pendingCalLine: { pixelLength: number; points: [Point, Point] } | null;
  onCalibrationLine: (pixelLength: number, points: [Point, Point]) => void;
  shapes: MeasurementShape[];
  selectedShapeId: string | null;
  onSelectShape: (id: string | null) => void;
  onAddShape: (shape: Omit<MeasurementShape, 'id' | 'name' | 'color'>) => void;
  onDeleteShape: (id: string) => void;
  settings: Settings;
  imageDataUrl: string | null;
  onImageDataUrl: (url: string | null) => void;
};

export default function CanvasBoard({
  mode, calibration, pendingCalLine, onCalibrationLine,
  shapes, selectedShapeId, onSelectShape, onAddShape, onDeleteShape,
  settings, imageDataUrl, onImageDataUrl,
}: Props) {
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const [imageSize, setImageSize] = useState({ width: 0, height: 0 });
  const [stagePos, setStagePos] = useState({ x: 0, y: 0 });
  const [stageScale, setStageScale] = useState(1);
  const [calPoints, setCalPoints] = useState<Point[]>([]);
  const [activePoints, setActivePoints] = useState<Point[]>([]);
  const stageRef = useRef<Konva.Stage>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const keysRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (imageDataUrl) {
      const img = new window.Image();
      img.src = imageDataUrl;
      img.onload = () => {
        setImage(img);
        setImageSize({ width: img.width, height: img.height });
      };
    }
  }, [imageDataUrl]);

  useEffect(() => {
    if (calibration || !pendingCalLine) {
      setCalPoints([]);
    }
  }, [calibration, pendingCalLine]);

  useEffect(() => {
    if (mode !== 'line' && mode !== 'polygon' && mode !== 'curve') {
      setActivePoints([]);
    }
  }, [mode]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedShapeId && mode === 'pan') {
          onDeleteShape(selectedShapeId);
        }
        return;
      }
      keysRef.current.add(e.key.toLowerCase());
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.key.toLowerCase());
    };
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [selectedShapeId, mode, onDeleteShape]);

  useEffect(() => {
    const id = setInterval(() => {
      const keys = keysRef.current;
      const speed = settings.moveSpeed;
      let dx = 0;
      let dy = 0;
      if (keys.has('w') || keys.has('arrowup')) dy = speed;
      if (keys.has('s') || keys.has('arrowdown')) dy = -speed;
      if (keys.has('a') || keys.has('arrowleft')) dx = speed;
      if (keys.has('d') || keys.has('arrowright')) dx = -speed;
      if (dx !== 0 || dy !== 0) {
        setStagePos((prev) => ({ x: prev.x + dx, y: prev.y + dy }));
      }
    }, 16);
    return () => clearInterval(id);
  }, [settings.moveSpeed]);

  const getPointerPos = useCallback(() => {
    const stage = stageRef.current;
    if (!stage) return null;
    const pointer = stage.getPointerPosition();
    if (!pointer) return null;
    return {
      x: (pointer.x - stage.x()) / stage.scaleX(),
      y: (pointer.y - stage.y()) / stage.scaleY(),
    } as Point;
  }, []);

  const handleFileUpload = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;
      onImageDataUrl(dataUrl);
      const img = new window.Image();
      img.src = dataUrl;
      img.onload = () => {
        setImage(img);
        setImageSize({ width: img.width, height: img.height });
        setStagePos({ x: 0, y: 0 });
        setStageScale(1);
      };
    };
    reader.readAsDataURL(file);
  }, [onImageDataUrl]);

  const handleWheel = useCallback((e: Konva.KonvaEventObject<WheelEvent>) => {
    e.evt.preventDefault();
    const stage = stageRef.current;
    if (!stage) return;

    const oldScale = stage.scaleX();
    const pointer = stage.getPointerPosition();
    if (!pointer) return;

    const newScale = e.evt.deltaY < 0 ? oldScale * settings.zoomSpeed : oldScale / settings.zoomSpeed;

    const mousePointTo = {
      x: (pointer.x - stage.x()) / oldScale,
      y: (pointer.y - stage.y()) / oldScale,
    };

    setStageScale(newScale);
    setStagePos({
      x: pointer.x - mousePointTo.x * newScale,
      y: pointer.y - mousePointTo.y * newScale,
    });
  }, [settings.zoomSpeed]);

  const handleDragStart = useCallback(() => {
    if (mode !== 'pan') return;
  }, [mode]);

  const handleDragEnd = useCallback((e: Konva.KonvaEventObject<DragEvent>) => {
    if (mode !== 'pan') return;
    setStagePos({ x: e.target.x(), y: e.target.y() });
  }, [mode]);

  const handleStageClick = useCallback(() => {
    if (mode === 'pan') {
      onSelectShape(null);
    }
  }, [mode, onSelectShape]);

  const handleShapeClick = useCallback((id: string) => {
    if (mode === 'pan') {
      onSelectShape(id);
    }
  }, [mode, onSelectShape]);

  const handleClick = useCallback(() => {
    const pos = getPointerPos();
    if (!pos) return;

    if (mode === 'calibrate' && !calibration) {
      const next = [...calPoints, pos];
      if (next.length === 2) {
        const d = euclideanDistance(next[0], next[1]);
        onCalibrationLine(d, [next[0], next[1]]);
      }
      setCalPoints(next.length > 2 ? [pos] : next);
      return;
    }

    if (mode === 'line' && calibration) {
      if (activePoints.length === 0) {
        setActivePoints([pos]);
      } else {
        const line: Omit<MeasurementShape, 'id' | 'name' | 'color'> = {
          type: 'line',
          points: [activePoints[0], pos],
          isClosed: false,
        };
        onAddShape(line);
        setActivePoints([]);
      }
      return;
    }

    if (mode === 'polygon' && calibration) {
      if (activePoints.length === 0) {
        setActivePoints([pos]);
      } else {
        const first = activePoints[0];
        const dist = euclideanDistance(pos, first);
        if (dist < CLOSE_THRESHOLD / stageScale && activePoints.length >= 2) {
          const poly: Omit<MeasurementShape, 'id' | 'name' | 'color'> = {
            type: 'polygon',
            points: activePoints,
            isClosed: true,
          };
          onAddShape(poly);
          setActivePoints([]);
        } else {
          setActivePoints([...activePoints, pos]);
        }
      }
      return;
    }

    if (mode === 'curve' && calibration) {
      if (activePoints.length === 0) {
        setActivePoints([pos]);
      } else {
        const first = activePoints[0];
        const dist = euclideanDistance(pos, first);
        if (dist < CLOSE_THRESHOLD / stageScale && activePoints.length >= 2) {
          const controlPoints = activePoints.map((p, i) =>
            getControlPoint(p, activePoints[(i + 1) % activePoints.length])
          );
          const curve: Omit<MeasurementShape, 'id' | 'name' | 'color'> = {
            type: 'shape-with-curves',
            points: activePoints,
            controlPoints,
            isClosed: true,
          };
          onAddShape(curve);
          setActivePoints([]);
        } else {
          setActivePoints([...activePoints, pos]);
        }
      }
      return;
    }
  }, [mode, calibration, calPoints, activePoints, getPointerPos, onCalibrationLine, onAddShape, stageScale]);

  const calLinePoints = pendingCalLine?.points ?? (calPoints.length === 2 ? calPoints as [Point, Point] : undefined);
  const isDraggable = mode === 'pan';
  const lw = settings.lineWidth;

  return (
    <div className="flex-1 h-full relative bg-gray-900 overflow-hidden">
      {!image && (
        <div className="absolute inset-0 flex items-center justify-center z-10">
          <label className="flex flex-col items-center gap-3 px-8 py-12 border-2 border-dashed border-gray-500 rounded-xl cursor-pointer hover:border-blue-400 transition-colors bg-gray-800/50">
            <Upload className="w-12 h-12 text-gray-400" />
            <span className="text-gray-300 text-lg font-medium">Upload Floorplan Image</span>
            <span className="text-gray-500 text-sm">Click to browse</span>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileUpload}
              className="hidden"
            />
          </label>
        </div>
      )}

      <Stage
        ref={stageRef}
        width={window.innerWidth}
        height={window.innerHeight}
        x={stagePos.x}
        y={stagePos.y}
        scaleX={stageScale}
        scaleY={stageScale}
        draggable={isDraggable}
        onWheel={handleWheel}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
        onClick={handleClick}
        onTap={handleStageClick}
        className="absolute inset-0"
      >
        <Layer>
          {image && (
            <KonvaImage
              image={image}
              width={imageSize.width}
              height={imageSize.height}
            />
          )}

          {calLinePoints && (
            <>
              <Line
                points={[calLinePoints[0].x, calLinePoints[0].y, calLinePoints[1].x, calLinePoints[1].y]}
                stroke="#fbbf24"
                strokeWidth={lw}
                dash={[6, 3]}
              />
              <Circle x={calLinePoints[0].x} y={calLinePoints[0].y} radius={4} fill="#fbbf24" />
              <Circle x={calLinePoints[1].x} y={calLinePoints[1].y} radius={4} fill="#fbbf24" />
            </>
          )}

          {activePoints.length > 0 && (
            <>
              {mode === 'curve' && activePoints.length > 1 ? (
                (() => {
                  const flat: number[] = [];
                  for (let i = 0; i < activePoints.length - 1; i++) {
                    const cp = getControlPoint(activePoints[i], activePoints[i + 1]);
                    for (let s = 0; s < 20; s++) {
                      const t = s / 20;
                      const mt = 1 - t;
                      const px = mt * mt * activePoints[i].x + 2 * mt * t * cp.x + t * t * activePoints[i + 1].x;
                      const py = mt * mt * activePoints[i].y + 2 * mt * t * cp.y + t * t * activePoints[i + 1].y;
                      flat.push(px, py);
                    }
                  }
                  flat.push(activePoints[activePoints.length - 1].x, activePoints[activePoints.length - 1].y);
                  return <Line points={flat} stroke="#60a5fa" strokeWidth={lw} />;
                })()
              ) : (
                activePoints.length > 1 && (
                  <Line
                    points={activePoints.flatMap((p) => [p.x, p.y])}
                    stroke="#60a5fa"
                    strokeWidth={lw}
                  />
                )
              )}
              {activePoints.map((p, i) => (
                <Circle key={i} x={p.x} y={p.y} radius={3} fill="#60a5fa" />
              ))}
            </>
          )}

          {shapes.map((shape) => {
            const isSelected = shape.id === selectedShapeId;
            const strokeColor = isSelected ? '#facc15' : shape.color;
            const strokeW = isSelected ? lw + 1 : lw;

            if (shape.type === 'line') {
              const pts = shape.points.flatMap((p) => [p.x, p.y]);
              return (
                <Line
                  key={shape.id}
                  points={pts}
                  stroke={strokeColor}
                  strokeWidth={strokeW}
                  onClick={() => handleShapeClick(shape.id)}
                  onTap={() => handleShapeClick(shape.id)}
                />
              );
            }

            const fillColor = shape.isClosed ? shape.color : undefined;

            if (shape.type === 'shape-with-curves') {
              const flat = flattenCurveSegments(shape.points, shape.controlPoints ?? [], shape.isClosed);
              const flatArr = flat.flatMap((p) => [p.x, p.y]);
              return (
                <>
                  {shape.isClosed && fillColor && (
                    <Line
                      key={`fill-${shape.id}`}
                      points={flatArr}
                      fill={fillColor}
                      opacity={settings.fillOpacity}
                      closed
                    />
                  )}
                  <Line
                    key={shape.id}
                    points={flatArr}
                    stroke={strokeColor}
                    strokeWidth={strokeW}
                    onClick={() => handleShapeClick(shape.id)}
                    onTap={() => handleShapeClick(shape.id)}
                  />
                  {settings.showNames && shape.isClosed && (() => {
                    const cx = shape.points.reduce((s, p) => s + p.x, 0) / shape.points.length;
                    const cy = shape.points.reduce((s, p) => s + p.y, 0) / shape.points.length;
                    return <Text x={cx} y={cy} text={shape.name} fontSize={settings.nameFontSize} fill={settings.nameColor} offsetX={shape.name.length * settings.nameFontSize * 0.3} offsetY={settings.nameFontSize * 0.5} />;
                  })()}
                </>
              );
            }

            const pts = shape.points.flatMap((p) => [p.x, p.y]);
            return (
              <>
                {shape.isClosed && fillColor && (
                  <Line
                    key={`fill-${shape.id}`}
                    points={pts}
                    fill={fillColor}
                    opacity={settings.fillOpacity}
                    closed
                  />
                )}
                <Line
                  key={shape.id}
                  points={pts}
                  stroke={strokeColor}
                  strokeWidth={strokeW}
                  closed={shape.isClosed}
                  onClick={() => handleShapeClick(shape.id)}
                  onTap={() => handleShapeClick(shape.id)}
                />
                {settings.showNames && shape.isClosed && (() => {
                  const cx = shape.points.reduce((s, p) => s + p.x, 0) / shape.points.length;
                  const cy = shape.points.reduce((s, p) => s + p.y, 0) / shape.points.length;
                  return <Text x={cx} y={cy} text={shape.name} fontSize={settings.nameFontSize} fill={settings.nameColor} offsetX={shape.name.length * settings.nameFontSize * 0.3} offsetY={settings.nameFontSize * 0.5} />;
                })()}
              </>
            );
          })}
        </Layer>
      </Stage>
    </div>
  );
}