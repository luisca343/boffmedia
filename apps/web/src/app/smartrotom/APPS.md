# SmartRotom Apps

SmartRotom is a Pixelmon/Minecraft companion app styled as a cellphone UI. Each "app" is a route under `/smartrotom/` and represents a distinct feature available to players on the server.

Apps are registered in the database (`rotom_apps` table) and assigned to players. Their order is configurable per user via drag-and-drop on the home screen.

---

**Audited 2026-08-23** against the code — the Status lines below reflect what the route actually renders today, not what is planned. A "Stub" renders a heading and nothing else.

---

## App Directory

### Admin (absorbed into Gobierno de Teras)
**Route:** `/smartrotom/gobierno/admin/*` (was `/smartrotom/admin`)  
**Status:** Active — moved, not standalone  
The old standalone Admin panel was absorbed as the "Administración" department of the
Gobierno de Teras app (`/smartrotom/gobierno`), gated behind `WINGULL2_ADMIN` in addition to
the base `WINGULL2_GOBIERNO` role. Reached via the Gobierno sidebar, not a home-screen tile of its
own — its 8 tools: Jugadores, Megafonía (ex ArceuSpeak), Notificaciones (ex NotifyBell),
Señalización (ex carteles/OGT Explorer), Skins NPC, Apps de jugador, Rendimiento, Actividad
(ex logs). The `rotom_apps` row that used to link a home-screen tile to `/smartrotom/admin`
still needs a manual DB update — see the migration notes for this change.

### Gobierno — Urbanismo subsection
**Routes:** `/smartrotom/gobierno/zonas` · `/smartrotom/gobierno/parcelas`  
**Status:** Active — staff management tools  
The Gobierno (Government of Teras) app contains an Urbanismo (Urban Planning) section where
government staff manage in-game land and property data. Two core tools:

**Zonas** (`/smartrotom/gobierno/zonas`): Land-use directory showing municipios (towns) and
their sectors (zonas). Staff create new zonas with `POST /smartrotom/gobierno/urbanismo/zonas`,
update zona metadata with `PATCH /smartrotom/gobierno/urbanismo/zonas/:id`, and view occupancy
derived from the parcelas list. Each zona tracks occupancy (number of owned plots) and total
parcela count. A separate "zonas reguladas" overlay (Spawn/Mercado/PvP/Evento) has no database
backing and is not rendered. **Q12 (open):** Whether staff can also manage zonas via in-game
commands is unknown — the web UI is the only documented path to observe.

**Parcelas** (`/smartrotom/gobierno/parcelas`): WorldGuard plot registry (the catastro). Staff
view all tracked plots, filter by town/zona/status, and update status via `PATCH
/smartrotom/gobierno/urbanismo/parcelas/:regionId` (the WorldGuard region id, not a numeric row id). A plot's status field records: `ocupada`
(owned), `vacante` (for sale), `embargada` (seized), `subasta` (at auction). Plots with no
gobierno metadata yet (`id === null`) arrive with status `sin_registrar` and cannot be PATCHed
until registered through another path. The register implements filtering by town, zona, and
status, and renders a table of all parcelas with owner, coordinates, and editable status.

**API Controllers:**
- `smartrotom/gobierno/urbanismo` controller (POST/GET/PATCH zonas; POST/GET/PATCH/DELETE
  parcelas; auction management with PlaceBidDto; bidding and closure)
- Service layer: `UrbanismoService` handles CRUD, validation, and Socket.io event broadcasts
  to watching clients
- Database: Drizzle tables `gobiernoZonas`, `gobiernoParcelas`, `gobiernoSubastas` in
  `apps/api/src/_db/schema/SmartRotomGobierno.ts` (which also holds denuncias, multas,
  patrullas, bitacora and tasas for the other Gobierno sections)

**Capabilities:** Both tools are web UI only — staff manage plots and land from this admin
dashboard. The tools require authentication and the `WINGULL2_GOBIERNO` role (+ `WINGULL2_ADMIN` for
administrative functions). No offline support.

---

### Gobierno — Oficios
`OficiosTab.tsx` joins Población › Oficios to its queries; `OficiosBoard.tsx` draws the trades and is what the catalogue
shows. `_utils/oficios.ts` decides what can be said about the game server's list. The styles are in `oficios.css`.

### Gobierno — Empleo
**Route:** `/smartrotom/gobierno/empleo` (`?ver=` picks the tab, `?id=` a record). `/smartrotom/trabajos` redirects here.  
Where work is **taken**. What happens on the road (loading, delivering, leaving the vehicle, being paid) is in Movilidad. All of it comes from Teras through `ROAD_DISPATCH`; the web has no API or table of its own for it, and outside the game the tabs say so.

- **Ofertas:** the parcel of the nearest depot, with its price, and one row for each kind of cargo, whose price the server works out when the player asks. A player carries one job at a time.
- **Transporte público:** the stops and the buses of each line, and the shifts for those with the bus driver trade.
- **Contratos:** shipments between two players. Publishing is done in two steps: the server works out the terms, the player reads them and then publishes. The goods are the first slots of the player's hotbar. The recipient goes by uuid, so the contract also works while they are offline.
- **Mis oficios:** what each trade allows. Whether the reader has one is only shown to officials: nobody else can read it from the API today.

The readings are pure and tested in `trabajos/_utils` (`job.ts`, `contract.ts`, `bus.ts`, `draft.ts`, `route.ts`); `trabajos/_hooks/useDispatch.ts` is the one conversation with the dispatch, also used by the rental. Only readings repeat: an action is sent once, and when its answer is lost the app reads again.

### Gobierno — Red viaria
**Route:** `/smartrotom/gobierno/admin/senalizacion` (`?tab=plano|vias|senales|conservacion|historial`, `?id=` opens one sign)  
**Status:** Active  
The road network of Teras for `WINGULL2_ADMIN`. `RedViaria.tsx` joins the page to `useViariaDesk`; `viaria/ViariaBoard.tsx`
draws it and knows nothing of where the desk comes from, so the catalogue runs the same screen on sample data.

- **Plano:** the network with its reports, works and signs. A stretch says why it is shut and what shutting it costs (the
  way round, the towns left without a road); a roundabout numbers its exits as the GPS does; a trip can be tried out.
- **Vías:** each road by code, its map and its line from end to end with the kilometre of every junction.
- **Inspección:** the file of a road or a stretch counts what is registered there and lists what is damaged or missing,
  each with its report or the way to open one. It never says that nothing else is wrong.
- **Señales:** direction signs, written and drawn as they hang, and road equipment, with its state on the ground.
- **Conservación:** reports and works in one list. A file says what is left and offers the next step.
- **Historial:** what changed, from what to what, who did it and why.

**Rules worth keeping:**
- The network is read from the game (`ROAD_MAP_GET`). Outside it only Señales and Historial show: there is no copy.
- The registers go first, the closure in the game after, naming its work or report. One that could not be placed is shown
  and retried from a fresh read. Every write carries the revision that was read and is never forced.
- Ending a work lifts its own closure only. The cut of a report stays until the report is solved, and then the road is
  reopened by hand.
- The road of a stretch comes from `via` on each link. A junction's inner name (`J9`) is never shown.
- The former nine tabs still open the section where each of them lives now.

---

### Arcade
**Route:** `/smartrotom/arcade`  
**Status:** Active  
Mini-game hub. Screens: Hoy (hub), Racha (streak), Premios (Cajas `/loot`, Objetos `/coleccion`, Entregas `/entregas`) and Ajustes. Games: Squirdle, Voltorb Flip, Typedoku and Puzle (Laberinto removed; `/maze` redirects to Hoy). One daily claim per day (06:00 Madrid) on a seven-day streak that pays out boxes, items, coins, PokéDólares and Pokémon.

**Planned improvements:**
- BattleSim mini-game port (explore viability)
- Seasonal tournament mode for existing games

---

### Bidkea
**Route:** `/smartrotom/bidkea`  
**Status:** Active  
Furniture store («Tablero», IKEA-inspired). Players browse furniture pieces, inspect each one in 3D, pay a basket once with StarBank and collect the pieces in game through the Caja (Recogida). Furniture only: outfits and wearables moved to Pull&Bewear. Kept off (`rotom_apps` row `active = 0`) until the delivery proof passes on dev.

---

### Cámara
**Route:** `/smartrotom/camara`  
**Status:** Active  
In-game screenshot camera integration. Allows players to take and view photos from within Minecraft using the MCEF bridge. Supports screenshot capture with/without UI, gallery view, and a screenshot preview dialog.

**Planned sub-sections:**
- **Álbum** — Pokémon collection album living at `/smartrotom/camara/album`. Shows the full server-available Pokédex as a collection grid. Each entry has three states: unseen / seen / caught / shiny caught. Completion-driven feature for collectors.
  - Filter by type, generation, biome, egg group
  - Progress bars: overall %, per-type %, recently added entries
  - Shiny showcase: highlight your rarest catches
  - Share card: "I completed my Bug-type album!" → one-tap share to Rooker
  - Data sourced from the same Pokédex registry already tracked in `/smartrotom/pokedex/registro`

---

### ChatApp
**Route:** `/smartrotom/chatapp`  
**Status:** Active  
Real-time in-game chat application. Enables player-to-player and group messaging within the SmartRotom interface.

---

### Cinder ⭐ New
**Route:** `/smartrotom/cinder`  
**Status:** Stub, and now unreachable — hidden by default since 2026-09-04 (`_config/hidden-apps.ts`, reason `archived`). Nothing was deleted.  
Breeding tool app inspired by "Tinder"-style swipe mechanics. Helps players find compatible Pokémon for breeding by matching IVs, natures, egg groups, and other criteria.

**UX flow:**
1. Choose your target — what Pokémon + stat spread do you want to produce
2. App scans your PC box and scores every Pokémon by breeding relevance
3. Top candidates presented for selection — swipe/pick a breeding pair
4. Result preview: expected IV spread, probability of hitting target, generations needed
5. Held item recommendations: Destiny Knot (pass 5 IVs), Everstone (pass nature), Power items (pin specific IV)
6. One-tap chain planner: if 3+ generations are needed, shows the full chain step-by-step

**Planned features:**
- Pull Pokémon directly from the player's PC box via PC integration
- Egg group compatibility check (using `@pkmn` libraries)
- Hidden ability inheritance rules (female or Ditto required)
- Masuda method indicator when a foreign-language Ditto is detected
- Breeding chain calculator with generation-by-generation breakdown
- Cross-link to Pokédex egg group entries ("Other Pokémon in this egg group")
- Cross-link to Wigglypop ("Ditto not in your PC? Find one on the market")
- EV training suggestion for the target build once breeding is done

---

### FurretToday
**Route:** `/smartrotom/furrettoday`  
**Status:** Active  
News and daily events feed, themed around Furret. Shows server news, event announcements, and daily content for players.

**Planned sub-sections:**
- **Eventos** — Structured event calendar at `/smartrotom/furrettoday/eventos`. FurretToday becomes a two-tab app: *Noticias* (news feed) + *Eventos* (calendar). No separate home screen slot needed for events.
  - Calendar view + list view, filterable by type: Competitive, Shiny Hunt, Social, Seasonal
  - Countdown timer per event
  - "Recordatorio" reminder feature: sends a notification (via Rooker notification layer) before the event starts
  - Integration with Misiones: event-exclusive missions surface with an event badge during active events
  - Integration with Karts: upcoming races appear in the Eventos calendar

---

### Movilidad
**Route:** `/smartrotom/movilidad`  
**Status:** Built, in-game only. `/smartrotom/gps`, `/smartrotom/garaje` and `/smartrotom/alquileres` redirect to their section, so older tiles and links keep working.  
One app for getting around, with three sections kept in the URL (`movilidad/_utils/place.ts`): **Ir a** (no query), **Mis vehículos** (`?seccion=vehiculos`, receipts at `&ver=recibos`) and **Conseguir uno** (`?seccion=conseguir&ver=concesionario|segunda-mano|alquiler`). The screens live in `movilidad/`; `gps/` and `garaje/` hold the map planner, the vehicle panels and the hooks they are built from, and no longer have pages of their own.

**Ir a** is the route planner over the public Wingull network (`roadNetwork()`, read only: never `ROAD_MAP_APPLY`) with the real player position (`readPlayerPosition()`, never the placeholder). Destinations are advertised, labelled nodes, one row per town, filtered by towns, villas and sights, plus the holder's private vehicle rows. They are sorted by road distance, worked out in the app; someone up to 600 blocks from a road is still told distances. Preview and start use `ROAD_ROUTE_PREVIEW`, `ROAD_ROUTE_START`, `ROAD_ROUTE_STATE` and `ROAD_ROUTE_STOP`. The steps are read from the path Teras drew (`services/mcef/roads/trip.ts`) with the same turn and exit rules as the in-game sign; a path that is not on the network the phone holds shows its totals without steps. `RoadPreview.from` is the place the player is heading to, so «Desde» is worked out from the position instead. During a trip the sign takes the place of the app's bar; «Buscar otro destino» keeps the trip running, and a new one replaces it only when the server accepts it. When the car is off road the trip ends on foot. Day or night is remembered in `localStorage` (`smartrotom.gps.night`) for the whole app.

**Mis vehículos** lists what the player owns, has on hire, is lent and drives for a service, served by the Teras contract v1 (`ROAD_CAPABILITIES`, `ROAD_GARAGE_GET`, `ROAD_MARK_SET`, `ROAD_SERVICE`, `ROAD_DISPATCH`). The state is «Localizado» or «Última posición», never a relative time. «Cerca de {pueblo}» is worked out from the public road network; the server never sends a place name. The card opens «Aparcar y guardar» (the player picks the car park, the server assigns the bay), «Pedir la grúa» (a quote first, then the confirmation), «Prestar llaves», «Vender» and, for service vehicles, the loan to another driver. Every write carries a single-use ticket and is never retried: when the answer is lost the app only reads again and says so. «Marcar» keeps several local marks; one JourneyMap marker is active at a time. «Llévame» hands the destination to **Ir a** through an in-memory value (no URL, no storage). «Recibos e historial» holds the dealer's orders and the models the player has driven.

**Conseguir uno** shows the dealer's models (bought at its counter, never in the phone), the second-hand adverts (signed in person) and the rental of a scooter or a boat (`_utils/rental.ts` reads the same actions as `trabajos/_components/model.ts`). Without a dealer, a market or a rental on the server each shop says so. An old Teras shows «Actualiza Teras» with the classic garage button (`openGarage()`).

**En curso** is the bar at the foot of every section: the job (`useJob`), the tow (`useTow`) and the vehicle on hire, the most pressing first and the rest behind «+n». It leaves during a trip. The job opens over the map at `?ver=encargo` with its stages and the actions the server allows now; «Llévame» hands the next place to **Ir a**. Teras sends the exact spot of a parcel, but of a cargo only once it is loaded and of a contract never, so those are reached through the published town of the same name.

The vehicle art, the road map, the shields and the stages come from the road kit in `components/smartrotom/vial`, shared by the road apps.  
**Registration:** the `rotom_apps` row is the owner's; the code adds no migration or seed.

---

### Guías ⭐ New
**Route:** `/smartrotom/guias`  
**Status:** Stub, and now unreachable — hidden by default since 2026-09-04 (`_config/hidden-apps.ts`, reason `archived`). Nothing was deleted.  
Tutorial and guide library for players. Hosts written guides, tips, and how-to articles covering server mechanics, Pixelmon gameplay, and SmartRotom features.

**Planned sub-sections:**
- **Crafting** — Pixelmon-specific crafting recipes: Apricorn Pokéballs, fossil restoration machines, held items, evolution stones. Searchable by output item or by ingredient. Lives at `/smartrotom/guias/crafting`.

**Planned features:**
- Category browser: Breeding, Combat, Items, Locations, Crafting, Server Rules, SmartRotom How-To
- Staff-curated content authored in Markdown with image support (rich content stored backend-side)
- Full-text search across all guides
- Difficulty tags: Beginner / Intermediate / Advanced
- Deep-links into guide context from other apps:
  - Pokédex entry → "Guide: how to catch this Pokémon"
  - Wigglypop item listing → "Guide: how to craft this item"
  - Cinder pair result → "Guide: breeding chain for this species"
- Crafting sub-section cross-links: rare ingredients with Wigglypop price indicator ("this item costs ~X stars on the market")
- "Suggested for you" based on player progression (new player sees basics first)

---

### Karts ⭐ New
**Route:** `/smartrotom/karts`  
**Status:** Stub on the web, but the API is live. Hidden by default since 2026-09-04 (`_config/hidden-apps.ts`, reason `pending-build` — scheduled, unlike the archived stubs).  
The backend already serves `POST /smartrotom/karts/carrera`, `GET /ranking` and `GET /stats/:uuid`; the page renders nothing but a heading. The frontend is what is missing here, not the data.

Racing companion app. Displays available kart races, circuits, personal best times, leaderboards, and upcoming race events on the server.

**Data flow:** Lap times and race results are submitted by the server plugin after each race finishes. The app is read-only for players; staff manages circuits and events.

**Planned features:**
- Circuit catalog: name, biome/theme, length, difficulty rating, preview image
- Global leaderboard per circuit + personal best with delta vs. your previous record
- Season standings: points, wins, podium count, star reward for top finishers
- Live race indicator: when a race is in progress, show a live view with current lap/position (via Socket.io)
- Event calendar (surfaces in FurretToday/Eventos): upcoming races with countdown and how-to-join instructions (in-game command)
- Race history: personal results per circuit with a podium summary
- Post-race results view: full finishing order, fastest lap, time gaps

---

### Liga
**Route:** `/smartrotom/liga`  
**Status:** Active (expanding)  
Pokémon League tracker. Shows trainer ranking and competitive status, collected gym badges, battle replays (via Camara Lucha sub-route), and progress through the server's official league structure.

**Planned sub-sections:**
- **Torneos** (`/smartrotom/liga/torneos`) — Tournament bracket viewer.
  - Bracket types: single elimination, double elimination, Swiss, round-robin
  - Active bracket visualization with results filled in as matches complete
  - Player sign-up flow: tournament opens → register in app → bracket generated
  - Staff controls bracket generation and result entry (from Admin app)
  - Season history with champion records
- **Raids** (`/smartrotom/liga/raids`) — Raid boss tracker. *(if implemented)*
  - Active raid bosses: name, level tier, difficulty stars, rewards
  - Player count needed + current sign-ups
  - Join code or in-game location
  - Countdown to raid expiry
- **Gimnasios** (`/smartrotom/liga/gimnasios`) — Gym leader directory.
  - Each gym: leader profile, type specialization, current team (staff-updated), badge image
  - Personal badge progress per player (same data source as Pasaporte badge wall)
  - "Challenger" status: whether you've beaten this gym or have an open challenge

**Planned improvements:**
- ELO/rating graph over time (line chart per season)
- Battle replay list with player and Pokémon tagging (linked from Camara Lucha records)
- Full badge wall independent of Pasaporte — both share the same data

---

### Mapa *(redirect)*
**Route:** `/smartrotom/mapa`  
**Status:** Active (external redirect)  
Embeds the external Wingull map at `https://mapawingull.boffmedia.es` using the `WebExterna` component. Shows the interactive server world map with biome zones, spawn locations, and points of interest. Lives inside the `(redirects)` route group — not a database-registered app; its URL is opened directly.

---

### MewTube
**Route:** `/smartrotom/mewtube`  
**Status:** Active  
YouTube viewer that leads with the server's own content: home (featured, continue watching, server rails, weekly ranking, trending), search, channels (`/channel/[id]`), watch page (`/video/[id]`, optional `?list=`), Cortos (`/shorts`), Biblioteca (`/library`: watch later, likes, history, following; `/history` redirects there) and staff source curation (`/admin`, WINGULL2_ADMIN). YouTube data comes through the server proxy `/api/youtube` (allow-listed, key server-side); account data (follows, saved videos, history, ranking, server rails) through the API module `smartrotom/media`. Server rails read `rotom_media_sources`: empty table, no rails. History is per account for players and device-only otherwise, imported once on first sign-in. Persistent mini-player while browsing. Own kit in `mewtube/_components/ui`, tokens `mtb-*` (`.mtb-app`); nothing visual is shared with MewTwitch. Every data region shows loading, empty, error (with code) or offline. Inside the game, a failing player falls back to thumbnail, title, a youtube.com link and "Copiar enlace". Server comments, alerts and Watch Party were removed on 2026-12-07; YouTube comments are read-only.

---

### MewTwitch
**Route:** `/smartrotom/mewtwitch`  
**Status:** Active  
Twitch viewer that leads with the server's creators: home (live wall of linked players, directory, categories), categories (`/categories`, `/game/[id]`), search, live room with **read-only** chat (`/stream/[channel]`), channel (`/user/[username]`) with next stream, VODs and clips, Clips feed (`/clips`, `/clip/[id]`) and account history (`/history`). Twitch data comes through `GET /api/twitch/helix?endpoint=<name>` (validated, cached in memory); follows, history and the creators wall through the API module `smartrotom/media`. Players link Twitch from /perfil and opt in to the wall; only identity and consent are stored, never a Twitch token. Persistent mini-player; in the 854x432 game window it folds to one row. Own kit in `mewtwitch/_components/ui`, tokens `mtw-*` (`.mtw-app`). Same states as MewTube plus chat (connecting, open, reconnecting) and stream (live, ended, offline). Inside the game, a failing player falls back to thumbnail, title, a twitch.tv link and "Copiar enlace". Chat sending, go-live alerts and Watch Party were removed on 2026-12-07.

---

### Mina
**Route:** `/smartrotom/mina`  
**Status:** Active  
Mining idle/clicker game. Players excavate resources, claim drops, track rankings, and view their digging history. Includes a dedicated CSS theme (`mina.css`).

---

### Misiones
**Route:** `/smartrotom/misiones`  
**Status:** Active — improvements planned  
Mission and quest tracker. Displays active and completed missions for the player, with progress tracking, types, and utilities for managing server quest content.

**Planned improvements:**
- Mission chain / story arc support (sequential quests)
- Daily mission refresh with notification badge on app icon
- Reward preview before accepting a mission

---

### Navegador *(redirect)*
**Route:** `/smartrotom/navegador`  
**Status:** Active (external redirect)  
Embedded browser using `WebExterna`, pointing to Google. Serves as a general-purpose web browser accessible from the SmartRotom interface. Lives inside `(redirects)`.

---

### Notas
**Route:** `/smartrotom/notas`  
**Status:** Active  
Personal notes app. Players can write and save private notes accessible through the SmartRotom interface.

---

### Pasaporte
**Route:** `/smartrotom/pasaporte`  
**Status:** Active — improvements planned  
Player passport/profile booklet. Displays the trainer's active team, collected badges, achievements, and player stats in a flip-book style UI.

**Planned improvements:**
- Shareable trainer card (QR code or public URL)
- Shiny showcase page in the booklet
- "Last seen" activity timeline

---

### PC
**Route:** `/smartrotom/pc`  
**Status:** Active ✅ (complete)  
Pokémon PC box viewer. Lets players browse and manage their stored Pokémon, mirroring the in-game PC storage system with a web interface. Includes IV/EV display and team builder with type coverage overlay.

---

### PCOld *(redirect)*
**Route:** `/smartrotom/pcold`  
**Status:** Legacy (redirect)  
Old PC integration that used MCEF's `openPC()` to trigger the in-game PC and immediately redirect back to the SmartRotom home. Superseded by the full `/smartrotom/pc` app. Lives inside `(redirects)`.

---

### Pokédex
**Route:** `/smartrotom/pokedex`  
**Status:** Active ✅ (complete)  
Full Pokédex browser. Features quick search, localization by biome, move lists, ability details, spawn information, type chart, and a player's personal registry of caught Pokémon.

---

### Rooker
**Route:** `/smartrotom/rooker`  
**Status:** **Active** — built on the v3 system (`rk-*`, the 13th design system). See [docs/smartrotom/apps/ROOKER_V3.md](../../../../docs/smartrotom/apps/ROOKER_V3.md).  
Twitter/X-inspired social network for server players — "el nido". Post trinos, follow trainers, react, retrino, reply, and build a community feed.

**Technical note:** the notification layer did **not** need building here. `rotom_notifications` was already generic (free-form `type`, title, body, deep `link`), so Rooker writes `type = 'rooker'` rows into it and reads them back filtered. Any other app can do the same — there is nothing to duplicate.

**Built:**
- Feed: "Para ti" + "Siguiendo", staff-pinned posts anchored at top
- Composer: text + image URL, 280 chars. Capture/battle attachment is accepted by the API (`captureId` / `replayId`) but has no picker screen yet
- Profile: partner Pokémon banner, bio/link, **derived** trainer stats (captures, shinies, battles, Pokédex %) — all read from the Pokédex registry and the replay log, never stored
- Hashtags → trends (a GROUP BY over the last 7 days, not a curated table)
- Five reactions (❤ / Poké Ball / Choque / Shiny / Fueguito), retrino, reply, bookmark
- Follow system. **DMs route to ChatApp** (`/mensajes` reads its real direct chats and deep-links out) — one messaging backend, two front doors
- Notification inbox: replies, reactions, follows
- Vitrina: the trainer's real Pokédex collection
- Pantalla: 3 canvases × 6 accents, density, card style, reaction mode

**Not built** (the server has no such system — see [deferred/rooker.md](../../../../docs/smartrotom/deferred/rooker.md)): trainer levels, teams, guilds, polls, view counts, staff-verified badge (gated, pinned `false`), report/moderation.

---

### Showdown *(redirect)*
**Route:** `/smartrotom/showdown`  
**Status:** Active (external redirect)  
Embeds the server's Pokémon Showdown instance using `WebExterna`. Allows players to do competitive battle simulation from within SmartRotom. Lives inside `(redirects)`.

---

### StarBank
**Route:** `/smartrotom/starbank`  
**Status:** Active — improvements planned  
In-game economy and banking app. Manages the server's star currency — balance, transactions, and transfers.

**Planned improvements:**
- Full transaction history with filters (sent/received, date range, counterparty)
- P2P transfer flow: recipient selector → amount → note (optional) → confirmation step with summary
- Escrow display: stars locked in active Wigglypop deals shown separately from free balance
- Savings vault: deposit stars for a time-locked period and earn a star bonus on return (server-controlled interest rate)
- Economy dashboard (public stats): total stars in circulation, top transactions of the day, market activity summary
- Low-balance notification via Rooker notification layer

---

### Taxi
**Route:** `/smartrotom/taxi`  
**Status:** Active  
Teleportation taxi service. Players can request teleports to specific server locations or other players using MCEF integration with the in-game taxi system.

---

### Tiempo
**Route:** `/smartrotom/tiempo`  
**Status:** Active  
In-game weather and time display. Shows current server time, weather conditions, and forecast information for the Minecraft world.

---

### Wigglypop ⭐ New
**Route:** `/smartrotom/wigglypop`  
**Status:** Active — built, not a scaffold  
The app ships 55 files: 9 routes (`/`, `/anuncios`, `/anuncio/[id]`, `/carrito`, `/compras`, `/objetos`, `/seguimiento`, `/vender`, `/vendedor/[uuid]`), its own `_components/ui/` design system, Zustand cart and filter stores, a query provider and `_hooks/queries.ts`. The API backs it with listings, bids, offers, trades, orders, reviews, watchlist, valuation and price history. Treat the "Planned features" list below as a roadmap for what is still missing, not as a description of an unbuilt app.

Wallapop/marketplace-style trading app. Allows players to list Pokémon and items for trade or sale, browse other players' listings, and complete peer-to-peer exchanges within the server economy.

**Exchange model:** The app handles the agreement and payment. The physical Pokémon/item handoff happens in-game (players meet and use `/trade` or the server plugin facilitates it). StarBank stars are locked in escrow when a deal is struck and released to the seller after the buyer confirms receipt.

**Planned features:**
- Listing categories: Pokémon, held items, TMs/HMs, evolution items, berries, rare candy, Apricorn Pokéballs, decorations
- Listing creation: pull Pokémon from PC box directly (IV/nature pre-filled) or pick an item from catalog
- Pricing: fixed price or "make an offer" mode
- Price history chart per item type + market trend indicator (rising/stable/falling)
- Wishlist: notify when a matching listing appears (via Rooker notification layer)
- Direct offer to a specific player vs. public listing
- Escrow: stars locked on both sides until trade is confirmed in-app post in-game handoff
- Transaction history with status tracking (pending / completed / cancelled / disputed)
- Listing reports → Admin moderation queue (Admin app)
- Rooker deep-link: attach a live listing to a social post
- Cinder cross-link: "Need this Pokémon for a breeding chain? Check Wigglypop"

---

### Equipo (Team Builder) ⭐ New
**Route:** `/smartrotom/equipo`  
**Status:** Stub, and now unreachable — hidden by default since 2026-09-04 (`_config/hidden-apps.ts`, reason `archived`). Nothing was deleted.  
Team composition tool. PC already has a team slot builder for Pokémon you own — Equipo extends beyond that: build hypothetical teams with any Pokémon (owned or not), run scenarios for Liga/Torneos prep, and analyze coverage without being limited to your box.

**Rationale for standalone over PC sub-route:** PC is box management (what you have). Equipo is theory-crafting (what you want to build). The workflows and audience overlap but the depth warrants its own space — and it can deep-link *from* PC ("analyze this team in Equipo") without being buried inside it.

**Planned features:**
- Pick any Pokémon from Pokédex (not just your box) and build a team of 6
- Type coverage matrix: 18-type grid showing offensive coverage and defensive weaknesses for the full team
- Move set selector with damage class breakdown (physical/special/status)
- Nature + EV spread optimizer for a given role: tank, sweeper, wall, support, lead
- Held item slot with stat preview (Leftovers regen, Choice Band multiplier, etc.)
- Export team to clipboard in Showdown format — direct deep-link to the Showdown embed app
- "Send to Equipo" CTA from PC team builder (pre-fills the team)
- "Bring to PC" indicator: highlights Pokémon in your team plan that you don't own yet → links to Wigglypop search
- Save and name multiple team drafts (e.g. "Torneos Abril", "Rain team")
- Weakness summary: shows which types your team is weak to more than once

---

## Architecture Notes

- All apps live under `apps/web/src/app/smartrotom/<app-name>/page.tsx`.
- Private components go in `<app-name>/_components/`. Types in `_types/`, hooks in `_hooks/`, utilities in `_utils/`.
- The `(redirects)` route group wraps apps that embed external URLs via `WebExterna`. These are NOT registered in `rotom_apps`.
- Sub-sections of an app (e.g. `liga/torneos`, `guias/crafting`) live as nested routes inside their parent — they are **not** separate database entries.
- Apps use the SmartRotom design system (`components/smartrotom/ui/`) — **do not use Boffmedia's shadcn/Radix primitives**.
- MCEF functions (for Minecraft bridge) are imported from `services/mcef/mcefApi.ts`.
- App registration is database-driven via the `rotom_apps` table — new apps must be seeded before they appear on the home screen.

---

## Cross-App Connections

The apps form a connected ecosystem. These are the intentional deep-links and data flows between apps.

> **These rows are the design intent, not an inventory of what exists.** Any row naming Cinder,
> Equipo, Guías or Karts describes a link that was never built — those four are stubs and are now
> hidden. A 2026-09 audit read this table as a description of shipped behaviour and reported a
> non-existent cross-link from PC/Pokédex to Equipo; check the Status line of both apps before
> trusting a row here.

| From | To | Connection |
|------|-----|------------|
| **PC** | **Equipo** | "Analyze this team" CTA pre-fills Equipo with your current team |
| **PC** | **Cinder** | Breeding candidates pulled from PC box |
| **Pokédex** | **Equipo** | Pick any Pokémon (not just owned) to fill team slots |
| **Pokédex** | **Cinder** | Egg group cross-reference on species detail |
| **Pokédex** | **Guías** | "Guide: how to catch this Pokémon" deep-link from species entry |
| **Equipo** | **Showdown** | Export team in Showdown format → direct link to Showdown embed |
| **Equipo** | **Wigglypop** | "You don't own this Pokémon" → search Wigglypop for it |
| **Cinder** | **Wigglypop** | "Don't have a compatible Ditto?" → search Wigglypop |
| **Wigglypop** | **StarBank** | Stars locked in escrow during active deals |
| **Wigglypop** | **Rooker** | Attach an active listing to a post |
| **Guías/Crafting** | **Wigglypop** | Rare ingredients show live market price |
| **Rooker** | **Pasaporte** | Trainer card header on profile page |
| **Rooker** | **Cámara** | Attach a screenshot from gallery to a post |
| **Rooker** | **Liga** | Share rank badge or match result |
| **Cámara/Álbum** | **Rooker** | "Share my completion" one-tap to Rooker |
| **FurretToday/Eventos** | **Misiones** | Event-exclusive missions surface with event badge |
| **FurretToday/Eventos** | **Karts** | Upcoming races appear in the event calendar |
| **Liga/Gimnasios** | **Pasaporte** | Same badge data source — both show the badge wall |
| **Liga/Torneos** | **Equipo** | "Prep for this tournament" CTA opens Equipo with current team |

---

## Notification System

### Architecture

Notifications are a **standalone NestJS module** (`NotificationsModule`) — not owned by Rooker. Rooker reads and displays notifications alongside its social feed; other apps (Wigglypop, ChatApp, Karts) inject `NotificationsService` without depending on Rooker being built first.

```
NestJS NotificationsModule
  ├── NotificationsService       ← all apps inject this to create notifications
  ├── NotificationsGateway       ← Socket.io gateway, emits notification:new to player:{uuid} rooms
  └── NotificationsController    ← REST: GET /notifications, PATCH /notifications/:id/read, etc.
```

### Data model

```
notifications
  id              uuid
  recipientUuid   string
  type            enum (see types below)
  title           string
  body            string
  deepLinkUrl     string        ← e.g. /smartrotom/wigglypop/listing/123
  relatedEntity   { type, id }  ← optional, for rendering context
  isRead          boolean
  createdAt       datetime
  expiresAt       datetime?     ← auto-expire event reminders after the event passes
```

### Notification types and triggers

| Type | Trigger | MCEF in-game? |
|------|---------|---------------|
| `wigglypop.sold` | Buyer confirms receipt | No |
| `wigglypop.offer` | Someone makes an offer on your listing | No |
| `wigglypop.deal_closed` | Both parties confirm | No |
| `chatapp.message` | New direct message received | Yes — sender name in chat |
| `karts.race_starting` | X minutes before scheduled race | Yes — countdown in chat |
| `karts.results` | Race results available | No |
| `eventos.reminder` | Player set a reminder on an event | Yes — event name + time in chat |
| `misiones.new` | New mission unlocked or daily reset | No |
| `misiones.expiring` | Active mission expiring in < 24h | No |
| `liga.match_scheduled` | Torneos match time assigned | No |
| `liga.match_result` | Opponent posted result | No |
| `rooker.like` | Someone liked your post | No |
| `rooker.reply` | Reply on your post | No |
| `rooker.follow` | New follower | No |
| `rooker.mention` | @mention in a post | Yes — username + preview |
| `starbank.received` | Incoming transfer | No |
| `starbank.low_balance` | Balance drops below user-set threshold | No |
| `admin.broadcast` | Staff sends a server-wide or targeted announcement | Yes |

### Real-time delivery (Socket.io)

- On SmartRotom mount: client joins `player:{uuid}` Socket.io room
- NestJS emits `notification:new` to the room whenever a notification is created
- Client updates notification bell badge count instantly — no polling
- `AppGrid` receives a `{ appId: unreadCount }` map via `useNotifications()` hook and renders per-icon badge numbers (matching real smartphone UX)

### MCEF in-game delivery

A secondary channel for time-critical events only. `NotificationsService` calls `sendChatMessage` via the MCEF relay endpoint for the notification types marked above. The in-game message is formatted as:

```
[SmartRotom] {icon} {short message}  →  /smartrotom/{deepLinkPath}
```

### Notification preferences

Players can configure per-category in a SmartRotom Settings screen:
- Enable/disable in-app notification per type group
- Enable/disable MCEF in-game delivery per type group
- Rooker social notifications can be individually toggled (opt-out of follows but keep mentions, etc.)

Settings stored in a `notification_preferences` table keyed by player UUID.

### App icon badges

`AppGrid` (home screen) shows a badge number on each app icon when there are unread notifications for that app. Mapping:

| App | Badge driven by |
|-----|----------------|
| Wigglypop | `wigglypop.*` unread count |
| ChatApp | `chatapp.message` unread count |
| Karts | `karts.race_starting` + `karts.results` |
| Rooker | `rooker.*` unread count |
| FurretToday | `eventos.reminder` + new content |
| Misiones | `misiones.new` + `misiones.expiring` |
| Liga | `liga.match_*` unread count |
| StarBank | `starbank.received` + `starbank.low_balance` |

---

## Ecosystem & General Flow Improvements

### SmartRotom home screen as a dashboard

The current home screen shows app icons + clock. With the notification layer and live data in place, the home screen could surface contextual widgets above the app grid — analogous to a real phone's lock screen:

- **Active Misiones** count badge — "3 active missions"
- **Karts** — "Race in 12 minutes: Circuito Wingull" with a join CTA
- **Wigglypop** — "2 offers on your listings"
- **ChatApp** — "1 new message from [player]"
- **FurretToday** — today's event title if one is running

Widgets are opt-in and configurable. They don't replace app icons; they sit above the grid as a collapsible panel.

### Global search

A single search entry point (magnifier icon on home screen) queries across all apps simultaneously:

| Source | Result type |
|--------|-------------|
| Pokédex | Pokémon entries |
| Wigglypop | Active listings |
| Guías | Guide articles |
| Rooker | Posts and player profiles |
| Misiones | Mission names |

Results are grouped by source and tap directly into the relevant app with the search term pre-applied.

### Cross-app back navigation

When deep-linking between apps (PC → Equipo, Pokédex → Guías), a contextual "← back to {origin}" bar appears inside the destination app. AppWrapper tracks the navigation stack so players don't lose their place.

### Onboarding flow

New players receive a guided tour on first login:
1. **Welcome** — what SmartRotom is
2. **Pokédex** — find your starter's entry
3. **PC** — see your box
4. **Pasaporte** — your trainer card
5. **Misiones** — your first mission

The tour is a special featured article in Guías (`/guias/bienvenida`) and can be replayed. Completion marks the `onboardingDone` flag on the player record.

### App store (Admin-managed)

Admins can enable/disable individual apps per player group (VIP, staff, all players) without a redeploy. The existing `rotom_apps` + `rotom_user_apps` system already supports this. The Admin app's "Apps" section should expose a full matrix: app × player group = enabled/disabled, with bulk assign.

---

## Developer routes

Not player-facing apps — internal surfaces, not registered in `rotom_apps`.

### Componentes (design-system showcase)
**Route:** `/smartrotom/styles/components`

Live catalogue of every SmartRotom primitive, across all six design systems (the `sr-*` chrome plus
`sb`/`ca`/`nt`/`pk`/`mw`). Each specimen mounts its app's real scope root, so a primitive renders here
exactly as it does in the app — including ChatApp/Notas light-vs-dark and the Mewtube-red vs
Mewtwitch-purple accent switch, shown side by side.

The SmartRotom sibling of Boffmedia's `/styles/components`. **Add a specimen whenever you add a
primitive.** See [docs/smartrotom/SMARTROTOM_V3.md](../../../../../docs/smartrotom/SMARTROTOM_V3.md).
