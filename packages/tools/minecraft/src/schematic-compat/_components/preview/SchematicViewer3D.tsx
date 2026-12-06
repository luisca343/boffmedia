"use client";

import { useCallback, useMemo } from "react";
import { Empty } from "@boffmedia/ui";
import { useToolT } from "../../../i18n";
import {
  SchematicView,
  localPlayerPos,
  useConnectionsLoader,
  useModdedModelLoader,
  useModelLoader,
  useTextureLoader,
} from "../../../engine/render";
import { selectEnv, useToolStore } from "../../_store/tool.store";
import { useCompatRender } from "./useCompatRender";

/**
 * Binds the tool's store to the shared, store-free renderer and injects the
 * conversion-only rendering concerns (diff plans, cross-game state bridging).
 */
export function SchematicViewer3D() {
  const t = useToolT("tools.schematicCompat");
  const schematic = useToolStore((s) => s.schematic);
  const isFetchingPositions = useToolStore((s) => s.isFetchingPositions);
  // Gates on the unfiltered set: "only changes" legitimately filters everything
  // out, and that must render an empty scene, not an empty state.
  const hasPositions = useToolStore((s) => s.blockPositions.length > 0);
  const littleTileGroups = useToolStore((s) => s.littleTileGroups);
  const littleTileStructures = useToolStore((s) => s.littleTileStructures);
  const selectedStructureIdx = useToolStore((s) => s.selectedStructureIdx);
  const selectedBlockId = useToolStore((s) => s.selectedBlockId);
  const layerY = useToolStore((s) => s.layerY);
  const navMode = useToolStore((s) => s.navMode);
  const setNavMode = useToolStore((s) => s.setNavMode);
  const setSelectedBlock = useToolStore((s) => s.setSelectedBlock);
  const isolate = useToolStore((s) => s.isolate);
  const showAnchor = useToolStore((s) => s.showAnchor);
  const focusIndex = useToolStore((s) => s.focusIndex);
  const focusNonce = useToolStore((s) => s.focusNonce);
  // Schematic blocks come from the source instance — resolve their textures
  // against the source registry's version (vanilla CDN) and id (mod JARs).
  // In "converted" mode, changed blocks instead resolve against the target
  // registry (the block they're being converted to).
  const sourceEnv = useToolStore(selectEnv("source"));
  const targetEnv = useToolStore(selectEnv("target"));
  const sourceReg = sourceEnv.registry;
  const targetReg = targetEnv.registry;

  // Grabbed here, outside the R3F <Canvas>: the Canvas runs its own reconciler,
  // so React context from this tree does not reach components rendered inside it.
  // We capture the loaders as values and pass them down as props instead.
  const textureLoader = useTextureLoader();
  const modelLoader = useModelLoader();
  const moddedModelLoader = useModdedModelLoader();
  const connectionsLoader = useConnectionsLoader();

  const { groups, overrides } = useCompatRender(targetReg?.gameId, connectionsLoader);

  const loaders = useMemo(
    () => ({ texture: textureLoader, model: modelLoader, moddedModel: moddedModelLoader }),
    [textureLoader, modelLoader, moddedModelLoader],
  );
  const source = useMemo(
    () => ({ version: sourceReg?.version, registryId: sourceReg?.id }),
    [sourceReg?.version, sourceReg?.id],
  );
  const target = useMemo(
    () => ({ version: targetReg?.version, registryId: targetReg?.id }),
    [targetReg?.version, targetReg?.id],
  );
  const flyLabels = useMemo(
    () => ({ clickToStart: t("preview.flyClickToStart"), controlsHint: t("preview.flyControlsHint") }),
    [t],
  );
  const handleSelect = useCallback(
    (id: string | undefined) => setSelectedBlock(id),
    [setSelectedBlock],
  );
  // Store meets renderer only here (store-free invariant): the store's
  // lightweight {index,nonce} focus request becomes the FocusRequest prop
  // scene.tsx resolves into a world-space fly-to goal.
  const focus = useMemo(
    () => (focusIndex !== null ? { index: focusIndex, nonce: focusNonce } : null),
    [focusIndex, focusNonce],
  );
  const playerAnchor = useMemo(
    () => (showAnchor ? (localPlayerPos(schematic?.offset) ?? null) : null),
    [showAnchor, schematic?.offset],
  );

  // Concat the selected structures' geometry into the single pair of arrays the
  // store-free renderer expects. Small (a structure is tens of boxes), so
  // rebuilding on selection change is cheap.
  const structureHighlight = useMemo(() => {
    if (!selectedStructureIdx || selectedStructureIdx.length === 0) return null;
    const picked = selectedStructureIdx
      .map((i) => littleTileStructures[i])
      .filter((s) => s !== undefined);
    if (picked.length === 0) return null;
    let boxLen = 0;
    let cornerLen = 0;
    for (const s of picked) {
      boxLen += s.boxes.length;
      cornerLen += s.corners?.length ?? 0;
    }
    const boxes = new Float32Array(boxLen);
    const corners = cornerLen > 0 ? new Float32Array(cornerLen) : undefined;
    // 6 bounds floats per 24 corner floats (one clip AABB per transformable box).
    const cornerBounds = cornerLen > 0 ? new Float32Array(cornerLen / 4) : undefined;
    let bo = 0;
    let co = 0;
    let cb = 0;
    for (const s of picked) {
      boxes.set(s.boxes, bo);
      bo += s.boxes.length;
      if (corners && s.corners) {
        corners.set(s.corners, co);
        co += s.corners.length;
      }
      if (cornerBounds && s.cornerBounds) {
        cornerBounds.set(s.cornerBounds, cb);
        cb += s.cornerBounds.length;
      }
    }
    return { boxes, corners, cornerBounds };
  }, [selectedStructureIdx, littleTileStructures]);

  if (!schematic) return <div className="flex h-full items-center justify-center"><Empty size="inline" title={t("preview.emptyNoSchematic")} /></div>;
  if (isFetchingPositions) return <div className="flex h-full items-center justify-center"><Empty size="inline" title={t("preview.preparing")} /></div>;
  if (!hasPositions && littleTileGroups.length === 0)
    return <div className="flex h-full items-center justify-center"><Empty size="inline" title={t("preview.noBlocks")} /></div>;

  return (
    <SchematicView
      groups={groups}
      littleTiles={littleTileGroups}
      structureHighlight={structureHighlight}
      dimensions={schematic.dimensions}
      layerY={layerY}
      selectedBlockId={selectedBlockId}
      navMode={navMode}
      onNavModeChange={setNavMode}
      onSelect={handleSelect}
      source={source}
      target={target}
      loaders={loaders}
      flyLabels={flyLabels}
      isolate={isolate}
      focus={focus}
      playerAnchor={playerAnchor}
      showNorth={showAnchor}
      northLabel={t("preview.north")}
      {...overrides}
    />
  );
}
