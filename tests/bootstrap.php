<?php

/**
 * Loads the game classes without the BGA framework. Only classes that don't touch the database can be tested
 * (pure rule objects in Objects/*, Utils/*, Constants). Run through tests/run.sh, which sets MG_PHP_DIR.
 * Add stubs for framework classes / attributes the tested code refers to (e.g. ItemManager attributes) here.
 */

namespace Bga\GameFramework\Components\ItemManager {
    #[\Attribute] class Item { function __construct(...$a) {} }
    #[\Attribute] class ItemField { function __construct(...$a) {} }
    enum ItemFieldKind { case ID; case LOCATION; case ORDER; }
}

namespace {
    function clienttranslate($s) { return $s; }

    $phpDir = getenv('MG_PHP_DIR') ?: __DIR__ . '/../modules/php';
    require $phpDir . '/Constants.php';
    spl_autoload_register(function ($class) use ($phpDir) {
        $path = $phpDir . '/' . str_replace(['Bga\\Games\\mygamejj\\', '\\'], ['', '/'], $class) . '.php';
        if (file_exists($path)) {
            require $path;
        }
    });

    $GLOBALS['fails'] = 0;

    function check(string $name, $actual, $expected): void
    {
        $ok = $actual === $expected;
        if (!$ok) {
            $GLOBALS['fails']++;
        }
        echo ($ok ? '  ok   ' : '  FAIL ') . $name . ($ok ? '' : ' — got ' . json_encode($actual) . ', expected ' . json_encode($expected)) . "\n";
    }

    register_shutdown_function(function () {
        echo $GLOBALS['fails'] === 0 ? "ALL PASSED\n\n" : "{$GLOBALS['fails']} FAILED\n\n";
        exit($GLOBALS['fails'] === 0 ? 0 : 1);
    });
}
