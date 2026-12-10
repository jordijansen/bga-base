<?php

/** Example test (Utils/ArrayUtils.php). Every tests/*Test.php is run by tests/run.sh. */

require __DIR__ . '/bootstrap.php';

use Bga\Games\mygamejj\Utils\ArrayUtils;

$items = [(object)['id' => 3], (object)['id' => 5]];
check('array_ids returns the ids', ArrayUtils::array_ids($items), [3, 5]);
