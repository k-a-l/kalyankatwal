<?php
declare(strict_types=1);

/* Fallback for when /data/content.json hasn't been written yet (it is rebuilt here once). */
require __DIR__ . '/../app/bootstrap.php';
Http::securityHeaders();
header('Cache-Control: no-cache, must-revalidate');
if (!Config::installed()) Http::json(['version' => 0], 404);
$file = WEB_ROOT . '/' . Config::get('content_file', 'data/content.json');
try {
    if (!is_file($file)) Content::publish(null, 'auto');
    header('Content-Type: application/json; charset=utf-8');
    readfile($file);
} catch (Throwable $e) {
    error_log('[content] ' . $e->getMessage());
    try { Http::json(Content::build()); } catch (Throwable) { Http::json(['version' => 0], 503); }
}
