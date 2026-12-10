import {Game} from "../Game";
import {UndoGameState} from "./UndoGameState";

export class PlayerPerformActionStart extends UndoGameState {
    constructor(game: Game, bga: Bga<MyGamePlayer, MyGameGamedatas>) {
        super(game, bga);
    }

    /**
     * This method is called each time we are entering the game state. You can use this method to perform some user interface changes at this moment.
     */
    onEnteringState(args: {actions: Action[], canSkipRemainingActions?: boolean}, isCurrentPlayerActive: boolean) {
        if (isCurrentPlayerActive) {
            const disabledActions = args.actions.filter(action => action.disabled);
            const normalActions = args.actions.filter(action => !action.disabled);

            const orderedActions = [
                ...normalActions,
                ...disabledActions
            ];

            for (const action of orderedActions) {
                const buttonElement = this.addActionButton(this.bga.gameui.format_string_recursive(_(action.description), action.descriptionArgs),
                    () => this.bga.actions.performAction('actEnterAction', {actionId: action.id, input: JSON.stringify({_enter: true})}), {
                    confirm: !action.canBeUndone ? _(action.confirmationWarning) : null,
                    disabled: action.disabled, id: `jj-action-button-${action.id}`
                })
                if (action.disabled && action.disabledReason) {
                    buttonElement.insertAdjacentHTML('afterbegin', `<i class="fa6 fa6-ban"></i> `)
                    this.game.tooltipManager.addCustomTooltip(buttonElement.id, `<i class="fa6 fa6-ban"></i> ${_(action.disabledReason)}`, {})
                }
            }

            if (args.canSkipRemainingActions) {
                this.addActionButton(_('Skip'),
                    () => this.bga.actions.performAction('actSkipActions', {}), {
                    color: 'secondary', classes: 'jj-skip-button'
                })
            }

            console.log('Actions', args)

            super.onEnteringState(args, isCurrentPlayerActive);
        }
    }
}