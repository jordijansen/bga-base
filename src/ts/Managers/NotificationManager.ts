import {Game} from "../Game";

/** One `notif_<name>` async method per backend notification; the method name must match the name PHP sends. */
export class NotificationManager {
    constructor(private game: Game) {

    }

    public async notif_gameLog() {
        // JUST HERE SO IT IS ANIMATED
    }

    public async notif_finalScoring(args: { scores: Record<number, ScoreBreakdown> }) {
        this.game.gamedatas.scores = args.scores;
        this.game.bga.gameArea.removeLastTurnBanner();
        await this.game.scoreSheet.setScores(args.scores);
    }
}
