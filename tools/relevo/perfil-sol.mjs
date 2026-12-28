// node tools/relevo/perfil-sol.mjs <url> [semilla] [calidad]
// Tanda de una escena por modo. Los enemigos añadidos solo viven en la página de prueba.
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const [url, seedArg = "97", quality = "low"] = process.argv.slice(2);
if (!url) throw new Error("Falta la URL local del juego");
const seed = Number(seedArg);
const cases = ['hall', 'raid', 'asalto', 'e1-l1', 'e1-l5', 'e2-l1'];
(async () => {
  const b = await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE || undefined, args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--mute-audio']});
  try {
    const p = await b.newPage({viewport:{width:320,height:180}});
    p.on('pageerror', e => console.error('ERROR', e.message));
    await p.addInitScript(quality => {localStorage.setItem('pg-lang','es');localStorage.setItem('pp.settings', JSON.stringify({quality, mapV: 2}))}, quality);
    await p.goto(url,{waitUntil:'commit'});
    await p.waitForFunction(()=>!!window.__game,null,{polling:250,timeout:300000});
    console.log('JUEGO LISTO');
    await p.evaluate(() => {
      const g = window.__game;
      g.loading.complete = async function () { this.hold(); this.close(); return true; };
      g.debug.manual = true; g.debug.noDraw = true; g.newGame(); g.start.close(); g.state = 'play';
      for(const stage of [1,2]) for(let n=1;n<=10;n++) g.camp.levels[`e${stage}-l${n}`] = {done:true,stars:1};
    });
    for (const id of cases) {
      try {
        await p.evaluate(([id,seed]) => {
          const g = window.__game; g.state='play'; window.started=null;
          const enter=id==='hall'?g.returnHub():id==='raid'?g.startEdificio(seed,{dificultad:0,mision:'limpiar'}):id==='asalto'?g.startAsalto(seed,{dificultad:0,largo:'medio'}):g.startCampaign(id,seed);
          Promise.resolve(enter).then(()=>{window.started=true}).catch(e=>{window.started=String(e)});
        },[id,seed]);
        await p.waitForFunction(()=>window.started!==null&&!window.__game.loading.active,null,{polling:250,timeout:120000});
        const data=await p.evaluate(({id})=>{
          const g=window.__game, r=g.renderer, gl=r.getContext();
          const world=()=>new Set([...g.mobs.list,...g.waves.list,...g.dummies,...[...(g.raid.lugar?.vivos?.values()??[])].flat()].filter(d=>d.alive));
          if(typeof window.started==='string')return {id,error:window.started};
          for(let i=0;i<20;i++){g.php.value=g.php.max;g.step(1/60);}
          const rows = [], naturales = world().size;
          // Limitar la población solo en esta página, sin activar bajas ni recompensas.
          for (const d of [...world()].slice(10)) { d.respawn=false; d.alive=false; d.group.visible=false; }
          for (let i = naturales; i < 10; i++) {
            const offset = new g.THREE.Vector3((i % 5 - 2) * 1.5, 0, -6 - Math.floor(i / 5) * 2);
            g.mobs.spawnAt("drone", g.player.pos.clone().add(offset));
          }
          for (let i=0;i<12;i++){
            g.php.value=g.php.max;g.debug.noDraw = false;
            const t=performance.now();g.step(1/60);gl.finish();
            rows.push({ms:performance.now()-t,calls:r.info.render.calls,tris:r.info.render.triangles,enemies:world().size});
          }
          g.debug.noDraw=true;
          return {id, naturales, x:g.player.pos.toArray(),rows};
        },{id});
        console.log(JSON.stringify(data));
      } catch(e) { console.log(JSON.stringify({id,error:e.message.slice(0,200)})); }
    }
  } finally { await b.close(); }
})().catch(e=>{console.error(e.message); process.exitCode=1;});
