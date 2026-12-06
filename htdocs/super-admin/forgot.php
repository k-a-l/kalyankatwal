<?php
declare(strict_types=1);
require __DIR__ . '/../app/bootstrap.php';
require __DIR__ . '/_layout.php';
Http::securityHeaders(true);
Http::noCache();
if (!Installer::hasUsers()) Http::redirect('install.php');

$mode = ($_GET['with'] ?? '') === 'code' ? 'code' : 'email';
$sent = false; $error = ''; $errors = []; $email = '';
$turnstile = Turnstile::enabledFor('login');
$mailOn = Mailer::configured();

if (Http::method() === 'POST') {
    $email = mb_substr(trim((string) ($_POST['email'] ?? '')), 0, 190);
    if (!Auth::checkCsrf($_POST['csrf'] ?? null)) $error = 'Your session expired. Please try again.';
    elseif ($turnstile && !Turnstile::verify($_POST['cf-turnstile-response'] ?? null)) $error = 'Please complete the human check.';
    elseif ($mode === 'email') {
        Auth::requestReset($email);
        $sent = true;
    } else {
        $u = Db::one("SELECT id, email, name FROM users WHERE email = ? AND status = 'active'", [mb_strtolower($email)]);
        $pw = (string) ($_POST['password'] ?? '');
        if (!RateLimit::hit('recovery', Http::ip(), 8, 3600)) $error = 'Too many attempts. Please wait an hour.';
        elseif ($pe = Auth::policyError($pw, $u ?? ['email' => $email])) $errors['password'] = $pe;
        elseif (!$u || !Auth::useRecoveryCode((int) $u['id'], (string) ($_POST['code'] ?? ''))) $error = 'That email and recovery code don\'t match.';
        else { Auth::setPassword((int) $u['id'], $pw, 'reset_recovery_code'); Http::redirect('login.php?m=reset'); }
    }
}

$ts = $turnstile ? '<div class="cf-turnstile" data-sitekey="' . e(Turnstile::siteKey()) . '" data-theme="dark"></div>' : '';
if ($sent) {
    $body = '<h1>Check your email</h1><p class="lead">If an admin account uses <strong>' . e($email) . '</strong>, a reset link is on its way. It works for 60 minutes.</p>'
        . (!$mailOn ? notice('Email sending isn\'t set up on this site yet, so no email can be sent. Use a recovery code instead.', 'error') : '')
        . '<p class="muted">No email? Check spam, or <a href="?with=code">use a recovery code</a>.</p><a class="btn btn--ghost btn--block" href="login.php">Back to sign in</a>';
} elseif ($mode === 'email') {
    $body = '<h1>Reset your password</h1><p class="lead">Enter your admin email and we\'ll send you a link to choose a new password.</p>'
        . (!$mailOn ? notice('Email isn\'t set up on this site yet — use one of the recovery codes you saved during setup.', 'info') : '')
        . notice($error, 'error')
        . '<form method="post"><input type="hidden" name="csrf" value="' . e(Auth::csrf()) . '">'
        . field_html('email', 'Email', 'email', $email, ['required' => true, 'attrs' => ' autocomplete="username" autofocus']) . $ts
        . '<button class="btn btn--block" type="submit">Send reset link</button></form>'
        . '<p class="muted center"><a href="?with=code">Use a recovery code instead</a> · <a href="login.php">Sign in</a></p>';
} else {
    $body = '<h1>Use a recovery code</h1><p class="lead">Each code from setup works once. You\'ll choose a new password right away.</p>' . notice($error, 'error')
        . '<form method="post"><input type="hidden" name="csrf" value="' . e(Auth::csrf()) . '">'
        . field_html('email', 'Email', 'email', $email, ['required' => true, 'attrs' => ' autocomplete="username"'])
        . field_html('code', 'Recovery code', 'text', '', ['required' => true, 'attrs' => ' placeholder="ABCD-EFGH" autocomplete="off"'])
        . field_html('password', 'New password', 'password', '', ['required' => true, 'error' => $errors['password'] ?? '', 'attrs' => ' autocomplete="new-password" minlength="10"', 'hint' => '10+ characters with upper & lower case, numbers or symbols.'])
        . $ts . '<button class="btn btn--block" type="submit">Reset password</button></form>'
        . '<p class="muted center"><a href="forgot.php">Email me a link instead</a> · <a href="login.php">Sign in</a></p>';
}
auth_page('Reset password', $body, ['turnstile' => $turnstile]);
