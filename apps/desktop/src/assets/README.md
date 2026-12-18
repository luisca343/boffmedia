# Desktop library artwork

Pack galleries take priority over bundled artwork. Icons use a separate source so a small transparent icon never becomes a full banner. The fallback mappings live in `data/gameArtwork.ts`.

- Wingull uses the project event banner and icon from `public/boffmedia/img/events/wingull`. Minecraft and Pokémon icons come from `public/boffmedia/img/games`.
- Stardew Valley and Project Zomboid use the publishers' Steam library images. [Stardew banner](https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/413150/library_hero.jpg) and [cover](https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/413150/library_600x900.jpg). [Zomboid banner](https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/108600/library_hero.jpg) and [cover](https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/108600/library_600x900.jpg).
- [Monster Hunter Wilds](https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/2246340/library_hero.jpg) uses the Steam library hero. [Hytale](https://cdn.hytale.com/5e7b9e9b50cbcd001176c5ad_1___zone_1_shadows.jpg) uses the Zone 1 screenshot from the official media gallery.
- Tool icons are local copies from `public/boffmedia/img/games/mhwilds` and `public/boffmedia/tools/mhwilds/bestiary/item-icons`. The handheld and utilities illustrations are desktop SVGs.

The third-party artwork belongs to the respective rights holders. Verify distribution permissions before publishing a release. Assets are bundled locally for offline use.
