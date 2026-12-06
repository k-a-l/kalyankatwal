<?php
declare(strict_types=1);
require __DIR__ . '/../app/bootstrap.php';
require __DIR__ . '/_layout.php';
Http::securityHeaders(true);
Http::noCache();

$installed = Config::installed();
if ($installed && Installer::hasUsers()) {
    auth_page('Already set up', '<h1>Already set up</h1><p class="lead">This site is installed. Sign in to manage it.</p><a class="btn" href="login.php">Go to sign in</a>');
    exit;
}

Auth::start();
$errors = []; $msg = ''; $codes = null;
$d = Config::get('db_defaults', []);
$v = [
    'db_host' => $d['host'] ?? '', 'db_port' => (string) ($d['port'] ?? 3306), 'db_name' => $d['name'] ?? '', 'db_user' => $d['user'] ?? '',
    'name' => '', 'email' => '',
];

if (Http::method() === 'POST') {
    $in = $_POST;
    foreach (['db_host', 'db_port', 'db_name', 'db_user', 'name', 'email'] as $k) $v[$k] = trim((string) ($in[$k] ?? $v[$k]));
    if (!Auth::checkCsrf($in['csrf'] ?? null)) {
        $msg = 'Your session expired — please try again.';
    } else {
        if ($installed) {
            // Database already configured: prove ownership with the database password.
            $db = Config::get('db');
            if (!hash_equals((string) $db['password'], (string) ($in['db_password'] ?? ''))) $errors['db_password'] = 'That isn\'t the database password saved on this site.';
        } else {
            [$db, $errors] = Installer::dbInput($in);
        }
        $admin = ['name' => mb_substr(trim(strip_tags((string) ($in['name'] ?? ''))), 0, 120), 'email' => trim((string) ($in['email'] ?? '')), 'password' => (string) ($in['password'] ?? '')];
        if ($admin['name'] === '') $errors['name'] = 'Enter your name.';
        if (!filter_var($admin['email'], FILTER_VALIDATE_EMAIL)) $errors['email'] = 'Enter a valid email — it\'s used for password resets.';
        if ($pe = Auth::policyError($admin['password'], $admin)) $errors['password'] = $pe;
        elseif (!hash_equals($admin['password'], (string) ($in['password2'] ?? ''))) $errors['password2'] = 'The passwords don\'t match.';
        if (!$errors) {
            try {
                if (!$installed) {
                    try { Db::connect($db); } catch (Throwable $e) { throw new RuntimeException('Could not connect to MySQL: ' . preg_replace('/SQLSTATE\[[^\]]+\]\s*(\[\d+\])?\s*/', '', $e->getMessage())); }
                }
                $codes = Installer::install($installed ? Config::get('db') : $db, $admin);
            } catch (Throwable $e) {
                $msg = $e->getMessage();
            }
        }
    }
}

if ($codes) {
    $list = implode('', array_map(static fn($c) => '<li><code>' . e($c) . '</code></li>', $codes));
    auth_page('Setup complete', '<h1>You\'re all set</h1><p class="lead">The database is ready, your content is imported and your admin account is created.</p>'
        . '<div class="codes"><p><strong>Save these recovery codes.</strong> Each one can reset your password once if you lose access to your email. They won\'t be shown again.</p><ol>' . $list . '</ol>'
        . '<button type="button" class="btn btn--ghost" data-copy="' . e(implode("\n", $codes)) . '">Copy codes</button></div>'
        . '<a class="btn" href="login.php">Continue to sign in</a>', ['wide' => true]);
    exit;
}

$csrf = Auth::csrf();
$dbFields = $installed
    ? '<fieldset><legend>Confirm it\'s you</legend><p class="muted">The database is already connected. Enter its password to create the first admin account.</p>'
        . field_html('db_password', 'Database password', 'password', '', ['error' => $errors['db_password'] ?? '', 'required' => true, 'attrs' => ' autocomplete="off"']) . '</fieldset>'
    : '<fieldset><legend>1 · Database</legend><p class="muted">Find these in your InfinityFree control panel → <strong>MySQL Databases</strong>.</p>'
        . field_html('db_host', 'MySQL host name', 'text', $v['db_host'], ['error' => $errors['db_host'] ?? '', 'required' => true, 'attrs' => ' placeholder="sqlXXX.infinityfree.com" autocomplete="off"'])
        . '<div class="row">' . field_html('db_name', 'Database name', 'text', $v['db_name'], ['error' => $errors['db_name'] ?? '', 'required' => true])
        . field_html('db_user', 'Database user', 'text', $v['db_user'], ['error' => $errors['db_user'] ?? '', 'required' => true]) . '</div>'
        . '<div class="row">' . field_html('db_password', 'Database password', 'password', '', ['error' => $errors['db_password'] ?? '', 'required' => true, 'attrs' => ' autocomplete="off"'])
        . field_html('db_port', 'Port', 'number', $v['db_port']) . '</div>'
        . '<p class="muted small">The password is saved only on your server (app/config.local.php) — never in GitHub.</p></fieldset>';

auth_page('Set up', '<h1>Set up your admin</h1><p class="lead">One-time setup: connect the database, import your content and create your admin account.</p>'
    . notice($msg, 'error')
    . '<form method="post" novalidate><input type="hidden" name="csrf" value="' . e($csrf) . '">' . $dbFields
    . '<fieldset><legend>' . ($installed ? '' : '2 · ') . 'Your admin account</legend>'
    . field_html('name', 'Your name', 'text', $v['name'], ['error' => $errors['name'] ?? '', 'required' => true, 'attrs' => ' autocomplete="name"'])
    . field_html('email', 'Email', 'email', $v['email'], ['error' => $errors['email'] ?? '', 'required' => true, 'attrs' => ' autocomplete="email"'])
    . '<div class="row">' . field_html('password', 'Password', 'password', '', ['error' => $errors['password'] ?? '', 'required' => true, 'attrs' => ' autocomplete="new-password" minlength="10"', 'hint' => '10+ characters with upper & lower case, numbers or symbols.'])
    . field_html('password2', 'Repeat password', 'password', '', ['error' => $errors['password2'] ?? '', 'required' => true, 'attrs' => ' autocomplete="new-password"']) . '</div></fieldset>'
    . '<button class="btn btn--block" type="submit">Install & create account</button></form>', ['wide' => true]);
