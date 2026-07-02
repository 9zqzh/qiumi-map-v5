/**
 * route.ts — Route type definitions for qiumi-map v5.1.
 * A Route connects ordered waypoints with a travel mode, producing
 * a polyline and computed distance/duration.
 */

export interface RouteWaypoint {
  lat: number;
  lng: number;
  name: string;
  order: number;
}

export interface Route {
  id: string;
  map_id: string;
  city: string;
  name: string;
  travel_mode: 'driving' | 'walking' | 'riding' | 'transit';
  waypoints: RouteWaypoint[];
  polyline: string;
  distance: number;
  duration: number;
  created_by: string;
  created_at: string;
  updated_at: string;
}
