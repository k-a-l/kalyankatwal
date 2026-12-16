<?php
declare(strict_types=1);

/** Generic, schema-driven create/read/update/delete for the resources in Resources::all(). */
final class Crud
{
    public static function def(string $res): array
    {
        $all = Resources::all();
        if (!isset($all[$res])) throw new InvalidArgumentException('Unknown section.');
        return $all[$res] + ['pk' => 'id'];
    }

    private static function orderBy(array $d): string
    {
        if (!empty($d['order'])) return '`' . $d['order'] . '`';
        return empty($d['noSort']) ? '`sort`, `' . $d['pk'] . '`' : '`' . $d['pk'] . '`';
    }

    /** Option lists for "source" selects. */
    public static function sources(): array
    {
        return [
            'skill_groups' => array_map(static fn($r) => ['value' => (string) $r['id'], 'label' => $r['name']], Db::all('SELECT id, name FROM skill_groups ORDER BY sort, id')),
            'destinations' => array_map(static fn($r) => ['value' => $r['id'], 'label' => $r['position'] . ' · ' . $r['name']], Db::all('SELECT id, name, position FROM destinations ORDER BY position')),
            'tags' => array_map(static fn($r) => ['value' => $r['name'], 'label' => $r['name']], Db::all('SELECT name FROM tags ORDER BY name')),
        ];
    }

    public static function list(string $res, string $q = '', array $filter = []): array
    {
        $d = self::def($res);
        if (!empty($d['single'])) return [self::get($res, 1)];
        $where = []; $params = [];
        if (!empty($d['filter']) && isset($filter[$d['filter']]) && $filter[$d['filter']] !== '') { $where[] = '`' . $d['filter'] . '` = ?'; $params[] = $filter[$d['filter']]; }
        $rows = Db::all('SELECT * FROM `' . $d['table'] . '`' . ($where ? ' WHERE ' . implode(' AND ', $where) : '') . ' ORDER BY ' . self::orderBy($d), $params);
        if ($q !== '') {
            $needle = mb_strtolower($q);
            $rows = array_values(array_filter($rows, static function ($r) use ($needle) {
                foreach ($r as $v) if (is_string($v) && str_contains(mb_strtolower($v), $needle)) return true;
                return false;
            }));
        }
        return $rows;
    }

    public static function get(string $res, mixed $id): ?array
    {
        $d = self::def($res);
        $row = Db::one('SELECT * FROM `' . $d['table'] . '` WHERE `' . $d['pk'] . '` = ?', [$id]);
        if (!$row) return null;
        foreach ($d['fields'] as $f) {
            if ($f['type'] === 'list') {
                $row[$f['name']] = array_column(Db::all('SELECT `' . $f['col'] . '` AS v FROM `' . $f['table'] . '` WHERE `' . $f['fk'] . '` = ? ORDER BY sort, id', [$id]), 'v');
            } elseif ($f['type'] === 'tags') {
                $row[$f['name']] = array_column(Db::all('SELECT t.name AS v FROM `' . $f['junction'] . '` j JOIN tags t ON t.id = j.tag_id WHERE j.`' . $f['fk'] . '` = ? ORDER BY j.sort, t.name', [$id]), 'v');
            }
        }
        return $row;
    }

    /** Validates and saves; returns the saved record. Throws ValidationError with per-field messages. */
    public static function save(string $res, mixed $id, array $in): array
    {
        $d = self::def($res);
        $single = !empty($d['single']);
        if ($single) $id = 1;
        if (!$id && !empty($d['noCreate'])) throw new InvalidArgumentException('New items can\'t be added here.');
        $existing = $id ? self::get($res, $id) : null;
        if ($id && !$existing && !$single) throw new InvalidArgumentException('That item no longer exists.');
        $data = []; $children = []; $errors = [];
        foreach ($d['fields'] as $f) {
            $name = $f['name'];
            if (in_array($f['type'], ['list', 'tags'], true)) {
                $vals = $in[$name] ?? ($existing[$name] ?? []);
                if (!is_array($vals)) $vals = [];
                $vals = array_values(array_filter(array_map(static fn($v) => is_scalar($v) ? trim((string) $v) : '', $vals), static fn($v) => $v !== ''));
                $max = $f['max'] ?? ($f['type'] === 'tags' ? 80 : 500);
                foreach ($vals as $v) if (mb_strlen($v) > $max) { $errors[$name] = "Each item must be under $max characters."; break; }
                if (count($vals) > 60) $errors[$name] = 'Too many items.';
                $children[] = [$f, array_slice(array_unique($vals), 0, 60)];
                continue;
            }
            $raw = array_key_exists($name, $in) ? $in[$name] : ($existing[$name] ?? ($f['default'] ?? null));
            [$value, $err] = self::clean($f, $raw, $in, $d, $id);
            if ($err) $errors[$name] = $err; else $data[$name] = $value;
        }
        if ($errors) throw new ValidationError($errors);
        foreach ($d['fixed'] ?? [] as $k => $v) $data[$k] = $v;
        return Db::tx(static function () use ($d, $id, $existing, $data, $children, $res, $single) {
            if ($existing) {
                Db::update($d['table'], $data, '`' . $d['pk'] . '` = ?', [$id]);
            } elseif ($single) {
                Db::insert($d['table'], ['id' => 1] + $data);
            } else {
                if (empty($d['noSort']) && empty($d['order'])) $data['sort'] = (int) Db::val('SELECT COALESCE(MAX(sort), -1) + 1 FROM `' . $d['table'] . '`');
                $id = Db::insert($d['table'], $data);
            }
            foreach ($children as [$f, $vals]) self::saveChildren($f, $id, $vals);
            Audit::log($existing ? 'update' : 'create', $res, $id);
            return self::get($res, $id);
        });
    }

    private static function saveChildren(array $f, mixed $id, array $vals): void
    {
        if ($f['type'] === 'list') {
            Db::q('DELETE FROM `' . $f['table'] . '` WHERE `' . $f['fk'] . '` = ?', [$id]);
            foreach ($vals as $i => $v) Db::insert($f['table'], [$f['fk'] => $id, $f['col'] => $v, 'sort' => $i]);
            return;
        }
        Db::q('DELETE FROM `' . $f['junction'] . '` WHERE `' . $f['fk'] . '` = ?', [$id]);
        foreach ($vals as $i => $name) {
            Db::q('INSERT IGNORE INTO tags (name) VALUES (?)', [$name]);
            $tid = (int) Db::val('SELECT id FROM tags WHERE name = ?', [$name]);
            Db::q('INSERT IGNORE INTO `' . $f['junction'] . '` (`' . $f['fk'] . '`, tag_id, sort) VALUES (?, ?, ?)', [$id, $tid, $i]);
        }
    }

    /** @return array{0:mixed,1:?string} */
    private static function clean(array $f, mixed $raw, array $in, array $d, mixed $id): array
    {
        $type = $f['type'];
        $req = !empty($f['required']) && self::visible($f, $in);
        if ($type === 'bool') return [filter_var($raw, FILTER_VALIDATE_BOOLEAN) || $raw === 1 || $raw === '1' ? 1 : 0, null];
        $s = is_scalar($raw) ? trim((string) $raw) : '';
        if ($s === '') {
            if ($req) return [null, 'This is required.'];
            if ($type === 'slug') {
                $s = self::slugify((string) ($in[$f['from']] ?? ''));
                if ($s === '') return [null, 'This is required.'];
            } else {
                return [in_array($type, ['text', 'textarea', 'lines'], true) && empty($f['nullable']) && !self::isNullableColumn($d['table'], $f['name']) ? '' : null, null];
            }
        }
        $max = $f['max'] ?? 255;
        switch ($type) {
            case 'text': case 'textarea': case 'lines':
                if ($type === 'lines') $s = implode("\n", array_slice(array_filter(array_map('trim', preg_split('/\r?\n/', $s))), 0, 12));
                if (mb_strlen($s) > $max) return [null, "Keep it under $max characters."];
                return [$s, null];
            case 'email':
                return filter_var($s, FILTER_VALIDATE_EMAIL) ? [mb_strtolower($s), null] : [null, 'Enter a valid email address.'];
            case 'url': case 'image': case 'file':
                if (mb_strlen($s) > 255) return [null, 'That link is too long.'];
                if (preg_match('/^([a-z][a-z0-9+.\-]*):/i', $s, $m) && !in_array(strtolower($m[1]), ['http', 'https', 'mailto', 'tel'], true)) return [null, 'Use an https:// link or a path on this site.'];
                if (preg_match('/[<>"\s]/', $s)) return [null, 'That link contains invalid characters.'];
                return [$s, null];
            case 'color':
                return preg_match('/^#[0-9a-f]{6}$/i', $s) ? [strtolower($s), null] : [null, 'Use a colour like #f4c45f.'];
            case 'number': case 'range':
                if (!is_numeric($s)) return [null, 'Enter a number.'];
                $n = $s + 0;
                if (isset($f['min']) && $n < $f['min']) return [null, "Minimum is {$f['min']}."];
                if (isset($f['max']) && $n > $f['max'] && $type !== 'text') return [null, "Maximum is {$f['max']}."];
                return [$n, null];
            case 'select':
                if (isset($f['source'])) {
                    $ok = array_column(self::sources()[$f['source']], 'value');
                    if (!in_array($s, $ok, true)) return [null, 'Choose an option.'];
                } elseif (!array_key_exists($s, $f['options'])) {
                    return [null, 'Choose an option.'];
                }
                if (!empty($f['unique']) && self::taken($d, $f['name'], $s, $id)) return [null, 'Another item already uses this.'];
                return [$s, null];
            case 'slug':
                $s = self::slugify($s);
                if ($s === '' || strlen($s) > ($f['max'] ?? 60)) return [null, 'Use lowercase letters, numbers and dashes.'];
                if (!empty($f['unique'])) { $base = $s; $n = 2; while (self::taken($d, $f['name'], $s, $id)) $s = $base . '-' . $n++; }
                return [$s, null];
        }
        return [$s, null];
    }

    private static function visible(array $f, array $in): bool
    {
        if (empty($f['showIf'])) return true;
        [$k, $v] = $f['showIf'];
        $cur = (string) ($in[$k] ?? ''); $v = (string) $v;
        return str_starts_with($v, '!') ? $cur !== substr($v, 1) : $cur === $v; // "!x" = anything but x
    }

    private static array $nullable = [];
    private static function isNullableColumn(string $table, string $col): bool
    {
        if (!isset(self::$nullable[$table])) {
            self::$nullable[$table] = [];
            foreach (Db::all('SELECT COLUMN_NAME, IS_NULLABLE FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?', [$table]) as $c) self::$nullable[$table][$c['COLUMN_NAME']] = $c['IS_NULLABLE'] === 'YES';
        }
        return self::$nullable[$table][$col] ?? false;
    }

    private static function taken(array $d, string $col, string $value, mixed $id): bool
    {
        return (bool) Db::val('SELECT COUNT(*) FROM `' . $d['table'] . '` WHERE `' . $col . '` = ?' . ($id ? ' AND `' . $d['pk'] . '` <> ?' : ''), $id ? [$value, $id] : [$value]);
    }

    public static function slugify(string $s): string
    {
        $s = strtolower(trim(preg_replace('/[^a-z0-9]+/i', '-', iconv('UTF-8', 'ASCII//TRANSLIT//IGNORE', $s) ?: $s), '-'));
        return substr($s, 0, 60);
    }

    public static function delete(string $res, mixed $id): void
    {
        $d = self::def($res);
        if (!empty($d['noDelete']) || !empty($d['single'])) throw new InvalidArgumentException('This can\'t be deleted.');
        Db::q('DELETE FROM `' . $d['table'] . '` WHERE `' . $d['pk'] . '` = ?', [$id]);
        Audit::log('delete', $res, $id);
    }

    public static function reorder(string $res, array $ids): void
    {
        $d = self::def($res);
        if (!empty($d['noSort']) || !empty($d['single'])) throw new InvalidArgumentException('This list can\'t be reordered.');
        Db::tx(static function () use ($d, $ids) {
            foreach (array_values($ids) as $i => $id) Db::q('UPDATE `' . $d['table'] . '` SET sort = ? WHERE `' . $d['pk'] . '` = ?', [$i, $id]);
        });
        Audit::log('reorder', $res);
    }

    public static function toggle(string $res, mixed $id, string $field): array
    {
        $d = self::def($res);
        $f = array_values(array_filter($d['fields'], static fn($x) => $x['name'] === $field && $x['type'] === 'bool'))[0] ?? null;
        if (!$f) throw new InvalidArgumentException('That can\'t be switched.');
        Db::q('UPDATE `' . $d['table'] . '` SET `' . $field . '` = 1 - `' . $field . '` WHERE `' . $d['pk'] . '` = ?', [$id]);
        Audit::log('toggle', $res, $id, $field);
        return self::get($res, $id);
    }
}
