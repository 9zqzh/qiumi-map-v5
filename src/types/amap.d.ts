/**
 * amap.d.ts — Minimal AMap (Gaode Map) type declarations.
 * AMap is loaded externally via a <script> tag at runtime, so
 * TypeScript has no module to resolve. These ambient declarations
 * make `window.AMap` and the global `AMap` usable without errors.
 */

interface Window {
  AMap: any;
  _AMapSecurityConfig: { securityJsCode: string };
}

declare const AMap: any;
