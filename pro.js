/* Vyadh Pro: unlock state for paid digital products (per browser). */
window.VyadhPro = {
  key: p => 'vyadh_pro_' + p,
  has(p) { try { return !!localStorage.getItem(this.key(p)) } catch (e) { return false } },
  get(p) { try { return localStorage.getItem(this.key(p)) } catch (e) { return null } },
  set(p, v) { try { localStorage.setItem(this.key(p), v); return true } catch (e) { return false } }
};
