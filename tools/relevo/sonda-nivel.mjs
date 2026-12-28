// Carga un nivel a mano sin pintar y ejecuta dentro del juego la función de un fichero, para medir algo que el robot no comprueba.
// node tools/relevo/sonda-nivel.mjs http://localhost:5199/ e3-l9 mi-sonda.js   (el fichero contiene una expresión: () => { const g = window.__game, L = g.raid.lugar; …; return "texto"; })
// L.guion.haz([{ hacer: "marca", id }]) cumple una marca; g.step(1/60) avanza; repón g.php.value en cada paso o el personaje muere de pie.
import { readFileSync } from "node:fs";
const [URL_JUEGO, ID, FICHERO] = process.argv.slice(2);
import { createRequire } from "node:module"; const { chromium } = createRequire(import.meta.url)("playwright");
const b = await chromium.launch({ args: ["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"] }), p = await b.newPage();
await p.addInitScript(()=>{localStorage.setItem("pg-settings",JSON.stringify({quality:"low"}))});
await p.goto(URL_JUEGO,{waitUntil:"commit"}); await p.waitForFunction(()=>!!window.__game,null,{timeout:60000});
await p.evaluate((ID)=>{const g=window.__game;g.loading.complete=async function(){this.hold();this.close();return true};g.debug.manual=true;g.debug.noDraw=true;g.newGame();g.start.close();g.state="play";for(const e of [1,2,3])for(let n=1;n<=10;n++)g.camp.levels[`e${e}-l${n}`]={done:true,stars:1};Promise.resolve(g.startCampaign(ID,7)).then(()=>{window.__ok=1})}, ID);
await p.waitForFunction(()=>window.__ok&&window.__game.raid.active&&!window.__game.loading.active,null,{timeout:60000});
console.log(await p.evaluate(`(${readFileSync(FICHERO, "utf8").trim().replace(/;$/, "")})()`)); await b.close();
