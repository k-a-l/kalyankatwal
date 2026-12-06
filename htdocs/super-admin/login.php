<?php
declare(strict_types=1);
require __DIR__ . '/../app/bootstrap.php';
require __DIR__ . '/_layout.php';
Http::securityHeaders(true);
Http::noCache();
if (!Installer::hasUsers()) Http::redirect('install.php');
if (Auth::user()) Http::redirect('./');

$error = ''; $email = '';
$info = match ($_GET['m'] ?? '') { 'reset' => 'Your password was changed. Sign in with the new one.', 'bye' => 'You\'ve signed out.', 'expired' => 'Please sign in again.', default => '' };
$turnstile = Turnstile::enabledFor('login');

if (Http::method() === 'POST') {
    $email = mb_substr(trim((string) ($_POST['email'] ?? '')), 0, 190);
    if (!Auth::checkCsrf($_POST['csrf'] ?? null)) $error = 'Your session expired. Please try again.';
    elseif ($turnstile && !Turnstile::verify($_POST['cf-turnstile-response'] ?? null)) $error = 'Please complete the human check.';
    else {
        $r = Auth::attempt($email, (string) ($_POST['password'] ?? ''), !empty($_POST['remember']));
        if ($r['ok']) Http::redirect(!empty($r['twofa']) ? 'verify.php' : './');
        $error = $r['error'];
    }
}

auth_page('Sign in', '<h1>Welcome back</h1><p class="lead">Sign in to manage your website.</p>' . notice($info, 'ok') . notice($error, 'error')
    . '<form method="post"><input type="hidden" name="csrf" value="' . e(Auth::csrf()) . '">'
    . field_html('email', 'Email', 'email', $email, ['required' => true, 'attrs' => ' autocomplete="username" autofocus'])
    . field_html('password', 'Password', 'password', '', ['required' => true, 'attrs' => ' autocomplete="current-password"'])
    . '<div class="between"><label class="check"><input type="checkbox" name="remember" value="1"> Keep me signed in</label><a href="forgot.php">Forgot password?</a></div>'
    . ($turnstile ? '<div class="cf-turnstile" data-sitekey="' . e(Turnstile::siteKey()) . '" data-theme="dark"></div>' : '')
    . '<button class="btn btn--block" type="submit">Sign in</button></form>', ['turnstile' => $turnstile]);
