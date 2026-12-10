import {Game} from "../Game";

/**
 * Base class of the action engine client states: the undo buttons (Undo / Restart) and the free-action panel.
 *
 * Free actions: add a button with class `jj-free-action` in `initFreeActions` (driven by the state args from the
 * backend's FreeActionsTrait::getFreeActionArgs). With 2 or more they go into the `#jj-free-actions` panel under the
 * status bar, opened by one "Free actions (n)" toggle button; a single free action is shown in the bar itself.
 */
export class UndoGameState {
    public bga: Bga<MyGamePlayer, MyGameGamedatas>;
    public game: Game

    constructor(game: Game, bga: Bga<MyGamePlayer, MyGameGamedatas>) {
        this.game = game;
        this.bga = bga;
    }

    /**
     * This method is called each time we are entering the game state. You can use this method to perform some user interface changes at this moment.
     */
    onEnteringState(args, isCurrentPlayerActive: boolean) {
        this.clearFreeActions();
        if (isCurrentPlayerActive) {
            this.initFreeActions(args);
            this.addFreeActionsToggle();
            if (args.canUndoMoves) {
                this.bga.statusBar.addActionButton(`<i class="fa6 fa6-arrow-rotate-left"></i> ${_("Undo")}`, () => this.bga.actions.performAction('actUndoLast'), {color: 'alert', classes: 'jj-undo-button'})
                // Restart only helps once there are several steps to go back (with 1, Undo does the same)
                if ((args.undoPoints ?? 0) > 1) {
                    this.bga.statusBar.addActionButton(`<i class="fa6 fa6-arrows-rotate"></i> ${_("Restart")}`, () => this.bga.actions.performAction('actUndoAll'), {color: 'alert', classes: 'jj-undo-button'})
                }
            }
        }
    }

    onLeavingState(args, isCurrentPlayerActive: boolean) {
        this.clearFreeActions();
    }

    /** Adds the game's free-action buttons (class `jj-free-action`), driven by FreeActionsTrait::getFreeActionArgs. */
    protected initFreeActions(args: any) {
        // placeholder game examples (replace them)
        if (args.canExampleBonus) {
            this.addActionButton(_('Bonus: +1 point'), () => this.bga.actions.performAction('actExampleBonus'),
                {color: 'secondary', classes: 'jj-free-action', id: 'mg-example-bonus'});
        }
        if (args.canExampleHandOver) {
            this.addActionButton(_('Let the next player score'), () => this.bga.actions.performAction('actExampleHandOver'),
                {color: 'secondary', classes: 'jj-free-action', id: 'mg-example-hand-over'});
        }
    }

    private get freeActionsPanel(): HTMLElement {
        let panel = document.getElementById('jj-free-actions');
        if (!panel) {
            panel = document.createElement('div');
            panel.id = 'jj-free-actions';
            panel.classList.add('mg-hidden');
            document.getElementById('generalactions').insertAdjacentElement('afterend', panel);
        }
        return panel;
    }

    private clearFreeActions() {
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
    private addFreeActionsToggle() {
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
        }, {color: 'secondary', classes: 'jj-free-action jj-free-actions-toggle'});
    }

    /**
     * Adds an action button in this order: primary (blue) buttons, the step's secondary (grey) buttons, Skip, the free
     * actions (class jj-free-action), then the undo buttons; also when a button is added later (e.g. on a click).
     */
    protected addActionButton(label: string, callback: Function, params?: AddActionButtonParams): HTMLButtonElement {
        const classes = params?.classes ?? '';
        const classList = Array.isArray(classes) ? classes.join(' ') : classes;
        const free = classList.includes('jj-free-action');
        if (free && !classList.includes('jj-free-actions-toggle')) {
            return this.bga.statusBar.addActionButton(label, callback, {...params, destination: this.freeActionsPanel});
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
