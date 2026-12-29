import { create } from "zustand";

export type TimeOfDay = "day" | "sunset" | "night";
export type GraphicsPreset = "LOW" | "MEDIUM" | "HIGH" | "ULTRA";
export type CameraPreset =
  | "living"
  | "terrace"
  | "driveway"
  | "statue"
  | "tennis"
  | "trophy"
  | "hall_of_armor"
  | "suit_hub"
  | "vision_lab"
  | "jarvis_lounge";

export interface CustomGraphicsOverrides {
  shadowsEnabled: boolean;
  contactShadows: boolean;
  aoEnabled: boolean;
  bloomEnabled: boolean;
  exposureMult: number;
}

/**
 * Shared mutable player position ref — read directly inside useFrame
 * so walking at 60 FPS triggers ZERO React/Zustand re-renders!
 */
export const playerPosRef = { x: -3.0, y: 34.05, z: -6.0 };

/**
 * Shared mutable touch-input ref — read directly inside useFrame
 * so Android joystick & look drag run at 60 FPS with ZERO React re-renders!
 */
export const mobileInputRef = {
  fwd: 0,
  str: 0,
  lookX: 0,
  lookY: 0,
  sprint: false,
  jumpRequested: false,
};

const PRESET_DEFAULTS: Record<GraphicsPreset, CustomGraphicsOverrides> = {
  LOW: {
    shadowsEnabled: false,
    contactShadows: false,
    aoEnabled: false,
    bloomEnabled: false,
    exposureMult: 1.0,
  },
  MEDIUM: {
    shadowsEnabled: true,
    contactShadows: false,
    aoEnabled: false,
    bloomEnabled: false,
    exposureMult: 1.0,
  },
  HIGH: {
    shadowsEnabled: true,
    contactShadows: false,
    aoEnabled: false,
    bloomEnabled: true,
    exposureMult: 1.0,
  },
  ULTRA: {
    shadowsEnabled: true,
    contactShadows: true,
    aoEnabled: true,
    bloomEnabled: true,
    exposureMult: 1.02,
  },
};

interface MansionState {
  entered: boolean;
  settingsOpen: boolean;
  timeOfDay: TimeOfDay;
  graphicsPreset: GraphicsPreset;
  gfxOverrides: CustomGraphicsOverrides;
  cameraPreset: CameraPreset;
  cameraNonce: number;
  showStats: boolean;
  loadedAssets: number;
  totalAssets: number;
  fps: number;
  drawCalls: number;
  triangles: number;
  geometries: number;
  textures: number;
  pointerLocked: boolean;
  flashlightOn: boolean;
  locationLabel: string;
  colliderReady: boolean;
  isTouchDevice: boolean;

  setEntered: (v: boolean) => void;
  setSettingsOpen: (v: boolean) => void;
  toggleSettings: () => void;
  setTimeOfDay: (t: TimeOfDay) => void;
  setGraphicsPreset: (g: GraphicsPreset) => void;
  updateGfxOverride: <K extends keyof CustomGraphicsOverrides>(
    key: K,
    val: CustomGraphicsOverrides[K]
  ) => void;
  selectCameraPreset: (c: CameraPreset) => void;
  toggleStats: () => void;
  setLoadProgress: (loaded: number, total: number) => void;
  setPerfStats: (
    fps: number,
    drawCalls: number,
    triangles: number,
    geometries?: number,
    textures?: number
  ) => void;
  setPointerLocked: (locked: boolean) => void;
  toggleFlashlight: () => void;
  setLocationLabel: (label: string) => void;
  setColliderReady: (ready: boolean) => void;
  setIsTouchDevice: (isTouch: boolean) => void;
}

export const useMansionStore = create<MansionState>((set) => ({
  entered: false,
  settingsOpen: false,
  timeOfDay: "day",
  graphicsPreset: "MEDIUM",
  gfxOverrides: { ...PRESET_DEFAULTS.MEDIUM },
  cameraPreset: "living",
  cameraNonce: 0,
  showStats: true,
  loadedAssets: 0,
  totalAssets: 1,
  fps: 60,
  drawCalls: 0,
  triangles: 0,
  geometries: 0,
  textures: 0,
  pointerLocked: false,
  flashlightOn: false,
  locationLabel: "LIVING ROTUNDA",
  colliderReady: false,
  isTouchDevice: false,

  setEntered: (entered) => set({ entered }),
  setSettingsOpen: (settingsOpen) => set({ settingsOpen }),
  toggleSettings: () => set((s) => ({ settingsOpen: !s.settingsOpen })),
  setTimeOfDay: (timeOfDay) => set({ timeOfDay }),
  setGraphicsPreset: (graphicsPreset) =>
    set({
      graphicsPreset,
      gfxOverrides: { ...PRESET_DEFAULTS[graphicsPreset] },
    }),
  updateGfxOverride: (key, val) =>
    set((s) => ({
      gfxOverrides: { ...s.gfxOverrides, [key]: val },
    })),
  selectCameraPreset: (cameraPreset) =>
    set((s) => ({
      cameraPreset,
      cameraNonce: s.cameraNonce + 1,
    })),
  toggleStats: () => set((s) => ({ showStats: !s.showStats })),
  setLoadProgress: (loadedAssets, totalAssets) => set({ loadedAssets, totalAssets }),
  setPerfStats: (fps, drawCalls, triangles, geometries = 0, textures = 0) =>
    set({ fps, drawCalls, triangles, geometries, textures }),
  setPointerLocked: (pointerLocked) => set({ pointerLocked }),
  toggleFlashlight: () => set((s) => ({ flashlightOn: !s.flashlightOn })),
  setLocationLabel: (locationLabel) => set({ locationLabel }),
  setColliderReady: (colliderReady) => set({ colliderReady }),
  setIsTouchDevice: (isTouchDevice) => set({ isTouchDevice }),
}));
