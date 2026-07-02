/**
 * city.ts — City type definitions for qiumi-map v5.1.
 * A City is a top-level region within a MapSpace, anchored by
 * geographic coordinates and a display emoji cover.
 */

export interface City {
  id: string;
  map_id: string;
  name: string;
  lat: number;
  lng: number;
  zoom: number;
  cover_emoji: string;
  sort_order: number;
  created_at: string;
  updated_at: string;
}
