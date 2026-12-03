#!/usr/bin/env bash
set -e

# ==============================================================================
# Script de Despliegue Idempotente para TESTING.JHOANES.COM
# AISLAMIENTO TOTAL: Este script solo opera en /var/www/pj-air-testing y
# los procesos PM2 pj-air-backend-testing y pj-air-frontend-testing.
# ==============================================================================

TESTING_DIR="/var/www/pj-air-testing"
PROD_DIR="/var/www/pj-air"

echo "=== 1. Verificando aislamiento de entorno y secretos ==="
if [ -z "${JWT_SECRET:-}" ]; then
    echo "ERROR CRÍTICO: JWT_SECRET no está definido en el entorno. Abortando despliegue."
    exit 1
fi
export JWT_SECRET

mkdir -p "$TESTING_DIR"
cd "$TESTING_DIR"

if [ "$(pwd)" = "$PROD_DIR" ]; then
    echo "ERROR CRÍTICO: Se ha intentado ejecutar en el directorio de producción. Abortando."
    exit 1
fi

echo "=== 2. Sincronizando código desde GitHub (rama conext) ==="
if [ ! -d ".git" ]; then
    git clone -b conext https://github.com/jhpanes/pj-air.git .
else
    git fetch origin
    git checkout conext
    git pull origin conext
fi

echo "=== 3. Aprovisionando base de datos de testing (SQLite Backup Atómico) ==="
if [ -f "database-testing.sqlite" ]; then
    cp "database-testing.sqlite" "database-testing.sqlite.bak_$(date +%Y%m%d_%H%M%S)"
fi
if [ -f "/var/www/pj-air/database.sqlite" ]; then
    rm -f database-testing.sqlite database-testing.sqlite-wal database-testing.sqlite-shm
    sqlite3 /var/www/pj-air/database.sqlite ".backup 'database-testing.sqlite'"
    echo "Copia atómica de base de datos creada en database-testing.sqlite"
fi

# Inyección mandatoria de variables Google Suite y Runtime
export GOOGLE_MAPS_KEY="AIzaSyCMfaV6rGZZvsXEqJKWcHCANCUuEwWBc-k"
export NEXT_PUBLIC_GOOGLE_MAPS_KEY="AIzaSyCMfaV6rGZZvsXEqJKWcHCANCUuEwWBc-k"
export NODE_PATH="$TESTING_DIR/backend/node_modules:$TESTING_DIR/node_modules"

echo "=== 4. Compilando Backend Testing (Build Limpio) ==="
cd "$TESTING_DIR/backend"
npm install --production=false
rm -rf dist
GOOGLE_MAPS_KEY="$GOOGLE_MAPS_KEY" npm run build

echo "=== 5. Compilando Frontend Testing (Build Limpio) ==="
cd "$TESTING_DIR/frontend"
npm install --production=false
rm -rf .next
NODE_OPTIONS="--max-old-space-size=2048" NEXT_PUBLIC_API_URL="https://testing.jhoanes.com/api" NEXT_PUBLIC_GOOGLE_MAPS_KEY="$NEXT_PUBLIC_GOOGLE_MAPS_KEY" GOOGLE_MAPS_KEY="$GOOGLE_MAPS_KEY" npm run build

echo "=== 6. Levantando procesos PM2 en puertos 3200 y 3201 ==="
cd "$TESTING_DIR"
pm2 delete pj-air-backend-testing || true
pm2 delete pj-air-frontend-testing || true

NODE_ENV=production NODE_PATH="$NODE_PATH" JWT_SECRET="$JWT_SECRET" GOOGLE_MAPS_KEY="$GOOGLE_MAPS_KEY" NEXT_PUBLIC_GOOGLE_MAPS_KEY="$NEXT_PUBLIC_GOOGLE_MAPS_KEY" BACKEND_PORT=3201 PORT=3201 DATABASE_PATH="$TESTING_DIR/database-testing.sqlite" UPLOAD_PATH="$TESTING_DIR/uploads" FRONTEND_URL=https://testing.jhoanes.com pm2 start dist/src/main.js --name pj-air-backend-testing --cwd "$TESTING_DIR/backend"
NODE_ENV=production GOOGLE_MAPS_KEY="$GOOGLE_MAPS_KEY" NEXT_PUBLIC_GOOGLE_MAPS_KEY="$NEXT_PUBLIC_GOOGLE_MAPS_KEY" PORT=3200 NEXT_PUBLIC_API_URL=https://testing.jhoanes.com/api pm2 start "$TESTING_DIR/node_modules/next/dist/bin/next" --name pj-air-frontend-testing --cwd "$TESTING_DIR/frontend" -- start -p 3200
pm2 save

echo "=== 7. Certificando cabeceras de seguridad HTTP (Testing y Producción) ==="
verify_security_headers() {
    local target_url="$1"
    local require_hsts="${2:-true}"
    local headers
    headers=$(curl -sS -D - -o /dev/null --max-time 10 "$target_url" | tr -d '\r')

    local required_headers=(
        "x-content-type-options: nosniff"
        "x-frame-options: sameorigin"
        "x-dns-prefetch-control: off"
        "x-download-options: noopen"
        "x-permitted-cross-domain-policies: none"
        "referrer-policy: no-referrer"
        "cross-origin-opener-policy: same-origin"
        "cross-origin-resource-policy: cross-origin"
        "origin-agent-cluster: ?1"
        "x-xss-protection: 0"
    )
    if [ "$require_hsts" = "true" ]; then
        required_headers+=("strict-transport-security: max-age=15552000; includesubdomains")
    fi

    local lower_headers
    lower_headers=$(echo "$headers" | tr '[:upper:]' '[:lower:]')

    if echo "$lower_headers" | grep -q "^x-powered-by:"; then
        echo "ERROR CRÍTICO: $target_url expone cabecera insegura x-powered-by"
        return 1
    fi

    for expected in "${required_headers[@]}"; do
        if ! echo "$lower_headers" | grep -Fq "$expected"; then
            echo "ERROR CRÍTICO: $target_url no incluye cabecera requerida: $expected"
            return 1
        fi
    done

    echo "OK: Cabeceras de seguridad certificadas en $target_url"
}

READY=0
for i in $(seq 1 15); do
    if curl -s -o /dev/null --max-time 2 http://127.0.0.1:3201/; then
        READY=1
        break
    fi
    sleep 1
done

if [ "$READY" -ne 1 ]; then
    echo "ERROR CRÍTICO: Backend testing en 127.0.0.1:3201 no respondió tras 15s."
    exit 1
fi

verify_security_headers "http://127.0.0.1:3201/" "true"

if curl -s -o /dev/null --max-time 5 https://testing.jhoanes.com/api/; then
    verify_security_headers "https://testing.jhoanes.com/api/" "true"
else
    echo "AVISO: https://testing.jhoanes.com/api/ no accesible desde este host; certificación local completada."
fi

if curl -s -o /dev/null --max-time 5 https://app.jhoanes.com/api/; then
    verify_security_headers "https://app.jhoanes.com/api/" "true"
else
    echo "AVISO: https://app.jhoanes.com/api/ no accesible desde este host."
fi

echo "=========================================================="
echo "  TESTING.JHOANES.COM DESPLEGADO Y EN LÍNEA EXITOSAMENTE  "
echo "=========================================================="
