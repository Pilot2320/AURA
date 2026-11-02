# Backend handoff: issues #31, #60, #61, #63, #64

Source checked: `origin/frontend` 7e94939f (2.24.2), backend base 21ac3d8.
Only backend services, backend documentation and gateway request limits changed.
The server source in frontend and backend was identical before this change.

## Economy (#61, superseded by the user's three-case specification)

100 Aurons per Moscow calendar day, once on login/profile/wallet fallback.
Daily task rewards remain additional and unchanged. No retroactive top-up for a
login already credited before rollout on the same day.

| Stable case ID | Name | Price | blue / pink / red / gold |
| --- | --- | ---: | --- |
| basic | Мэйк ап | 50 | 40% / 30% / 20% / 10% |
| pets | Первый друг | 50 | 65% / 25% / 10% / 0% |
| premium | Легендарный спутник | 500 | 0% / 0% / 70% / 30% |

basic contains cosmetics and excludes pets. The other two contain only pets.
blue=rare, pink=epic, red=mythic, gold=legendary. Seed pools normalize per-item
weights by the number of eligible rewards in each rarity so rarity odds are exact.
The migration updates existing standard cases and bumps their revisions. Existing
inventory, equipment, item categories/rarities and historical ledger are preserved.
Custom administrator cases are not silently deleted or republished.

A duplicate means the same item ID is already in the player's inventory (including
an earlier direct purchase). Opening still requires the full case price. The server
draws normally, debits the price and credits half in the same transaction. It returns
`duplicate: true`, `refund: 25` (or 250) and the existing `inventoryId`; no second
inventory row is created. New rewards return `duplicate: false, refund: 0`.
An Idempotency-Key retry returns exactly the stored draw/refund. For custom cases
with odd prices, half is rounded down to whole Aurons. Direct purchases retain their
existing duplicate semantics. The old #61 instructions to eliminate duplicate draws
and add cases for every pack are superseded by the user's latest specification.

## Saved Steam settings (#60)

`GET /api/users/me/steam/link` returns:

```json
{"steamId":"76561198000000000","shared":false,"ownershipVerified":false}
```

Uses only steam_links. No Valve request, API key, cache refresh or statistics needed.
Missing link: 404 not_found. Authentication/bans/session policy applies as for the
existing Steam routes; there is no endpoint to read another player's private link.
PUT/DELETE /api/users/me/steam remain authoritative. The statistics endpoint retains
its existing cache/stale/503 semantics. A link is not proof of ownership.

## Pet project API (#63)

All draft and publication writes require actual manageShop, a verified economy
account, and `Idempotency-Key`. Ordinary accounts receive 403; drafts are never
exposed by the public resource route. IDs use the shop slug format.

* `GET /api/shop/admin/pet-projects/:id`: stored draft, revision, author_id, updated_at.
* `PUT /api/shop/admin/pet-projects/:id`: `{expectedRevision:0,project:{...}}` creates;
  subsequent writes require the current draft revision.
* `POST /api/shop/admin/pet-projects/:id/publish`:
  `{expectedProjectRevision:1,expectedRevision:0,itemId:"my-pet",enabled:true}`.
  expectedRevision is the current target ShopItem revision (0 for creation).
  itemId defaults to the project ID. Returns publicationId, projectRevision, item.

Project schema matches the frontend export:

```json
{
  "format":"aura-pet-pixel-v1",
  "fps":6,
  "metadata":{"name":"Pet","description":"Description","rarity":"blue","price":50},
  "animations":{"idle":[{"id":"frame-1","grid":["36 rows of 32 null or #RRGGBB cells"]}],
    "walk":[],"voice":[],"sleep":[]}
}
```

The example grid and empty state arrays above are schematic, not a valid payload.
Every state must have 1..24 frames, unique frame IDs of 1..100 characters, exact
36x32 grids; fps is an integer 1..12. Name is nonblank and <=100 characters,
description <=500, rarity blue/pink/red/gold, integer price 1..1,000,000.
All schema keys are checked, extra executable/asset fields are rejected. Serialized
project limit: 1,500,000 bytes; endpoint/gateway request limit: 2MB.
Invalid project: 422 invalid_pet_project; stale draft/item: 409 catalog_changed;
key reuse with changed payload: 409 idempotency_conflict; storage failure: 503
service_unavailable. Audit records contain author, draft and publication changes.

Drafts and immutable publications are stored in PostgreSQL, alongside the catalog.
Back up these new tables with the core database. No filesystem uploads or external
renderer service is needed. Publishing and ShopItem update are one transaction;
failed validation/revision/storage cannot leave a partially published item.

Published definition uses `renderer_key: "pet-pixel-v1"`, `species: "custom"`,
`animated: true`, `assets.project` and `assets.poster`:

* `/api/shop/pet-resources/<publication UUID>/project`: validated full JSON, including
  original frames, order, metadata and FPS. A client renderer advances the selected
  state's frames at fps, loops them, and paints each cell at its (x,y) coordinate.
* `/api/shop/pet-resources/<publication UUID>/portrait`: transparent 32x36 RGBA PNG
  generated from the first idle frame; use pixelated scaling and as static fallback.

Published resources are public like existing /assets cosmetics, immutable, nosniff,
and cacheable for one year; image elements need no bearer header. These routes read
only publication snapshots, never drafts. New publication = new UUID/URLs. Existing
purchases and equipment keep their inventory IDs and resolve the updated ShopItem.
Old publication URLs retain old JSON and PNG after edits and application restart.

## Collectible avatar slot (#64)

New shop category/equipment slot: `avatar`, independent from `avatar_frame`.
Use existing item admin, buy, inventory, equipment and appearance routes. For example:

```json
{
  "expectedRevision":0,"category":"avatar","rarity":"blue",
  "name":"Чертёжник","price":50,
  "definition":{"renderer_key":"avatar-aura-default-rare-v1"}
}
```

The example price is illustrative; **no avatars or prices are automatically imported**.
Only a manageShop administrator can publish them. The server allowlist includes the
72 exact avatar renderer keys from frontend's AURA Profile/catalog.json. Each key
requires its canonical shop rarity. Assets are filled from this allowlist:
`/assets/aura-profile/v1/<series>/<rarity>/avatar.svg` and
`/assets/aura-profile/v1/posters/<id>.png`; arbitrary avatar assets/renderer keys fail.
Source file rarity mythic maps to red, legendary to gold. Existing rows are untouched.

Buy uses existing `revision` + Idempotency-Key contract; admin writes use
expectedRevision. Equip via `PUT /api/shop/equipment/avatar` with inventoryId and
Idempotency-Key; server checks ownership/category. inventoryId:null unequips only
the avatar. Avatar and frame may be from different series. User photo updates never
remove purchased or equipped avatars. Own/other appearance returns both equipped
entries with itemId, inventoryId, rarity and definition.renderer_key/assets.
Successful equip/unequip publishes existing user.updated, propagated by messaging
as user:updated. Clients should invalidate their shop appearance queries on it.

## Service errors (#31)

Prior backend already propagated most messaging failures as 503 and logged upstream
status. This change handles malformed successful JSON too, uses Req with bounded
timeouts/no retries, retains 403/404 distinctions, and avoids logging upstream bodies.
Media validation outages in profile pictures, galleries and guild images now reach
503 service_unavailable rather than 422 invalid file; validation is atomic.

## Validation and rollout

Run `mix precommit` in services/core and services/media. Tests cover exact odds,
refund replay, ownership, avatar/frame independence, Steam privacy without Valve,
project validation, revision/idempotency, immutable resources and updates preserving
inventory. A separate isolated database upgrade from the prior seed catalog verifies
all three existing case prices/odds/revisions and preserved equipped inventory IDs.

Deploy requires the new core migration and rebuilding/restarting services that
consume aura_common, plus the gateway limit update. No production deploy/restart was
performed by this change. No frontend files were edited. Frontend 2.24.2 still needs
its separate integration of Steam settings, avatar purchase/equip UI, pet-pixel-v1
renderer and server editor routes, duplicate/refund presentation, and invalidation
of shop appearance queries on user:updated. Server tests do not imply these browser
acceptance scenarios have already passed in production.
