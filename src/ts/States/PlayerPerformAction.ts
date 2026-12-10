import {Game} from "../Game";
import {UndoGameState} from "./UndoGameState";

/**
 * The UI of the pending action: one branch per PHP action that needs input (`args.action.type` is the PHP short class
 * name). Input goes back with `this.bga.actions.performAction('actPerformAction', {input: JSON.stringify({...})})`.
 * Register cleanup (selection modes, click handlers) with `addExit`; it runs when the state is left.
 */
export class PlayerPerformAction extends UndoGameState {
    private onExit: () => void = null;

    constructor(game: Game, bga: Bga<MyGamePlayer, MyGameGamedatas>) {
        super(game, bga);
    }

    onEnteringState(args: {action: Action}, isCurrentPlayerActive: boolean) {
        console.log('entering action', args);
        if (isCurrentPlayerActive) {
            document.getElementById('jj-perform-action-additional-description')?.remove();
            $('generalactions').insertAdjacentHTML('afterbegin', `<i id="jj-perform-action-additional-description">${args.action.additionalActionDescription ? ` [${_(args.action.additionalActionDescription)}]` : ''}</i>`)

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
                this.addActionButton(_('Skip'), () => this.bga.actions.performAction('actSkipAction', {actionId: args.action.id}), {color: 'secondary', classes: 'jj-skip-button'})
            }

            super.onEnteringState(args, isCurrentPlayerActive);
        }
    }

    protected addExit(fn: () => void) {
        const previous = this.onExit;
        this.onExit = () => {
            fn();
            previous?.();
        };
    }

    /** Placeholder game (replace): one button per option. Real actions select things on the table instead. */
    private initExampleAction(actionArgs: { points: number[] }) {
        for (const points of actionArgs.points) {
            this.addActionButton(this.bga.gameui.format_string_recursive(_('Score ${points}'), {points}),
                () => this.bga.actions.performAction('actPerformAction', {input: JSON.stringify({points})}),
                {id: `mg-example-${points}`});
        }
    }

    private initChoose1Action(args: { action: Action }) {
        let lastButton = null;
        (args.action.actionArgs.actions ?? []).forEach(action => {
            if (lastButton != null) {
                lastButton.insertAdjacentHTML('afterend', `<span style="margin-left: 10px;">${_('or')}</span>`)
            }
            lastButton = this.addActionButton(this.bga.gameui.format_string_recursive(_(action.description), action.descriptionArgs), () => this.bga.actions.performAction('actPerformAction', {input: JSON.stringify({actionId: action.id})}), {
                disabled: action.disabled,
                id: `jj-action-button-${action.id}`
            })
            if (action.disabled && action.disabledReason) {
                lastButton.insertAdjacentHTML('afterbegin', `<i class="fa6 fa6-ban"></i> `)
                this.game.tooltipManager.addCustomTooltip(lastButton.id, `<i class="fa6 fa6-ban"></i> ${_(action.disabledReason)}`, {})
            }
        })
    }

    onLeavingState(args: {action: Action}, isCurrentPlayerActive: boolean) {
        if (this.onExit) {
            this.onExit();
            this.onExit = null;
        }
        super.onLeavingState(args, isCurrentPlayerActive);
    }
}
