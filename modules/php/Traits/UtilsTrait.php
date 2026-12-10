<?php

namespace Bga\Games\mygamejj\Traits;

use Bga\GameFramework\NotificationMessage;
use Bga\Games\mygamejj\Constants;

trait UtilsTrait
{

    /**
     * Called after every action and undo: with the Live scoring option, the player panel scores show the current
     * score breakdown total.
     */
    public function updateLiveScoring()
    {
        if ($this->tableOptions->get(Constants::OPTION_LIVE_SCORING) !== Constants::OPTION_LIVE_SCORING_ENABLED) {
            return;
        }
        foreach ($this->getScoreObject() as $playerId => $score) {
            $this->playerScore->set((int)$playerId, $score['Total'], new NotificationMessage());
            $this->playerScoreAux->set((int)$playerId, $score['Aux'], null);
        }
    }

    /**
     * Score breakdown per player, keyed by player id, in rulebook scoring order. Add one entry per scoring category
     * (also the lines of the client's score sheet). 'Aux' is the tiebreaker.
     *
     * @return array<int, array{Total: int, Aux: int}>
     */
    public function getScoreObject(): array
    {
        // placeholder game: the points scored with ExampleAction (replace with the game's categories)
        $result = [];
        foreach ($this->getPlayerIds() as $playerId) {
            $result[(int)$playerId] = [
                'Total' => $this->bga->playerScore->get((int)$playerId),
                'Aux' => 0,
            ];
        }
        return $result;
    }

    public function isSolo(): bool
    {
        return $this->getPlayersNumber() === 1;
    }

    /** Placeholder game: ends after 3 turns per player (replace with the game's end trigger). */
    public function isGameEnd(): bool
    {
        return min($this->playerStats->getAll('turns')) >= 3;
    }

    //////////////////////////////////////////////////////////////////////////////
    //////////// Notify Decorator functions
    ////////////
    public function decoratePlayerNameNotifArg(string $message, array $args): array {
        // if the notif message contains ${player_name} but it isn't set in the args, add it on args from $args['playerId']
        if (isset($args['playerId']) && !isset($args['player_name']) && str_contains($message, '${player_name}')) {
            if ($args['playerId'] == Constants::RIVAL_ID) {
                $args['player_name'] = 'Rival';
            } else {
                $args['player_name'] = $this->getPlayerNameById($args['playerId']);
            }
        }
        return $args;
    }

    // UTILS
    function getPlayerIds() {
        return array_keys($this->getCollectionFromDB("SELECT player_id FROM player ORDER BY player_no;"));
    }

}
