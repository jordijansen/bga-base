import {Game} from "../Game";
import {BgaCards} from "../libs";

/** A face-down card of a pile: only its back is ever shown (the deck content stays hidden). */
export interface PileCard {
    id: string;
    /** Kind of pile (e.g. 'letters'): set as data-kind on the back, style the back in SCSS with it. */
    kind: string;
}

/**
 * Face-down decks as bga-cards `Deck` stocks, so every deck gets the built-in deck counter, thickness and shuffle
 * animation. Deck counts are always shown this way (never a custom badge / "(n)" label).
 * One manager for every kind of pile: a pile's top card is a fake card; its back is
 * `.mg-pile .bga-cards_card-side.back[data-kind="<kind>"]` (put the back sprite there, e.g. with Base.getBackgroundPosition).
 * The pile takes the width of its container; set the proportions with `aspectRatio`.
 */
export class PileManager extends BgaCards.Manager<PileCard> {
    private kinds: Record<string, string> = {};

    constructor(game: Game) {
        super({
            type: 'mg-pile',
            animationManager: game.animationManager,
            // nominal size: the real size comes from the container (CSS, .mg-pile-deck)
            cardWidth: 100,
            cardHeight: 100,
            getId: (card) => card.id,
            isCardVisible: () => false,
            setupBackDiv: (card, div) => div.dataset.kind = card.kind,
            fakeCardGenerator: (deckId) => ({id: `${deckId}-top`, kind: this.kinds[deckId]}),
        });
    }

    /**
     * Turn `element` (empty, with an id, in the DOM) into a face-down deck of `count` cards of `kind`, with the
     * bga-cards counter (hidden when empty). `aspectRatio` = width / height of one card (e.g. '179 / 116').
     */
    public createDeck(element: HTMLElement, kind: string, count: number, aspectRatio?: string): InstanceType<typeof BgaCards.Deck<PileCard>> {
        this.kinds[element.id] = kind;
        element.classList.add('mg-pile-deck'); // not `mg-pile`: that is the class bga-cards puts on the card elements
        element.dataset.kind = kind;
        if (aspectRatio) {
            element.style.aspectRatio = aspectRatio;
        }
        return new BgaCards.Deck<PileCard>(this, element, {
            cardNumber: count,
            autoUpdateCardNumber: true,
            counter: {show: true, position: 'center', extraClasses: 'round', hideWhenEmpty: true, size: 30},
        });
    }
}
