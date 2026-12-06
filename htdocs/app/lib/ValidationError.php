<?php
declare(strict_types=1);

/** Thrown when a form has invalid fields; carries field => message. */
final class ValidationError extends RuntimeException
{
    public function __construct(public array $fields) { parent::__construct('Please fix the highlighted fields.'); }
}
