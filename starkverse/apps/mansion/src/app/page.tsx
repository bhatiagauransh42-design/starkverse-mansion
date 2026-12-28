"use client";

import dynamic from "next/dynamic";
import { StarkHUD } from "@/ui/StarkHUD";
import { InteractionOverlay } from "@/ui/InteractionOverlay";
import { StarkLoadingScreen } from "@/ui/StarkLoadingScreen";
import { StarkSettingsModal } from "@/ui/StarkSettingsModal";

const MansionExperience = dynamic(
  () => import("@/experience/MansionExperience").then((m) => m.MansionExperience),
  { ssr: false }
);

export default function HomePage() {
  return (
    <main className="relative h-screen w-screen overflow-hidden bg-stark-bg">
      <MansionExperience />
      <StarkLoadingScreen />
      <InteractionOverlay />
      <StarkSettingsModal />
      <StarkHUD />
    </main>
  );
}
