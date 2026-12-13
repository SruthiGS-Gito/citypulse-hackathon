/**
 * Native (iOS / Android) fallback: no tile library on native yet, so the schematic SVG map is
 * used with the same props. The web build resolves TileMap.web.tsx (Leaflet + OSM tiles) instead.
 */
import { type ReactNode } from 'react';
import type { Attraction, CrowdLevel } from '@citypulse/shared';
import { SchematicMap } from './SchematicMap';

export interface TileMapProps {
  items: Attraction[];
  selectedId?: string;
  onPinPress: (id: string) => void;
  wordFor?: (level: CrowdLevel | null) => string;
  interactive?: boolean;
  route?: string[];
  controlsSide?: 'left' | 'right';
  overlay?: ReactNode;
}

export function TileMap({ items, selectedId, onPinPress, wordFor, interactive = true, route, controlsSide = 'right', overlay }: TileMapProps) {
  return (
    <SchematicMap
      items={items}
      calloutIds={selectedId ? [selectedId] : []}
      selectedId={selectedId}
      labelAll
      wordFor={wordFor}
      controls={interactive}
      zoomSide={controlsSide}
      route={route && route.length > 1 ? { ids: route, label: 'Audio walk route' } : undefined}
      onPinPress={onPinPress}
      onCalloutPress={onPinPress}
      overlay={overlay}
    />
  );
}
