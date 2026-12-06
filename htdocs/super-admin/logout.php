<?php
declare(strict_types=1);
require __DIR__ . '/../app/bootstrap.php';
Http::noCache();
if (Config::installed() && Auth::checkCsrf($_POST['csrf'] ?? $_GET['csrf'] ?? null)) Auth::logout();
Http::redirect('login.php?m=bye');
