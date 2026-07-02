/**
 * marker.ts — Marker type definitions for qiumi-map v5.1.
 * A Marker represents a single point of interest on the map,
 * including its visual style, rating, and tags.
 */

export interface MarkerStyle {
  text_color: string;
  font_size: number;
  font_bold: boolean;
  stroke_width: number;
  icon_type: string; // pin | star | heart | flag | bookmark | custom
}

export interface Marker {
  id: string;
  map_id: string;
  city: string;
  name: string;
  category: string;
  address: string;
  notes: string;
  lat: number;
  lng: number;
  style: MarkerStyle;
  rating: number;
  tags: string[];
  created_by: string;
  updated_by: string;
  created_at: string;
  updated_at: string;
}
