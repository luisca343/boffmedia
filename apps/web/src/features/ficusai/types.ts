export type Mensaje = {
  /** Client-side id for messages created in this session (stable React key). */
  id?: string;
  /** Set on a user message whose send failed; it is kept so the player can retry. */
  status?: "failed";
  sender: "user" | "bot";
  parts: MessagePart[];
};

export type MessagePart = {
  type: "text" | "pokemonData" | "biomeList";
  content: string | PokemonStats | any;
};

export type PokemonStats = {
  name: string;
  hp: number;
  attack: number;
  defense: number;
  specialAttack: number;
  specialDefense: number;
  speed: number;
};
