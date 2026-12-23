CREATE TABLE tenants (id TEXT PRIMARY KEY, name TEXT NOT NULL, segment TEXT NOT NULL, settings TEXT NOT NULL DEFAULT '{}');
--> statement-breakpoint
CREATE TABLE users (id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL REFERENCES tenants(id), name TEXT NOT NULL, role TEXT NOT NULL, permissions TEXT NOT NULL DEFAULT '{}');
--> statement-breakpoint
CREATE TABLE sessions (token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id), expires INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE records (id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL REFERENCES tenants(id), kind TEXT NOT NULL, title TEXT NOT NULL, status TEXT NOT NULL DEFAULT '', data TEXT NOT NULL DEFAULT '{}', created TEXT NOT NULL, updated TEXT NOT NULL);
--> statement-breakpoint
CREATE INDEX records_scope ON records(tenant_id,kind,updated);
--> statement-breakpoint
CREATE TABLE events (id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, actor TEXT NOT NULL, action TEXT NOT NULL, record_id TEXT, detail TEXT NOT NULL, created TEXT NOT NULL);
--> statement-breakpoint
CREATE INDEX events_scope ON events(tenant_id,created);
--> statement-breakpoint
CREATE TABLE seed_progress (tenant_id TEXT NOT NULL, kind TEXT NOT NULL, position INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(tenant_id,kind));
--> statement-breakpoint
CREATE TABLE shares (token TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, record_id TEXT NOT NULL, kind TEXT NOT NULL, version INTEGER NOT NULL, snapshot TEXT NOT NULL, created TEXT NOT NULL, expires TEXT NOT NULL, state TEXT NOT NULL DEFAULT 'Disponível', signature TEXT);
--> statement-breakpoint
CREATE INDEX shares_scope ON shares(tenant_id,record_id);
