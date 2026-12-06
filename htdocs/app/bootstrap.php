<?php
declare(strict_types=1);

/*
 * Bootstrap for every PHP entry point (admin pages and APIs).
 * PHP 8.0+, no Composer: classes live in app/lib and are autoloaded.
 */
define('APP_DIR', __DIR__);
define('WEB_ROOT', dirname(__DIR__));

date_default_timezone_set('UTC');
mb_internal_encoding('UTF-8');
error_reporting(E_ALL);
ini_set('display_errors', '0');
ini_set('log_errors', '1');

spl_autoload_register(static function (string $class): void {
    $file = APP_DIR . '/lib/' . $class . '.php';
    if (is_file($file)) require $file;
});

Config::load();

/** HTML-escape. */
function e(?string $v): string { return htmlspecialchars((string) $v, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8'); }

/** Current UTC time as a MySQL DATETIME string. */
function now(int $offsetSeconds = 0): string { return gmdate('Y-m-d H:i:s', time() + $offsetSeconds); }
