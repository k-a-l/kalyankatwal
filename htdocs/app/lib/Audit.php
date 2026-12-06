<?php
declare(strict_types=1);

final class Audit
{
    public static function log(string $action, ?string $entity = null, mixed $entityId = null, mixed $details = null, ?int $userId = null): void
    {
        try {
            $uid = $userId ?? (Auth::user()['id'] ?? null);
            Db::insert('audit_log', [
                'user_id' => $uid, 'action' => mb_substr($action, 0, 60), 'entity' => $entity ? mb_substr($entity, 0, 60) : null,
                'entity_id' => $entityId === null ? null : mb_substr((string) $entityId, 0, 60),
                'details' => $details === null ? null : (is_string($details) ? mb_substr($details, 0, 2000) : json_encode($details, JSON_UNESCAPED_UNICODE)),
                'ip' => Http::ip(),
            ]);
        } catch (Throwable) { /* never break a request because of logging */ }
    }
}
