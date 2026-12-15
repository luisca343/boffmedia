// The colour a guess is tinted by its primary type, so each row reads at a glance. The
// arcade draws its own marker and never ships Pokémon assets. Data-driven fills, applied
// inline — the sanctioned raw-hex exception (the canvas's `--gc` per type).
const TYPE_TONE: Record<string, string> = {
  normal: "#c9c2b0",
  fire: "#ff7a3c",
  water: "#5fa8ff",
  electric: "#ffd23c",
  grass: "#6fd37a",
  ice: "#9fe8f2",
  fighting: "#e0573f",
  poison: "#b56fe0",
  ground: "#d9a45a",
  flying: "#a9b8ff",
  psychic: "#ff6fa8",
  bug: "#b5d33c",
  rock: "#c2a468",
  ghost: "#8f7ad6",
  dragon: "#7f8cff",
  dark: "#8a7a70",
  steel: "#b8c4cc",
  fairy: "#ffa9d6",
}

export const toneForType = (type: string | undefined) => TYPE_TONE[type ?? ""] ?? "#3a1d12"
