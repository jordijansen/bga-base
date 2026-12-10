<?php

namespace Bga\Games\mygamejj\Traits;

use Bga\Games\mygamejj\States\Game\PlayerTurnStart;

trait SetupTrait
{

    /**
     * This method is called only once, when a new game is launched. In this method, you must setup the game
     *  according to the game rules, so that the game is ready to be played.
     */
    protected function setupNewGame($players, $options = [])
    {
        // ItemManager tables must be created before anything else, e.g. $this->cards->initDb();

        // Set the colors of the players with HTML color code. The number of colors defined in gameinfos.jsonc
        // must correspond to the maximum number of players allowed for the game.
        $gameinfos = $this->getGameinfos();
        $default_colors = $gameinfos['player_colors'];

        $query_values = [];
        foreach ($players as $player_id => $player) {
            $query_values[] = vsprintf("(%s, '%s', '%s')", [
                $player_id,
                array_shift($default_colors),
                addslashes($player["player_name"]),
            ]);
        }

        static::DbQuery(
            sprintf(
                "INSERT INTO `player` (`player_id`, `player_color`, `player_name`) VALUES %s",
                implode(",", $query_values)
            )
        );

        $this->reattributeColorsBasedOnPreferences($players, $gameinfos['player_colors']);
        $this->reloadPlayersBasicInfos();

        // Game components setup goes here

        $this->playerStats->init(['turns'], 0);

        $this->activeNextPlayer();
        return PlayerTurnStart::class;
    }
}
