import {Game} from "../Game";
import {BgaCards} from "../libs";

/** A face-down card of a pile: only its back is ever shown (the deck content stays hidden). */
export interface PileCard {
    id: string;
    /** Kind of pile (e.g. 'letters'): set as data-kind on the back, style the back in SCSS with it. */
    kind: string;
}

type PileDeck = InstanceType<typeof BgaCards.Deck<PileCard>>;

/** Deck counter diameter in px (smaller on small piles). */
const COUNTER_PX = 22;

/**
 * Face-down decks as bga-cards `Deck` stocks, so every deck gets the built-in deck counter, thickness and shuffle
 * animation. Deck counts are always shown this way (never a custom badge / "(n)" label).
 * The official bga-cards (`importEsmLib('bga-cards', '1.x')`) sizes a Deck and its cards from the manager's
 * `cardWidth` / `cardHeight` in px, so there is one bga-cards manager per pile size and the deck is drawn at exactly
 * that size: never stretch a deck with CSS width / height (the card sides would keep the manager's size).
 * A pile's top card is a fake card; its back is `.mg-pile .bga-cards_card-side.back[data-kind="<kind>"]`
 * (put the back sprite there, e.g. with Base.getBackgroundPosition).
 */
export class PileManager {
    private managers: Record<string, InstanceType<typeof BgaCards.Manager<PileCard>>> = {};
    private kinds: Record<string, string> = {};

    constructor(private game: Game) {
    }

    private manager(width: number, height: number) {
        const key = `${width}x${height}`;
        return this.managers[key] ??= new BgaCards.Manager<PileCard>({
            type: 'mg-pile',
            animationManager: this.game.animationManager,
            cardWidth: width,
            cardHeight: height,
            getId: (card) => card.id,
            isCardVisible: () => false,
            setupBackDiv: (card, div) => div.dataset.kind = card.kind,
            fakeCardGenerator: (deckId) => ({id: `${deckId}-top`, kind: this.kinds[deckId]}),
        });
    }

    /**
     * Turn `element` (empty, with an id) into a face-down deck of `count` cards of `kind`, drawn at `width` x `height`
     * px (the size of the slot it sits on), with the bga-cards counter (~22 px, hidden when empty).
     */
    public createDeck(element: HTMLElement, kind: string, count: number, width: number, height: number): PileDeck {
        const w = Math.round(width);
        const h = Math.round(height);
        this.kinds[element.id] = kind;
        element.classList.add('mg-pile-deck'); // not `mg-pile`: that is the class bga-cards puts on the card elements
        element.dataset.kind = kind;
        // counter diameter: bga-cards makes it `size` % of (width + height)
        const counterPx = Math.min(COUNTER_PX, Math.min(w, h) * 0.45);
        return new BgaCards.Deck<PileCard>(this.manager(w, h), element, {
            cardNumber: count,
            autoUpdateCardNumber: true,
            counter: {show: true, position: 'center', extraClasses: 'round', hideWhenEmpty: true, size: counterPx / (w + h) * 100},
        });
    }
}
