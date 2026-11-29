/* «La plancia e' dipinta», per tutti e due gli ingressi.
 *
 * Il guscio scioglie il velo quando il runtime dice `dipinge: true` e questa
 * bandiera e' alzata (`_cdModuliPronti` in `legacy/dashboard-runtime-*.js`).
 * La alzano la plancia intera (`section-runtime.js`) e quella del pannello a
 * muro (`muro-runtime.js`): stessa regola, stesso posto, cosi' non possono
 * dire due cose diverse. */
const root = globalThis;

/* «La plancia e' dipinta»: la bandiera che il guscio aspetta prima di
 * sciogliere il velo. Due fotogrammi dopo l'installazione — il primo per le
 * rAF che i moduli hanno appena messo in coda, il secondo per il disegno che
 * ne esce. Senza requestAnimationFrame (o in un test) si alza subito. */
export const DIPINTA_KEY = "__DASHBOARDMODERN_PLANCIA_DIPINTA__";

export function dichiaraDipinta() {
  /* La plancia a muro, quando il tablet sa gia' di esserlo, tiene il velo
   * finche' il pannello non ha deciso: senza, sotto il velo che si toglie si
   * vedeva la plancia classica e poi il pannello. Ha la sua scadenza. */
  const attesa = root.__DM_MURO_DECIDE__;
  if (attesa && typeof attesa.then === "function") {
    attesa.then(
      () => dichiaraDipinta(),
      () => dichiaraDipinta(),
    );
    return;
  }
  const alza = () => {
    root[DIPINTA_KEY] = true;
    try {
      root.dispatchEvent?.(new CustomEvent("dashboardmodern:plancia-dipinta", { detail: {} }));
    } catch (_errore) {}
  };
  const frame = root.requestAnimationFrame;
  if (typeof frame !== "function") {
    alza();
    return;
  }
  frame(() => frame(alza));
}
