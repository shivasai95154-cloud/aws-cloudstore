# CloudStore – AWS 3-tier product management application

A runnable learning project for:
- React + Vite frontend served by Nginx on the `frontend` EC2 instance
- Node.js + Express API managed by PM2 on the `backend` EC2 instance
- MySQL primary for writes, MySQL read replica for reads
- ElastiCache Redis for read caching with TTL

## Architecture and request flow

Browser -> Nginx (frontend EC2:80) -> Express API (backend EC2:3000)

GET requests: Express -> Redis cache -> on miss, MySQL read replica -> Redis (TTL)
POST/PUT/DELETE: Express -> MySQL primary -> invalidate product/list/dashboard Redis keys

The API falls back to the primary if `DB_READ_HOST` is not configured. Redis is optional at runtime:
if Redis is unavailable, requests continue against MySQL and report `cache: "bypass"`.

> Important: A MySQL read replica is eventually consistent. A just-written item may take a short
> time to appear on a replica. This project sends writes to the primary and reads to the replica
> as requested. For read-after-write correctness, use a primary-read option for the immediate
> follow-up request or implement replication-lag-aware routing.

## 1. AWS prerequisites

You should already have:
- EC2 instance named `frontend` (Amazon Linux 2023)
- EC2 instance named `backend` (Amazon Linux 2023)
- RDS/Aurora MySQL primary and a MySQL read replica, or MySQL servers configured with replication
- ElastiCache Redis replication group / cluster

Record these values:
- `FRONTEND_PUBLIC_IP` (or DNS name)
- `BACKEND_PRIVATE_IP`
- `DB_PRIMARY_ENDPOINT`
- `DB_REPLICA_ENDPOINT`
- `REDIS_PRIMARY_ENDPOINT` (for a replication group, use its primary endpoint)
- MySQL database username/password

Keep database and Redis endpoints private. Do not put credentials in frontend code or Git.

## 2. Security groups

Use security-group-to-security-group references wherever possible.

| Resource / SG | Inbound | Source |
|---|---|---|
| Frontend EC2 SG | TCP 22 | Your current public IP `/32` only |
| Frontend EC2 SG | TCP 80 | Your public IP or intended audience |
| Backend EC2 SG | TCP 22 | Your current public IP `/32` only (or use SSM and omit SSH) |
| Backend EC2 SG | TCP 3000 | Frontend EC2 SG |
| RDS primary SG | TCP 3306 | Backend EC2 SG |
| RDS replica SG | TCP 3306 | Backend EC2 SG |
| ElastiCache SG | TCP 6379 | Backend EC2 SG |

Do not open ports 3000, 3306 or 6379 to `0.0.0.0/0`.
For a self-managed MySQL replica, also allow the required replication traffic between the database hosts
according to your replication topology. RDS-managed replication is handled by the service.

Outbound: allow backend EC2 to reach the database and Redis endpoints; allow frontend EC2 to reach
the backend API. For package installation, the instances need outbound internet access (NAT or public
subnet + suitable route). Prefer private subnets for backend/database/cache.

### Network checks from backend EC2

```bash
nc -vz DB_PRIMARY_ENDPOINT 3306
nc -vz DB_REPLICA_ENDPOINT 3306
nc -vz REDIS_PRIMARY_ENDPOINT 6379
```

Install `nc` if needed:
```bash
sudo dnf install -y nmap-ncat
```

## 3. MySQL schema and sample data

Connect to the PRIMARY database endpoint, then run:

```bash
mysql -h DB_PRIMARY_ENDPOINT -u DB_USER -p < database/schema.sql
```

The SQL creates database `cloudstore`, a `products` table and sample products.
Writes made on the primary should replicate to the read replica automatically if replication is healthy.
Do not run schema changes independently on the replica.

## 4. Backend deployment (backend EC2)

SSH/SSM into backend EC2. Upload/copy the `backend/` directory to `/opt/cloudstore/backend`.

```bash
sudo dnf update -y
sudo dnf install -y git nodejs npm
node --version
npm --version
sudo npm install -g pm2

cd /opt/cloudstore/backend
npm install
cp .env.example .env
nano .env
```

Set the values in `.env`:
- `PORT=3000`
- `CORS_ORIGIN=http://FRONTEND_PUBLIC_IP`
- `DB_PRIMARY_HOST=...`
- `DB_READ_HOST=...`
- `DB_PORT=3306`
- `DB_NAME=cloudstore`
- `DB_USER=...`
- `DB_PASSWORD=...`
- `REDIS_HOST=...`
- `REDIS_PORT=6379`
- `REDIS_TLS=false` for a non-TLS cache endpoint; set `true` if in-transit encryption is enabled.
- `REDIS_PASSWORD` only if your Redis configuration requires AUTH.
- `CACHE_TTL_PRODUCTS=60`, `CACHE_TTL_PRODUCT=120`, `CACHE_TTL_STATS=30`

Protect the environment file:
```bash
chmod 600 .env
```

Start the API:
```bash
pm2 start ecosystem.config.cjs
pm2 save
pm2 startup
```
Run the exact command printed by `pm2 startup` with sudo, then:
```bash
pm2 save
pm2 status
pm2 logs cloudstore-api
```

Health check from backend EC2:
```bash
curl http://127.0.0.1:3000/api/health
```

## 5. Frontend deployment (frontend EC2)

The build is created on the frontend EC2 (or build elsewhere and copy `frontend/dist`).

```bash
sudo dnf update -y
sudo dnf install -y nginx nodejs npm
sudo systemctl enable --now nginx

# Copy the frontend/ directory to /opt/cloudstore/frontend
cd /opt/cloudstore/frontend
npm install
```

Create `.env.production`:
```bash
echo 'VITE_API_BASE_URL=http://BACKEND_PRIVATE_IP:3000' > .env.production
```

For browser access, the browser cannot route to a backend private IP unless the client is on the VPC/VPN.
Recommended production pattern: proxy `/api/` through Nginx on the frontend server to the backend's private IP.
Then set `VITE_API_BASE_URL=` (empty) so browser requests use the same origin.

Build and publish:
```bash
npm run build
sudo mkdir -p /usr/share/nginx/html/cloudstore
sudo cp -r dist/* /usr/share/nginx/html/cloudstore/
```

Install the supplied Nginx config:
```bash
sudo cp deploy/nginx-cloudstore.conf /etc/nginx/conf.d/cloudstore.conf
```
Edit the `proxy_pass` value in that config to your backend private IP:
`http://BACKEND_PRIVATE_IP:3000/`
Then:
```bash
sudo nginx -t
sudo systemctl reload nginx
```

Open:
`http://FRONTEND_PUBLIC_IP/`

## 6. API endpoints

| Method | Endpoint | Purpose | Data source |
|---|---|---|---|
| GET | `/api/health` | Health + dependency status | API |
| GET | `/api/products` | List/search products | Redis -> replica |
| GET | `/api/products/:id` | Product detail | Redis -> replica |
| GET | `/api/stats` | Dashboard totals | Redis -> replica |
| POST | `/api/products` | Create product | Primary |
| PUT | `/api/products/:id` | Update product | Primary |
| DELETE | `/api/products/:id` | Delete product | Primary |

Examples:
```bash
curl http://BACKEND_PRIVATE_IP:3000/api/products
curl -X POST http://BACKEND_PRIVATE_IP:3000/api/products \
  -H 'Content-Type: application/json' \
  -d '{"name":"USB-C Dock","category":"Accessories","description":"Multi-port dock","price":79.99,"stock":12,"image_url":"https://images.unsplash.com/photo-1625842268584-8f3296236760?w=800"}'
```

## 7. Cache behavior

- `products:list:<search>`: 60 seconds by default
- `products:item:<id>`: 120 seconds by default
- `dashboard:stats`: 30 seconds by default

The API returns `X-Cache: HIT`, `MISS`, or `BYPASS` on cacheable GET routes.
Create/update/delete clears all product-list keys, the affected product key and dashboard stats.
For a small demo this uses Redis `KEYS cloudstore:products:list:*`. For large production systems,
replace `KEYS` with a versioned cache namespace or cursor-based `SCAN`.

## 8. Validate the replica and cache

1. Open browser dev tools -> Network.
2. Load the products page twice. First request should normally show `X-Cache: MISS`, second `HIT`.
3. Wait 60 seconds or clear Redis keys; next list request should be `MISS`.
4. Create a product. It is inserted on the primary.
5. Confirm replication in your database service/replication monitoring.
6. Fetch the product. It may take a moment to appear on the replica because replication is asynchronous.
7. Update/delete a product and verify the cache is invalidated.

You can inspect Redis from an approved admin host using `redis-cli`; do not expose Redis publicly.

## 9. Production hardening checklist

- Put backend, database and Redis in private subnets.
- Use HTTPS with ACM + Application Load Balancer, or a trusted TLS termination layer.
- Enable TLS in transit for Redis and database connections where supported.
- Store secrets in AWS Secrets Manager or Systems Manager Parameter Store, not `.env` in Git.
- Use least-privilege IAM roles and SSM Session Manager instead of public SSH.
- Add authentication/authorization and input validation before exposing write endpoints publicly.
- Add rate limiting, structured logs, backups, monitoring and alarms.
- Consider pagination for large product tables.
- Do not use this demo's unauthenticated CRUD API as a public production service.
