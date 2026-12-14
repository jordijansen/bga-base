---
name: bga-add-game-items
description: Add a kind of game component (cards, tiles, tokens, meeples, dice) or a resource to the game - ItemManager table + item classes, PlayerCounter / TableCounter, or a custom DB table - including setup, gamedatas and the client bga-cards manager / stocks. Use when the game needs new physical components or per-player values.
---

# Add game items

Pick the storage first:

| What | Use |
|---|---|
| Physical components that move between locations (cards, tiles, tokens, meeples, dice) | **ItemManager** (one table per component family) |
| A number per player (coins, VP track, resources) | **PlayerCounter** |
| A shared number (round, deck size shown as a value) | **TableCounter** |
| Small shared state (current round phase, draft order, flags) | `$this->globals` (JSON) |
| A wide per-player record that isn't a number | extra columns on `player` (`dbmodel.sql`: `ALTER TABLE player ADD ...`) or a custom table |

Avoid the old `Deck` component (`deckFactory->createDeck`) for new code; ItemManager has typed fields and subclasses.

## A. ItemManager

### 1. Constants (`Constants.php`)

```php
// TYPES
const string CARD_ANIMAL = 'Animal';
// LOCATIONS (sub-location = locationArg: player id, slot index, ...)
const string LOCATION_DECK = 'deck';
const string LOCATION_DISCARD = 'discard';
const string LOCATION_MARKET = 'market';   // locationArg = slot '0'-'4'
const string LOCATION_HAND = 'hand';       // locationArg = player id
const string LOCATION_BOX = 'box';         // not used in this game
```

### 2. Base item class (`Objects/Cards/Card.php`)

```php
<?php

declare(strict_types=1);

namespace Bga\Games\<game>\Objects\Cards;

use Bga\GameFramework\Components\ItemManager\Item;
use Bga\GameFramework\Components\ItemManager\ItemField;
use Bga\GameFramework\Components\ItemManager\ItemFieldKind;
use JsonSerializable;

#[Item('card')] // table name; created by initDb(), NOT in dbmodel.sql
class Card implements JsonSerializable
{
    #[ItemField(kind: ItemFieldKind::ID)]
    public int $id;

    #[ItemField(kind: ItemFieldKind::LOCATION, locationIndex: 0)]
    public string $location;

    /** Player id or slot, depending on $location. Strings, so '0' slots and player ids share the column. */
    #[ItemField(kind: ItemFieldKind::LOCATION, locationIndex: 1)]
    public ?string $locationArg = null;

    #[ItemField(kind: ItemFieldKind::ORDER)]
    public int $order;

    #[ItemField]
    public string $type;

    /** Which card of its type (= its number in the deck / sprite index + 1). */
    #[ItemField]
    public int $typeArg;

    // mutable per-item state is an ItemField too, e.g.:
    #[ItemField]
    public bool $exhausted = false;

    /** Static data and texts live in the subclasses; keep them out of the DB. */
    public function getName(): string { return ''; }
    public function getDescription(): string { return ''; }

    public static function className(string $type, int $typeArg): string
    {
        return __NAMESPACE__ . '\\Card' . $type . sprintf('%02d', $typeArg);
    }

    public function jsonSerialize(): array
    {
        return [
            ...get_object_vars($this),
            'name' => $this->getName(),
            'description' => $this->getDescription(),
        ];
    }
}
```

One subclass per distinct component (`Objects/Cards/CardAnimal01.php`), overriding the static data with `clienttranslate()` texts, and later its effects (default no-op methods on the base class, overridden per card). With many components, generate the subclasses from a data file with a script in `misc/tools/` (never regenerate classes that have hand-written behaviour).

### 3. Register the manager (`Game.php` constructor)

```php
use Bga\GameFramework\Components\ItemManager\ItemLocation;
use Bga\GameFramework\Components\ItemManager\ItemManager;
use Bga\Games\<game>\Objects\Cards\Card;

/** @var ItemManager<Card> */
public ItemManager $cards;

$this->cards = $this->bga->itemManagerFactory->createItemManager(
    Card::class,
    classNameResolver: fn(?array $row) => isset($row['type'], $row['typeArg'])
        ? Card::className((string)$row['type'], (int)$row['typeArg']) : null,
    locations: [
        new ItemLocation(Constants::LOCATION_DECK, randomPick: true, autoReshuffleFrom: Constants::LOCATION_DISCARD),
        new ItemLocation(Constants::LOCATION_DISCARD),
        new ItemLocation(Constants::LOCATION_MARKET),
        new ItemLocation(Constants::LOCATION_HAND),
        new ItemLocation(Constants::LOCATION_BOX),
    ],
);
```

Every location used must be registered. A big family can get its own `Managers/<Kind>Manager.php` wrapping the ItemManager with setup and queries (Shallow Sea style); otherwise keep it as a `Game` property and put queries in `UtilsTrait`.

### 4. Setup (`Traits/SetupTrait.php`)

```php
// first thing in setupNewGame:
$this->cards->initDb();
// ...after the players are created:
$items = [];
foreach (range(1, 20) as $typeArg) {
    $items[] = ['location' => Constants::LOCATION_DECK, 'type' => Constants::CARD_ANIMAL, 'typeArg' => $typeArg];
}
// identical copies: 'item_nbr' => 3
$this->cards->createItems($items);
$this->cards->shuffle(Constants::LOCATION_DECK);
foreach (range(0, 4) as $slot) {
    $this->cards->pickItem(Constants::LOCATION_DECK, [Constants::LOCATION_MARKET, (string)$slot]);
}
```

Player-count dependent numbers (cards removed, market size) go into a pure `Objects/SetupRules.php` with a test.

### 5. Useful ItemManager calls

`getItemById($id)`, `getItemsByIds($ids)`, `getItemsInLocation($location | [$location, $arg])`, `countItemsInLocation(...)`, `getItemOnTop(...)`, `getItemsOnTop($n, ...)`, `pickItem($from, $to)`, `pickItems($n, $from, $to)`, `moveItem($itemOrId, $to, $order)`, `moveItems(...)`, `updateItem($item, ['exhausted'])` (after changing a field), `getItemsByFieldName('type', $values)`, `getMaxOrderInLocation(...)`, `shuffle(...)`. Collections: `->getArrayCopy()` for a plain array. A `null` locationArg in a location array is a wildcard.

All changes during a turn go through Commands (skill `bga-add-command`); queries can be called anywhere.

### 6. Gamedatas (`Game::getAllDatas`)

Send only what the current player may see:

```php
$result['cards'] = [
    'market' => $this->cards->getItemsInLocation(Constants::LOCATION_MARKET)->getArrayCopy(),
    'deckCount' => $this->cards->countItemsInLocation(Constants::LOCATION_DECK),
    'hand' => $this->cards->getItemsInLocation([Constants::LOCATION_HAND, (string)$currentPlayerId])->getArrayCopy(),
];
foreach ($result['players'] as $playerId => &$player) {
    $player['handCount'] = $this->cards->countItemsInLocation([Constants::LOCATION_HAND, (string)$playerId]);
}
unset($player);
```

Add the matching types to `src/ts/types.d.ts` (`interface Card {id, location, locationArg, order, type, typeArg, name, description, ...}` and the gamedatas fields).

## B. Counters

```php
use Bga\GameFramework\Components\Counters\PlayerCounter;

public PlayerCounter $coins;
// constructor:
$this->coins = $this->bga->counterFactory->createPlayerCounter('coins'); // min 0, max null by default
// setupNewGame:
$this->coins->initDb(array_keys($players), 3);
// getAllDatas:
$this->coins->fillResult($result); // adds $result['players'][id]['coins']
```

Read with `get($playerId)`; change only in a Command with `inc($playerId, $delta, new NotificationMessage(...))` (see `bga-add-command`). Show it in the player panel (`this.bga.playerPanels.getElement(playerId)`), e.g. an icon + a BGA counter, which the framework updates from the counter notifications. `TableCounter` (`createTableCounter`) works the same way without player ids.

## C. Custom table (rare)

For data that fits neither: add `CREATE TABLE IF NOT EXISTS` to `dbmodel.sql` (only takes effect on new tables; existing games need `upgradeTableDb`), a small value class and a manager with `getObjectFromDB` / `DbQuery` (escape strings with `addslashes`, cast numbers). Mutations still go through Commands that store the old row.

## D. Client

### 1. bga-cards manager (`src/ts/Managers/CardManager.ts`)

```ts
import {Game} from "../Game";
import {BgaCards} from "../libs";

export class CardManager extends BgaCards.Manager<Card> {
    constructor(private game: Game) {
        super({
            type: '<prefix>-card',
            animationManager: game.animationManager,
            cardWidth: 120,
            cardHeight: 180,
            getId: (card) => `<prefix>-card-${card.id}`,
            isCardVisible: (card) => card.typeArg !== null && card.typeArg !== undefined,
            setupFrontDiv: (card, div) => {
                div.dataset.type = card.type;
                div.dataset.typeArg = `${card.typeArg}`;
                this.game.tooltipManager.addCustomTooltip(div.id, () => this.getTooltip(card), {});
            },
            setupBackDiv: (card, div) => div.dataset.type = card.type,
        });
    }

    private getTooltip(card: Card) {
        return `<div class="<prefix>-tooltip"><h3>${_(card.name)}</h3><p>${_(card.description)}</p></div>`;
    }
}
```

Create it in `Game.setup()` after the animation manager. Never change the element ids bga-cards creates (it finds the sides by `<type>-<id>-front` / `-back`). Use `BgaDice` (`libs.ts`) for dice the same way.

### 2. Stocks in a UI class (`src/ts/UI/Market.ts`)

Insert the HTML into `#<prefix>-game`, then create stocks: `LineStock` (rows), `SlotStock` (fixed slots, `slotsIds`, `mapCardToSlot: card => card.locationArg`), `HandStock`, `Deck` (`cardNumber` + `counter`; for face-down piles use `game.pileManager.createDeck(element, kind, count, widthPx, heightPx)`, drawn at that px size; bga-cards sizes decks and cards from `cardWidth` / `cardHeight`, so never stretch a stock with CSS), `VoidStock` (a place items fly to / from and disappear). Fill them from gamedatas; the notification handlers use the same "place by location" function.

### 3. SCSS (`src/scss/_Cards.scss`, `@use 'Cards';` in `Game.scss`)

```scss
@use 'Base';

.<prefix>-card {
  .bga-cards_card-side {
    background-image: url("img/<prefix>-cards.jpg");
    border-radius: 8px;
    @include Base.component(); // shadow + hover, the default for every component
  }
  @for $i from 1 through 20 {
    .bga-cards_card-side.front[data-type-arg="#{$i}"] {
      @include Base.getBackgroundPosition($i, 10, 2);
    }
  }
}
```

Sprite sheets in `img/<prefix>-<component>.jpg|png` (WebP when clearly smaller); keep an index of every sheet in `misc/sprites.json`.

## E. Check

- [ ] Locations in Constants and registered on the manager; `initDb()` first in setup.
- [ ] `getAllDatas` hides private data; types in `types.d.ts`.
- [ ] Mutations through Commands; client manager + stocks + SCSS sprites.
- [ ] Data tests (counts per type, every class resolves) in `tests/` (`bga-debug-and-test`).
- [ ] `npm run build`, `sh tests/run.sh`; on Studio start a new table (setup only runs on new tables) and reload.
