<?php
declare(strict_types=1);

/** Shared look for the sign-in, reset and setup pages. */
function auth_page(string $title, string $content, array $opt = []): void
{
    $turnstile = !empty($opt['turnstile']);
    $wide = !empty($opt['wide']) ? ' auth--wide' : '';
    $v = @filemtime(__DIR__ . '/assets/auth.css') ?: 1;
    header('Content-Type: text/html; charset=utf-8');
    echo '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">'
        . '<meta name="robots" content="noindex, nofollow"><title>' . e($title) . ' · KK. Admin</title>'
        . '<link rel="icon" href="../assets/brand/logo-mark.svg"><link rel="preconnect" href="https://fonts.googleapis.com">'
        // installable "KK Admin" app (sign in from it too); use-credentials: InfinityFree only serves files to requests with its cookie
        . '<link rel="manifest" href="manifest.webmanifest" crossorigin="use-credentials"><meta name="mobile-web-app-capable" content="yes">'
        . '<meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="KK Admin"><meta name="apple-mobile-web-app-status-bar-style" content="black">'
        . '<link rel="apple-touch-icon" sizes="180x180" href="../assets/pwa/admin-apple-touch-icon.png"><meta name="theme-color" content="#0a0c10">'
        . '<link href="https://fonts.googleapis.com/css2?family=Inter+Tight:wght@400;500;600;700&family=JetBrains+Mono:wght@500;600&display=swap" rel="stylesheet">'
        . '<link rel="stylesheet" href="assets/auth.css?v=' . $v . '">'
        . ($turnstile ? '<script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer></script>' : '')
        . '</head><body><main class="auth' . $wide . '"><a class="auth__brand" href="../" title="Back to the website"><img src="../assets/brand/logo-mark.svg" alt="" width="40" height="40"><span><strong>KK.</strong><small>Admin</small></span></a>'
        . '<section class="auth__card">' . $content . '</section>'
        . '<p class="auth__foot"><a href="../">← Back to the website</a><button type="button" class="auth__install" data-pwa-install>Install the admin app</button></p></main>'
        . '<script src="assets/auth.js?v=' . (@filemtime(__DIR__ . '/assets/auth.js') ?: 1) . '" defer></script>'
        . '<script type="module" src="../src/pwa.js?v=' . (@filemtime(__DIR__ . '/../src/pwa.js') ?: 1) . '" data-pwa="admin"></script></body></html>';
}

function field_html(string $name, string $label, string $type = 'text', string $value = '', array $o = []): string
{
    $err = $o['error'] ?? '';
    $attrs = ($o['attrs'] ?? '') . (!empty($o['required']) ? ' required' : '');
    $input = '<input id="f-' . e($name) . '" name="' . e($name) . '" type="' . e($type) . '" value="' . e($value) . '"' . $attrs . ($err ? ' aria-invalid="true"' : '') . '>';
    if ($type === 'password') $input = '<span class="pass">' . $input . '<button type="button" data-show-pass>Show</button></span>';
    return '<label class="field" for="f-' . e($name) . '"><span>' . e($label) . '</span>' . $input
        . (!empty($o['hint']) ? '<small>' . $o['hint'] . '</small>' : '') . ($err ? '<em class="field__err">' . e($err) . '</em>' : '') . '</label>';
}

function notice(string $text, string $kind = 'info'): string { return $text === '' ? '' : '<p class="notice notice--' . e($kind) . '" role="' . ($kind === 'error' ? 'alert' : 'status') . '">' . e($text) . '</p>'; }
