/**
 * category.ts — Category type definitions for qiumi-map v5.1.
 * A Category groups markers within a city by theme, each with
 * an emoji and color for visual distinction.
 */

export interface Category {
  id: string;
  map_id: string;
  city: string;
  name: string;
  emoji: string;
  color: string;
  sort_order: number;
  created_at: string;
}
