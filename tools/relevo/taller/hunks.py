# hunks.py fichero regex : pone en el índice solo los trozos del fichero que casan
import subprocess,sys,re
f,rx=sys.argv[1:3]; d=subprocess.run(['git','diff','-U0',f],capture_output=True,text=True).stdout; i=d.index('@@'); h=re.split(r'(?m)^(?=@@ )',d[i:]); p=d[:i]+''.join(x for x in h if x and re.search(rx,x,re.S)); k=sum(1 for x in h if x and re.search(rx,x,re.S)); print(f,k,'de',len([x for x in h if x]))
if k: subprocess.run(['git','apply','--cached','--unidiff-zero','-'],input=p,text=True,check=True)
