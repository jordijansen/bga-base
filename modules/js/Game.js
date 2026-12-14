/**
 * Base class of the action engine client states: the undo buttons (Undo / Restart) and the free-action panel.
 *
 * Free actions: add a button with class `jj-free-action` in `initFreeActions` (driven by the state args from the
 * backend's FreeActionsTrait::getFreeActionArgs). With 2 or more they go into the `#jj-free-actions` panel under the
 * status bar, opened by one "Free actions (n)" toggle button; a single free action is shown in the bar itself.
 */
class UndoGameState {
    constructor(game, bga) {
        this.game = game;
        this.bga = bga;
    }
    /**
     * This method is called each time we are entering the game state. You can use this method to perform some user interface changes at this moment.
     */
    onEnteringState(args, isCurrentPlayerActive) {
        this.clearFreeActions();
        if (isCurrentPlayerActive) {
            this.initFreeActions(args);
            this.addFreeActionsToggle();
            if (args.canUndoMoves) {
                this.bga.statusBar.addActionButton(`<i class="fa6 fa6-arrow-rotate-left"></i> ${_("Undo")}`, () => this.bga.actions.performAction('actUndoLast'), { color: 'alert', classes: 'jj-undo-button' });
                // Restart only helps once there are several steps to go back (with 1, Undo does the same)
                if ((args.undoPoints ?? 0) > 1) {
                    this.bga.statusBar.addActionButton(`<i class="fa6 fa6-arrows-rotate"></i> ${_("Restart")}`, () => this.bga.actions.performAction('actUndoAll'), { color: 'alert', classes: 'jj-undo-button' });
                }
            }
        }
    }
    onLeavingState(args, isCurrentPlayerActive) {
        this.clearFreeActions();
    }
    /** Adds the game's free-action buttons (class `jj-free-action`), driven by FreeActionsTrait::getFreeActionArgs. */
    initFreeActions(args) {
        // placeholder game examples (replace them)
        if (args.canExampleBonus) {
            this.addActionButton(_('Bonus: +1 point'), () => this.bga.actions.performAction('actExampleBonus'), { color: 'secondary', classes: 'jj-free-action', id: 'mg-example-bonus' });
        }
        if (args.canExampleHandOver) {
            this.addActionButton(_('Let the next player score'), () => this.bga.actions.performAction('actExampleHandOver'), { color: 'secondary', classes: 'jj-free-action', id: 'mg-example-hand-over' });
        }
    }
    get freeActionsPanel() {
        let panel = document.getElementById('jj-free-actions');
        if (!panel) {
            panel = document.createElement('div');
            panel.id = 'jj-free-actions';
            panel.classList.add('mg-hidden');
            document.getElementById('generalactions').insertAdjacentElement('afterend', panel);
        }
        return panel;
    }
    clearFreeActions() {
        const panel = document.getElementById('jj-free-actions');
        if (panel) {
            panel.innerHTML = '';
            panel.classList.add('mg-hidden');
        }
    }
    /**
     * The toggle button in the status bar (with the number of free actions) when there are 2 or more; a single free
     * action is shown in the bar itself, where the toggle would be. The panel always starts collapsed.
     */
    addFreeActionsToggle() {
        const panel = this.freeActionsPanel;
        const buttons = Array.from(panel.querySelectorAll('button'));
        const count = buttons.length;
        panel.classList.add('mg-hidden');
        if (count === 0) {
            return;
        }
        if (count === 1) {
            const bar = document.getElementById('generalactions');
            const undo = bar.querySelector('.jj-undo-button');
            undo ? undo.before(buttons[0]) : bar.appendChild(buttons[0]);
            return;
        }
        let open = false;
        const label = () => `<i class="fa6 fa6-bolt"></i> ${_('Free actions')} (${count}) <i class="fa6 fa6-caret-${open ? 'up' : 'down'}"></i>`;
        const toggle = this.addActionButton(label(), () => {
            open = !open;
            panel.classList.toggle('mg-hidden', !open);
            toggle.innerHTML = label();
        }, { color: 'secondary', classes: 'jj-free-action jj-free-actions-toggle' });
    }
    /**
     * Adds an action button in this order: primary (blue) buttons, the step's secondary (grey) buttons, Skip, the free
     * actions (class jj-free-action), then the undo buttons; also when a button is added later (e.g. on a click).
     */
    addActionButton(label, callback, params) {
        const classes = params?.classes ?? '';
        const classList = Array.isArray(classes) ? classes.join(' ') : classes;
        const free = classList.includes('jj-free-action');
        if (free && !classList.includes('jj-free-actions-toggle')) {
            return this.bga.statusBar.addActionButton(label, callback, { ...params, destination: this.freeActionsPanel });
        }
        const button = this.bga.statusBar.addActionButton(label, callback, params);
        const primary = !params?.color || params.color === 'primary';
        const selector = free ? '.jj-undo-button'
            : primary ? '.bgabutton_gray, .jj-skip-button, .jj-free-action, .jj-undo-button'
                : '.jj-skip-button, .jj-free-action, .jj-undo-button';
        const before = Array.from(button.parentElement?.querySelectorAll(selector) ?? []).find(element => element !== button);
        if (before) {
            before.before(button);
        }
        return button;
    }
}

class PlayerPerformActionStart extends UndoGameState {
    constructor(game, bga) {
        super(game, bga);
    }
    /**
     * This method is called each time we are entering the game state. You can use this method to perform some user interface changes at this moment.
     */
    onEnteringState(args, isCurrentPlayerActive) {
        if (isCurrentPlayerActive) {
            const disabledActions = args.actions.filter(action => action.disabled);
            const normalActions = args.actions.filter(action => !action.disabled);
            const orderedActions = [
                ...normalActions,
                ...disabledActions
            ];
            for (const action of orderedActions) {
                const buttonElement = this.addActionButton(this.bga.gameui.format_string_recursive(_(action.description), action.descriptionArgs), () => this.bga.actions.performAction('actEnterAction', { actionId: action.id, input: JSON.stringify({ _enter: true }) }), {
                    confirm: !action.canBeUndone ? _(action.confirmationWarning) : null,
                    disabled: action.disabled, id: `jj-action-button-${action.id}`
                });
                if (action.disabled && action.disabledReason) {
                    buttonElement.insertAdjacentHTML('afterbegin', `<i class="fa6 fa6-ban"></i> `);
                    this.game.tooltipManager.addCustomTooltip(buttonElement.id, `<i class="fa6 fa6-ban"></i> ${_(action.disabledReason)}`, {});
                }
            }
            if (args.canSkipRemainingActions) {
                this.addActionButton(_('Skip'), () => this.bga.actions.performAction('actSkipActions', {}), {
                    color: 'secondary', classes: 'jj-skip-button'
                });
            }
            console.log('Actions', args);
            super.onEnteringState(args, isCurrentPlayerActive);
        }
    }
}

class PlayerPerformActionConfirm extends UndoGameState {
    constructor(game, bga) {
        super(game, bga);
    }
    /**
     * This method is called each time we are entering the game state. You can use this method to perform some user interface changes at this moment.
     */
    onEnteringState(args, isCurrentPlayerActive) {
        if (isCurrentPlayerActive) {
            this.addActionButton(`<i class="fa6 fa6-check"></i> ${_("Confirm")}`, () => this.bga.actions.performAction('actConfirmActions'), {
            // autoclick: this.game.isAutoConfirm() ? {pausable: true} : null
            });
            super.onEnteringState(args, isCurrentPlayerActive);
        }
    }
}

/**
 * The UI of the pending action: one branch per PHP action that needs input (`args.action.type` is the PHP short class
 * name). Input goes back with `this.bga.actions.performAction('actPerformAction', {input: JSON.stringify({...})})`.
 * Register cleanup (selection modes, click handlers) with `addExit`; it runs when the state is left.
 */
class PlayerPerformAction extends UndoGameState {
    constructor(game, bga) {
        super(game, bga);
        this.onExit = null;
    }
    onEnteringState(args, isCurrentPlayerActive) {
        console.log('entering action', args);
        if (isCurrentPlayerActive) {
            document.getElementById('jj-perform-action-additional-description')?.remove();
            $('generalactions').insertAdjacentHTML('afterbegin', `<i id="jj-perform-action-additional-description">${args.action.additionalActionDescription ? ` [${_(args.action.additionalActionDescription)}]` : ''}</i>`);
            switch (args.action?.type) {
                case 'Choose1Action':
                case 'Choose2Action':
                case 'DummyAction':
                    this.initChoose1Action(args);
                    break;
                case 'ExampleAction':
                    this.initExampleAction(args.action.actionArgs);
                    break;
            }
            if (args.action.canSkip) {
                this.addActionButton(_('Skip'), () => this.bga.actions.performAction('actSkipAction', { actionId: args.action.id }), { color: 'secondary', classes: 'jj-skip-button' });
            }
            super.onEnteringState(args, isCurrentPlayerActive);
        }
    }
    addExit(fn) {
        const previous = this.onExit;
        this.onExit = () => {
            fn();
            previous?.();
        };
    }
    /** Placeholder game (replace): one button per option. Real actions select things on the table instead. */
    initExampleAction(actionArgs) {
        for (const points of actionArgs.points) {
            this.addActionButton(this.bga.gameui.format_string_recursive(_('Score ${points}'), { points }), () => this.bga.actions.performAction('actPerformAction', { input: JSON.stringify({ points }) }), { id: `mg-example-${points}` });
        }
    }
    initChoose1Action(args) {
        let lastButton = null;
        (args.action.actionArgs.actions ?? []).forEach(action => {
            if (lastButton != null) {
                lastButton.insertAdjacentHTML('afterend', `<span style="margin-left: 10px;">${_('or')}</span>`);
            }
            lastButton = this.addActionButton(this.bga.gameui.format_string_recursive(_(action.description), action.descriptionArgs), () => this.bga.actions.performAction('actPerformAction', { input: JSON.stringify({ actionId: action.id }) }), {
                disabled: action.disabled,
                id: `jj-action-button-${action.id}`
            });
            if (action.disabled && action.disabledReason) {
                lastButton.insertAdjacentHTML('afterbegin', `<i class="fa6 fa6-ban"></i> `);
                this.game.tooltipManager.addCustomTooltip(lastButton.id, `<i class="fa6 fa6-ban"></i> ${_(action.disabledReason)}`, {});
            }
        });
    }
    onLeavingState(args, isCurrentPlayerActive) {
        if (this.onExit) {
            this.onExit();
            this.onExit = null;
        }
        super.onLeavingState(args, isCurrentPlayerActive);
    }
}

// The lib typings (root *.d.ts) declare global namespaces, see the BGA docs for ESM libs.
const BgaAnimations = await globalThis.importEsmLib('bga-animations', '1.x');
const BgaCards = await globalThis.importEsmLib('bga-cards', '1.x');
const BgaDice = await globalThis.importEsmLib('bga-dice', '1.x');
const BgaAutofit = await globalThis.importEsmLib('bga-autofit', '1.x');
const BgaJumpTo = await globalThis.importEsmLib('bga-jump-to', '1.x');
const BgaZoom = await globalThis.importEsmLib('bga-zoom', '1.x');
const BgaScoreSheet = await globalThis.importEsmLib('bga-score-sheet', '1.x');

/** One `notif_<name>` async method per backend notification; the method name must match the name PHP sends. */
class NotificationManager {
    constructor(game) {
        this.game = game;
    }
    async notif_gameLog() {
        // JUST HERE SO IT IS ANIMATED
    }
    async notif_finalScoring(args) {
        this.game.gamedatas.scores = args.scores;
        this.game.bga.gameArea.removeLastTurnBanner();
        await this.game.scoreSheet.setScores(args.scores);
    }
}

class TooltipManager {
    constructor() {
        this.tooltips = {};
        this._displayedTooltip = null;
    }
    addCustomTooltip(id, html, config) {
        config = Object.assign({
            delay: 400,
            midSize: false,
            forceRecreate: true,
        }, config);
        // Handle dynamic content out of the box
        let getContent = () => {
            let content = typeof html === 'function' ? html() : html;
            return content;
        };
        if (this.tooltips[id] && !config.forceRecreate) {
            this.tooltips[id].getContent = getContent;
            return;
        }
        // @ts-ignore
        let tooltip = new dijit.Tooltip({
            //        connectId: [id],
            getContent,
            showDelay: config.delay,
        });
        this.tooltips[id] = tooltip;
        // tooltip.clickCallback = (evt) => {
        //     if (tooltip.showTimeout != null) clearTimeout(tooltip.showTimeout);
        //     tooltip.close();
        // };
        // dojo.connect($(id), 'click', tooltip.clickCallback.bind(this));
        tooltip.showTimeout = null;
        tooltip.hoverCallback = (evt) => {
            evt.stopPropagation();
            if (tooltip.showTimeout != null)
                clearTimeout(tooltip.showTimeout);
            tooltip.showTimeout = setTimeout(() => {
                if ($(id)) {
                    tooltip.open($(id));
                    this._displayedTooltip = tooltip;
                }
            }, config.delay);
        };
        dojo.connect($(id), 'mouseenter', tooltip.hoverCallback.bind(this));
        dojo.connect($(id), 'mouseleave', (evt) => {
            evt.stopPropagation();
            tooltip.close();
            this._displayedTooltip = null;
            if (tooltip.showTimeout != null)
                clearTimeout(tooltip.showTimeout);
        });
    }
    closeCurrentTooltip() {
        if (this._displayedTooltip == null)
            return;
        else {
            this._displayedTooltip.close();
            this._displayedTooltip = null;
        }
    }
}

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
class PileManager {
    constructor(game) {
        this.game = game;
        this.managers = {};
        this.kinds = {};
    }
    manager(width, height) {
        var _a;
        const key = `${width}x${height}`;
        return (_a = this.managers)[key] ?? (_a[key] = new BgaCards.Manager({
            type: 'mg-pile',
            animationManager: this.game.animationManager,
            cardWidth: width,
            cardHeight: height,
            getId: (card) => card.id,
            isCardVisible: () => false,
            setupBackDiv: (card, div) => div.dataset.kind = card.kind,
            fakeCardGenerator: (deckId) => ({ id: `${deckId}-top`, kind: this.kinds[deckId] }),
        }));
    }
    /**
     * Turn `element` (empty, with an id) into a face-down deck of `count` cards of `kind`, drawn at `width` x `height`
     * px (the size of the slot it sits on), with the bga-cards counter (~22 px, hidden when empty).
     */
    createDeck(element, kind, count, width, height) {
        const w = Math.round(width);
        const h = Math.round(height);
        this.kinds[element.id] = kind;
        element.classList.add('mg-pile-deck'); // not `mg-pile`: that is the class bga-cards puts on the card elements
        element.dataset.kind = kind;
        // counter diameter: bga-cards makes it `size` % of (width + height)
        const counterPx = Math.min(COUNTER_PX, Math.min(w, h) * 0.45);
        return new BgaCards.Deck(this.manager(w, h), element, {
            cardNumber: count,
            autoUpdateCardNumber: true,
            counter: { show: true, position: 'center', extraClasses: 'round', hideWhenEmpty: true, size: counterPx / (w + h) * 100 },
        });
    }
}

/**
 * End-game score sheet (bga-score-sheet). One entry per scoring category of UtilsTrait::getScoreObject (same
 * property names). Hidden until the game ends.
 */
class ScoreSheet {
    constructor(game) {
        this.game = game;
        // hidden until the game has ended (gamedatas.scores on reload, or the finalScoring notification)
        const ended = !!game.gamedatas.scores;
        document.getElementById('mg-game').insertAdjacentHTML('afterbegin', `
            <div id="mg-score-sheet-wrapper" class="${ended ? '' : 'mg-hidden'}">
                <div id="mg-score-sheet"></div>
            </div>
        `);
        const players = {};
        Object.values(game.gamedatas.players).forEach(player => players[player.id] = { name: player.name, color: player.color });
        this.sheet = new BgaScoreSheet.ScoreSheet(document.getElementById('mg-score-sheet'), {
            players,
            entries: [
                // add one line per scoring category here, e.g. {property: 'cards', label: _('Cards')},
                { property: 'Total', label: _('Total'), scoresClasses: 'mg-score-total' },
            ],
            scores: ended ? game.gamedatas.scores : undefined,
            animationsActive: () => game.bga.gameui.bgaAnimationsActive(),
            onScoreDisplayed: (property, playerId, score) => {
                if (property === 'Total') {
                    game.bga.playerPanels.getScoreCounter(playerId)?.toValue(Number(score));
                }
            },
        });
    }
    async setScores(scores) {
        const wrapper = document.getElementById('mg-score-sheet-wrapper');
        wrapper?.classList.remove('mg-hidden');
        wrapper?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        await this.sheet.setScores(scores, { startBy: this.game.bga.players.getCurrentPlayerId() });
    }
}

class Game {
    constructor(bga) {
        this.bga = bga;
        this.bga.states.register('PlayerPerformActionStart', new PlayerPerformActionStart(this, this.bga));
        this.bga.states.register('PlayerPerformAction', new PlayerPerformAction(this, this.bga));
        this.bga.states.register('PlayerPerformActionConfirm', new PlayerPerformActionConfirm(this, this.bga));
    }
    setup(gamedatas) {
        this.gamedatas = gamedatas;
        console.log('Received Gamedatas: {}', gamedatas);
        this.bga.gameArea.getElement().insertAdjacentHTML('afterbegin', `
            <div id="mg-game">
                <div id="jj-current-action-area" class="whiteblock"></div>
            </div>
        `);
        // MANAGERS
        this.animationManager = new BgaAnimations.Manager({
            animationsActive: () => this.bga.gameui.bgaAnimationsActive(),
            duration: this.getAnimationDuration()
        });
        this.notificationManager = new NotificationManager(this);
        this.tooltipManager = new TooltipManager();
        this.pileManager = new PileManager(this);
        // UI
        this.scoreSheet = new ScoreSheet(this);
        // jump-to links, in display order
        new BgaJumpTo.Manager({
            localStorageFoldedKey: 'mg-jump-to-folded',
            entries: [
                ...BgaJumpTo.BgaPlayerEntries(this.bga, {}),
            ],
        });
        // scales text in .bga-autofit elements to fit their box
        BgaAutofit.init();
        this.setupNotifications();
        new BgaZoom.Manager({
            element: document.getElementById('mg-game'),
            zoomControls: {
                color: 'black',
            },
            localStorageZoomKey: 'mg-zoom-key',
            // mobile: zooms out to fit narrow screens. Auto zoom picks the highest level at which expectedWidth fits
            autoZoom: {
                expectedWidth: 740,
                minZoomLevel: 0.375,
            },
            zoomLevels: [0.375, 0.4375, 0.5, 0.5625, 0.625, 0.6875, 0.75, 0.8125, 0.875, 0.9375, 1, 1.125, 1.250, 1.375, 1.5]
        });
    }
    setupNotifications() {
        console.log('Setup notifications!');
        this.bga.notifications.setupPromiseNotifications({
            prefix: 'notif_',
            minDuration: this.getAnimationDuration(),
            minDurationNoText: 1,
            handlers: [this.notificationManager],
            logger: console.log,
            ignoreNotifications: ['updateAutoPlay'],
            onStart: (notifName, msg, args) => {
                this.tooltipManager.closeCurrentTooltip();
                if (msg === null || msg === '') {
                    // @ts-ignore
                    this.animationManager.animationSettings.duration = 10;
                }
                $('gameaction_status').innerHTML = msg;
                $('pagemaintitletext').innerHTML = msg;
            },
            onEnd: (notifName, msg, args) => {
                // @ts-ignore
                this.animationManager.animationSettings.duration = this.getAnimationDuration();
                this.bga.gameui.updatePageTitle();
            }
        });
    }
    /** Turns log args into icons / bold names. Translate names here (`_()`), as the args are HTML afterwards. */
    bgaFormatText(log, args) {
        try {
            if (log && args && !args.processed) {
                args.processed = true;
                if (args.card_name) {
                    args.card_name = `<b>${_(args.card_name)}</b>`;
                }
            }
        }
        catch (e) {
            console.error(log, args, "Exception thrown", e.stack);
        }
        return { log, args };
    }
    // UTILS
    getAnimationDuration() {
        const prefValue = Number(this.bga.userPreferences.get(104));
        let duration = 50;
        if (prefValue === 2) {
            duration = 400;
        }
        else if (prefValue === 3) {
            duration = 800;
        }
        else if (prefValue === 4) {
            duration = 1200;
        }
        else if (prefValue === 5) {
            duration = 1600;
        }
        else if (prefValue === 6) {
            duration = 2000;
        }
        return duration;
    }
    isAskForConfirmation() {
        return this.bga.userPreferences.get(105) === 1;
    }
    wrapInConfirm(runnable, message = _("If you take this action, you won't be able to undo past this step."), cancelHandler = () => { }) {
        if (this.isAskForConfirmation()) {
            this.bga.dialogs.confirmation(message).then(result => {
                if (result) {
                    runnable();
                }
                else {
                    cancelHandler();
                }
            });
        }
        else {
            runnable();
        }
    }
}

export { Game };
