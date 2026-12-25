// Compila el juego en este equipo (Windows, Linux o Mac), sin GitHub Actions. Todo sale en release/, que git no sigue.
//   node tools/compila.mjs pc              ejecutable del sistema en el que se lanza (en Windows, el .exe portátil)
//   node tools/compila.mjs apk 3600        APK; el número es el versionCode y tiene que ser mayor que el anterior
// La versión sale de package.json. La APK necesita Java 17 o 21 y el SDK de Android 34 (ANDROID_HOME).
// Firma: usa ~/.android/debug.keystore. Con otra clave, Android no deja actualizar encima de la versión instalada:
// pon PG_KEYSTORE=<ruta del debug.keystore con el que se firmaron las anteriores>.
// Si Maven Central responde «429 Too Many Requests»: PG_MAVEN=https://maven-central.storage-download.googleapis.com/maven2/ (espejo de Google).
import { execSync } from "node:child_process";
import { copyFileSync, cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), ".."), SALIDA = join(RAIZ, "release");
const [que, codigo] = process.argv.slice(2), { version } = JSON.parse(readFileSync(join(RAIZ, "package.json"), "utf8"));
const corre = (orden, cwd = RAIZ, env = {}) => { console.log("> " + orden); execSync(orden, { cwd, stdio: "inherit", env: { ...process.env, ...env } }); };
const falla = (m) => { console.error(m); process.exit(1); };
if (que !== "pc" && que !== "apk") falla("Uso: node tools/compila.mjs pc | apk <versionCode>");
if (que === "apk") {
  if (!/^\d+$/.test(codigo ?? "")) falla("Falta el versionCode (la 0.35.0 usó 3500; la siguiente, 3600).");
  if (!process.env.ANDROID_HOME) falla("Falta ANDROID_HOME, la carpeta del SDK de Android.");
}
mkdirSync(SALIDA, { recursive: true });
corre("npm run build");

if (que === "pc") {
  corre("npm install --no-save --no-audit --no-fund electron@33.2.1 electron-builder@25.1.8");
  corre("npx electron-builder --config desktop/electron-builder.yml --publish never");
  console.log("Hecho: mira release/. Arráncalo y mira la pantalla antes de entregarlo.");
} else {
  // Proyecto aparte, para no meter Capacitor en las dependencias del juego
  const D = join(SALIDA, "apk"), gradle = join(D, "android/app/build.gradle"), manifiesto = join(D, "android/app/src/main/AndroidManifest.xml");
  mkdirSync(D, { recursive: true }); rmSync(join(D, "dist"), { recursive: true, force: true }); // (solo la copia de dist de la vez anterior)
  cpSync(join(RAIZ, "dist"), join(D, "dist"), { recursive: true }); copyFileSync(join(RAIZ, "capacitor.config.json"), join(D, "capacitor.config.json"));
  writeFileSync(join(D, "package.json"), JSON.stringify({ name: "pg-apk", version, private: true, dependencies: { "@capacitor/android": "6.2.0", "@capacitor/app": "6.0.2", "@capacitor/cli": "6.2.0", "@capacitor/core": "6.2.0" } }));
  corre("npm install --no-audit --no-fund", D);
  if (!existsSync(join(D, "android"))) {
    corre("npx cap add android", D);
    const m = readFileSync(manifiesto, "utf8");
    writeFileSync(manifiesto, m.replace("<activity", '<activity android:screenOrientation="sensorLandscape"').replace("AppTheme.NoActionBarLaunch", "AppTheme.NoActionBar"));
  }
  corre("npx cap sync android", D);
  const cambia = (f, de, a) => { if (existsSync(f)) writeFileSync(f, readFileSync(f, "utf8").replaceAll(de, a)); };
  cambia(join(D, "android/gradle/wrapper/gradle-wrapper.properties"), /gradle-[\d.]+-(all|bin)\.zip/g, "gradle-8.7-bin.zip"); // (el que trae Capacitor no arranca con Java 21)
  if (process.env.PG_MAVEN) for (const f of ["android/build.gradle", "android/capacitor-cordova-android-plugins/build.gradle", "node_modules/@capacitor/android/capacitor/build.gradle", "node_modules/@capacitor/app/android/build.gradle"])
    cambia(join(D, f), "mavenCentral()", `maven { url "${process.env.PG_MAVEN}" }`);
  let g = readFileSync(gradle, "utf8").replace(/versionCode \d+/, `versionCode ${codigo}`).replace(/versionName "[^"]*"/, `versionName "${version}"`).replace(/\n\/\/ clave[\s\S]*$/, "");
  if (process.env.PG_KEYSTORE) g += `\n// clave de siempre\nandroid { signingConfigs { debug { storeFile file(${JSON.stringify(resolve(process.env.PG_KEYSTORE).replaceAll("\\", "/"))}) } } }\n`;
  writeFileSync(gradle, g);
  corre(process.platform === "win32" ? "gradlew.bat assembleDebug --no-daemon -q" : "./gradlew assembleDebug --no-daemon -q", join(D, "android"));
  const apk = join(SALIDA, `ProvingGrounds-${version}-android.apk`);
  copyFileSync(join(D, "android/app/build/outputs/apk/debug/app-debug.apk"), apk); console.log("Hecho: " + apk);
}
