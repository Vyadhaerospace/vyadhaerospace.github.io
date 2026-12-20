/* Vyadh Discussion: technical-only live chat. Supabase for sign-in, data and live updates; Razorpay code for a paid membership stays in place but is off while C.free is true. */
(function () {
  'use strict';
  const C = window.VY_DISC || {};
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  if (!C.url || !window.supabase) { $('dstate').textContent = 'The discussion is not open yet.'; return; }
  const sb = window.supabase.createClient(C.url, C.key);
  const ERR = {
    VY_LINK: 'Links and web addresses are not allowed. Describe the source instead (author, title, year).',
    VY_CONTACT: 'Phone numbers, e-mail addresses and social media handles are not allowed. Keep the talk here and technical.',
    VY_WORDS: 'That message has words that are not allowed here. Please keep it respectful and technical.',
    VY_SLOW: 'You are posting too fast. Wait a few seconds and try again.',
    VY_ACCESS: C.free ? 'Your account cannot post right now. Write to info@vyadhaerospace.online if you think this is a mistake.' : 'Your free week has ended. Join for Rs 9 a week to post again.'
  };
  // same rules as the database (public.vy_check), so most problems show before sending
  function check(t) {
    const s = t.toLowerCase();
    if (/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/.test(s) || /(^|\s)@[a-z0-9_.]{3,}/.test(s)) return 'VY_CONTACT';
    if (/(https?:\/\/|www\.|wa\.me|t\.me\/|bit\.ly)/.test(s) || /[a-z0-9-]+\.(com|in|net|org|io|me|co|xyz|app|link|ly|site|online|info|biz|gg)(\/|\b)/.test(s)) return 'VY_LINK';
    const d = s.replace(/[\s()+_-]/g, '');
    if (/(^|[^0-9.])(91|0)?[6-9][0-9]{9}([^0-9.]|$)/.test(d)) return 'VY_CONTACT';
    if (/\b(whats ?app|watsapp|wp no|insta(gram)?|telegram|snap ?chat|snap id|facebook|fb id|discord|my number|mobile number|phone number|call me|dm me|inbox me|ping me on|contact me on)\b/.test(s)) return 'VY_CONTACT';
    return null;
  }
  let me = null, prof = null, room = 'aero', rooms = [], chan = null, oldest = null, replyTo = null;
  const list = $('dlist');

  function fmtTime(t) {
    const d = new Date(t), now = new Date();
    const hm = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    return d.toDateString() === now.toDateString() ? hm : d.toLocaleDateString([], { day: 'numeric', month: 'short' }) + ', ' + hm;
  }
  function msgHtml(m) {
    const mine = me && m.user_id === me.id;
    const canDel = mine && Date.now() - new Date(m.created_at) < 10 * 60e3;
    const rep = m.reply_to ? `<a class="rq" href="#m${m.reply_to}">replying to an earlier message</a>` : '';
    return `<article class="m${mine ? ' mine' : ''}${m.hidden ? ' hid' : ''}" id="m${m.id}" data-id="${m.id}">
      <header><b>${esc(m.name)}</b><time datetime="${esc(m.created_at)}">${fmtTime(m.created_at)}</time></header>${rep}
      <p>${esc(m.body)}</p>
      <footer><button type="button" data-act="reply">Reply</button>${canDel ? '<button type="button" data-act="del">Delete</button>' : ''}${!mine ? '<button type="button" data-act="report">Report</button>' : ''}${prof && prof.is_admin ? `<button type="button" data-act="hide">${m.hidden ? 'Unhide' : 'Hide'}</button>` : ''}</footer></article>`;
  }
  function add(m, top) {
    if ($('m' + m.id)) return;
    const near = list.scrollHeight - list.scrollTop - list.clientHeight < 120;
    list.insertAdjacentHTML(top ? 'afterbegin' : 'beforeend', msgHtml(m));
    $('dempty').hidden = true;
    if (!top && (near || (me && m.user_id === me.id))) list.scrollTop = list.scrollHeight;
  }
  async function loadRoom(r) {
    room = r; oldest = null; list.innerHTML = ''; $('dempty').hidden = true;
    document.querySelectorAll('#drooms button').forEach(b => b.setAttribute('aria-pressed', b.dataset.r === r ? 'true' : 'false'));
    /* one chat for every subject: older posts from the former subject rooms show here too */
    $('dtitle').textContent = 'Vyadh Discussion'; $('dblurb').textContent = 'Aerodynamics, propulsion, structures, flight mechanics, space, CFD, GATE: ask anything technical.';
    await older(true);
    if (chan) sb.removeChannel(chan);
    chan = sb.channel('chat-all')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, p => add(p.new))
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'messages' }, p => {
        const el = $('m' + p.new.id); if (!el) return;
        if (p.new.hidden && !(prof && prof.is_admin)) el.remove(); else el.outerHTML = msgHtml(p.new);
      })
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'messages' }, p => { const el = p.old && $('m' + p.old.id); if (el) el.remove(); })
      .subscribe();
  }
  async function older(first) {
    let q = sb.from('messages').select('*').order('created_at', { ascending: false }).limit(50);
    if (oldest) q = q.lt('created_at', oldest);
    const { data, error } = await q;
    if (error) { toast('Could not load messages. Check your connection.'); return; }
    if (data.length) oldest = data[data.length - 1].created_at;
    const h = list.scrollHeight;
    data.forEach(m => add(m, true));
    $('dmore').hidden = data.length < 50;
    if (first) { list.scrollTop = list.scrollHeight; $('dempty').hidden = data.length > 0; }
    else list.scrollTop = list.scrollHeight - h;
  }
  function toast(t) { const el = $('dtoast'); el.textContent = t; el.hidden = false; clearTimeout(el._t); el._t = setTimeout(() => { el.hidden = true; }, 5000); }

  function status() {
    const now = Date.now(), tr = new Date(prof.trial_until), pd = prof.paid_until ? new Date(prof.paid_until) : null;
    const el = $('dplan'), join = $('djoin');
    if (prof.banned) { el.textContent = 'Your account cannot post.'; join.hidden = true; return false; }
    if (C.free) { el.textContent = ''; join.hidden = true; $('dcancel').hidden = true; return true; }
    if (pd && pd > now) { el.textContent = 'Member until ' + pd.toLocaleDateString([], { day: 'numeric', month: 'short' }); join.hidden = true; $('dcancel').hidden = !prof.sub_id; return true; }
    if (tr > now) {
      const d = Math.ceil((tr - now) / 864e5);
      el.textContent = `Free week: ${d} day${d > 1 ? 's' : ''} left`; join.hidden = false; join.textContent = 'Join for Rs 9/week'; return true;
    }
    el.textContent = 'Free week over'; join.hidden = false; join.textContent = 'Join for Rs 9/week to post'; return false;
  }
  function payReady() { return !!C.pay; }
  async function loadMe() {
    const { data: { session } } = await sb.auth.getSession();
    me = session ? session.user : null;
    document.body.classList.toggle('in', !!me);
    if (!me) { $('dstate').textContent = ''; return; }
    const { data } = await sb.from('profiles').select('*').eq('id', me.id).single();
    prof = data;
    if (!prof) { await new Promise(r => setTimeout(r, 1200)); const r2 = await sb.from('profiles').select('*').eq('id', me.id).single(); prof = r2.data; }
    if (!prof) { $('dstate').textContent = 'Your profile is being set up. Reload in a moment.'; return; }
    $('dname').value = prof.name;
    $('dguestnote').hidden = !me.is_anonymous; $('dprofile').hidden = !me.is_anonymous;
    const can = status();
    $('dsend').disabled = !can; $('dtext').disabled = !can;
    $('dtext').placeholder = can ? 'Ask or answer a technical question. No links, numbers or contact details.' : 'Join to post. You can still read the discussion.';
    await loadRoom(room);
  }

  // ---------- Google sign-in (Google Identity Services, ID token passed to Supabase) ----------
  async function sha256hex(s) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''); }
  let rawNonce = '';
  window.vyGoogle = async function (resp) {
    const { error } = await sb.auth.signInWithIdToken({ provider: 'google', token: resp.credential, nonce: rawNonce });
    if (error) { toast('Sign-in failed: ' + error.message); return; }
    loadMe();
  };
  let gReady = false;
  async function googleButton() {
    if (!C.google) return;
    if (gReady) { google.accounts.id.renderButton($('dgoogle'), { theme: 'outline', size: 'large', shape: 'pill', text: 'signin_with', width: 280 }); return; }
    rawNonce = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(24))));
    const hashed = await sha256hex(rawNonce);
    const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true;
    s.onerror = () => { $('dgoogle').innerHTML = '<p style="font-size:14px;color:var(--mute)">Google sign-in could not load. Check your connection or turn off a blocker for this page, then reload.</p>'; };
    s.onload = () => {
      gReady = true;
      google.accounts.id.initialize({ client_id: C.google, callback: window.vyGoogle, nonce: hashed, use_fedcm_for_prompt: true, itp_support: true });
      google.accounts.id.renderButton($('dgoogle'), { theme: 'outline', size: 'large', shape: 'pill', text: 'signin_with', width: 280 });
    };
    document.head.appendChild(s);
  }

  // ---------- posting ----------
  $('dform').addEventListener('submit', async e => {
    e.preventDefault();
    const t = $('dtext').value.trim(); if (!t || !me) return;
    const pre = check(t); if (pre) { toast(ERR[pre]); return; }
    $('dsend').disabled = true;
    const { error } = await sb.from('messages').insert({ room, body: t, reply_to: replyTo });
    $('dsend').disabled = false;
    if (error) { const code = (error.message || '').match(/VY_[A-Z]+/); toast(code ? ERR[code[0]] : 'Could not send. ' + error.message); if (code && code[0] === 'VY_ACCESS') loadMe(); return; }
    $('dtext').value = ''; $('dcount').textContent = '0/1000'; setReply(null);
  });
  $('dtext').addEventListener('input', () => { $('dcount').textContent = $('dtext').value.length + '/1000'; });
  $('dtext').addEventListener('keydown', e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) $('dform').requestSubmit(); });
  function setReply(id) {
    replyTo = id; const el = $('dreply');
    if (!id) { el.hidden = true; return; }
    const m = $('m' + id); el.hidden = false;
    el.querySelector('span').textContent = 'Replying to ' + (m ? m.querySelector('b').textContent : 'a message');
  }
  $('dreply').querySelector('button').onclick = () => setReply(null);
  list.addEventListener('click', async e => {
    const b = e.target.closest('button[data-act]'); if (!b) return;
    const id = +b.closest('.m').dataset.id, act = b.dataset.act;
    if (act === 'reply') { setReply(id); $('dtext').focus(); }
    if (act === 'del') { const { error } = await sb.from('messages').delete().eq('id', id); if (error) toast('Could not delete.'); else { const el = $('m' + id); if (el) el.remove(); } }
    if (act === 'report') {
      const { error } = await sb.from('reports').insert({ message_id: id, reason: 'reported from chat' });
      toast(error ? (/duplicate/.test(error.message) ? 'You have already reported this message.' : 'Could not report.') : 'Thank you. Three reports hide a message until it is reviewed.');
    }
    if (act === 'hide') { const hid = b.textContent === 'Hide'; await sb.from('messages').update({ hidden: hid }).eq('id', id); }
  });
  $('dmore').onclick = () => older(false);
  if ($('drooms')) $('drooms').addEventListener('click', e => { const b = e.target.closest('button[data-r]'); if (b && b.dataset.r !== room) { loadRoom(b.dataset.r); if (innerWidth < 760) list.scrollIntoView({ block: 'nearest' }); } });

  // ---------- name, sign out ----------
  $('dname').addEventListener('change', async () => {
    const v = $('dname').value.trim().replace(/[^\p{L}\p{N} ._-]/gu, '').slice(0, 32);
    if (v.length < 2 || check(v)) { $('dname').value = prof.name; toast('Use 2 to 32 letters or numbers for your name.'); return; }
    const { error } = await sb.from('profiles').update({ name: v }).eq('id', me.id);
    if (!error) { prof.name = v; toast('Name saved. New messages will show it.'); }
  });
  $('dout').onclick = async () => { await sb.auth.signOut(); me = prof = null; document.body.classList.remove('in'); loadRoom(room); };
  /* chat without signing up: a guest account on this browser, with the name the person picks */
  const cleanName = v => v.trim().replace(/[^\p{L}\p{N} ._-]/gu, '').slice(0, 32);
  $('dguest').addEventListener('submit', async e => {
    e.preventDefault();
    const v = cleanName($('dgname').value);
    if (v.length < 2 || check(v)) { toast('Use 2 to 32 letters or numbers for your name.'); return; }
    const b = $('dgo'); b.disabled = true;
    try {
      const { data, error } = await sb.auth.signInAnonymously();
      if (error) { toast('Could not start the chat: ' + error.message); return; }
      for (let i = 0; i < 4; i++) { const r = await sb.from('profiles').update({ name: v }).eq('id', data.user.id).select('id'); if (!r.error && r.data && r.data.length) break; await new Promise(r => setTimeout(r, 600)); }
      await loadMe(); $('dtext').focus();
    } finally { b.disabled = false; }
  });
  /* a guest who wants a lasting profile: sign out the guest and show Google */
  $('dprofile').onclick = async () => { await sb.auth.signOut(); me = prof = null; document.body.classList.remove('in'); loadRoom(room); googleButton(); $('dgate').scrollIntoView({ block: 'nearest', behavior: 'smooth' }); };

  // ---------- membership ----------
  async function callFn(action) {
    const { data, error } = await sb.functions.invoke('subscription', { body: { action } });
    if (error) { let msg = ''; try { msg = (await error.context.json()).error; } catch (e) { } return { error: msg || 'Something went wrong. Try again.' }; }
    return data || { error: 'No reply from the server.' };
  }
  function loadScript(src) { return new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.appendChild(s); }); }
  $('djoin').onclick = async () => {
    if (!payReady()) { toast('Paid membership opens in a few days. Your free week is running, so keep posting.'); return; }
    const b = $('djoin'); b.disabled = true;
    try {
      const data = await callFn('start');
      if (!data.subscription_id) { toast(data.error || 'Payment could not start. Try again.'); return; }
      await loadScript('https://checkout.razorpay.com/v1/checkout.js');
      new window.Razorpay({
        key: data.key_id, subscription_id: data.subscription_id, name: 'Vyadh Aerospace',
        description: 'Vyadh Discussion: Rs 9 per week, renews weekly until you cancel',
        prefill: { email: me.email || '' }, theme: { color: '#0B1F33' },
        handler: () => { toast('Payment received. Your membership starts in a few seconds.'); setTimeout(loadMe, 6000); }
      }).open();
    } catch (e) { toast('Payment could not start. Check your connection.'); }
    finally { b.disabled = false; }
  };
  $('dcancel').onclick = async () => {
    if (!confirm('Cancel your membership? You keep access until the end of the week you have paid for.')) return;
    const data = await callFn('cancel');
    toast(data.error ? data.error + ' If it persists, email info@vyadhaerospace.online.' : 'Cancelled. You keep access until the end of the paid week, with no further charges.');
  };

  // ---------- start ----------
  (async () => {
    const DEF = [['aero', 'Aerodynamics', 'Airfoils, wings, drag, compressible flow'], ['prop', 'Propulsion', 'Jet engines, rockets, nozzles, combustion'], ['struct', 'Structures and materials', 'Stress, buckling, composites, vibration'], ['flight', 'Flight mechanics', 'Performance, stability and control'], ['space', 'Space and orbits', 'Orbital mechanics, launch, satellites'], ['cfd', 'CFD and simulation', 'Meshing, solvers, turbulence models, post-processing'], ['gate', 'GATE and higher studies', 'GATE AE and ME preparation, MTech and MS']].map(([id, title, blurb]) => ({ id, title, blurb }));
    const { data, error } = await sb.from('rooms').select('*').order('sort');
    rooms = data && data.length ? data : DEF;
    if (error) $('dstate').textContent = 'The discussion server is not reachable right now. Check your connection and reload.';
    await loadMe();
    if (!me) { loadRoom(room); googleButton(); }
    sb.auth.onAuthStateChange((ev) => { if (ev === 'SIGNED_OUT') { document.body.classList.remove('in'); googleButton(); } });
  })();
})();
