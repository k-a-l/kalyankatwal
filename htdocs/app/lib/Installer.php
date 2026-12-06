<?php
declare(strict_types=1);

/** First-run setup: connects the database, creates the tables + content, the first admin and the app key. */
final class Installer
{
    public static function hasUsers(): bool
    {
        if (!Config::installed()) return false;
        try { return (int) Db::val('SELECT COUNT(*) FROM users') > 0; } catch (Throwable) { return false; }
    }

    /** @return array{0:array,1:array} [db config, field errors] */
    public static function dbInput(array $in): array
    {
        $prefix = (string) Config::get('db_account_prefix', '');
        $db = [
            'host' => trim((string) ($in['db_host'] ?? '')),
            'port' => (int) ($in['db_port'] ?? 3306) ?: 3306,
            'name' => trim((string) ($in['db_name'] ?? '')),
            'user' => trim((string) ($in['db_user'] ?? '')),
            'password' => (string) ($in['db_password'] ?? ''),
        ];
        $err = [];
        if (!preg_match('/^[a-z0-9.\-]{3,120}$/i', $db['host'])) $err['db_host'] = 'Enter the MySQL host name from your hosting panel (e.g. sql213.infinityfree.com).';
        if (!preg_match('/^[a-z0-9_]{1,64}$/i', $db['name'])) $err['db_name'] = 'Enter the database name.';
        if (!preg_match('/^[a-z0-9_]{1,64}$/i', $db['user'])) $err['db_user'] = 'Enter the database user.';
        if ($prefix !== '') {
            if ($db['user'] !== $prefix) $err['db_user'] = "Use the account's database user ($prefix).";
            if (!str_starts_with($db['name'], $prefix . '_')) $err['db_name'] = "The database name starts with {$prefix}_";
        }
        if ($db['password'] === '') $err['db_password'] = 'Enter the database password.';
        return [$db, $err];
    }

    public static function statements(string $sql): array
    {
        $out = []; $buf = ''; $in = false; $q = ''; $n = strlen($sql);
        for ($i = 0; $i < $n; $i++) {
            $ch = $sql[$i];
            if ($in) {
                $buf .= $ch;
                if ($ch === '\\' && $q !== '`') { $buf .= $sql[++$i] ?? ''; continue; }
                if ($ch === $q) { if (($sql[$i + 1] ?? '') === $q) { $buf .= $sql[++$i]; continue; } $in = false; }
                continue;
            }
            if ($ch === '-' && ($sql[$i + 1] ?? '') === '-') { $nl = strpos($sql, "\n", $i); $i = $nl === false ? $n : $nl; continue; }
            if ($ch === "'" || $ch === '"' || $ch === '`') { $in = true; $q = $ch; $buf .= $ch; continue; }
            if ($ch === ';') { if (trim($buf) !== '') $out[] = trim($buf); $buf = ''; continue; }
            $buf .= $ch;
        }
        if (trim($buf) !== '') $out[] = trim($buf);
        return $out;
    }

    public static function createSchema(PDO $pdo): int
    {
        $n = 0;
        foreach (self::statements((string) file_get_contents(APP_DIR . '/sql/kalyandb.sql')) as $st) { $pdo->exec($st); $n++; }
        return $n;
    }

    /** Full install. Returns the admin's recovery codes. */
    public static function install(array $db, array $admin): array
    {
        $pdo = Db::connect($db);
        self::createSchema($pdo);
        $local = ['db' => $db, 'app_key' => Config::get('app_key') ?: Crypto::newKey(), 'installed_at' => gmdate('c')];
        Config::writeLocal($local);
        $uid = (int) Db::insert('users', [
            'name' => $admin['name'], 'email' => mb_strtolower($admin['email']), 'password_hash' => password_hash($admin['password'], PASSWORD_DEFAULT),
            'role' => 'super_admin', 'status' => 'active', 'password_changed_at' => now(),
        ]);
        Audit::log('installed', 'user', $uid, null, $uid);
        $codes = Auth::newRecoveryCodes($uid);
        try { Content::publish($uid, 'install'); } catch (Throwable) {}
        return $codes;
    }
}
