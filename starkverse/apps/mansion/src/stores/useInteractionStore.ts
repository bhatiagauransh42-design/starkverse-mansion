import { create } from "zustand";
import type { CatalogEntry, InteractionCategory } from "@/interaction/catalog";
import { playJarvisClip, setJarvisMuted } from "@/interaction/jarvisAudio";

export type InteriorLightMode = "standard" | "workshop_boost" | "night_stealth";

export interface FocusedInteraction {
  id: string;
  archetype: string;
  category: InteractionCategory;
  prompt: string;
  distance: number;
  onTrigger?: () => void;
}

interface InteractionState {
  focused: FocusedInteraction | null;
  openDoors: Record<string, boolean>;
  inspectedItem: CatalogEntry | null;
  jarvisOpen: boolean;
  interiorLightMode: InteriorLightMode;
  armorSpotlights: boolean;
  hubRotating: boolean;
  audioMuted: boolean;
  statusBanner: string | null;

  setFocused: (f: FocusedInteraction | null) => void;
  toggleDoor: (id: string) => void;
  setAllDoors: (open: boolean, doorIds: string[]) => void;
  openInspection: (entry: CatalogEntry) => void;
  closeInspection: () => void;
  setJarvisOpen: (open: boolean) => void;
  cycleInteriorLightMode: () => void;
  setInteriorLightMode: (mode: InteriorLightMode) => void;
  toggleArmorSpotlights: () => void;
  toggleHubRotating: () => void;
  toggleAudioMuted: () => void;
  flashBanner: (msg: string) => void;
}

let bannerTimer: ReturnType<typeof setTimeout> | null = null;

export const useInteractionStore = create<InteractionState>((set, get) => ({
  focused: null,
  openDoors: {},
  inspectedItem: null,
  jarvisOpen: false,
  interiorLightMode: "standard",
  armorSpotlights: true,
  hubRotating: true,
  audioMuted: false,
  statusBanner: null,

  setFocused: (focused) => set({ focused }),

  toggleDoor: (id) =>
    set((s) => {
      const next = !s.openDoors[id];
      return { openDoors: { ...s.openDoors, [id]: next } };
    }),

  setAllDoors: (open, doorIds) => {
    const map: Record<string, boolean> = {};
    for (const id of doorIds) map[id] = open;
    playJarvisClip(open ? "peryourreq.wav" : "securityseq.wav");
    get().flashBanner(
      open
        ? "J.A.R.V.I.S. // ALL MANSION DOORS UNLOCKED"
        : "J.A.R.V.I.S. // SECURITY LOCKDOWN — ALL DOORS SEALED"
    );
    set({ openDoors: map });
  },

  openInspection: (entry) => {
    if (entry.audioClip) playJarvisClip(entry.audioClip);
    set({ inspectedItem: entry, jarvisOpen: false });
  },

  closeInspection: () => set({ inspectedItem: null }),

  setJarvisOpen: (jarvisOpen) => {
    if (jarvisOpen) playJarvisClip("welcomehome.wav");
    set({ jarvisOpen, inspectedItem: null });
  },

  cycleInteriorLightMode: () => {
    const order: InteriorLightMode[] = ["standard", "workshop_boost", "night_stealth"];
    const next = order[(order.indexOf(get().interiorLightMode) + 1) % order.length];
    playJarvisClip("peryourreq.wav");
    get().flashBanner(`INTERIOR POWER // ${next.replace("_", " ").toUpperCase()}`);
    set({ interiorLightMode: next });
  },

  setInteriorLightMode: (interiorLightMode) => {
    playJarvisClip("peryourreq.wav");
    get().flashBanner(`INTERIOR POWER // ${interiorLightMode.replace("_", " ").toUpperCase()}`);
    set({ interiorLightMode });
  },

  toggleArmorSpotlights: () => {
    const next = !get().armorSpotlights;
    playJarvisClip("whichsuit.wav");
    get().flashBanner(
      next ? "HALL OF ARMOR // BAY SPOTLIGHTS ACTIVE" : "HALL OF ARMOR // BAY SPOTLIGHTS STANDBY"
    );
    set({ armorSpotlights: next });
  },

  toggleHubRotating: () => {
    const next = !get().hubRotating;
    playJarvisClip("excellent.wav");
    get().flashBanner(
      next ? "SUIT GANTRY // ROTARY RING ENGAGED" : "SUIT GANTRY // ROTARY RING HALTED"
    );
    set({ hubRotating: next });
  },

  toggleAudioMuted: () => {
    const next = !get().audioMuted;
    setJarvisMuted(next);
    set({ audioMuted: next });
  },

  flashBanner: (msg) => {
    if (bannerTimer) clearTimeout(bannerTimer);
    set({ statusBanner: msg });
    bannerTimer = setTimeout(() => {
      set({ statusBanner: null });
    }, 3200);
  },
}));
