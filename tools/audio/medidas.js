// Medidas: ponderación K (BS.1770), momentáneo 400 ms, RMS 100 ms máx, pico, bandas de octava por FFT
window.M = {
  bi(x,b,a){let x1=0,x2=0,y1=0,y2=0;const o=new Float32Array(x.length);for(let i=0;i<x.length;i++){const v=x[i],y=b[0]*v+b[1]*x1+b[2]*x2-a[0]*y1-a[1]*y2;x2=x1;x1=v;y2=y1;y1=y;o[i]=y;}return o;},
  K(x){return M.bi(M.bi(x,[1.53512485958697,-2.69169618940638,1.19839281085285],[-1.69065929318241,0.73248077421585]),[1,-2,1],[-1.99004745483398,0.99007225036621]);},
  win(chs,s,hop,sr=48000){const n=Math.round(s*sr),h=Math.round(hop*sr),L=chs[0].length,out=[];const cum=new Float64Array(L+1);for(let i=0;i<L;i++){let e=0;for(const c of chs)e+=c[i]*c[i];cum[i+1]=cum[i]+e;}for(let i=0;i===0||i+n<=L;i+=h)out.push((cum[Math.min(L,i+n)]-cum[i])/n);return out;},
  db:(p)=>10*Math.log10(Math.max(p,1e-12)),
  fft(re,im){const n=re.length;for(let i=1,j=0;i<n;i++){let b=n>>1;for(;j&b;b>>=1)j^=b;j^=b;if(i<j){[re[i],re[j]]=[re[j],re[i]];[im[i],im[j]]=[im[j],im[i]];}}for(let l=2;l<=n;l<<=1){const w=-2*Math.PI/l,wr=Math.cos(w),wi=Math.sin(w);for(let i=0;i<n;i+=l){let cr=1,ci=0;for(let k=0;k<l/2;k++){const a=i+k,b=a+l/2,tr=re[b]*cr-im[b]*ci,ti=re[b]*ci+im[b]*cr;re[b]=re[a]-tr;im[b]=im[a]-ti;re[a]+=tr;im[a]+=ti;const t=cr*wr-ci*wi;ci=cr*wi+ci*wr;cr=t;}}}},
  B:[63,125,250,500,1000,2000,4000,8000],
  // potencia media por banda (dBFS) sobre [i0,i1)
  bands(chs,i0,i1){const N=8192,acc=M.B.map(()=>0);let c=0;for(let i=i0;i===i0||i+N<=i1;i+=N/2){for(const ch of chs){const re=new Float64Array(N),im=new Float64Array(N);const m=Math.min(N,i1-i,ch.length-i);let wsum=0;for(let k=0;k<N;k++){if(k>=m)break;const e=Math.min(1,k/(m*.02+1),(m-k)/(m*.05+1)),w=m<N?e:0.5-0.5*Math.cos(2*Math.PI*k/N);wsum+=w*w;re[k]=ch[i+k]*w;}M.fft(re,im);for(let k=1;k<N/2;k++){const f=k*48000/N,b=Math.round(Math.log2(f/62.5));if(b>=0&&b<8)acc[b]+=2*(re[k]*re[k]+im[k]*im[k])/(N*wsum);}}c++;}return acc.map(p=>+M.db(p/c).toFixed(1));},
  // trozo mas fuerte (100 ms) para las bandas de transitorios
  bandsLoud(chs){const w=M.win(chs,0.1,0.02);let k=0;w.forEach((v,i)=>{if(v>w[k])k=i;});const i0=Math.round(k*0.02*48000);return M.bands(chs,i0,i0+4800);},
  stats(buf,from=0){const chs=[];for(let c=0;c<buf.numberOfChannels;c++)chs.push(buf.getChannelData(c).subarray(Math.round(from*48000)));if(chs.length===1)chs.push(chs[0]);const k=chs.map(M.K);let pk=0,cl=0;for(const c of chs)for(const v of c){const a=Math.abs(v);if(a>pk)pk=a;if(a>1)cl++;}
    const m400=M.win(k,0.4,0.1),mean=m400.reduce((a,b)=>a+b,0)/m400.length,r=M.win(chs,0.1,0.02);
    return {lufs:+(-0.691+M.db(mean)).toFixed(1),mmax:+(-0.691+M.db(Math.max(...m400))).toFixed(1),rms100:+M.db(Math.max(...r)/2).toFixed(1),pico:+(20*Math.log10(Math.max(pk,1e-9))).toFixed(1),clip:cl,bandas:M.bands(chs,0,chs[0].length),fuerte:M.bandsLoud(chs)};},
};
