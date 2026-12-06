<?php
declare(strict_types=1);

/* Cookie-free analytics beacon (navigator.sendBeacon / fetch keepalive). Always answers 204. */
require __DIR__ . '/../app/bootstrap.php';
header('Cache-Control: no-store');
if (Config::installed() && Http::method() === 'POST') {
    try {
        $raw = file_get_contents('php://input', false, null, 0, 4096) ?: '';
        $in = json_decode($raw, true);
        if (is_array($in)) {
            // A beacon may carry several events: {events:[...]} or a single {type,...}.
            $events = isset($in['events']) && is_array($in['events']) ? array_slice($in['events'], 0, 12) : [$in];
            foreach ($events as $ev) if (is_array($ev)) Analytics::track($ev + ['site' => $in['site'] ?? null]);
        }
    } catch (Throwable $e) {
        error_log('[track] ' . $e->getMessage());
    }
}
http_response_code(204);
