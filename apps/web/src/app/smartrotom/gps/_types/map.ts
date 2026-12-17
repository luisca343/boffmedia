/** Plan coordinates in blocks. X is east, Z is south (Minecraft), drawn with Z growing downward. */
export type MapPoint = { x: number; z: number }

/** A road edge as the network sends it: `path` is flattened X/Z pairs, end to end. */
export type MapLink = { path: number[]; closed: boolean; broken: boolean }

export type MapNode = { x: number; z: number; label: string }

export type Viewport = { width: number; height: number }

/** Space the overlays cover (the destinations panel, the summary); the plan is fitted around it. */
export type Insets = { top: number; right: number; bottom: number; left: number }

/** Pixel transform shared by every item on one canvas. One scale on both axes: nothing is stretched. */
export type Transform = { scale: number; originX: number; originZ: number; dx: number; dy: number }

export type DestinationKind = "node" | "vehicle"

export type Destination = { id: string; name: string; meta?: string; kind: DestinationKind }
