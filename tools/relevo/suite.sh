#!/bin/bash
# bash tools/relevo/suite.sh <carpeta NUEVA de registros> [ficheros…]: suite entera, un proceso por fichero y tres a la vez.
# Al acabar, _fin dice LISTO; los rojos salen con: grep -v "^0 " <carpeta>/_fin
D=$1; shift; mkdir -p "$D"; [ $# -gt 0 ] || set -- $(ls tests/*.test.ts | grep -v "tests/effects.test.ts")
printf '%s\n' "$@" | xargs -P 3 -I{} sh -c 'n=$(basename {} .test.ts); npx vitest run {} --maxWorkers=1 --minWorkers=1 > '$D'/$n.log 2>&1; echo "$? $n" >> '$D'/_fin'
echo LISTO >> $D/_fin
