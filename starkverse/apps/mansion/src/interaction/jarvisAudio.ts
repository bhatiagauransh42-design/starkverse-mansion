"use client";

let currentAudio: HTMLAudioElement | null = null;
let muted = false;

export function setJarvisMuted(flag: boolean) {
  muted = flag;
  if (muted && currentAudio) {
    currentAudio.pause();
    currentAudio = null;
  }
}

export function isJarvisMuted(): boolean {
  return muted;
}

export function playJarvisClip(filename: string, volume = 0.55) {
  if (muted || typeof window === "undefined") return;
  try {
    if (currentAudio) {
      currentAudio.pause();
      currentAudio.currentTime = 0;
    }
    const audio = new Audio(`/audio/jarvis/${filename}`);
    audio.volume = volume;
    currentAudio = audio;
    audio.play().catch(() => {
      // Autoplay blocked prior to user gesture; safe to ignore
    });
  } catch {
    // Ignore audio errors in headless environments
  }
}
