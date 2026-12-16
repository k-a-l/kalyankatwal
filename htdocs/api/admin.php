<?php
declare(strict_types=1);

/* Admin JSON API — every call is POST + session + CSRF header. */
require __DIR__ . '/../app/bootstrap.php';
Http::securityHeaders(true);
if (!Config::installed()) Http::fail('The site isn\'t set up yet.', 503);
if (Http::method() !== 'POST') Http::fail('Use POST.', 405);
$user = Auth::user();
if (!$user) Http::fail('Please sign in again.', 401, ['reauth' => true]);

$multipart = str_starts_with((string) ($_SERVER['CONTENT_TYPE'] ?? ''), 'multipart/form-data');
$in = $multipart ? $_POST : Http::input();
if (!Auth::checkCsrf($_SERVER['HTTP_X_CSRF_TOKEN'] ?? ($in['csrf'] ?? null))) Http::fail('Your session expired — reload the page.', 419, ['reauth' => true]);
$action = (string) ($in['action'] ?? '');
try { Schema::ensure(); } catch (Throwable $e) { error_log('[schema] ' . $e->getMessage()); } // tables added after the first install (once)

$need = static function (string $cap): void { if (!Auth::can($cap)) Http::fail('You don\'t have permission to do that.', 403); };
$publish = static function (string $why) use ($user): array {
    try { return Content::publish($user['id'], $why); } catch (Throwable $e) { return ['error' => $e->getMessage()]; }
};
$str = static fn(string $k, int $max = 2000): string => Http::str($in, $k, $max);
$lastPublish = static fn() => Db::one('SELECT p.created_at, u.name FROM publish_log p LEFT JOIN users u ON u.id = p.user_id ORDER BY p.id DESC LIMIT 1');

/** Validates one settings field value. */
$cleanSetting = static function (array $f, mixed $v): array {
    $s = is_scalar($v) ? trim((string) $v) : '';
    switch ($f['type']) {
        case 'bool': return [filter_var($v, FILTER_VALIDATE_BOOLEAN) || $v === '1' || $v === 1 ? '1' : '0', null];
        case 'color': return preg_match('/^#[0-9a-f]{6}$/i', $s) ? [strtolower($s), null] : [null, 'Use a colour like #f4c45f.'];
        case 'number': case 'range':
            if (!is_numeric($s)) return [null, 'Enter a number.'];
            if (isset($f['min']) && $s + 0 < $f['min']) return [null, "Minimum is {$f['min']}."];
            if (isset($f['max']) && $s + 0 > $f['max']) return [null, "Maximum is {$f['max']}."];
            return [(string) ($s + 0), null];
        case 'select': return array_key_exists($s, $f['options']) ? [$s, null] : [null, 'Choose an option.'];
        case 'email': return $s === '' || filter_var($s, FILTER_VALIDATE_EMAIL) ? [$s, null] : [null, 'Enter a valid email.'];
        case 'url': case 'image':
            if ($s !== '' && preg_match('/^([a-z][a-z0-9+.\-]*):/i', $s, $m) && !in_array(strtolower($m[1]), ['http', 'https', 'mailto', 'tel'], true)) return [null, 'Use an https:// link or a path on this site.'];
            return [mb_substr($s, 0, 255), null];
        default:
            $max = $f['max'] ?? 300;
            return mb_strlen($s) > $max ? [null, "Keep it under $max characters."] : [$s, null];
    }
};

try {
    switch ($action) {
        /* ------------------------------------------------ boot & dashboard */
        case 'boot':
            Http::ok([
                'user' => $user + ['recoveryLeft' => Auth::recoveryCodesLeft($user['id'])],
                'resources' => Resources::all(), 'settingsGroups' => Resources::settings(), 'settings' => Settings::forAdmin(),
                'sources' => Crud::sources(), 'roles' => Auth::ROLES, 'site' => Http::baseUrl(),
                'mailConfigured' => Mailer::configured(), 'unread' => Inbox::unread(), 'lastPublish' => $lastPublish(),
            ]);

        case 'dashboard':
            $count = static fn(string $t, string $w = '1=1') => (int) Db::val("SELECT COUNT(*) FROM `$t` WHERE $w");
            $warnings = [];
            if (!Mailer::configured()) $warnings[] = ['text' => 'Email isn\'t set up — password-reset emails and chat notifications can\'t be sent. Keep your recovery codes safe.', 'link' => '#/settings/mail'];
            if (!$user['totp_enabled']) $warnings[] = ['text' => 'Turn on two-step verification for your account.', 'link' => '#/account'];
            if (Auth::recoveryCodesLeft($user['id']) < 3) $warnings[] = ['text' => 'You have fewer than 3 recovery codes left — generate new ones.', 'link' => '#/account'];
            if (!is_file(WEB_ROOT . '/' . Config::get('content_file'))) $warnings[] = ['text' => 'Your content hasn\'t been published yet.', 'action' => 'publish'];
            Http::ok([
                'counts' => ['projects' => $count('projects', 'visible = 1'), 'experience' => $count('experiences', 'visible = 1'), 'skills' => $count('skills', 'visible = 1'), 'boards' => $count('billboards', 'visible = 1'),
                             'openChats' => $count('chat_conversations', "status = 'open'"), 'unread' => Inbox::unread(), 'media' => $count('media')],
                'recentChats' => array_slice(Inbox::list('open'), 0, 5),
                'analytics' => Auth::can('analytics') ? Analytics::summary(14) : null,
                'lastPublish' => $lastPublish(), 'warnings' => $warnings,
                'recentLogins' => Db::all('SELECT a.created_at, a.ip, a.success, a.reason, u.name FROM login_attempts a LEFT JOIN users u ON u.id = a.user_id ORDER BY a.id DESC LIMIT 6'),
            ]);

        /* ------------------------------------------------ generic content CRUD */
        case 'list':
            $need('content');
            $res = $str('resource', 60);
            $d = Crud::def($res);
            Http::ok(['rows' => Crud::list($res, $str('q', 120), is_array($in['filter'] ?? null) ? $in['filter'] : [])]);

        case 'get':
            $need('content');
            $rec = Crud::get($str('resource', 60), $in['id'] ?? 1);
            if (!$rec) Http::fail('That item no longer exists.', 404);
            Http::ok(['record' => $rec]);

        case 'save':
            $need('content');
            $res = $str('resource', 60);
            $rec = Crud::save($res, $in['id'] ?? null, is_array($in['values'] ?? null) ? $in['values'] : []);
            Http::ok(['record' => $rec, 'published' => $publish("save $res")]);

        case 'delete':
            $need('content');
            Crud::delete($str('resource', 60), $in['id'] ?? null);
            Http::ok(['published' => $publish('delete')]);

        case 'reorder':
            $need('content');
            Crud::reorder($str('resource', 60), array_map('strval', (array) ($in['ids'] ?? [])));
            Http::ok(['published' => $publish('reorder')]);

        case 'toggle':
            $need('content');
            $rec = Crud::toggle($str('resource', 60), $in['id'] ?? null, $str('field', 40));
            Http::ok(['record' => $rec, 'published' => $publish('toggle')]);

        case 'board.preview':
            // auto text for a stop board, from the current content
            $need('content');
            $dest = $str('destination', 20);
            $c = Content::build();
            Http::ok(['auto' => Content::autoBoard($dest, $c, ['label' => '', 'title' => '', 'sub' => '']), 'destination' => array_values(array_filter($c['destinations'], static fn($x) => $x['id'] === $dest))[0] ?? null, 'boards' => ['mode' => $c['boards']['mode'], 'accent' => $c['boards']['accent'], 'bg' => $c['boards']['bg'], 'text' => $c['boards']['text'], 'footer' => $c['boards']['footer']]]);

        /* ------------------------------------------------ settings */
        case 'settings.save':
            $groups = Resources::settings();
            $g = $str('group', 40);
            if (!isset($groups[$g])) Http::fail('Unknown settings section.');
            $need($groups[$g]['cap']);
            $vals = is_array($in['values'] ?? null) ? $in['values'] : [];
            $errors = []; $clean = [];
            foreach ($groups[$g]['fields'] as $f) {
                $k = $f['name'];
                if (!array_key_exists($k, $vals)) continue;
                if ($f['type'] === 'secret') {
                    $v = (string) $vals[$k];
                    if ($v === '__set__' || $v === '') continue;          // unchanged
                    $clean[$k] = $v === '__clear__' ? '' : mb_substr($v, 0, 500);
                    continue;
                }
                [$v, $err] = $cleanSetting($f, $vals[$k]);
                if ($err) $errors[$k] = $err; else $clean[$k] = $v;
            }
            if ($errors) throw new ValidationError($errors);
            foreach ($clean as $k => $v) Settings::set($k, (string) $v, $user['id']);
            Audit::log('settings_save', 'settings', $g, array_keys($clean));
            Http::ok(['settings' => Settings::forAdmin(), 'published' => $publish("settings $g"), 'mailConfigured' => Mailer::configured()]);

        case 'mail.test':
            $need('mail');
            $to = $str('to', 190) ?: $user['email'];
            $r = Mailer::send($to, 'Test email from your website', Mailer::layout('It works!', '<p>Your website can send email. Password resets and chat notifications will be delivered.</p>'));
            Audit::log('mail_test', null, null, ['ok' => $r['ok']]);
            $r['ok'] ? Http::ok(['to' => $to]) : Http::fail($r['error'] ?? 'Sending failed.');

        case 'ai.test':
            $need('settings');
            $r = Ai::test();
            $r['ok'] ? Http::ok($r) : Http::fail($r['error']);

        case 'assistant.test':
            $need('settings');
            $r = Assistant::test();
            $r['ok'] ? Http::ok($r) : Http::fail($r['error']);

        case 'assistant.questions':
            $need('analytics');
            Http::ok(Assistant::questions($str('filter', 20)));

        case 'assistant.questions.delete':
            $need('analytics');
            if (!empty($in['all'])) { Db::q('DELETE FROM assistant_questions'); Audit::log('assistant_clear', 'assistant'); }
            else Db::q('DELETE FROM assistant_questions WHERE id = ?', [(int) ($in['id'] ?? 0)]);
            Http::ok(Assistant::questions($str('filter', 20)));

        case 'publish':
            $need('publish');
            $r = Content::publish($user['id'], 'manual');
            Audit::log('publish', null, null, $r);
            Http::ok(['published' => $r, 'lastPublish' => $lastPublish()]);

        case 'export':
            $need('settings');
            Audit::log('export');
            Http::ok(['content' => Content::build(), 'exportedAt' => gmdate('c')]);

        /* ------------------------------------------------ API keys vault */
        case 'keys.list':
            $need('keys');
            Http::ok(['keys' => Db::all('SELECT k.id, k.name, k.provider, k.key_hint, k.is_public, k.notes, k.last_used_at, k.created_at, k.updated_at, u.name AS created_by FROM api_keys k LEFT JOIN users u ON u.id = k.created_by ORDER BY k.name')]);

        case 'keys.save':
            $need('keys');
            $id = (int) ($in['id'] ?? 0);
            $name = strtolower(preg_replace('/[^a-z0-9_.\-]/i', '-', $str('name', 80)));
            $value = (string) ($in['value'] ?? '');
            $err = [];
            if ($name === '') $err['name'] = 'Give the key a name, e.g. chat-ai.';
            elseif (Db::val('SELECT COUNT(*) FROM api_keys WHERE name = ? AND id <> ?', [$name, $id])) $err['name'] = 'A key with this name already exists.';
            if (!$id && trim($value) === '') $err['value'] = 'Paste the key.';
            if (mb_strlen($value) > 4000) $err['value'] = 'That key is too long.';
            if ($err) throw new ValidationError($err);
            $row = ['name' => $name, 'provider' => $str('provider', 80) ?: null, 'is_public' => !empty($in['is_public']) ? 1 : 0, 'notes' => $str('notes', 255) ?: null];
            if (trim($value) !== '') { $row['key_value'] = Crypto::encrypt(trim($value)); $row['key_hint'] = '…' . mb_substr(trim($value), -4); }
            if ($id) Db::update('api_keys', $row, 'id = ?', [$id]); else { $row['created_by'] = $user['id']; $id = Db::insert('api_keys', $row); }
            Audit::log(empty($in['id']) ? 'key_create' : 'key_update', 'api_key', $id, $name);
            $assistantKey = $name === (trim(Settings::get('assistant.ai_key_name')) ?: 'assistant-ai');
            Http::ok(['id' => $id, 'published' => $row['is_public'] || $assistantKey ? $publish('keys') : null]);

        case 'keys.delete':
            $need('keys');
            $id = (int) ($in['id'] ?? 0);
            $name = Db::val('SELECT name FROM api_keys WHERE id = ?', [$id]);
            Db::q('DELETE FROM api_keys WHERE id = ?', [$id]);
            Audit::log('key_delete', 'api_key', $id, $name);
            Http::ok(['published' => $publish('keys')]);

        /* ------------------------------------------------ media */
        case 'media.list':
            $need('media');
            Http::ok(['media' => Db::all('SELECT m.*, u.name AS uploader FROM media m LEFT JOIN users u ON u.id = m.uploaded_by ORDER BY m.id DESC LIMIT 500')]);

        case 'media.upload':
            $need('media');
            $m = Upload::store($_FILES['file'] ?? [], $user['id'], $str('alt', 190));
            Http::ok(['media' => $m]);

        case 'media.delete':
            $need('media');
            Upload::delete((int) ($in['id'] ?? 0));
            Http::ok(null);

        /* ------------------------------------------------ chat inbox */
        case 'chat.list':
            $need('messages');
            Http::ok(['conversations' => Inbox::list($str('status', 10) ?: 'open', $str('q', 120)), 'unread' => Inbox::unread()]);

        case 'chat.thread':
            $need('messages');
            Http::ok(Inbox::thread((int) ($in['id'] ?? 0)) + ['unread' => Inbox::unread(), 'mailConfigured' => Mailer::configured()]);

        case 'chat.reply':
            $need('messages');
            Http::ok(Inbox::reply((int) ($in['id'] ?? 0), (string) ($in['body'] ?? ''), $user, !empty($in['email'])));

        case 'chat.status':
            $need('messages');
            Inbox::setStatus((int) ($in['id'] ?? 0), $str('status', 10));
            Http::ok(['unread' => Inbox::unread()]);

        case 'chat.ai':
            $need('messages');
            Inbox::setAi((int) ($in['id'] ?? 0), !empty($in['on']));
            Http::ok(null);

        case 'chat.delete':
            $need('messages');
            Inbox::delete((int) ($in['id'] ?? 0));
            Http::ok(['unread' => Inbox::unread()]);

        case 'chat.unread':
            Http::ok(['unread' => Inbox::unread()]);

        /* ------------------------------------------------ analytics & audit */
        case 'analytics':
            $need('analytics');
            Http::ok(Analytics::summary((int) ($in['days'] ?? 30)));

        case 'audit.list':
            $need('audit');
            Http::ok(['entries' => Db::all('SELECT a.id, a.action, a.entity, a.entity_id, a.details, a.ip, a.created_at, u.name FROM audit_log a LEFT JOIN users u ON u.id = a.user_id ORDER BY a.id DESC LIMIT 300'),
                      'logins' => Db::all('SELECT a.created_at, a.email, a.ip, a.success, a.reason, a.user_agent FROM login_attempts a ORDER BY a.id DESC LIMIT 100')]);

        /* ------------------------------------------------ users */
        case 'users.list':
            $need('users');
            Http::ok(['users' => Db::all('SELECT id, name, email, role, status, totp_enabled, last_login_at, last_seen_at, locked_until, created_at FROM users ORDER BY id')]);

        case 'users.save':
            $need('users');
            $id = (int) ($in['id'] ?? 0);
            $name = mb_substr(trim(strip_tags($str('name', 120))), 0, 120);
            $email = mb_strtolower($str('email', 190));
            $role = $str('role', 20);
            $status = $str('status', 10) ?: 'active';
            $err = [];
            if ($name === '') $err['name'] = 'Enter a name.';
            if (!filter_var($email, FILTER_VALIDATE_EMAIL)) $err['email'] = 'Enter a valid email.';
            elseif (Db::val('SELECT COUNT(*) FROM users WHERE email = ? AND id <> ?', [$email, $id])) $err['email'] = 'Another admin uses this email.';
            if (!isset(Auth::ROLES[$role])) $err['role'] = 'Choose a role.';
            if (!in_array($status, ['active', 'disabled'], true)) $err['status'] = 'Choose a status.';
            if ($id === $user['id'] && ($role !== 'super_admin' || $status !== 'active')) $err['role'] = 'You can\'t demote or disable yourself.';
            if ($err) throw new ValidationError($err);
            if ($id) {
                $was = Db::one('SELECT role, status FROM users WHERE id = ?', [$id]);
                if (!$was) Http::fail('User not found.', 404);
                if ($was['role'] === 'super_admin' && ($role !== 'super_admin' || $status !== 'active') && (int) Db::val("SELECT COUNT(*) FROM users WHERE role = 'super_admin' AND status = 'active'") <= 1) Http::fail('Keep at least one active super admin.');
                Db::update('users', ['name' => $name, 'email' => $email, 'role' => $role, 'status' => $status], 'id = ?', [$id]);
                if ($status === 'disabled') Db::q('DELETE FROM remember_tokens WHERE user_id = ?', [$id]);
                Audit::log('user_update', 'user', $id, ['role' => $role, 'status' => $status]);
                Http::ok(['id' => $id]);
            }
            $id = Db::insert('users', ['name' => $name, 'email' => $email, 'role' => $role, 'status' => $status, 'password_hash' => password_hash(Crypto::token(32), PASSWORD_DEFAULT), 'must_change_password' => 1]);
            Audit::log('user_create', 'user', $id, ['role' => $role]);
            $link = Auth::sendLink(['id' => $id, 'name' => $name, 'email' => $email], 'invite');
            Http::ok(['id' => $id, 'invite' => $link]);

        case 'users.reset':
            $need('users');
            $u = Db::one('SELECT id, name, email FROM users WHERE id = ?', [(int) ($in['id'] ?? 0)]);
            if (!$u) Http::fail('User not found.', 404);
            Db::q('DELETE FROM remember_tokens WHERE user_id = ?', [$u['id']]);
            Http::ok(['link' => Auth::sendLink($u, 'reset')]);

        case 'users.unlock':
            $need('users');
            Db::update('users', ['failed_logins' => 0, 'locked_until' => null], 'id = ?', [(int) ($in['id'] ?? 0)]);
            Audit::log('user_unlock', 'user', (int) ($in['id'] ?? 0));
            Http::ok(null);

        case 'users.delete':
            $need('users');
            $id = (int) ($in['id'] ?? 0);
            if ($id === $user['id']) Http::fail('You can\'t delete your own account.');
            $u = Db::one('SELECT role FROM users WHERE id = ?', [$id]);
            if ($u && $u['role'] === 'super_admin' && (int) Db::val("SELECT COUNT(*) FROM users WHERE role = 'super_admin'") <= 1) Http::fail('Keep at least one super admin.');
            Db::q('DELETE FROM users WHERE id = ?', [$id]);
            Audit::log('user_delete', 'user', $id);
            Http::ok(null);

        /* ------------------------------------------------ my account */
        case 'account.get':
            Http::ok(['user' => $user + ['recoveryLeft' => Auth::recoveryCodesLeft($user['id'])],
                      'sessions' => Db::all('SELECT id, user_agent, ip, created_at, last_used_at, expires_at FROM remember_tokens WHERE user_id = ? AND expires_at > UTC_TIMESTAMP() ORDER BY id DESC', [$user['id']])]);

        case 'account.save':
            $name = mb_substr(trim(strip_tags($str('name', 120))), 0, 120);
            $email = mb_strtolower($str('email', 190));
            $err = [];
            if ($name === '') $err['name'] = 'Enter your name.';
            if (!filter_var($email, FILTER_VALIDATE_EMAIL)) $err['email'] = 'Enter a valid email.';
            elseif ($email !== $user['email']) {
                $hash = (string) Db::val('SELECT password_hash FROM users WHERE id = ?', [$user['id']]);
                if (!password_verify((string) ($in['password'] ?? ''), $hash)) $err['password'] = 'Enter your current password to change your email.';
                elseif (Db::val('SELECT COUNT(*) FROM users WHERE email = ? AND id <> ?', [$email, $user['id']])) $err['email'] = 'Another admin uses this email.';
            }
            if ($err) throw new ValidationError($err);
            Db::update('users', ['name' => $name, 'email' => $email], 'id = ?', [$user['id']]);
            Audit::log('account_update', 'user', $user['id']);
            Http::ok(null);

        case 'account.password':
            $hash = (string) Db::val('SELECT password_hash FROM users WHERE id = ?', [$user['id']]);
            $new = (string) ($in['new'] ?? '');
            $err = [];
            if (!$user['must_change_password'] && !password_verify((string) ($in['current'] ?? ''), $hash)) $err['current'] = 'That isn\'t your current password.';
            elseif ($pe = Auth::policyError($new, $user)) $err['new'] = $pe;
            elseif (password_verify($new, $hash)) $err['new'] = 'Choose a password you haven\'t used here.';
            if ($err) throw new ValidationError($err);
            Auth::setPassword($user['id'], $new, 'change');
            Auth::refreshSession();
            Http::ok(null);

        case 'account.2fa.begin':
            Auth::start();
            $_SESSION['totp_setup'] = Totp::secret();
            Http::ok(['secret' => $_SESSION['totp_setup'], 'uri' => Totp::uri($_SESSION['totp_setup'], $user['email'], parse_url(Http::baseUrl(), PHP_URL_HOST) ?: 'KK Admin')]);

        case 'account.2fa.enable':
            Auth::start();
            $secret = $_SESSION['totp_setup'] ?? '';
            if (!$secret || !Totp::verify($secret, $str('code', 12))) throw new ValidationError(['code' => 'That code didn\'t match. Check the time on your phone and try again.']);
            Db::update('users', ['totp_secret' => Crypto::encrypt($secret), 'totp_enabled' => 1], 'id = ?', [$user['id']]);
            unset($_SESSION['totp_setup']);
            Audit::log('2fa_enabled', 'user', $user['id']);
            Http::ok(['codes' => Auth::recoveryCodesLeft($user['id']) < 5 ? Auth::newRecoveryCodes($user['id']) : null]);

        case 'account.2fa.disable':
            $hash = (string) Db::val('SELECT password_hash FROM users WHERE id = ?', [$user['id']]);
            if (!password_verify((string) ($in['password'] ?? ''), $hash)) throw new ValidationError(['password' => 'That isn\'t your password.']);
            Db::update('users', ['totp_secret' => null, 'totp_enabled' => 0], 'id = ?', [$user['id']]);
            Audit::log('2fa_disabled', 'user', $user['id']);
            Http::ok(null);

        case 'account.recovery':
            $hash = (string) Db::val('SELECT password_hash FROM users WHERE id = ?', [$user['id']]);
            if (!password_verify((string) ($in['password'] ?? ''), $hash)) throw new ValidationError(['password' => 'That isn\'t your password.']);
            Http::ok(['codes' => Auth::newRecoveryCodes($user['id'])]);

        case 'account.revoke':
            if (($in['id'] ?? '') === 'all') Db::q('DELETE FROM remember_tokens WHERE user_id = ?', [$user['id']]);
            else Db::q('DELETE FROM remember_tokens WHERE id = ? AND user_id = ?', [(int) ($in['id'] ?? 0), $user['id']]);
            Audit::log('sessions_revoked', 'user', $user['id']);
            Http::ok(null);
    }
    Http::fail('Unknown action.', 404);
} catch (ValidationError $e) {
    Http::fail($e->getMessage(), 422, ['fields' => $e->fields]);
} catch (InvalidArgumentException $e) {
    Http::fail($e->getMessage(), 400);
} catch (Throwable $e) {
    error_log('[admin api] ' . $e);
    Http::fail('Something went wrong: ' . $e->getMessage(), 500);
}
