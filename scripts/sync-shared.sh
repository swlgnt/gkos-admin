#!/bin/sh
# Copies the shared business logic from the web repo (swlgnt/gkos, branch nextjs) into src/shared/.
# Usage: GKOS_WEB=../gkos sh scripts/sync-shared.sh
set -e
WEB="${GKOS_WEB:-../gkos}"
for f in types format billing waTemplates orderSearch tenantSync waTemplateMath depositLedger roomPayment waScheduleLive; do
  cp "$WEB/src/lib/$f.ts" "src/shared/$f.ts"
done
echo "src/shared/ disalin dari $WEB/src/lib. Jalankan: npx tsc --noEmit && npm test"
