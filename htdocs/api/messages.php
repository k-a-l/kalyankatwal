<?php
declare(strict_types=1);

/* Visitor chat + contact form. POST JSON: {action: start|send|poll, ...}. */
require __DIR__ . '/../app/bootstrap.php';
Http::securityHeaders();
if (!Config::installed()) Http::fail('Messaging isn\'t available yet.', 503);
if (Http::method() !== 'POST') Http::fail('Use POST.', 405);

// Same-site only: browsers send Origin on POST; reject other sites posting into the inbox.
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
if ($origin !== '') {
    $o = strtolower((string) parse_url($origin, PHP_URL_HOST));
    $h = strtolower(preg_replace('/:\d+$/', '', (string) ($_SERVER['HTTP_HOST'] ?? '')));
    if ($o !== $h && !str_ends_with($o, '.' . $h) && !str_ends_with($h, '.' . $o)) Http::fail('Not allowed.', 403);
}

$in = Http::input();
$action = (string) ($in['action'] ?? '');
$token = (string) ($in['token'] ?? '');
try {
    switch ($action) {
        case 'start':
            $source = in_array($in['source'] ?? '', ['ride', 'classic', 'contact'], true) ? $in['source'] : 'other';
            $r = Inbox::start($in, $source);
            Analytics::track(['type' => $source === 'contact' ? 'contact' : 'chat', 'site' => $in['site'] ?? 'ride']);
            Http::ok($r);
        case 'send':
            Http::ok(Inbox::send($token, $in));
        case 'poll':
            if (!RateLimit::hit('chat_poll', Http::ip(), 600, 600)) Http::fail('Slow down a little.', 429);
            Http::ok(Inbox::poll($token, (int) ($in['after'] ?? 0)));
        case 'status':
            Http::ok(['online' => Inbox::adminOnline()]);
    }
    Http::fail('Unknown action.', 404);
} catch (InvalidArgumentException $e) {
    Http::fail($e->getMessage(), 422);
} catch (Throwable $e) {
    error_log('[chat api] ' . $e);
    Http::fail('Messaging is temporarily unavailable. Please email me instead.', 500);
}
