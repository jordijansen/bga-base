import {Game} from "../Game";
import {UndoGameState} from "./UndoGameState";

export class PlayerPerformActionConfirm extends UndoGameState {
    constructor(game: Game, bga: Bga<MyGamePlayer, MyGameGamedatas>) {
        super(game, bga);
    }

    /**
     * This method is called each time we are entering the game state. You can use this method to perform some user interface changes at this moment.
     */
    onEnteringState(args: {actions: Action[], canSkipRemainingActions?: boolean}, isCurrentPlayerActive: boolean) {
        if (isCurrentPlayerActive) {
            this.addActionButton(`<i class="fa6 fa6-check"></i> ${_("Confirm")}`, () => this.bga.actions.performAction('actConfirmActions'), {
                // autoclick: this.game.isAutoConfirm() ? {pausable: true} : null
            })
            super.onEnteringState(args, isCurrentPlayerActive);
        }
    }
}