# Production deployment

The production stack exposes the web and API containers on loopback only. Put Nginx in front of them and terminate TLS there; start from `deploy/nginx/xmanager.conf.example`.

## First deployment

1. Back up the PostgreSQL database and the uploads volume.
2. Copy `.env.example` to `.env`, replace every placeholder, and restrict the file to the deployment user.
3. Validate configuration with `docker compose --env-file .env -f docker-compose.prod.yml config`.
4. Build with `docker compose --env-file .env -f docker-compose.prod.yml build`.
5. For a new empty database, continue to step 6. If this database was previously maintained with `prisma db push`, verify its schema is current, then mark only the baseline as applied:

   ```sh
   docker compose --env-file .env -f docker-compose.prod.yml run --rm api \
     npx prisma migrate resolve --applied 20260714000000_baseline
   ```

   The remaining migrations (indexes and session version) stay pending and
   will be applied normally.

6. Start with `docker compose --env-file .env -f docker-compose.prod.yml up -d`.
7. Check container health, then validate Nginx with `nginx -t` before reloading it.

The API container runs `prisma migrate deploy` before starting. Never run `migrate dev`, `db push`, or seed/backfill scripts against production during a routine deployment.

The supplied Compose stack runs one API instance. Before scaling it horizontally, configure a shared Socket.IO adapter so session revocations and private-thread access changes reach sockets on every instance.

## Release checks

- `https://manager.example.com/login` returns 200 over HTTPS.
- Login sets an `HttpOnly`, `Secure`, same-origin cookie.
- `/api/auth/me`, `/uploads/...`, and Socket.IO work through the same hostname.
- PostgreSQL and application ports are not reachable publicly.
- Database and uploads backups can be restored before old images are removed.
