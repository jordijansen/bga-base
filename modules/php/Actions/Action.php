<?php
namespace Bga\Games\mygamejj\Actions;

use Bga\Games\mygamejj\Commands\CompleteActionCommand;
use Bga\Games\mygamejj\Commands\GainActionsCommand;
use Bga\Games\mygamejj\Constants;
use Bga\Games\mygamejj\Game;
use JsonSerializable;
use stdClass;

class Action implements JsonSerializable {

    public ?int $id = null;
    public ?string $source = '';
    public int $playerId;
    public ?bool $completed = null;
    public ?bool $optional = null;
    public ?string $stackId = null;
    public ?int $linkedActionId = null;
    public ?bool $alternativeActionIfSkipped = false;
    public bool $canSkip = false;

    public function __construct($playerId)
    {
        $this->playerId = $playerId;
    }

    public function isDisabled(): bool
    {
        return $this->getDisabledReason() !== null;
    }

    public function getDisabledReason(): ?string
    {
        return null;
    }

    public function isAutoResolve(): bool
    {
        return false;
    }

    public function needsInput(): bool
    {
        return !$this->isAutoResolve();
    }

    public function canSkip(): bool
    {
        return $this->canSkip || $this->isDisabled();
    }

    public function getActionDescription(): string
    {
        return "missing action description";
    }

    public function getActionDescriptionArgs(): array
    {
        return [];
    }

    public function getAdditionalActionDescription()
    {
        return null;
    }

    public function getActionArgs()
    {
        return [];
    }

    public function canBeUndone(): bool
    {
        return true;
    }

    /** Args only the acting player may see (e.g. a card drawn from a deck); sent as `_private` in the state args. */
    public function getPrivateActionArgs(): ?array
    {
        return null;
    }

    /** Whether the player may use free actions (FreeActionsTrait) while this action is pending (e.g. not during a free action's own use). */
    public function allowsFreeActions(): bool
    {
        return true;
    }

    public function confirmationWarning()
    {
        return '';
    }

    public function alternativeAction(): ?Action
    {
        return null;
    }

    public function stateAfterAction()
    {
        return Constants::ST_PERFORM_ACTIONS_START;
    }

    public function jsonSerialize(): mixed {
        return [
            'type' => (new \ReflectionClass($this))->getShortName(),
            ...get_object_vars($this),
            'disabled' => $this->isDisabled(),
            'disabledReason' => $this->getDisabledReason(),
            'autoResolve' => $this->isAutoResolve(),
            'description' => $this->getActionDescription(),
            'additionalActionDescription' => $this->getAdditionalActionDescription(),
            'descriptionArgs' => $this->getActionDescriptionArgs(),
            'actionArgs' => $this->getActionArgs(),
            'canBeUndone' => $this->canBeUndone(),
            'canSkip' => $this->canSkip(),
            'confirmationWarning' => $this->confirmationWarning()
        ];
    }

    public function skip()
    {
        if ($this->linkedActionId != null) {
            $action = Game::$instance->actionManager->toActionObject($this->linkedActionId);
            Game::$instance->commandManager->addCommand($this->playerId, new CompleteActionCommand($action->id));
            $action->skip();
        }
        if ($this->alternativeActionIfSkipped) {
            Game::$instance->commandManager->addCommand($this->playerId, new GainActionsCommand($this->playerId, null, [$this->alternativeAction()]));
        }
    }

    public function onCreate()
    {
        // FIRED WHEN THE ACTION IS CREATED
    }

    public function onEntered()
    {
        // FIRED WHEN THE PLAYER ENTERS THE ACTION
    }

    public function do(?object $input)
    {
        Game::$instance->actionManager->complete($this);

        $this->beforeActionEnd($input);

        if (!$this->canBeUndone()) {
            Game::$instance->commandManager->clearCommandsForPlayer($this->playerId);
        }

        if ($input !== null && !property_exists($input, '_noRedirect')) {
            Game::$instance->gamestate->jumpToState($this->stateAfterAction());
        }
    }

    public function setSource(?string $source): Action
    {
        $this->source = $source;
        return $this;
    }

    public function zombie()
    {
        if (!$this->needsInput()) {
            $this->do(new stdClass());
        } else {
            // no automatic move: complete the action without doing anything
            Game::$instance->actionManager->complete($this);

            $this->beforeActionEnd(new stdClass());

            if (!$this->canBeUndone()) {
                Game::$instance->commandManager->clearCommandsForPlayer($this->playerId);
            }

            Game::$instance->gamestate->jumpToState($this->stateAfterAction());
        }
    }

    public function setLinkedActionId(?int $linkedActionId): Action
    {
        $this->linkedActionId = $linkedActionId;
        return $this;
    }

    public function setCanSkip(bool $canSkip): Action
    {
        $this->canSkip = $canSkip;
        return $this;
    }

    public function setId(?int $id): Action
    {
        $this->id = $id;
        return $this;
    }

    protected function beforeActionEnd(?object $input) {
        Game::$instance->updateLiveScoring();
    }

    public function setAlternativeActionIfSkipped(?bool $alternativeActionIfSkipped): Action
    {
        $this->alternativeActionIfSkipped = $alternativeActionIfSkipped;
        return $this;
    }
}