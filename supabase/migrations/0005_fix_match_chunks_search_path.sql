-- Fix for databases that already ran the first version of 0004.
-- match_chunks used an empty search_path, so pgvector's <=> operator (in the
-- `extensions` schema) could not be resolved and every search failed.
-- Safe to run more than once. A fresh setup gets the same result from 0004 directly.

alter function public.match_chunks(uuid, uuid, extensions.vector, integer)
  set search_path = 'extensions';
