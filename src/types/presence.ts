/**
 * presence.ts — Presence type definitions for qiumi-map v5.1.
 * Tracks which users are currently viewing/editing a city and
 * the overall synchronization status of the local client.
 */

export interface Presence {
  nickname: string;
  city: string;
}

export type SyncStatus = 'synced' | 'syncing' | 'offline' | 'error';
