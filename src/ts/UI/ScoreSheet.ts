import {Game} from "../Game";
import {BgaScoreSheet} from "../libs";

/**
 * End-game score sheet (bga-score-sheet). One entry per scoring category of UtilsTrait::getScoreObject (same
 * property names). Hidden until the game ends.
 */
export class ScoreSheet {
    private sheet: InstanceType<typeof BgaScoreSheet.ScoreSheet>;

    constructor(private game: Game) {
        // hidden until the game has ended (gamedatas.scores on reload, or the finalScoring notification)
        const ended = !!game.gamedatas.scores;
        document.getElementById('mg-game').insertAdjacentHTML('afterbegin', `
            <div id="mg-score-sheet-wrapper" class="${ended ? '' : 'mg-hidden'}">
                <div id="mg-score-sheet"></div>
            </div>
        `);

        const players = {};
        Object.values(game.gamedatas.players).forEach(player => players[player.id] = {name: player.name, color: player.color});

        this.sheet = new BgaScoreSheet.ScoreSheet(document.getElementById('mg-score-sheet'), {
            players,
            entries: [
                // add one line per scoring category here, e.g. {property: 'cards', label: _('Cards')},
                {property: 'Total', label: _('Total'), scoresClasses: 'mg-score-total'},
            ],
            scores: ended ? game.gamedatas.scores as any : undefined,
            animationsActive: () => game.bga.gameui.bgaAnimationsActive(),
            onScoreDisplayed: (property, playerId, score) => {
                if (property === 'Total') {
                    game.bga.playerPanels.getScoreCounter(playerId)?.toValue(Number(score));
                }
            },
        });
    }

    public async setScores(scores: Record<number, ScoreBreakdown>) {
        const wrapper = document.getElementById('mg-score-sheet-wrapper');
        wrapper?.classList.remove('mg-hidden');
        wrapper?.scrollIntoView({behavior: 'smooth', block: 'center'});
        await this.sheet.setScores(scores as any, {startBy: this.game.bga.players.getCurrentPlayerId()});
    }
}
