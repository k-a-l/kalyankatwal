<?php
declare(strict_types=1);

/**
 * Admin authentication: sessions, remember-me, lockout, 2FA, password resets and roles.
 */
final class Auth
{
    private static array|false|null $user = false;           // false = not resolved yet
    private const DUMMY_HASH = '$2y$10$mZMybceM2IcZYSHKUepsbe4bvOTIS9BULBTWvHfVo7iSr1PmI7bX.';
    private const COOKIE = 'kkr';
    public const ROLES = ['super_admin' => 'Super admin', 'admin' => 'Admin', 'editor' => 'Editor'];
    private const CAPS = [
        'editor'      => ['content', 'messages', 'media'],
        'admin'       => ['content', 'messages', 'media', 'settings', 'publish', 'analytics', 'mail'],
        'super_admin' => ['content', 'messages', 'media', 'settings', 'publish', 'analytics', 'mail', 'users', 'security', 'keys', 'audit'],
    ];

    /* ------------------------------------------------------------ session */
    public static function start(): void
    {
        if (session_status() === PHP_SESSION_ACTIVE) return;
        ini_set('session.use_strict_mode', '1');
        ini_set('session.use_only_cookies', '1');
        session_name((string) Config::get('session_name', 'kkadmin'));
        session_set_cookie_params(['lifetime' => 0, 'path' => '/', 'secure' => Http::isHttps(), 'httponly' => true, 'samesite' => 'Lax']);
        session_start();
    }

    private static function uaHash(): string { return substr(Crypto::hash(Http::userAgent()), 0, 16); }

    public static function csrf(): string
    {
        self::start();
        if (empty($_SESSION['csrf'])) $_SESSION['csrf'] = Crypto::token(24);
        return $_SESSION['csrf'];
    }

    public static function checkCsrf(?string $token): bool
    {
        self::start();
        return !empty($_SESSION['csrf']) && is_string($token) && hash_equals($_SESSION['csrf'], $token);
    }

    /** The signed-in admin (or null). */
    public static function user(): ?array
    {
        if (self::$user !== false) return self::$user ?: null;
        if (!Config::installed()) return self::$user = null;
        self::start();
        $uid = $_SESSION['uid'] ?? null;
        if ($uid) {
            $abs = max(1, Settings::int('security.session_hours')) * 3600;
            $stale = time() - (int) ($_SESSION['last_active'] ?? 0) > 2 * 3600 || time() - (int) ($_SESSION['login_at'] ?? 0) > $abs;
            if ($stale || ($_SESSION['ua'] ?? '') !== self::uaHash()) { self::endSession(); $uid = null; }
        }
        if (!$uid) $uid = self::fromRemember();
        if (!$uid) return self::$user = null;
        $u = Db::one('SELECT id, name, email, role, status, totp_enabled, must_change_password, last_login_at, last_login_ip, password_changed_at, created_at FROM users WHERE id = ?', [$uid]);
        if (!$u || $u['status'] !== 'active') { self::endSession(); return self::$user = null; }
        // A password change (reset, recovery code, admin action) signs out every other session.
        if ($u['password_changed_at'] && strtotime($u['password_changed_at'] . ' UTC') > (int) ($_SESSION['login_at'] ?? 0)) { self::endSession(); return self::$user = null; }
        unset($u['password_changed_at']);
        $_SESSION['last_active'] = time();
        if (time() - (int) ($_SESSION['seen'] ?? 0) > 60) { Db::q('UPDATE users SET last_seen_at = UTC_TIMESTAMP() WHERE id = ?', [$uid]); $_SESSION['seen'] = time(); }
        $u['id'] = (int) $u['id'];
        $u['caps'] = self::CAPS[$u['role']] ?? [];
        return self::$user = $u;
    }

    public static function can(string $cap): bool { $u = self::user(); return $u !== null && in_array($cap, $u['caps'], true); }

    /* ------------------------------------------------------------ login */
    /** @return array{ok:bool, error?:string, twofa?:bool} */
    public static function attempt(string $email, string $password, bool $remember): array
    {
        $email = mb_strtolower(trim($email));
        $ip = Http::ip();
        if (!RateLimit::hit('login_ip', $ip, 30, 900)) return self::failed($email, null, 'ip_limited', 'Too many attempts from your network. Please wait 15 minutes.');
        $u = $email !== '' ? Db::one('SELECT * FROM users WHERE email = ?', [$email]) : null;
        if (!$u) { password_verify($password, self::DUMMY_HASH); return self::failed($email, null, 'unknown_email', 'Incorrect email or password.'); }
        if ($u['status'] !== 'active') { password_verify($password, self::DUMMY_HASH); return self::failed($email, (int) $u['id'], 'disabled', 'Incorrect email or password.'); }
        if ($u['locked_until'] && strtotime($u['locked_until'] . ' UTC') > time()) {
            $mins = (int) ceil((strtotime($u['locked_until'] . ' UTC') - time()) / 60);
            return self::failed($email, (int) $u['id'], 'locked', "This account is locked after too many failed attempts. Try again in $mins min, or reset your password.");
        }
        if (!password_verify($password, $u['password_hash'])) {
            $max = max(3, Settings::int('security.max_attempts'));
            $fails = (int) $u['failed_logins'] + 1;
            if ($fails >= $max) {
                Db::update('users', ['failed_logins' => 0, 'locked_until' => now(max(1, Settings::int('security.lockout_minutes')) * 60)], 'id = ?', [$u['id']]);
                Audit::log('account_locked', 'user', $u['id'], null, (int) $u['id']);
            } else {
                Db::update('users', ['failed_logins' => $fails], 'id = ?', [$u['id']]);
            }
            return self::failed($email, (int) $u['id'], 'bad_password', 'Incorrect email or password.');
        }
        if (password_needs_rehash($u['password_hash'], PASSWORD_DEFAULT)) Db::update('users', ['password_hash' => password_hash($password, PASSWORD_DEFAULT)], 'id = ?', [$u['id']]);
        if ((int) $u['totp_enabled'] === 1) {
            self::start();
            session_regenerate_id(true);
            $_SESSION = ['pending_uid' => (int) $u['id'], 'pending_remember' => $remember, 'pending_at' => time(), 'csrf' => Crypto::token(24)];
            return ['ok' => true, 'twofa' => true];
        }
        self::complete($u, $remember);
        return ['ok' => true];
    }

    private static function failed(string $email, ?int $uid, string $reason, string $message): array
    {
        try { Db::insert('login_attempts', ['email' => $email ?: null, 'user_id' => $uid, 'ip' => Http::ip(), 'success' => 0, 'reason' => $reason, 'user_agent' => Http::userAgent()]); } catch (Throwable) {}
        usleep(random_int(150000, 350000));
        return ['ok' => false, 'error' => $message];
    }

    private static function complete(array $u, bool $remember, string $how = 'password'): void
    {
        self::start();
        session_regenerate_id(true);
        $_SESSION = ['uid' => (int) $u['id'], 'login_at' => time(), 'last_active' => time(), 'ua' => self::uaHash(), 'csrf' => Crypto::token(24), 'seen' => time()];
        Db::update('users', ['last_login_at' => now(), 'last_login_ip' => Http::ip(), 'failed_logins' => 0, 'locked_until' => null, 'last_seen_at' => now()], 'id = ?', [$u['id']]);
        Db::insert('login_attempts', ['email' => $u['email'], 'user_id' => $u['id'], 'ip' => Http::ip(), 'success' => 1, 'reason' => $how, 'user_agent' => Http::userAgent()]);
        Audit::log('login', 'user', $u['id'], ['method' => $how], (int) $u['id']);
        if ($remember) self::issueRemember((int) $u['id']);
        self::$user = false;
    }

    public static function pendingTwoFactor(): ?array
    {
        self::start();
        $uid = $_SESSION['pending_uid'] ?? null;
        if (!$uid || time() - (int) ($_SESSION['pending_at'] ?? 0) > 600) return null;
        return Db::one('SELECT id, name, email, totp_secret FROM users WHERE id = ? AND status = \'active\'', [$uid]);
    }

    /** Second step: authenticator code or a recovery code. */
    public static function verifyTwoFactor(string $code): array
    {
        $u = self::pendingTwoFactor();
        if (!$u) return ['ok' => false, 'error' => 'Your sign-in expired. Please start again.'];
        if (!RateLimit::hit('2fa', (string) $u['id'], 8, 900)) return ['ok' => false, 'error' => 'Too many attempts. Please wait 15 minutes.'];
        $code = trim($code);
        $ok = Totp::verify(Crypto::decrypt($u['totp_secret']), $code);
        $how = 'totp';
        if (!$ok && strlen(preg_replace('/[^A-Z0-9]/i', '', $code)) === 8) { $ok = self::useRecoveryCode((int) $u['id'], $code); $how = 'recovery_code'; }
        if (!$ok) return self::failed($u['email'], (int) $u['id'], 'bad_2fa', 'That code didn\'t work. Check your authenticator app and try again.');
        $remember = (bool) ($_SESSION['pending_remember'] ?? false);
        $full = Db::one('SELECT * FROM users WHERE id = ?', [$u['id']]);
        self::complete($full, $remember, $how);
        return ['ok' => true];
    }

    public static function logout(): void
    {
        self::start();
        if (preg_match('/^([a-f0-9]{24}):/', $_COOKIE[self::COOKIE] ?? '', $m)) Db::q('DELETE FROM remember_tokens WHERE selector = ?', [$m[1]]);
        if (!empty($_SESSION['uid'])) Audit::log('logout', 'user', $_SESSION['uid'], null, (int) $_SESSION['uid']);
        self::clearRemember();
        self::endSession();
        self::$user = null;
    }

    private static function endSession(): void
    {
        $_SESSION = [];
        if (session_status() === PHP_SESSION_ACTIVE) {
            setcookie(session_name(), '', ['expires' => time() - 3600, 'path' => '/', 'secure' => Http::isHttps(), 'httponly' => true, 'samesite' => 'Lax']);
            session_destroy();
        }
    }

    /* ------------------------------------------------------------ remember me */
    private static function issueRemember(int $uid): void
    {
        $days = max(1, Settings::int('security.remember_days'));
        $selector = bin2hex(random_bytes(12));
        $validator = Crypto::token(32);
        Db::insert('remember_tokens', ['user_id' => $uid, 'selector' => $selector, 'validator_hash' => Crypto::hash($validator), 'user_agent' => Http::userAgent(), 'ip' => Http::ip(), 'expires_at' => now($days * 86400)]);
        setcookie(self::COOKIE, "$selector:$validator", ['expires' => time() + $days * 86400, 'path' => '/', 'secure' => Http::isHttps(), 'httponly' => true, 'samesite' => 'Lax']);
    }

    private static function clearRemember(): void
    {
        setcookie(self::COOKIE, '', ['expires' => time() - 3600, 'path' => '/', 'secure' => Http::isHttps(), 'httponly' => true, 'samesite' => 'Lax']);
    }

    private static function fromRemember(): ?int
    {
        if (!preg_match('/^([a-f0-9]{24}):([A-Za-z0-9_\-]{20,})$/', $_COOKIE[self::COOKIE] ?? '', $m)) return null;
        $row = Db::one('SELECT * FROM remember_tokens WHERE selector = ?', [$m[1]]);
        if (!$row || strtotime($row['expires_at'] . ' UTC') < time() || !hash_equals($row['validator_hash'], Crypto::hash($m[2]))) { self::clearRemember(); return null; }
        $u = Db::one('SELECT * FROM users WHERE id = ? AND status = \'active\'', [$row['user_id']]);
        if (!$u) { self::clearRemember(); return null; }
        Db::update('remember_tokens', ['last_used_at' => now(), 'ip' => Http::ip()], 'id = ?', [$row['id']]);
        self::start();
        session_regenerate_id(true);
        $_SESSION = ['uid' => (int) $u['id'], 'login_at' => time(), 'last_active' => time(), 'ua' => self::uaHash(), 'csrf' => Crypto::token(24), 'seen' => time()];
        return (int) $u['id'];
    }

    /* ------------------------------------------------------------ passwords */
    public static function policyError(string $pw, array $user = []): ?string
    {
        if (mb_strlen($pw) < 10) return 'Use at least 10 characters.';
        if (mb_strlen($pw) > 200) return 'That password is too long.';
        $common = ['password123', 'password1234', '1234567890', 'qwertyuiop', 'iloveyou12', 'admin12345', 'letmein123', 'welcome123', 'kathmandu1', 'nepal12345'];
        if (in_array(mb_strtolower($pw), $common, true)) return 'That password is too common.';
        $local = strtolower(strtok((string) ($user['email'] ?? ''), '@') ?: '');
        if ($local && strlen($local) >= 4 && str_contains(strtolower($pw), $local)) return 'Don\'t include your email name in the password.';
        $classes = (int) preg_match('/[a-z]/', $pw) + (int) preg_match('/[A-Z]/', $pw) + (int) preg_match('/\d/', $pw) + (int) preg_match('/[^a-zA-Z\d]/', $pw);
        if ($classes < 3 && mb_strlen($pw) < 16) return 'Mix upper and lower case, numbers and symbols (or use 16+ characters).';
        return null;
    }

    /** Keeps the current session valid after its own password change. */
    public static function refreshSession(): void { self::start(); if (!empty($_SESSION['uid'])) $_SESSION['login_at'] = time() + 1; }

    public static function setPassword(int $uid, string $pw, string $why): void
    {
        Db::tx(static function () use ($uid, $pw) {
            Db::update('users', ['password_hash' => password_hash($pw, PASSWORD_DEFAULT), 'password_changed_at' => now(), 'must_change_password' => 0, 'failed_logins' => 0, 'locked_until' => null], 'id = ?', [$uid]);
            Db::q('UPDATE password_resets SET used_at = UTC_TIMESTAMP() WHERE user_id = ? AND used_at IS NULL', [$uid]);
            Db::q('DELETE FROM remember_tokens WHERE user_id = ?', [$uid]);
        });
        Audit::log('password_' . $why, 'user', $uid, null, $uid);
    }

    /** Emails a one-time reset link (silently does nothing for unknown addresses). */
    public static function requestReset(string $email): void
    {
        $email = mb_strtolower(trim($email));
        $ip = Http::ip();
        if (!RateLimit::hit('reset_ip', $ip, 10, 3600) || !RateLimit::hit('reset_email', $email, 3, 3600)) return;
        $u = Db::one('SELECT id, name, email, status FROM users WHERE email = ?', [$email]);
        if (!$u || $u['status'] !== 'active') return;
        self::sendLink($u, 'reset');
    }

    /** Creates a reset/invite token and emails it. Returns the link (for super-admins when email is off). */
    public static function sendLink(array $u, string $purpose): array
    {
        $token = Crypto::token(32);
        $hours = $purpose === 'invite' ? 72 : 1;
        Db::insert('password_resets', ['user_id' => $u['id'], 'token_hash' => Crypto::hash($token), 'purpose' => $purpose, 'expires_at' => now($hours * 3600), 'ip' => Http::ip()]);
        $url = Http::baseUrl() . '/super-admin/reset.php?token=' . $token;
        if ($purpose === 'invite') {
            $mail = Mailer::send($u['email'], 'You\'re invited to the website admin', Mailer::layout('Set up your admin account', '<p>Hi ' . e($u['name']) . ',</p><p>You\'ve been given access to the admin for ' . e(parse_url(Http::baseUrl(), PHP_URL_HOST)) . '. Choose a password to finish setting up your account. This link works for 72 hours.</p>', 'Choose my password', $url));
        } else {
            $mail = Mailer::send($u['email'], 'Reset your admin password', Mailer::layout('Reset your password', '<p>Hi ' . e($u['name']) . ',</p><p>Someone — hopefully you — asked to reset the password for your admin account. This link works for 60 minutes and only once.</p><p>If it wasn\'t you, ignore this email: your password stays the same.</p>', 'Choose a new password', $url));
        }
        Audit::log($purpose === 'invite' ? 'invite_sent' : 'password_reset_requested', 'user', $u['id'], ['emailed' => $mail['ok']], (int) $u['id']);
        return ['url' => $url, 'emailed' => $mail['ok'], 'error' => $mail['error'] ?? null];
    }

    public static function tokenUser(string $token): ?array
    {
        if (!preg_match('/^[A-Za-z0-9_\-]{30,}$/', $token)) return null;
        return Db::one('SELECT u.id, u.name, u.email, r.id AS reset_id, r.purpose FROM password_resets r JOIN users u ON u.id = r.user_id
                        WHERE r.token_hash = ? AND r.used_at IS NULL AND r.expires_at > UTC_TIMESTAMP() AND u.status = \'active\'', [Crypto::hash($token)]);
    }

    /* ------------------------------------------------------------ recovery codes */
    public static function newRecoveryCodes(int $uid): array
    {
        $alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
        $codes = [];
        Db::tx(static function () use ($uid, $alphabet, &$codes) {
            Db::q('DELETE FROM recovery_codes WHERE user_id = ?', [$uid]);
            for ($i = 0; $i < 10; $i++) {
                $c = '';
                for ($k = 0; $k < 8; $k++) $c .= $alphabet[random_int(0, strlen($alphabet) - 1)];
                $codes[] = substr($c, 0, 4) . '-' . substr($c, 4);
                Db::insert('recovery_codes', ['user_id' => $uid, 'code_hash' => Crypto::hash($c)]);
            }
        });
        Audit::log('recovery_codes_generated', 'user', $uid, null, $uid);
        return $codes;
    }

    public static function useRecoveryCode(int $uid, string $code): bool
    {
        $norm = strtoupper(preg_replace('/[^A-Z0-9]/i', '', $code));
        $row = Db::one('SELECT id FROM recovery_codes WHERE user_id = ? AND code_hash = ? AND used_at IS NULL', [$uid, Crypto::hash($norm)]);
        if (!$row) return false;
        Db::update('recovery_codes', ['used_at' => now()], 'id = ?', [$row['id']]);
        Audit::log('recovery_code_used', 'user', $uid, null, $uid);
        return true;
    }

    public static function recoveryCodesLeft(int $uid): int { return (int) Db::val('SELECT COUNT(*) FROM recovery_codes WHERE user_id = ? AND used_at IS NULL', [$uid]); }
}
