import { useRef } from 'react';
import { Move, RotateCcw, ZoomIn } from 'lucide-react';
import type { ImageCrop } from '../../types/cinema';
import { DEFAULT_IMAGE_CROP, getCssCropStyle } from '../../lib/textureCache';

interface TileCropEditorProps {
  imageUrl: string;
  crop: ImageCrop;
  shape?: 'pentagon' | 'hexagon';
  onChange: (next: ImageCrop) => void;
}

const PENTAGON_CLIP = 'polygon(50% 2%, 98% 37%, 80% 96%, 20% 96%, 2% 37%)';
const HEXAGON_CLIP = 'polygon(50% 0%, 100% 25%, 100% 75%, 50% 100%, 0% 75%, 0% 25%)';

const PENTAGON_SVG = '50,2 98,37 80,96 20,96 2,37';
const HEXAGON_SVG = '50,1 99,25.5 99,74.5 50,99 1,74.5 1,25.5';

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

/**
 * Interactive 1:1 WYSIWYG polygon cropper.
 * Dragging the photo adjusts (x, y) pan; slider adjusts zoom.
 * Output matches both 3D PlanetMesh UVs and 2D HexTile CSS identically.
 */
export function TileCropEditor({
  imageUrl,
  crop,
  shape = 'pentagon',
  onChange,
}: TileCropEditorProps) {
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originCropX: number;
    originCropY: number;
  } | null>(null);

  const isPentagon = shape === 'pentagon';
  const clipPath = isPentagon ? PENTAGON_CLIP : HEXAGON_CLIP;
  const svgPoints = isPentagon ? PENTAGON_SVG : HEXAGON_SVG;

  const isModified =
    Math.abs(crop.x) > 0.01 ||
    Math.abs(crop.y) > 0.01 ||
    Math.abs(crop.zoom - 1) > 0.01;

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originCropX: crop.x,
      originCropY: crop.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const state = dragRef.current;
    if (!state || state.pointerId !== e.pointerId) return;
    const dx = e.clientX - state.startX;
    const dy = e.clientY - state.startY;
    // Dragging photo right reveals left portion -> decrease crop.x
    const sensitivity = 72;
    const nextX = clamp(state.originCropX - dx / sensitivity, -1, 1);
    const nextY = clamp(state.originCropY - dy / sensitivity, -1, 1);
    onChange({ ...crop, x: Number(nextX.toFixed(3)), y: Number(nextY.toFixed(3)) });
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragRef.current?.pointerId === e.pointerId) {
      dragRef.current = null;
    }
  };

  return (
    <div className="flex flex-col items-center rounded-xl border border-slate-800/90 bg-[#060a14] p-3">
      <div className="mb-2 flex w-full items-center justify-between text-[10px]">
        <span className="flex items-center gap-1 font-mono tracking-wider text-slate-400">
          <Move className="h-3 w-3 text-[#d4af37]" />
          <span>드래그해 타일 크롭 위치 조정</span>
        </span>
        {isModified && (
          <button
            type="button"
            onClick={() => onChange({ ...DEFAULT_IMAGE_CROP })}
            className="flex items-center gap-1 rounded-full border border-slate-700/80 px-2 py-0.5 text-[10px] text-slate-300 transition active:scale-95"
          >
            <RotateCcw className="h-2.5 w-2.5" />
            <span>중앙 초기화</span>
          </button>
        )}
      </div>

      {/* Draggable WYSIWYG Polygon Frame */}
      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        onContextMenu={(e) => e.preventDefault()}
        style={{
          touchAction: 'none',
          WebkitUserSelect: 'none',
          userSelect: 'none',
        }}
        className="relative h-44 w-44 cursor-grab active:cursor-grabbing"
      >
        <div
          className="h-full w-full overflow-hidden bg-slate-900"
          style={{ clipPath }}
        >
          <img
            src={imageUrl}
            alt="타일 크롭 미리보기"
            crossOrigin="anonymous"
            draggable={false}
            style={getCssCropStyle(crop)}
            className="pointer-events-none h-full w-full object-cover"
          />
        </div>

        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
          aria-hidden="true"
        >
          <polygon
            points={svgPoints}
            fill="none"
            stroke="#d4af37"
            strokeWidth="1.8"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
      </div>

      {/* Zoom Slider */}
      <div className="mt-3 flex w-full max-w-[220px] items-center gap-2">
        <ZoomIn className="h-3.5 w-3.5 shrink-0 text-slate-500" />
        <input
          type="range"
          min={1}
          max={2}
          step={0.05}
          value={crop.zoom}
          onChange={(e) =>
            onChange({ ...crop, zoom: Number(parseFloat(e.target.value).toFixed(2)) })
          }
          aria-label="이미지 확대 배율"
          className="h-1 flex-1 accent-[#d4af37]"
        />
        <span className="w-9 text-right font-mono text-[10px] text-slate-400">
          {crop.zoom.toFixed(2)}x
        </span>
      </div>
    </div>
  );
}
