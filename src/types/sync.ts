/**
 * sync.ts — Sync protocol type definitions for qiumi-map v5.1.
 * Defines the change-record schema for incremental sync, the
 * changes response envelope, and the generic ApiResponse wrapper
 * used across all Cloudflare Workers API endpoints.
 */

import type { Presence } from './presence';

export type EntityType = 'marker' | 'category' | 'city' | 'route' | 'map';
export type ActionType = 'create' | 'update' | 'move' | 'delete';

export interface ChangeRecord {
  id: number;
  map_id: string;
  entity: EntityType;
  entity_id: string;
  action: ActionType;
  data: Record<string, unknown>;
  timestamp: string;
  created_by: string;
}

export interface ChangesResponse {
  changes: ChangeRecord[];
  server_time: string;
  online_users: Presence[];
  has_more: boolean;
}

export interface ApiResponse<T> {
  code: number;
  data: T;
  message: string;
}
