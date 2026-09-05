/* =====================================================================
   CONFIGURACIÓN DE FIREBASE
   =====================================================================
   Usamos SOLO Realtime Database (NO Cloud Storage), porque Realtime
   Database es gratis para siempre en el plan Spark, SIN dar tarjeta.
   El PDF se guarda como texto (base64) directo en la base de datos.

   PASOS EN LA CONSOLA (una sola vez, ya con tu proyecto "letras-57b96"):
   1. https://console.firebase.google.com/ > proyecto "letras-57b96"
   2. Menú lateral > "Realtime Database" > "Crear base de datos".
      - Región: la que te sugiera está bien.
      - Elige "Comenzar en modo de prueba".
   3. Justo ARRIBA de la tabla de datos (donde dice "null" si está
      vacía) aparece tu URL real, algo como:
        https://letras-57b96-default-rtdb.firebaseio.com
      (o puede terminar en .firebasedatabase.app según tu región).

      OJO: esa NO es la URL que ves en la barra de direcciones del
      navegador cuando estás en la consola de Firebase (esa es la URL
      de la consola, no de la base de datos — son cosas distintas).

      Cópiala TAL CUAL, sin nada después del dominio (sin /data, sin
      barra "/" extra al final, sin espacios) y pégala abajo en
      "databaseURL".
   4. En la pestaña "Reglas" pega esto para poder probar libremente
      (caduca a los 30 días, hay que renovarlo o poner reglas
      definitivas antes de que expire):

      {
        "rules": {
          ".read": true,
          ".write": true
        }
      }
   ===================================================================== */

const firebaseConfig = {
  apiKey: "AIzaSyB7dNDLoOJSKQV-X5ufkVo2_jgcYnmqSBU",
  authDomain: "letras-57b96.firebaseapp.com",
  databaseURL: "https://letras-57b96-default-rtdb.firebaseio.com",
  projectId: "letras-57b96",
  storageBucket: "letras-57b96.firebasestorage.app",
  messagingSenderId: "749820218761",
  appId: "1:749820218761:web:14a32aaf4cca1b936ea558",
  measurementId: "G-DW7FSPV491"
};

let rtdb = null;
let firebaseInitError = null;

// Validamos ANTES de intentar inicializar, para dar un mensaje claro
// en vez de que la consola tire un error críptico.
const urlLooksValid =
  typeof firebaseConfig.databaseURL === "string" &&
  /^https:\/\/[a-z0-9-]+(-default-rtdb)?\.(firebaseio\.com|[a-z0-9-]+\.firebasedatabase\.app)\/?$/i.test(
    firebaseConfig.databaseURL.trim()
  );

if (!urlLooksValid) {
  firebaseInitError =
    "El 'databaseURL' en js/firebase-config.js no es válido todavía. " +
    "Debe verse así: https://letras-57b96-default-rtdb.firebaseio.com " +
    "(sin texto extra al final, sin /data, sin espacios). Ve a la consola " +
    "de Firebase > Realtime Database y cópiala de arriba de la tabla de datos.";
  console.error(firebaseInitError);
} else {
  try {
    firebase.initializeApp(firebaseConfig);
    rtdb = firebase.database();

    // Analytics es opcional; lo protegemos por si el navegador lo bloquea.
    try {
      if (firebase.analytics) firebase.analytics();
    } catch (e) {
      console.warn("Analytics no se pudo inicializar:", e);
    }
  } catch (err) {
    firebaseInitError =
      "No se pudo conectar con Firebase: " + err.message +
      "\n\nRevisa 'databaseURL' en js/firebase-config.js.";
    console.error(firebaseInitError);
  }
}

// Si algo falló, mostramos un aviso visible en pantalla en vez de
// dejar que la página se rompa en silencio.
if (firebaseInitError) {
  window.addEventListener("DOMContentLoaded", () => {
    const banner = document.createElement("div");
    banner.style.cssText =
      "position:fixed;top:0;left:0;right:0;z-index:9999;background:#b23b3b;" +
      "color:white;padding:14px 20px;font-family:sans-serif;font-size:14px;" +
      "white-space:pre-wrap;text-align:center;";
    banner.textContent = "⚠ " + firebaseInitError;
    document.body.prepend(banner);
  });
}