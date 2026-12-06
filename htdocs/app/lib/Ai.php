<?php
declare(strict_types=1);

/**
 * Optional AI assistant for the chat. Answers only from the published portfolio content.
 * The provider key lives encrypted in the api_keys table (Admin → API keys).
 */
final class Ai
{
    public static function key(): array
    {
        $name = Settings::get('chat.ai_key_name') ?: 'chat-ai';
        $row = Db::one('SELECT id, key_value FROM api_keys WHERE name = ?', [$name]);
        return $row ? ['id' => (int) $row['id'], 'value' => Crypto::decrypt($row['key_value'])] : ['id' => 0, 'value' => ''];
    }

    public static function enabled(): bool { return Settings::bool('chat.ai_enabled') && self::key()['value'] !== ''; }

    /** Compact plain-text facts for the system prompt. */
    public static function facts(): array
    {
        $file = WEB_ROOT . '/' . Config::get('content_file', 'data/content.json');
        $c = is_file($file) ? json_decode((string) file_get_contents($file), true) : null;
        if (!is_array($c)) $c = Content::build();
        $p = $c['profile'];
        $l = ["Name: {$p['name']}", "Title: {$p['title']}", "Location: {$p['location']}", "Availability: {$p['availability']}", "Email: {$p['email']}"];
        foreach ($p['socials'] as $s) $l[] = "{$s['label']}: {$s['url']}";
        if ($p['intro']) $l[] = 'Intro: ' . $p['intro'];
        foreach ($p['bio'] as $b) $l[] = 'Bio: ' . $b;
        $l[] = 'Experience:';
        foreach ($c['experience'] as $x) $l[] = "- {$x['role']} at {$x['org']} ({$x['period']}, {$x['type']}): {$x['desc']} " . implode('; ', $x['points']);
        $l[] = 'Skills: ' . implode(', ', array_map(static fn($s) => $s['name'], $c['skills']));
        $l[] = 'Projects:';
        foreach ($c['projects'] as $pr) $l[] = "- {$pr['title']} ({$pr['category']}, {$pr['status']}): {$pr['desc']}" . ($pr['ai'] ? " AI: {$pr['ai']}" : '') . ($pr['demo'] ? " Demo: {$pr['demo']}" : '') . ($pr['github'] ? " Code: {$pr['github']}" : '');
        return ['text' => implode("\n", $l), 'name' => $p['firstName'] ?: $p['name']];
    }

    public static function reply(int $conversationId): ?string
    {
        $key = self::key();
        if ($key['value'] === '') return null;
        $facts = self::facts();
        $instructions = Settings::get('chat.ai_instructions') ?: 'You are the assistant on this portfolio website. Answer briefly, only from the facts provided.';
        $system = $instructions . "\n\nYou are an AI assistant, not {$facts['name']} — say so if asked. Keep answers under 120 words. For hiring or project enquiries, invite the visitor to leave their email.\n\nPORTFOLIO FACTS:\n" . $facts['text'];
        $history = [];
        foreach (Db::all('SELECT sender, body FROM chat_messages WHERE conversation_id = ? ORDER BY id DESC LIMIT 14', [$conversationId]) as $m) {
            if ($m['sender'] === 'system') continue;
            $role = $m['sender'] === 'visitor' ? 'user' : 'assistant';
            array_unshift($history, ['role' => $role, 'content' => $m['body']]);
        }
        // providers want alternating turns that start with the user
        $turns = [];
        foreach ($history as $h) {
            if ($turns && end($turns)['role'] === $h['role']) { $turns[count($turns) - 1]['content'] .= "\n\n" . $h['content']; continue; }
            $turns[] = $h;
        }
        while ($turns && $turns[0]['role'] !== 'user') array_shift($turns);
        if (!$turns || end($turns)['role'] !== 'user') return null;

        $provider = Settings::get('chat.ai_provider');
        $model = Settings::get('chat.ai_model');
        $text = match ($provider) {
            'anthropic' => self::anthropic($key['value'], $model ?: 'claude-haiku-4-5', $system, $turns),
            'gemini' => self::gemini($key['value'], $model ?: 'gemini-2.0-flash', $system, $turns),
            'openai_compatible' => self::openai($key['value'], $model, $system, $turns, rtrim(Settings::get('chat.ai_base_url'), '/')),
            default => self::openai($key['value'], $model ?: 'gpt-4o-mini', $system, $turns, 'https://api.openai.com/v1'),
        };
        if ($text === null) return null;
        Db::update('api_keys', ['last_used_at' => now()], 'id = ?', [$key['id']]);
        $text = trim($text);
        return $text === '' ? null : mb_substr($text, 0, 1500);
    }

    private static function anthropic(string $key, string $model, string $system, array $turns): ?string
    {
        $r = Net::post('https://api.anthropic.com/v1/messages', json_encode(['model' => $model, 'max_tokens' => 400, 'system' => $system, 'messages' => $turns]),
            ['Content-Type: application/json', 'x-api-key: ' . $key, 'anthropic-version: 2023-06-01'], 25);
        $j = json_decode($r['body'], true);
        if ($r['status'] !== 200 || !is_array($j)) { self::log('anthropic', $r); return null; }
        $out = '';
        foreach ($j['content'] ?? [] as $b) if (($b['type'] ?? '') === 'text') $out .= $b['text'];
        return $out;
    }

    private static function openai(string $key, string $model, string $system, array $turns, string $base): ?string
    {
        if ($base === '' || $model === '') return null;
        $r = Net::post($base . '/chat/completions', json_encode(['model' => $model, 'max_tokens' => 400, 'messages' => array_merge([['role' => 'system', 'content' => $system]], $turns)]),
            ['Content-Type: application/json', 'Authorization: Bearer ' . $key], 25);
        $j = json_decode($r['body'], true);
        if ($r['status'] !== 200 || !is_array($j)) { self::log('openai', $r); return null; }
        return $j['choices'][0]['message']['content'] ?? null;
    }

    private static function gemini(string $key, string $model, string $system, array $turns): ?string
    {
        $contents = array_map(static fn($t) => ['role' => $t['role'] === 'user' ? 'user' : 'model', 'parts' => [['text' => $t['content']]]], $turns);
        $r = Net::post('https://generativelanguage.googleapis.com/v1beta/models/' . rawurlencode($model) . ':generateContent',
            json_encode(['systemInstruction' => ['parts' => [['text' => $system]]], 'contents' => $contents, 'generationConfig' => ['maxOutputTokens' => 400]]),
            ['Content-Type: application/json', 'x-goog-api-key: ' . $key], 25);
        $j = json_decode($r['body'], true);
        if ($r['status'] !== 200 || !is_array($j)) { self::log('gemini', $r); return null; }
        return $j['candidates'][0]['content']['parts'][0]['text'] ?? null;
    }

    private static function log(string $provider, array $r): void
    {
        $msg = mb_substr(preg_replace('/\s+/', ' ', (string) $r['body']), 0, 300);
        Audit::log('ai_error', 'chat', null, ['provider' => $provider, 'status' => $r['status'], 'body' => $msg], null);
    }

    /** Used by the admin "Test" button. */
    public static function test(): array
    {
        $key = self::key();
        if ($key['value'] === '') return ['ok' => false, 'error' => 'Add an API key named "' . (Settings::get('chat.ai_key_name') ?: 'chat-ai') . '" in API keys first.'];
        $provider = Settings::get('chat.ai_provider');
        $turns = [['role' => 'user', 'content' => 'In one short sentence, who is this portfolio about?']];
        $f = self::facts();
        $system = 'Answer from these facts: ' . mb_substr($f['text'], 0, 1500);
        $model = Settings::get('chat.ai_model');
        $text = match ($provider) {
            'anthropic' => self::anthropic($key['value'], $model ?: 'claude-haiku-4-5', $system, $turns),
            'gemini' => self::gemini($key['value'], $model ?: 'gemini-2.0-flash', $system, $turns),
            'openai_compatible' => self::openai($key['value'], $model, $system, $turns, rtrim(Settings::get('chat.ai_base_url'), '/')),
            default => self::openai($key['value'], $model ?: 'gpt-4o-mini', $system, $turns, 'https://api.openai.com/v1'),
        };
        return $text ? ['ok' => true, 'reply' => trim($text)] : ['ok' => false, 'error' => 'The provider didn\'t answer. Check the key, model name and the Audit log for details.'];
    }
}
