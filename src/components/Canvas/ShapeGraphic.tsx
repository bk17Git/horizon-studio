import React from 'react';
import { ShapeKind } from '../../types/scrl';
import { HEART_SVG_PATH, SPEECH_SVG_PATH, getSvgPolygonPoints } from '../../utils/shapes';

interface ShapeGraphicProps {
  shapeKind: ShapeKind;
  fill: string;
  stroke?: string;
  strokeWidth?: number;
  strokeStyle?: 'solid' | 'dashed';
  borderRadius?: number;
  className?: string;
  thumbnail?: boolean;
}

/**
 * Shared renderer for all 14 vector & CSS shapes across the live canvas and ShapesPanel thumbnails.
 */
export const ShapeGraphic: React.FC<ShapeGraphicProps> = ({
  shapeKind,
  fill,
  stroke = 'transparent',
  strokeWidth = 0,
  strokeStyle = 'solid',
  borderRadius = 0,
  className = 'w-full h-full',
  thumbnail = false,
}) => {
  const effectiveFill = fill || '#0492c2';
  const effectiveStroke = strokeWidth > 0 && stroke ? stroke : 'none';
  const dashArray = strokeStyle === 'dashed' ? (thumbnail ? '6 4' : '12 8') : undefined;

  if (shapeKind === 'line') {
    return (
      <div className={`${className} flex items-center`}>
        <svg viewBox="0 0 100 24" className="w-full h-full overflow-visible" preserveAspectRatio="none">
          <line
            x1="2"
            y1="12"
            x2="98"
            y2="12"
            stroke={effectiveFill === 'transparent' ? '#0492c2' : effectiveFill}
            strokeWidth={thumbnail ? 4 : Math.max(2, strokeWidth || 6)}
            strokeLinecap="round"
            strokeDasharray={dashArray}
            vectorEffect={thumbnail ? undefined : 'non-scaling-stroke'}
          />
        </svg>
      </div>
    );
  }

  const polyPoints = getSvgPolygonPoints(shapeKind);
  if (polyPoints) {
    return (
      <svg viewBox="0 0 100 100" className={`${className} overflow-visible`} preserveAspectRatio="none">
        <polygon
          points={polyPoints}
          fill={effectiveFill}
          stroke={effectiveStroke}
          strokeWidth={strokeWidth}
          strokeLinejoin="round"
          strokeDasharray={dashArray}
          vectorEffect="non-scaling-stroke"
        />
      </svg>
    );
  }

  if (shapeKind === 'heart' || shapeKind === 'speech') {
    const d = shapeKind === 'heart' ? HEART_SVG_PATH : SPEECH_SVG_PATH;
    return (
      <svg viewBox="0 0 100 100" className={`${className} overflow-visible`} preserveAspectRatio="none">
        <path
          d={d}
          fill={effectiveFill}
          stroke={effectiveStroke}
          strokeWidth={strokeWidth}
          strokeLinejoin="round"
          strokeDasharray={dashArray}
          vectorEffect="non-scaling-stroke"
        />
      </svg>
    );
  }

  if (thumbnail) {
    return (
      <svg viewBox="0 0 100 100" className={className} preserveAspectRatio="none">
        {shapeKind === 'circle' ? (
          <circle
            cx="50"
            cy="50"
            r="42"
            fill={effectiveFill}
            stroke={effectiveStroke}
            strokeWidth={strokeWidth}
          />
        ) : shapeKind === 'badge' ? (
          <rect
            x="6"
            y="28"
            width="88"
            height="44"
            rx="22"
            fill={effectiveFill}
            stroke={effectiveStroke}
            strokeWidth={strokeWidth}
          />
        ) : (
          <rect
            x="10"
            y="16"
            width="80"
            height="68"
            rx="12"
            fill={effectiveFill}
            stroke={effectiveStroke}
            strokeWidth={strokeWidth}
          />
        )}
      </svg>
    );
  }

  return (
    <div
      className={className}
      style={{
        backgroundColor: effectiveFill,
        borderColor: stroke || 'transparent',
        borderWidth: `${strokeWidth}px`,
        borderStyle: strokeStyle || 'solid',
        borderRadius: shapeKind === 'circle' || shapeKind === 'badge' ? '9999px' : `${borderRadius}px`,
      }}
    />
  );
};
