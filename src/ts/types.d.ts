// Game-specific player data from Game::getAllDatas
interface MyGamePlayer extends Player {
}

interface MyGameGamedatas extends Gamedatas<MyGamePlayer> {
    /** Final scores, only set once the game has ended. */
    scores: Record<number, ScoreBreakdown> | null;
}

/** UtilsTrait::getScoreObject per player: one entry per scoring category, plus Total and Aux (tiebreaker). */
interface ScoreBreakdown {
    Total: number;
    Aux: number;
    [category: string]: number;
}

/** A serialized PHP Action (Action::jsonSerialize). */
interface Action {
    disabledReason: string;
    additionalActionDescription: string;
    playerId: number;
    actionArgs: any;
    /** The PHP short class name. */
    type: string;
    id: number;
    autoResolve: boolean,
    canBeUndone: boolean,
    canSkip: boolean,
    disabled: boolean,
    optional: boolean,
    description: string,
    descriptionArgs: any,
    confirmationWarning: string
}
