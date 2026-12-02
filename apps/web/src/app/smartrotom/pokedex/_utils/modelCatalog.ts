import { createModelCatalog } from "@boffmedia/tools-pokemon/model-catalog"
import { staticAssetUrl } from "@/lib/assets"

/** One catalog per page load: memoises the index and each species shard. */
export const modelCatalog = createModelCatalog(staticAssetUrl)
