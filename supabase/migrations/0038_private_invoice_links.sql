-- Old invoice links ended in the invoice number (ayo-0014) or 4 random letters, so they could be guessed.
-- Every such invoice gets a random 16-character link now (letters a-f and numbers). Links already sent to clients stop
-- working: fine while Rink has no active users. Links that are already private (last part 10+ characters) are left alone.
-- Safe to run twice: after the first run nothing matches.
update public.invoices
set slug = substr(replace(gen_random_uuid()::text, '-', ''), 1, 16)
where length(split_part(reverse(slug), '-', 1)) < 10;
