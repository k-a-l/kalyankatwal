<?php
declare(strict_types=1);

/*
 * The portfolio assistant's server side. POST JSON:
 *   {action: "ask", q, history: [{role, text}], site}  → an AI answer (when the AI is switched on), else {answer: null, reason}
 *   {action: "log", q, by: builtin|none, site}          → saves the question anonymously (when enabled in the admin)
 * Most answers never reach this file: the browser answers from the published content.
 */
require __DIR__ . '/../app/bootstrap.php';
Http::securityHeaders();
if (!Config::installed()) Http::fail('The assistant isn\'t available yet.', 503);
if (Http::method() !== 'POST') Http::fail('Use POST.', 405);

// Same-site only: browsers send Origin on POST; other sites can't use this site's AI quota.
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
if ($origin !== '') {
    $o = strtolower((string) parse_url($origin, PHP_URL_HOST));
    $h = strtolower(preg_replace('/:\d+$/', '', (string) ($_SERVER['HTTP_HOST'] ?? '')));
    if ($o !== $h && !str_ends_with($o, '.' . $h) && !str_ends_with($h, '.' . $o)) Http::fail('Not allowed.', 403);
}

$in = Http::input();
try {
    Schema::ensure();
    if (!Settings::bool('assistant.enabled')) Http::fail('The assistant is switched off.', 403);
    $q = trim((string) preg_replace('/[\p{Cc}\s]+/u', ' ', Http::str($in, 'q', 600)));
    if ($q === '') Http::fail('Ask a question first.', 422);
    $site = ($in['site'] ?? '') === 'classic' ? 'classic' : 'ride';
    switch ((string) ($in['action'] ?? '')) {
        case 'ask':
            $history = is_array($in['history'] ?? null) ? $in['history'] : [];
            Http::ok(Assistant::ask(mb_substr($q, 0, 500), $history, $site));
        case 'log':
            if (RateLimit::hit('ask_log', Http::ip(), 120, 3600)) Assistant::log($q, (string) ($in['by'] ?? ''), $site);
            Http::ok(['logged' => true]);
    }
    Http::fail('Unknown action.', 404);
} catch (Throwable $e) {
    error_log('[ask api] ' . $e);
    Http::fail('The assistant is having a moment — please try again.', 500);
}
