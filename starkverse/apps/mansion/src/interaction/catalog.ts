export type InteractionCategory =
  | "door"
  | "jarvis_terminal"
  | "armor_suit"
  | "artifact"
  | "elevator"
  | "environment_control"
  | "garage_bay";

export interface CatalogEntry {
  archetype: string;
  title: string;
  subtitle: string;
  category: InteractionCategory;
  actionVerb: string;
  audioClip?: string;
  specs?: { label: string; value: string }[];
  description?: string;
}

export const INTERACTION_CATALOG: Record<string, CatalogEntry> = {
  stark_mk2: {
    archetype: "stark_mk2",
    title: "MARK II — FLIGHT PROTOTYPE",
    subtitle: "Hall of Armor • Bay 01",
    category: "armor_suit",
    actionVerb: "Inspect Mark II Armor",
    audioClip: "whichsuit.wav",
    specs: [
      { label: "ALLOY", value: "Chromed Titanium-Nickel" },
      { label: "POWER", value: "Arc Reactor Mk II (3.0 GJ/s)" },
      { label: "FLIGHT CEILING", value: "85,000 ft (Icing Threshold)" },
      { label: "STATUS", value: "DISPLAY / DECOMMISSIONED" },
    ],
    description:
      "First full-body flight-capable exo-armor fabricated at Malibu Point. Served as the aerodynamic testbed for control surfaces, boot thrusters, and HUD telemetry.",
  },
  stark_mk3: {
    archetype: "stark_mk3",
    title: "MARK III — COMBAT EXOSYSTEM",
    subtitle: "Hall of Armor • Bay 02",
    category: "armor_suit",
    actionVerb: "Inspect Mark III Armor",
    audioClip: "whichsuit.wav",
    specs: [
      { label: "ALLOY", value: "Gold-Titanium Tactical Matrix" },
      { label: "ORDNANCE", value: "Repulsors, Unibeam, Micro-Darts" },
      { label: "ICING FIX", value: "Seraphim Satellite Alloy" },
      { label: "STATUS", value: "COMBAT ARCHIVE" },
    ],
    description:
      "First combat-deployed gold-titanium Iron Man armor. Resolved high-altitude icing while integrating palm repulsor stabilization and shoulder micro-munitions.",
  },
  stark_mk4: {
    archetype: "stark_mk4",
    title: "MARK IV — MODULAR ARMOR",
    subtitle: "Hall of Armor • Bay 03",
    category: "armor_suit",
    actionVerb: "Inspect Mark IV Armor",
    audioClip: "whichsuit.wav",
    specs: [
      { label: "ALLOY", value: "Lightened Gold-Titanium Composite" },
      { label: "GANTRY", value: "Automated Mechanical Assembly" },
      { label: "POWER", value: "Palladium Core RT" },
      { label: "STATUS", value: "STANDBY" },
    ],
    description:
      "Refined geometric plating and reduced actuator mass over the Mark III, engineered for rapid automated gantry removal inside the Malibu workshop.",
  },
  stark_mk5: {
    archetype: "stark_mk5",
    title: "MARK V — SUITCASE EMERGENCY ARMOR",
    subtitle: "Hall of Armor • Bay 04",
    category: "armor_suit",
    actionVerb: "Inspect Mark V Armor",
    audioClip: "whichsuit.wav",
    specs: [
      { label: "CONFIGURATION", value: "Accordion Micro-Scale Plating" },
      { label: "DEPLOY MASS", value: "31.4 kg Portable Case" },
      { label: "PRIMARY", value: "Palm Repulsors & Chest RT" },
      { label: "STATUS", value: "FIELD ARCHIVE (MONACO)" },
    ],
    description:
      "Portable rapid-deployment emergency armor folding into an articulated briefcase chassis for immediate civilian-to-combat transition.",
  },
  stark_immk42: {
    archetype: "stark_immk42",
    title: "MARK XLII — AUTONOMOUS PREHENSILE SUIT",
    subtitle: "Sub-Basement Suit Hub • Primary Gantry",
    category: "armor_suit",
    actionVerb: "Inspect Mark XLII Armor",
    audioClip: "whichsuit.wav",
    specs: [
      { label: "PROPULSION", value: "48 Independent Micro-Thruster Pieces" },
      { label: "TRACKING", value: "Sub-Dermal Neural Transponders" },
      { label: "POWER", value: "Distributed Micro-RT Cells" },
      { label: "STATUS", value: "ACTIVE CALIBRATION" },
    ],
    description:
      "Prototype prehensile armor engineered inside the Malibu sub-basement hub. Each armor component flies independently and locks onto subcutaneous tracking beacons.",
  },
  hub: {
    archetype: "hub",
    title: "SUB-BASEMENT ROTARY SUIT GANTRY",
    subtitle: "Deep Workshop • Automated Assembly Ring",
    category: "environment_control",
    actionVerb: "Toggle Suit Hub Rotation",
    audioClip: "peryourreq.wav",
  },
  arc_reactor: {
    archetype: "arc_reactor",
    title: "MINIATURE ARC REACTOR — MK I",
    subtitle: "Upper Suite • Memorial Display",
    category: "artifact",
    actionVerb: "Inspect Mk I Arc Reactor",
    audioClip: "accessing.wav",
    specs: [
      { label: "INSCRIPTION", value: "Proof That Tony Stark Has A Heart" },
      { label: "CORE", value: "Palladium Ionization Ring" },
      { label: "OUTPUT", value: "3.0 Gigajoules / sec" },
      { label: "ORIGIN", value: "Afghanistan Cave Fabrication" },
    ],
    description:
      "Original hand-built palladium core miniature arc reactor mounted in glass display casing by Pepper Potts.",
  },
  captain_america_shield: {
    archetype: "captain_america_shield",
    title: "VIBRANIUM SHIELD PROTOTYPE",
    subtitle: "Stark Howard Archive • SSR Artifact",
    category: "artifact",
    actionVerb: "Inspect Vibranium Shield",
    audioClip: "accessing.wav",
    specs: [
      { label: "COMPOSITION", value: "Wakandan Vibranium-Steel Matrix" },
      { label: "DIAMETER", value: "0.76 m" },
      { label: "KINETIC ABSORPTION", value: "99.94%" },
    ],
    description:
      "Strategic Scientific Reserve metallurgical specimen archived in Tony Stark's upper trophy gallery.",
  },
  captain_america_helmet: {
    archetype: "captain_america_helmet",
    title: "TACTICAL AVENGER HELMET",
    subtitle: "Upper Trophy Suite",
    category: "artifact",
    actionVerb: "Inspect Tactical Helmet",
    audioClip: "accessing.wav",
    specs: [{ label: "CLASSIFICATION", value: "Avengers Equipment Archive" }],
    description: "Reinforced composite combat headgear stored in the upper display gallery.",
  },
  infinity_gauntlet: {
    archetype: "infinity_gauntlet",
    title: "CONTAINMENT GAUNTLET MATRIX",
    subtitle: "Upper Trophy Suite • High-Energy Research",
    category: "artifact",
    actionVerb: "Inspect Containment Gauntlet",
    audioClip: "accessing.wav",
    specs: [
      { label: "HOUSING", value: "Uru / Titanium-Gold Lattice" },
      { label: "CONTAINMENT", value: "6 Singularities Rated" },
    ],
    description: "Experimental cosmic energy containment housing displayed in the upper research vault.",
  },
  iron_gauntlet: {
    archetype: "iron_gauntlet",
    title: "STARK NANO-GAUNTLET PROTOTYPE",
    subtitle: "Upper Trophy Suite • Stark R&D",
    category: "artifact",
    actionVerb: "Inspect Stark Nano-Gauntlet",
    audioClip: "accessing.wav",
    specs: [
      { label: "ARCHITECTURE", value: "Mark LXXXV Nanotech Channels" },
      { label: "FABRICATOR", value: "Stark Industries Malibu R&D" },
    ],
    description: "Stark-engineered articulated nano-containment gauntlet with adaptive energy conduits.",
  },
  chitauri_scepter: {
    archetype: "chitauri_scepter",
    title: "CHITAURI ENERGY SCEPTER",
    subtitle: "Upper Trophy Suite • NY Incident",
    category: "artifact",
    actionVerb: "Inspect Chitauri Scepter",
    audioClip: "accessing.wav",
    specs: [
      { label: "RESONANCE", value: "Tesseract Gamma-Phase Signature" },
      { label: "CONTAINMENT", value: "Passive Field Active" },
    ],
    description: "Recovered extraterrestrial phase scepter analyzed for neural and quantum energy signatures.",
  },
  loki_helmet: {
    archetype: "loki_helmet",
    title: "ASGARDIAN CEREMONIAL HELM",
    subtitle: "Upper Trophy Suite • NY Incident",
    category: "artifact",
    actionVerb: "Inspect Asgardian Helm",
    audioClip: "accessing.wav",
    specs: [{ label: "ALLOY", value: "Non-Terrestrial Gold Alloy" }],
    description: "Recovered horned ceremonial helm from the Battle of New York.",
  },
  ironman_briefcase: {
    archetype: "ironman_briefcase",
    title: "MARK V PORTABLE SUITCASE CHASSIS",
    subtitle: "Workshop Storage",
    category: "artifact",
    actionVerb: "Inspect Mark V Suitcase",
    audioClip: "accessing.wav",
    specs: [{ label: "DEPLOYMENT", value: "Biometric Dual-Latch Trigger" }],
    description: "Collapsed transport configuration of the Mark V emergency field armor.",
  },
  stark_jarvis: {
    archetype: "stark_jarvis",
    title: "J.A.R.V.I.S. HOLOGRAPHIC TERMINAL",
    subtitle: "Just A Rather Very Intelligent System",
    category: "jarvis_terminal",
    actionVerb: "Access J.A.R.V.I.S. Terminal",
    audioClip: "welcomehome.wav",
  },
};

export function describeDoor(archetype: string): string {
  const a = archetype.toLowerCase();
  if (a.includes("lab_door")) return "Sub-Basement Blast Door";
  if (a.includes("garage_door")) return "Underground Garage Bay Door";
  if (a.includes("ent_door") || a.includes("frontdoor")) return "Mansion Entrance Door";
  if (a.includes("upstairs_door")) return "Upper Suite Door";
  if (a.includes("starkgate")) return "Perimeter Security Gate";
  return "Interior Architectural Door";
}
