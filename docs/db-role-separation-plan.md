# PostgreSQL role separation plan (not applied)

This is an operator plan. Do not run it against the current development cluster until a reviewed backup or recovery decision exists. Supply passwords through a secret manager; never put them in this file or a command history.

## 1. Provision an independent test instance

On a **new disposable PostgreSQL instance**, connect as its administrator and run:

```sql
CREATE ROLE rounovi_test_runner LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE PASSWORD '<secret>';
CREATE DATABASE rounovi_test OWNER rounovi_test_runner;
CREATE DATABASE rounovi_dev;
REVOKE CONNECT ON DATABASE rounovi_dev FROM PUBLIC;
REVOKE CONNECT ON DATABASE rounovi_dev FROM rounovi_test_runner;
```

Record the server address returned by `SELECT host(inet_server_addr()), inet_server_port()` over the intended TCP endpoint. Set `TEST_DATABASE_URL`, `TEST_DB_EXPECTED_USER`, `TEST_DB_EXPECTED_SERVER_ADDR`, and `TEST_DB_EXPECTED_SERVER_PORT` only for that instance. As the test role, verify `current_database() = 'rounovi_test'`, `rolsuper = false`, `rolcreatedb = false`, and `has_database_privilege(current_user, 'rounovi_dev', 'CONNECT') = false` before enabling integration tests. Do not reuse the current `rounovi` superuser credential.

## 2. Separate development roles after a recovery decision

Create `rounovi_migrator` and `rounovi_app` as distinct nonsuperuser login roles. The following SQL is a template for a planned maintenance window, not a migration to execute now:

```sql
CREATE ROLE rounovi_migrator LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE PASSWORD '<secret>';
CREATE ROLE rounovi_app LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE PASSWORD '<secret>';
REVOKE CONNECT ON DATABASE rounovi_dev FROM PUBLIC;
GRANT CONNECT ON DATABASE rounovi_dev TO rounovi_migrator, rounovi_app;
```

After connecting to `rounovi_dev` as an administrator, transfer the `public` schema and every existing application table, including `alembic_version`, to `rounovi_migrator`. Verify actual ownership before generating the individual `ALTER TABLE ... OWNER TO rounovi_migrator` statements. Then:

```sql
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
GRANT USAGE ON SCHEMA public TO rounovi_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO rounovi_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO rounovi_app;
ALTER DEFAULT PRIVILEGES FOR ROLE rounovi_migrator IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO rounovi_app;
ALTER DEFAULT PRIVILEGES FOR ROLE rounovi_migrator IN SCHEMA public
  GRANT USAGE, SELECT ON SEQUENCES TO rounovi_app;
```

Run the API with `rounovi_app`, and run explicit, reviewed migrations with `rounovi_migrator`. Verify that the app role cannot create or drop tables and that the test role cannot connect to `rounovi_dev`. Retire the old shared superuser credential from application and test configuration only after both new roles work. Role changes and credential rotation are separate, approval-controlled operations.
