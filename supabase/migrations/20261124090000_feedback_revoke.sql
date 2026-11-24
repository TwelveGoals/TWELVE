-- Internal helpers are never callable through the API (the pattern of every earlier migration).
-- The feedback trigger of #91 missed it. The private schema is not exposed anyway; this keeps it uniform.
revoke all on function private.feedback_before_insert() from public;
