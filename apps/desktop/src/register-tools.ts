import { registerTools } from "@boffmedia/tool-kit"
import { battlesimToolsFor } from "@boffmedia/tools-battlesim/tools"
import { hytaleTools } from "@boffmedia/tools-hytale/tools"
import { mewgenicsTools } from "@boffmedia/tools-mewgenics/tools"
import { mhwildsTools } from "@boffmedia/tools-mhwilds/tools"
import { minecraftTools } from "@boffmedia/tools-minecraft/tools"
import { miscTools } from "@boffmedia/tools-misc/tools"
import { pokemonTools } from "@boffmedia/tools-pokemon/tools"

registerTools([
  ...hytaleTools,
  ...minecraftTools,
  ...mhwildsTools,
  ...pokemonTools,
  ...mewgenicsTools,
  ...miscTools,
  ...battlesimToolsFor({ showdownProxy: false }),
])
