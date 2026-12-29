import type { GraphicsPreset, TimeOfDay } from "@/stores/useMansionStore";

export interface GraphicsConfig {
  dpr: [number, number];
  shadowMapSize: number;
  shadowsEnabled: boolean;
  anisotropy: number;
  postProcessing: boolean;
  bloomIntensity: number;
  envResolution: number;
}

export const GRAPHICS_PRESETS: Record<GraphicsPreset, GraphicsConfig> = {
  LOW: {
    dpr: [0.85, 1.0],
    shadowMapSize: 1024,
    shadowsEnabled: false,
    anisotropy: 4,
    postProcessing: false,
    bloomIntensity: 0,
    envResolution: 128,
  },
  MEDIUM: {
    dpr: [1.0, 1.35],
    shadowMapSize: 2048,
    shadowsEnabled: true,
    anisotropy: 8,
    postProcessing: false,
    bloomIntensity: 0,
    envResolution: 256,
  },
  HIGH: {
    dpr: [1.0, 1.5],
    shadowMapSize: 2048,
    shadowsEnabled: true,
    anisotropy: 12,
    postProcessing: true,
    bloomIntensity: 0.22,
    envResolution: 256,
  },
  ULTRA: {
    dpr: [1.0, 1.75],
    shadowMapSize: 4096,
    shadowsEnabled: true,
    anisotropy: 16,
    postProcessing: true,
    bloomIntensity: 0.26,
    envResolution: 512,
  },
};

export interface LightingProfile {
  sunPosition: [number, number, number];
  sunColor: string;
  sunIntensity: number;
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  fogColor: string;
  fogNear: number;
  fogFar: number;
  envIntensity: number;
  exposure: number;
  skyTurbidity: number;
  skyRayleigh: number;
  oceanDeep: string;
  oceanShallow: string;
  nightLights: number;
}

export const LIGHTING_PROFILES: Record<TimeOfDay, LightingProfile> = {
  day: {
    sunPosition: [140, 160, 110],
    sunColor: "#fff8ec",
    sunIntensity: 2.8,
    hemiSky: "#a8d6ff",
    hemiGround: "#595044",
    hemiIntensity: 0.95,
    fogColor: "#b8d6ea",
    fogNear: 240,
    fogFar: 1200,
    envIntensity: 1.05,
    exposure: 1.02,
    skyTurbidity: 3.5,
    skyRayleigh: 1.2,
    oceanDeep: "#07263d",
    oceanShallow: "#155978",
    nightLights: 0.0,
  },
  sunset: {
    sunPosition: [-220, 34, -140],
    sunColor: "#ff9b52",
    sunIntensity: 3.0,
    hemiSky: "#7ba2d4",
    hemiGround: "#3b2820",
    hemiIntensity: 0.65,
    fogColor: "#c98b73",
    fogNear: 220,
    fogFar: 1100,
    envIntensity: 0.72,
    exposure: 0.96,
    skyTurbidity: 8.5,
    skyRayleigh: 2.8,
    oceanDeep: "#081c2e",
    oceanShallow: "#1b4b63",
    nightLights: 0.6,
  },
  night: {
    sunPosition: [-120, 95, -160],
    sunColor: "#7ea8e8",
    sunIntensity: 0.6,
    hemiSky: "#1a2b4a",
    hemiGround: "#0a0e16",
    hemiIntensity: 0.45,
    fogColor: "#08111e",
    fogNear: 160,
    fogFar: 850,
    envIntensity: 0.35,
    exposure: 0.92,
    skyTurbidity: 10.0,
    skyRayleigh: 0.25,
    oceanDeep: "#030b14",
    oceanShallow: "#071c2b",
    nightLights: 1.6,
  },
};
