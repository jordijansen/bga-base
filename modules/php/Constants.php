<?php

namespace Bga\Games\mygamejj;

class Constants
{
    /****************************
     * GAME
     ****************************/
    const int ST_PLAYER_TURN_START = 10;
    const int ST_PLAYER_TURN_NEXT = 20;
    const int ST_FINAL_SCORING = 90;

    // GAME OPTIONS (see gameoptions.jsonc)
    const int OPTION_LIVE_SCORING = 100;
    const int OPTION_LIVE_SCORING_ENABLED = 1;

    // LOCATIONS
    // const string LOCATION_DECK = 'deck';

    // GLOBALS
    // const string LAST_ROUND = 'LAST_ROUND';

    /****************************
     * FRAMEWORK
     ****************************/
    const int ST_PERFORM_ACTIONS_START_CHANGE_PLAYER = 79;
    const int ST_PERFORM_ACTIONS_START = 80;
    const int ST_PLAYER_PERFORM_ACTION_START = 81;
    const int ST_PLAYER_PERFORM_ACTION = 82;
    const int ST_PLAYER_PERFORM_ACTION_CONFIRM = 89;

    // SOLO
    const int RIVAL_ID = 1;

    // GLOBALS
    const string CURRENT_ACTION_ID_ = 'CURRENT_ACTION_ID_';
    const string PRIORITY_STACK_ID = 'PRIORITY_STACK';
    const string ACTION_STACK_IDS_ = 'ACTION_STACK_IDS_';
    const string STATE_AFTER_PLAYER_ACTIONS = 'STATE_AFTER_PLAYER_ACTIONS';
    const string PERFORM_ACTIONS_CHANGE_PLAYER_ID = 'PERFORM_ACTIONS_CHANGE_PLAYER_ID';
}
