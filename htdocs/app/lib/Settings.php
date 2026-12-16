<?php
declare(strict_types=1);

/** Key/value site settings; secret values are stored encrypted. */
final class Settings
{
    private static ?array $cache = null;

    /** Defaults used when a row is missing (keeps older databases working). */
    public const DEFAULTS = [
        'site.title' => 'Kalyan Katwal — Beyond the Horizon', 'site.classic_title' => 'Kalyan Katwal — Software Engineer & Creative Developer',
        'site.description' => '', 'site.keywords' => '', 'site.og_image' => 'assets/brand/og-image.png', 'site.url' => '',
        'site.announcement_enabled' => '0', 'site.announcement_text' => '', 'site.announcement_link' => '',
        'theme.accent' => '#f4c45f', 'theme.accent2' => '#3d7bff', 'theme.accent3' => '#8fb3ff',
        'world.bike_style' => 'auto', 'world.bike_paint' => '#1d3f6e', 'world.bike_trim' => '#d9dde3', 'world.dirt_paint' => '#e8641c', 'world.rider_accent' => '#3d7bff',
        'world.season' => 'monsoon', 'world.weather' => 'auto', 'world.time_mode' => 'journey', 'world.fixed_hour' => '10',
        'world.cruise_kmh' => '75', 'world.dwell_seconds' => '15', 'world.animals' => '1', 'world.yeti' => '1', 'world.mist' => '1', 'world.sand' => '1',
        'world.title_3d' => '1', 'world.intro_title' => '', 'world.camera' => 'auto',
        'boards.mode' => 'mix', 'boards.scale' => '1', 'boards.accent' => '#f4c45f', 'boards.bg' => '#0e1828', 'boards.text' => '#ffffff', 'boards.road' => '1',
        'boards.footer' => 'TAP / CLICK FOR FULL DETAILS',
        'chat.enabled' => '1', 'chat.title' => 'Message Kalyan', 'chat.welcome' => 'Hi! Ask me anything about my work or leave a message. Add your email and my reply comes straight to your inbox.',
        'chat.offline' => 'I usually reply within a day. Leave your email so my reply reaches you.', 'chat.ask_email' => '1', 'chat.notify_email' => '',
        'chat.ai_enabled' => '0', 'chat.ai_provider' => 'anthropic', 'chat.ai_model' => 'claude-haiku-4-5', 'chat.ai_key_name' => 'chat-ai', 'chat.ai_base_url' => '',
        'chat.ai_instructions' => '', 'contact.enabled' => '1',
        'assistant.enabled' => '1', 'assistant.name' => 'Saathi', 'assistant.subtitle' => 'Your guide to {first}\'s work', 'assistant.avatar' => '', 'assistant.pronoun' => 'he',
        'assistant.greeting' => 'Namaste! I\'m {bot}, {first}\'s assistant. Ask me anything about {first}\'s work, skills and projects — or how to get in touch.',
        'assistant.suggestions' => "Who is {first}?\nShow me the projects\nWhat's the tech stack?\nAvailable for work?\nHow do I get in touch?",
        'assistant.fallback' => 'I don\'t know that one — it isn\'t in {first}\'s portfolio. Ask {first} directly and you\'ll get a real answer.',
        'assistant.on_ride' => '1', 'assistant.on_classic' => '1', 'assistant.nudge' => '1', 'assistant.log' => '1',
        'assistant.skin' => 'gold', 'assistant.position_ride' => 'bottom-right', 'assistant.position_classic' => 'bottom-right', 'assistant.hide_riding' => '1', 'assistant.button_label' => 'Ask {bot}',
        'assistant.ai_enabled' => '0', 'assistant.ai_provider' => 'groq', 'assistant.ai_model' => '', 'assistant.ai_base_url' => '', 'assistant.ai_key_name' => 'assistant-ai',
        'assistant.ai_mode' => 'smart', 'assistant.ai_daily_cap' => '300', 'assistant.instructions' => '',
        'mail.driver' => 'none', 'mail.host' => 'smtp.gmail.com', 'mail.port' => '587', 'mail.encryption' => 'tls', 'mail.username' => '', 'mail.password' => '',
        'mail.from_email' => '', 'mail.from_name' => 'Kalyan Katwal',
        'security.turnstile_site_key' => '', 'security.turnstile_secret' => '', 'security.turnstile_login' => '0', 'security.turnstile_public' => '0',
        'security.max_attempts' => '5', 'security.lockout_minutes' => '15', 'security.session_hours' => '12', 'security.remember_days' => '30',
        'analytics.enabled' => '1', 'analytics.retention_days' => '180',
    ];
    public const SECRETS = ['mail.password', 'security.turnstile_secret'];

    private static function load(): array
    {
        if (self::$cache === null) {
            self::$cache = [];
            foreach (Db::all('SELECT skey, svalue, is_secret FROM settings') as $r) self::$cache[$r['skey']] = $r;
        }
        return self::$cache;
    }

    public static function get(string $key, ?string $default = null): string
    {
        $all = self::load();
        if (isset($all[$key])) {
            $r = $all[$key];
            return (string) ($r['is_secret'] ? Crypto::decrypt($r['svalue']) : $r['svalue']);
        }
        return $default ?? (self::DEFAULTS[$key] ?? '');
    }

    public static function bool(string $key): bool { return self::get($key) === '1'; }
    public static function int(string $key): int { return (int) self::get($key); }

    public static function has(string $key): bool { $a = self::load(); return isset($a[$key]) && (string) $a[$key]['svalue'] !== ''; }

    public static function set(string $key, string $value, ?int $userId = null): void
    {
        $secret = in_array($key, self::SECRETS, true);
        $stored = $secret ? Crypto::encrypt($value) : $value;
        Db::q('INSERT INTO settings (skey, svalue, is_secret, updated_by) VALUES (?, ?, ?, ?)
               ON DUPLICATE KEY UPDATE svalue = VALUES(svalue), is_secret = VALUES(is_secret), updated_by = VALUES(updated_by)',
            [$key, $stored, $secret ? 1 : 0, $userId]);
        self::$cache = null;
    }

    /** All settings for the admin UI; secrets are never sent back, only whether one is set. */
    public static function forAdmin(): array
    {
        $out = [];
        foreach (array_keys(self::DEFAULTS) as $k) {
            $out[$k] = in_array($k, self::SECRETS, true) ? (self::has($k) ? '__set__' : '') : self::get($k);
        }
        return $out;
    }
}
