CREATE UNIQUE INDEX unique_users_email_lower
ON users (LOWER(email));
