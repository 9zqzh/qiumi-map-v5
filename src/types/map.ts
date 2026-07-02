/**
 * map.ts — Map Space type definitions for qiumi-map v5.1.
 * Defines the core MapSpace entity, its settings, and the aggregated
 * MapFullData structure returned when a full map is loaded.
 */

import type { City } from './city';
import type { Category } from './category';
import type { Marker } from './marker';
import type { Route } from './route';

export interface MapSpace {
  map_id: string;
  name: string;
  description: string;
  settings: MapSettings;
  created_at: string;
  updated_at: string;
}

export interface MapSettings {
  default_zoom?: number;
  default_lat?: number;
  default_lng?: number;
}

export interface MapFullData {
  map: MapSpace;
  cities: City[];
  categories: Category[];
  markers: Marker[];
  routes: Route[];
  server_time: string;
}
