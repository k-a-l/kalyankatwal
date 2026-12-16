<?php
declare(strict_types=1);

/**
 * Small, idempotent database upgrades for sites installed before a feature existed.
 * New installs get the same tables from app/sql/kalyandb.sql; this only fills the gaps.
 */
final class Schema
{
    public const VERSION = 2;

    /** Cheap after the first run: one settings lookup. */
    public static function ensure(): void
    {
        if ((int) Settings::get('schema.version', '1') >= self::VERSION) return;
        foreach (self::tables() as $sql) Db::pdo()->exec($sql);
        Settings::set('schema.version', (string) self::VERSION);
    }

    /** v2 — the portfolio assistant: custom answers and the anonymous question log. */
    private static function tables(): array
    {
        return [
            "CREATE TABLE IF NOT EXISTS assistant_answers (
              id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
              question    VARCHAR(255) NOT NULL,
              keywords    VARCHAR(500) NOT NULL DEFAULT '',
              answer      TEXT NOT NULL,
              link_label  VARCHAR(80) NULL,
              link_url    VARCHAR(255) NULL,
              sort        INT NOT NULL DEFAULT 0,
              visible     TINYINT(1) NOT NULL DEFAULT 1,
              created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
              updated_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
              PRIMARY KEY (id),
              KEY ix_assistant_answers_sort (sort)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci",
            "CREATE TABLE IF NOT EXISTS assistant_questions (
              id           INT UNSIGNED NOT NULL AUTO_INCREMENT,
              question     VARCHAR(500) NOT NULL,
              answered_by  ENUM('builtin','ai','none') NOT NULL DEFAULT 'builtin',
              site         ENUM('ride','classic') NOT NULL DEFAULT 'ride',
              created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
              PRIMARY KEY (id),
              KEY ix_assistant_questions_created (created_at),
              KEY ix_assistant_questions_by (answered_by, created_at)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci",
        ];
    }
}
