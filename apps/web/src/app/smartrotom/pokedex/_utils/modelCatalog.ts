import { createModelCatalog } from "@boffmedia/tools-pokemon/model-catalog"

export const modelAssetUrl = (path: string) => path

/** One catalog per page load: memoises the index and each species shard. */
export const modelCatalog = createModelCatalog(modelAssetUrl)
