"use client";

import { useMemo } from "react";
import { Empty } from "@boffmedia/ui";
import { useToolT } from "../../i18n";
import {
  SchematicView,
  localPlayerPos,
  useModdedModelLoader,
  useModelLoader,
  useTextureLoader,
} from "../../engine/render";
import { selectEnvironment, useViewerStore } from "../_store/viewer.store";

/**
 * Binds the store to the shared renderer. No {@link RenderOverrides} — a
 * read-only viewer draws the build exactly as the source file describes it, so
 * every diff-aware hook is left at its default.
 */
export function SchematicViewer3D() {
  const t = useToolT("tools.schematicViewer");
  const schematic = useViewerStore((s) => s.schematic);
  const isFetchingPositions = useViewerStore((s) => s.isFetchingPositions);
  const groups = useViewerStore((s) => s.blockPositions);
  const littleTileGroups = useViewerStore((s) => s.littleTileGroups);
  const selectedBlockId = useViewerStore((s) => s.selectedBlockId);
  const layerY = useViewerStore((s) => s.layerY);
  const navMode = useViewerStore((s) => s.navMode);
  const setNavMode = useViewerStore((s) => s.setNavMode);
  const setSelectedBlock = useViewerStore((s) => s.setSelectedBlock);
  const registry = useViewerStore(selectEnvironment).registry;
  const isolate = useViewerStore((s) => s.isolate);
  const showAnchor = useViewerStore((s) => s.showAnchor);
  const focusIndex = useViewerStore((s) => s.focusIndex);
  const focusNonce = useViewerStore((s) => s.focusNonce);

  // Read outside the R3F <Canvas>: it runs its own reconciler, so context from
  // this tree does not reach components rendered inside it — pass values down.
  const textureLoader = useTextureLoader();
  const modelLoader = useModelLoader();
  const moddedModelLoader = useModdedModelLoader();

  const loaders = useMemo(
    () => ({ texture: textureLoader, model: modelLoader, moddedModel: moddedModelLoader }),
    [textureLoader, modelLoader, moddedModelLoader],
  );
  const source = useMemo(
    () => ({ version: registry?.version, registryId: registry?.id }),
    [registry?.version, registry?.id],
  );
  const flyLabels = useMemo(
    () => ({ clickToStart: t("preview.flyClickToStart"), controlsHint: t("preview.flyControlsHint") }),
    [t],
  );
  // Store meets renderer only here (store-free invariant).
  const focus = useMemo(
    () => (focusIndex !== null ? { index: focusIndex, nonce: focusNonce } : null),
    [focusIndex, focusNonce],
  );
  const playerAnchor = useMemo(
    () => (showAnchor ? (localPlayerPos(schematic?.offset) ?? null) : null),
    [showAnchor, schematic?.offset],
  );

  if (!schematic) return <div className="flex h-full items-center justify-center"><Empty size="inline" title={t("preview.emptyNoSchematic")} /></div>;
  if (isFetchingPositions) return <div className="flex h-full items-center justify-center"><Empty size="inline" title={t("preview.preparing")} /></div>;
  if (groups.length === 0 && littleTileGroups.length === 0)
    return <div className="flex h-full items-center justify-center"><Empty size="inline" title={t("preview.noBlocks")} /></div>;

  return (
    <SchematicView
      groups={groups}
      littleTiles={littleTileGroups}
      dimensions={schematic.dimensions}
      layerY={layerY}
      selectedBlockId={selectedBlockId}
      navMode={navMode}
      onNavModeChange={setNavMode}
      onSelect={setSelectedBlock}
      source={source}
      loaders={loaders}
      flyLabels={flyLabels}
      stageId="schview-stage"
      isolate={isolate}
      focus={focus}
      playerAnchor={playerAnchor}
      showNorth={showAnchor}
      northLabel={t("preview.north")}
    />
  );
}
