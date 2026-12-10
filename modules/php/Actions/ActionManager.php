<?php

namespace Bga\Games\mygamejj\Actions;

use Bga\GameFramework\VisibleSystemException;
use Bga\Games\mygamejj\Constants;
use Bga\Games\mygamejj\Game;
use Bga\Games\mygamejj\States\PlayerPerformAction;
use Bga\Games\mygamejj\Utils\ReflectionUtils;

class ActionManager
{

    public function __construct()
    {
    }

    function addAction($stackId, $playerId, $action): Action
    {
        $jsonObject = json_encode(ReflectionUtils::extractAllPropertyValues($action));
        $className = get_class($action);
        $className = str_replace("\\", "\\\\", $className);
        Game::$instance->DbQuery("INSERT INTO `action_log`(`player_id`, `stack_id`, `name`, `value`) VALUES ($playerId, '".$stackId."', '".$className."', '$jsonObject')");

        $action->id = Game::$instance->DbGetLastId();
        $action->onCreate();
        return $action;
    }

    function addActions($stackId, $playerId, $actions): array
    {
        $result = [];
        foreach ($actions as $action) {
            $result[] = $this->addAction($stackId, $playerId, $action);
        }
        return $result;
    }

    public function getAction($stackId, $playerId, $actionId): ?Action
    {
        $actions = $this->getAllActionsForPlayer($stackId, $playerId);
        foreach ($actions as $action) {
            if ($action->id == $actionId) {
                return $action;
            }
        }
        return null;
    }

    /** Stores the current property values of an existing action (UpdateActionCommand). */
    public function updateAction(Action $action): void
    {
        $jsonObject = json_encode(ReflectionUtils::extractAllPropertyValues($action));
        Game::$instance->DbQuery("UPDATE `action_log` SET `value` = '$jsonObject' WHERE id = " . intval($action->id));
    }

    /**
     * @param $playerId
     * @return int[]
     */
    public function getAllActionIdsForPlayer($playerId): array
    {
        return array_keys(Game::$instance->getCollectionFromDB("SELECT id FROM `action_log`  WHERE player_id = $playerId AND completed = 0 ORDER BY id ASC"));
    }

    /**
     * @param $stackId
     * @param $playerId
     * @return Action[]
     */
    public function getAllActionsForPlayer($stackId, $playerId): array
    {
        $ids = Game::$instance->getCollectionFromDB("SELECT id FROM `action_log`  WHERE stack_id = '".$stackId."' AND player_id = $playerId AND completed = 0 ORDER BY id ASC");
        return array_map(fn($id) => $this->toActionObject($id), array_keys($ids));
    }

    public function toActionObject($id): Action
    {
        $db = current(Game::$instance->getCollectionFromDB("SELECT * FROM `action_log` WHERE id = ".$id));
        $action = json_decode($db['value']);
        $classId = $db['name'];
        $action = ReflectionUtils::rebuildAllPropertyValues($action, $classId);
        $action->id = $db['id'];
        $action->completed = intval($db['completed']) === 1;
        $action->stackId = $db['stack_id'];
        return $action;
    }

    public function complete(Action $action)
    {
        if ($action->id !== null) {
            Game::$instance->DbQuery("UPDATE `action_log` SET completed = 1 WHERE id = $action->id;");
        }
    }

    public function delete($action)
    {
        Game::$instance->DbQuery("DELETE FROM `action_log` WHERE id = $action->id;");
    }

    public function completeAllForPlayer($playerId)
    {
        Game::$instance->DbQuery("UPDATE `action_log` SET completed = 1 WHERE player_id = $playerId;");
    }

    public function restoreActionsForPlayerAfterUndo(int|string $playerId, array $actionIds, array $actionStack)
    {
        foreach ($actionIds as $actionId)  {
            $id = intval($actionId);
            Game::$instance->DbQuery("UPDATE `action_log` SET completed = 0 WHERE id = $id;");
        }

        $validStackIds = [];
        foreach ($actionStack as $actionStackId) {
            if (sizeof($this->getAllActionsForPlayer($actionStackId, $playerId)) > 0) {
                $validStackIds[] = $actionStackId;
            }
        }

        Game::$instance->globals->set(Constants::ACTION_STACK_IDS_ .$playerId, $validStackIds);
    }

    public function startStack($playerId)
    {
        $stackId = vsprintf( '%s%s_%s_%s_%s_%s%s%s', str_split(bin2hex(random_bytes(16)), 4) );
        $actionStackIds = Game::$instance->globals->get(Constants::ACTION_STACK_IDS_ .$playerId, []);
        $actionStackIds[] = $stackId;
        Game::$instance->globals->set(Constants::ACTION_STACK_IDS_ .$playerId, $actionStackIds);
        return $stackId;
    }

    public function getCurrentStackId($playerId, $createNewIfNotExists = false)
    {
        $actionStackIds = Game::$instance->globals->get(Constants::ACTION_STACK_IDS_ .$playerId, []);
        if (sizeof($this->getAllActionsForPlayer(Constants::PRIORITY_STACK_ID, $playerId))) {
            return Constants::PRIORITY_STACK_ID;
        }
        if (sizeof($actionStackIds) > 0) {
            return end($actionStackIds);
        }
        if ($createNewIfNotExists) {
            return $this->startStack($playerId);
        }
        return null;
    }

    public function endStack(int|string $playerId, mixed $stackId)
    {
        $actionStackIds = Game::$instance->globals->get(Constants::ACTION_STACK_IDS_ .$playerId, []);
        $actionStackIds = array_filter($actionStackIds, fn($id) => $id != $stackId);
        Game::$instance->globals->set(Constants::ACTION_STACK_IDS_ .$playerId, $actionStackIds);
    }

    public function getActions(array $actionIds)
    {
        return array_map(fn($id) => $this->toActionObject($id), $actionIds);
    }
}