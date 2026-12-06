<?php
declare(strict_types=1);
require __DIR__ . '/../app/bootstrap.php';
require __DIR__ . '/_layout.php';
Http::securityHeaders(true);
Http::noCache();
if (Auth::user()) Http::redirect('./');
$pending = Auth::pendingTwoFactor();
if (!$pending) Http::redirect('login.php?m=expired');

$error = '';
if (Http::method() === 'POST') {
    if (!Auth::checkCsrf($_POST['csrf'] ?? null)) $error = 'Your session expired. Please sign in again.';
    else {
        $r = Auth::verifyTwoFactor((string) ($_POST['code'] ?? ''));
        if ($r['ok']) Http::redirect('./');
        $error = $r['error'];
    }
}

auth_page('Two-step verification', '<h1>Two-step verification</h1><p class="lead">Enter the 6-digit code from your authenticator app, or one of your recovery codes.</p>' . notice($error, 'error')
    . '<form method="post"><input type="hidden" name="csrf" value="' . e(Auth::csrf()) . '">'
    . field_html('code', 'Code', 'text', '', ['required' => true, 'attrs' => ' inputmode="numeric" autocomplete="one-time-code" autofocus maxlength="12" placeholder="123 456"'])
    . '<button class="btn btn--block" type="submit">Verify</button></form><p class="muted center"><a href="login.php">Use a different account</a></p>');
