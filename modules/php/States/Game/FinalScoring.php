<?php

declare(strict_types=1);

namespace Bga\Games\mygamejj\States\Game;

use Bga\GameFramework\NotificationMessage;
use Bga\GameFramework\StateType;
use Bga\GameFramework\States\GameState;
use Bga\Games\mygamejj\Constants;
use Bga\Games\mygamejj\Game;

/** Final scores (see Game::getScoreObject), tiebreaker in 'Aux', stats and score sheet. */
class FinalScoring extends GameState
{
    function __construct(
        protected Game $game,
    ) {
        parent::__construct($game,
            id: Constants::ST_FINAL_SCORING,
            type: StateType::GAME,
            updateGameProgression: true
        );
    }

    function onEnteringState() {
        $scores = $this->game->getScoreObject();

        // the score sheet reveals the scores first; the final scores are announced afterwards, keeping the suspense
        $this->notify->all('finalScoring', '', ['scores' => $scores]);

        foreach ($scores as $playerId => $score) {
            $this->bga->playerScore->set($playerId, $score['Total'], new NotificationMessage(clienttranslate('<b>${player_name} final score is: ${score}</b>'), [
                'playerId' => $playerId,
                'score' => $score['Total'],
            ]));
            $this->bga->playerScoreAux->set($playerId, $score['Aux'], null);
        }

        return 99;
    }
}
