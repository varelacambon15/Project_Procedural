#!/bin/bash
# tand.sh salida fichero… : cada test suelto, dos a la vez; deja el resumen en <salida>
out=$1; shift; : > $out; printf '%s\n' "$@" | xargs -P 2 -I{} sh -c 'r=$(timeout 280 npx vitest run tests/{}.test.ts --maxWorkers=1 --minWorkers=1 2>&1); c=$?; echo "$c {} $(echo "$r" | grep -E "^ +Tests ")" >> '$out'; [ $c -ne 0 ] && echo "$r" | grep -E "×|→|Error:" | head -8 >> '$out'; true'
echo FIN >> $out
