// Take one local identity snapshot before the 8.5 scripts initialize.
// No account, multiplayer, authentication, or network data is copied.
(() => {
  'use strict';
  const key = 'glass.ios850.recovery', dna = 'haven.dna.v1', growth = 'haven.growth.v1';
  try {
    const store = localStorage;
    const current = store.getItem(dna);
    if (!store.getItem(key)) {
      const snap = {at: Date.now()};
      if (current && Number.isFinite(JSON.parse(current)?.seed)) {
        snap.dna = current;
        const g = store.getItem(growth);
        if (g && JSON.parse(g)) snap.growth = g;
      }
      store.setItem(key, JSON.stringify(snap));
    }
    const saved = JSON.parse(store.getItem(key));
    if (!saved?.dna) return;
    if (Date.now() - saved.at > 14 * 86400000) {
      store.setItem(key, JSON.stringify({expired:true}));
      return;
    }
    if (current) return;
    const who = JSON.parse(saved.dna);
    if (!Number.isFinite(who?.seed)) return;
    document.addEventListener('DOMContentLoaded', () => {
      if (store.getItem(dna) || window.HavenDNA?.has()) return;
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'link'; b.id = 'recover850';
      b.textContent = 'Restore ' + (who.name || 'my Eye') + ' from before 8.5';
      document.getElementById('wakeBtn')?.before(b);
      b.onclick = () => {
        if (store.getItem(dna) || window.HavenDNA?.has() || !window.EyesPassport) return;
        if (!confirm('Restore the saved Eye on this device and return to Classic?')) return;
        const data = {[dna]: saved.dna};
        if (saved.growth && !store.getItem(growth)) data[growth] = saved.growth;
        const result = EyesPassport.apply({ok:true,kind:'keepsake',data,merge:true,sum:{}});
        if (!result.ok) { b.textContent = result.reason || 'Restore failed. Try Eye Passport.'; return; }
        window.EyesGlassBoot?.classic('chosen');
        location.reload();
      };
    });
  } catch (e) { console.warn('Local recovery snapshot unavailable'); }
})();
