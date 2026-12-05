# SPRINT S107 - Hardening Residual del Consejo (CSP, Throttle Reset, Trust Proxy, npm audit y noindex Testing)
**Objetivo**: Aplicar las mejoras residuales recomendadas por el Consejo Federado (R-01, R-02, R-03, R-07, R-09, R-10, R-12) y desplegar en testing y producción.
**Fecha**: 2026-12-04

- [x] **TASK-107-01** [SECURITY] Configurar trust proxy, CSP API, Permissions-Policy y límite JSON 10MB en main.ts
- [x] **TASK-107-02** [SECURITY] Aplicar throttle estricto (5 req/min) en recover-password/reset-password en RateLimitGuard con test unitario Sad Path
- [x] **TASK-107-03** [AUDIT] Ejecutar npm audit en backend y frontend para inventario de dependencias
- [x] **TASK-107-04** [DEPLOY] Configurar X-Robots-Tag noindex en Nginx testing, respaldar SQLite, desplegar y verificar en vivo
