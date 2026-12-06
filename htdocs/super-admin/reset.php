<?php
declare(strict_types=1);
require __DIR__ . '/../app/bootstrap.php';
require __DIR__ . '/_layout.php';
Http::securityHeaders(true);
Http::noCache();
header('Referrer-Policy: no-referrer');

$token = (string) ($_GET['token'] ?? $_POST['token'] ?? '');
$u = $token !== '' ? Auth::tokenUser($token) : null;
if (!$u) {
    auth_page('Link expired', '<h1>This link has expired</h1><p class="lead">Reset links work once and only for a limited time.</p><a class="btn btn--block" href="forgot.php">Send a new link</a>');
    exit;
}

$errors = []; $error = '';
if (Http::method() === 'POST') {
    $pw = (string) ($_POST['password'] ?? '');
    if (!Auth::checkCsrf($_POST['csrf'] ?? null)) $error = 'Your session expired. Please try again.';
    elseif ($pe = Auth::policyError($pw, $u)) $errors['password'] = $pe;
    elseif (!hash_equals($pw, (string) ($_POST['password2'] ?? ''))) $errors['password2'] = 'The passwords don\'t match.';
    else {
        Auth::setPassword((int) $u['id'], $pw, $u['purpose'] === 'invite' ? 'set_invite' : 'reset_email');
        Http::redirect('login.php?m=reset');
    }
}

$invite = $u['purpose'] === 'invite';
auth_page($invite ? 'Set your password' : 'Choose a new password', '<h1>' . ($invite ? 'Welcome, ' . e($u['name']) : 'Choose a new password') . '</h1>'
    . '<p class="lead">' . ($invite ? 'Choose a password for ' : 'For ') . '<strong>' . e($u['email']) . '</strong>.</p>' . notice($error, 'error')
    . '<form method="post"><input type="hidden" name="csrf" value="' . e(Auth::csrf()) . '"><input type="hidden" name="token" value="' . e($token) . '">'
    . field_html('password', 'New password', 'password', '', ['required' => true, 'error' => $errors['password'] ?? '', 'attrs' => ' autocomplete="new-password" minlength="10" autofocus', 'hint' => '10+ characters with upper & lower case, numbers or symbols.'])
    . field_html('password2', 'Repeat password', 'password', '', ['required' => true, 'error' => $errors['password2'] ?? '', 'attrs' => ' autocomplete="new-password"'])
    . '<button class="btn btn--block" type="submit">Save password</button></form>');
