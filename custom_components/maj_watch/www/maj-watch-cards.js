/* MAJ Watch - cartes de la vue MAJ (fournies par l'intégration maj_watch) */
(() => {

/* ===== commun ===== */
{

window.__majCfgGet = tag => { try { return JSON.parse(localStorage.getItem('majcfg_' + tag) || 'null') || {}; } catch (e) { return {}; } };
window.__majCfgSet = (tag, c) => { try { localStorage.setItem('majcfg_' + tag, JSON.stringify(c || {})); } catch (e) { } };
window.__majBrkRx = /breaking[ -]?changes?|\bbreaking\b|rupture de compatibilit|incompatibilit/i;
window.__majBrk = h => String(h).replace(/(breaking[ -]?changes?|\bbreaking\b|rupture de compatibilit[ée]|incompatibilit[ée]s?)/gi, m => '<span style="display:inline-block;padding:0 6px;margin:0 1px;border-radius:6px;font-weight:900;letter-spacing:.2px;line-height:1.5;color:#fff;background:hsl(6, 85%, 50%);box-shadow:0 0 0 1px color-mix(in srgb, hsl(6, 85%, 50%) 50%, transparent)">' + m + '</span>');

/* demandes de retour aux utilisateurs dans un changelog : [{ q: phrase, u: lien GitHub ou '' }], 3 au plus.
   Phrase par phrase : un remerciement ou « reported by » ne suffit pas, il faut une vraie demande. */
{
  const ASK = [
    /\bplease\b[^.]{0,60}?\b(?:test|report|open (?:an?|new) |file an? |raise an? |create an? |submit|share|comment|vote|leave|give|provide|let (?:me|us) know|tell (?:me|us)|reach out)/i,
    /\blet (?:me|us) know\b/i,
    /\b(?:tell|show) us (?:what|how|if|about)\b/i,
    /\bfeedback\b[^.]{0,30}?\b(?:is|are|would be|always|very|most|much|highly)? ?(?:welcome|appreciated|wanted|needed|requested|helps|helpful)\b/i,
    /\b(?:appreciate|welcome|looking for|love|need|want|share|send|give|leave|provide|report|collect|gather|await|seeking)(?:ing)? (?:for )?(?:to hear )?(?:any |some |your |more |early |all |user |further |community |us |me |to get |to have )*(?:feedback|thoughts|opinions?|testers)\b/i,
    /\byour (?:feedback|thoughts|opinion|input) (?:on|in|about|is|here|via|at)\b/i,
    /\b(?:beta )?testers? (?:are )?(?:wanted|needed|welcome)\b|\bhelp wanted\b/i,
    /\bhelp (?:us|me) (?:to )?(?:test|improve|translate|decide|confirm|by)\b/i,
    /\bfeel free to (?:open|report|comment|share|submit|create|file|leave|test|reach|contribute)\b/i,
    /(?:\bif\b|\byou can\b|\bconsider\b)[^.]{0,120}?\b(?:open(?:ing)?|fil(?:e|ing)|rais(?:e|ing)|creat(?:e|ing)|submit(?:ting)?) (?:an?|new)(?: new)?(?: github| feature| bug)? (?:issues?|discussions?|bug reports?|tickets?|request)\b/i,
    /^(?:open|file|raise|create|submit) (?:an?|new)(?: new)?(?: github| bug)? (?:issues?|discussions?|bug reports?|tickets?)\b[^.]{0,80}?\b(?:if|with|for|when|on)\b/i,
    /(?:^|[-—:,;(] ?|\band )report (?:any(?:thing)?|it|them|back|bugs?|issues?|problems?|what|your)\b/i,
    /\b(?:take|answer|fill (?:in|out)) (?:the|our|this|a) (?:short |quick )?(?:survey|poll)\b|\bvote (?:in|on|for) (?:the|our|this|your)\b|\bupvote\b/i,
    /\bjoin (?:the|our) discussion\b|\bwhat do you think\b|\bwe(?:'|’)d (?:love|like) to (?:hear|know)\b|\bwould love to hear\b/i,
    /\b(?:vos|tes|ton|votre|tous?|toutes?) (?:les )?(?:retours?|avis|commentaires?|remarques?)\b[^.]{0,60}?(?:bienvenus?|appréciés?|précieux|utiles?|intéress|aide|sur|ici|dans|attendus?)/i,
    /\b(?:retours?|avis|commentaires?|testeurs?)\b[^.]{0,30}?\b(?:bienvenus?|appréciés?|recherchés?|demandés?|attendus?|souhaités?)\b/i,
    /n(?:'|’)h[ée]site(?:z|s)? pas (?:à|a) [^.]{0,40}?(?:signaler|ouvrir|commenter|tester|donner|partager|remonter|faire)/i,
    /\bmerci (?:de|d(?:'|’)) ?(?:me |nous |bien vouloir )*(?:tester|signaler|remonter|ouvrir|donner|partager|faire|confirmer|dire)/i,
    /\b(?:dites|dis)[- ](?:moi|nous)\b|\b(?:signale[zr]?|remonte[zr]?)(?:[- ](?:moi|nous|le|les|la))?[^.]{0,50}?\b(?:sur github|issues?|ticket|tout probl|tout bug|toute anomalie)/i,
    /\b(?:ouvrez|ouvre|créez|crée) (?:une?|un) (?:nouvelle? )?(?:issue|ticket|discussion)\b/i
  ];
  const GEN = /\bplease (?:open|file|report|submit)[^.]{0,20}?\b(?:repair|config)\b/i;
  const C = new Map();
  const LK = /https?:[/][/]github[.]com[/][\w.-]+[/][\w.-]+[/](?:issues|discussions)[^\s)\]>"'`*,]*/i;
  const plain = l => l.replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/<[^>]+>/g, '').replace(/https?:[/][/]\S+/g, '').replace(/[*`]{1,3}|__/g, '').replace(/^[\s>#+-]+/, '').replace(/\s+/g, ' ').trim();
  const scan = md => {
    const out = [], seen = {}; let code = false, sec = '';
    String(md).replace(/<!--[^]*?-->/g, '').split(/\r?\n/).forEach(l0 => {
      if (/^\s*(```|~~~)/.test(l0)) { code = !code; return; }
      if (code || out.length >= 3) return;
      const hd = /^\s*#{1,6}\s*[^\w[]*\[?\s*(?:version|release)?\s*([vV]?\d+[.]\d+(?:[.]\d+)*(?:[-+._]?(?:alpha|beta|rc|pre|preview|dev|a|b)[.-]?\d*)?)(?![\w])/i.exec(l0);
      if (hd) sec = hd[1];
      if (l0.length < 12) return;
      const t = plain(l0);
      const hit = t.split(/(?<=[.!?])\s+(?=\S)/).filter(s => !GEN.test(s) && ASK.some(r => r.test(s)));
      if (!hit.length) return;
      let q = hit.join(' '); if (q.length > 260) q = q.slice(0, 257).replace(/\s+\S*$/, '') + '…';
      if (seen[q]) return; seen[q] = 1;
      const lk = LK.exec(l0), nb = lk ? null : /(?:^|[\s([])#(\d+)\b/.exec(hit.join(' '));
      out.push({ q: q, u: lk ? lk[0].replace(/[.;:]+$/, '') : '', n: nb ? nb[1] : '', v: sec });
    });
    return out;
  };
  window.__majFbk = md => {
    if (!md) return [];
    let r = C.get(md);
    if (!r) {
      const fr = window.__majFr(md);
      r = scan(fr); if (!r.length && fr !== md) r = scan(md);
      if (C.size > 1500) C.clear();
      C.set(md, r);
    }
    return r;
  };
  /* une demande faite pour une pré-version n'a plus d'intérêt quand la version normale est sortie.
     known = versions connues de l'élément (installée, disponible, stable), pre = la version est-elle encore une pré-version sur GitHub (undefined : inconnu) */
  const PRE = /^[vV]?\d+(?:[.]\d+)*[-+._]?(?:alpha|beta|rc|pre|preview|dev|snapshot|a|b)(?![a-z])/i;
  const num = v => { const m = /^[vV]?(\d+(?:[.]\d+)*)/.exec(String(v == null ? '' : v).trim()); return m ? m[1].split('.').map(Number) : null; };
  const cmp = (x, y) => { const a = num(x), b = num(y); if (!a || !b) return null; for (let i = 0; i < Math.max(a.length, b.length); i++) { const p = a[i] || 0, q = b[i] || 0; if (p !== q) return p > q ? 1 : -1; } return 0; };
  window.__majFbkOld = (ver, known) => PRE.test(String(ver || '').trim()) && (known || []).some(k => { const c = k ? cmp(k, ver) : null; return c !== null && (c > 0 || (c === 0 && !PRE.test(k))); });
  window.__majFbkKeep = (list, ver, known, pre) => !list.length ? list : list.filter(x => {
    const v = x.v || ver, kn = (known || []).concat([ver]);
    if (window.__majFbkOld(v, kn)) return false;
    /* « the release candidate for 3.0.0 is out » : sans objet une fois la 3.0.0 sortie */
    const t = /\b(?:release candidate|rc|beta|alpha|pre-?release|preview)\b[^.]{0,20}?\b[vV]?(\d+[.]\d+(?:[.]\d+)?)(?![\w.-]*(?:alpha|beta|rc))/i.exec(x.q);
    if (t && kn.some(k => k && !PRE.test(k) && cmp(k, t[1]) >= 0 && !(k === ver && pre))) return false;
    /* version au numéro normal publiée d'abord en pré-version, puis promue */
    if (!PRE.test(v) && /^pre-?release\b|\bbefore (?:the )?(?:final|stable|promot|general)/i.test(x.q) && (pre === false || kn.some(k => k && cmp(k, v) > 0))) return false;
    return true;
  });
  /* lien d'une demande : celui de la phrase, sinon le numéro cité, sinon les issues du projet */
  const url = (x, repo) => x.u || (repo ? 'https://github.com/' + repo + '/issues' + (x.n ? '/' + x.n : '') : '');
  /* encart commun aux trois cartes ; btn(url, texte) rend un bouton de la carte ; tk = { k, ver, name, mode } pour l'ajout en tâche */
  window.__majFbkHtml = (items, btn, tk) => {
    if (!items || !items.length) return '';
    const B = 'hsl(205, 85%, 55%)', us = items.map(x => url(x, x.repo)).filter((z, i, l) => z && l.indexOf(z) === i), pr = us.filter(z => /[/]issues[/](?:\d|new)|[/]discussions/.test(z)), ls = (pr.length ? pr : us).slice(0, 2);
    const lab = z => { const m = /[/](?:issues|discussions)[/](\d+)/.exec(z); return m ? 'Répondre à #' + m[1] : 'Donner ton avis sur GitHub'; };
    /* demande déjà en tâche (ou avis déjà donné) : la tâche suffit, l'encart disparaît */
    if (tk && window.__majTasks.fbOf(tk.k, tk.ver)) return '';
    const E = window.__majE, V = 'hsl(262, 60%, 58%)';
    const tb = !tk ? '' : '<span ' + (tk.mode === 'maj' ? 'data-maj="fbt" data-mid="' : 'data-act="fbt" data-k="') + E(tk.k) + '" data-ver="' + E(tk.ver) + '" data-nm="' + E(tk.name) + '" data-q="' + E(items[0].q) + '" data-u="' + E(ls[0] || '') + '" style="cursor:pointer;user-select:none;touch-action:manipulation;display:inline-flex;align-items:center;gap:4px;padding:4px 10px;border-radius:14px;font-size:11.5px;font-weight:800;color:color-mix(in srgb, ' + V + ' 85%, var(--primary-text-color));background:color-mix(in srgb, ' + V + ' 14%, transparent);border:1px solid color-mix(in srgb, ' + V + ' 30%, transparent)"><ha-icon icon="mdi:clipboard-plus-outline" style="display:flex;--mdc-icon-size:14px;width:14px;height:14px"></ha-icon>Ajouter en tâche</span>';
    return '<div data-fbk style="margin:6px 0;padding:6px 8px;border-radius:10px;background:color-mix(in srgb, ' + B + ' 10%, transparent)"><div style="font-size:10px;font-weight:800;letter-spacing:.4px;text-transform:uppercase;color:var(--secondary-text-color);margin-bottom:3px">L’auteur demande ton avis</div>' + items.slice(0, 3).map(x => '<div style="font-size:12px;line-height:1.4;padding:1px 0;color:var(--primary-text-color);overflow-wrap:anywhere">« ' + window.__majE(x.q) + ' »</div>').join('') + (ls.length || tb ? '<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:6px">' + ls.map(z => btn(z, lab(z))).join('') + tb + '</div>' : '') + '</div>';
  };
  window.__majFbkTip = 'Le changelog demande aux utilisateurs de tester ou de donner leur avis.';
}

window.__majErr = e => {
  if (e == null) return 'erreur inconnue';
  if (typeof e === 'string') return e;
  const m = e.message || (e.error && (e.error.message || e.error)) || (e.body && e.body.message) || e.code || e.statusText;
  if (typeof m === 'string' && m) return m;
  try { const j = JSON.stringify(e); if (j && j !== '{}') return j.length > 200 ? j.slice(0, 200) + '…' : j; } catch (x) { }
  return 'erreur inconnue';
};

window.__majCopy = el => {
  try {
    const pre = el.parentNode && el.parentNode.parentNode ? el.parentNode.parentNode.querySelector('pre') : null;
    const tx = pre ? pre.textContent : '';
    const done = ok => { el.textContent = ok ? 'Copié ✓' : 'Échec'; clearTimeout(el.__t); el.__t = setTimeout(() => { el.textContent = 'Copier'; }, 1800); };
    const old = () => {
      const ta = document.createElement('textarea');
      ta.value = tx; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
      document.body.appendChild(ta); ta.select(); ta.setSelectionRange(0, tx.length);
      let ok = false; try { ok = document.execCommand('copy'); } catch (e) { }
      ta.remove(); done(ok);
    };
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(tx).then(() => done(true)).catch(old); else old();
  } catch (e) { }
};
/* Rendu fidèle d'un changelog (Markdown) : blocs de code, images, liens, listes imbriquées, citations, tableaux. */
window.__majMd = (md, o) => {
  o = o || {};
  const NL = String.fromCharCode(10);
  const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const TR = [[/Full Changelog/gi, 'Journal complet'], [/Bug ?fix(es)?/gi, 'Corrections'], [/New features?/gi, 'Nouveautés'], [/Features?/g, 'Nouveautés'], [/Improvements?/gi, 'Améliorations'], [/Enhancements?/gi, 'Améliorations'], [/What.s Changed/gi, 'Changements'], [/New Contributors?/gi, 'Nouveaux contributeurs'], [/Added/g, 'Ajouté'], [/Fixed/g, 'Corrigé'], [/(?<!Breaking )Changed/g, 'Modifié'], [/Removed/g, 'Supprimé'], [/Deprecated/g, 'Obsolète'], [/Updated/g, 'Mis à jour']];
  const tr = s => { TR.forEach(t => { s = s.replace(t[0], t[1]); }); return s; };
  const okUrl = u => /^https?:[/][/]/i.test(u) || /^[/][^/]/.test(u);
  const okImg = u => /^https:[/][/]/i.test(u) || /^[/][^/]/.test(u);
  const absUrl = u => /^[/][^/]/.test(u) ? (o.base || 'https://github.com') + u : u;
  const plain = (s, tt) => { s = tt ? tr(s) : s; return window.__majBrk(o.txt ? o.txt(s) : esc(s)); };
  const A = (u, inner) => '<a href="' + esc(absUrl(u)) + '" target="_blank" rel="noopener noreferrer" style="color:var(--primary-color);text-decoration:underline;word-break:break-word">' + inner + '</a>';
  const IMG = (u, alt, wrap) => {
    const small = /shields[.]io|badge|img[.]shields|githubusercontent[.]com[/].*badge|travis-ci|codecov|status[.]svg/i.test(u);
    const im = '<img src="' + esc(absUrl(u)) + '" alt="' + esc(alt) + '" loading="lazy" referrerpolicy="no-referrer" onerror="this.style.display=\'none\'" style="' + (small ? 'height:18px;vertical-align:middle;margin:1px 2px' : 'display:block;max-width:100%;height:auto;margin:4px 0;border-radius:8px') + '">';
    return wrap ? A(wrap, im) : A(u, im);
  };
  const RX = /(`+)([^`][^]*?)\1(?!`)|\[!\[([^\]]*)\]\(([^)\s]+)[^)]*\)\]\(([^)\s]+)[^)]*\)|!\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)|\[([^\]]+)\]\(([^)\s]+)(?:\s+"[^"]*")?\)|(https?:[/][/][^\s<>)\]]+)|\*\*([^*][^]*?)\*\*|__([^_][^]*?)__|~~([^~]+)~~|(?<![\w*])\*([^*\s][^*]*?)\*(?![\w*])|(?<![\w_])_([^_\s][^_]*?)_(?![\w_])/g;
  const inl = (s, tt, depth) => {
    let out = '', pos = 0, m;
    const re = new RegExp(RX.source, 'g');
    while ((m = re.exec(s))) {
      out += plain(s.slice(pos, m.index), tt);
      pos = m.index + m[0].length;
      if (m[1]) out += '<code style="font-family:ui-monospace,Menlo,Consolas,monospace;font-size:.92em;padding:0 4px;border-radius:5px;background:color-mix(in srgb, var(--primary-text-color) 10%, transparent)">' + esc(m[2].trim()) + '</code>';
      else if (m[4] && okImg(m[4])) out += IMG(m[4], m[3], okUrl(m[5]) ? m[5] : '');
      else if (m[7] && okImg(m[7])) out += IMG(m[7], m[6]);
      else if (m[4] || m[7]) out += '<i>' + esc(m[3] || m[6] || 'image non affichée') + '</i>';
      else if (m[9] && okUrl(m[9])) out += A(m[9], depth > 2 ? esc(m[8]) : inl(m[8], tt, (depth || 0) + 3));
      else if (m[10]) {
        const u = m[10].replace(/[.,;:!?]+$/, ''), tail = m[10].slice(u.length);
        const sh = u.replace(/^https?:[/][/](www[.])?/, '').replace(/github[.]com[/]/, '');
        out += A(u, esc(sh.length > 46 ? sh.slice(0, 22) + '…' + sh.slice(-20) : sh)) + esc(tail);
      }
      else if (m[11]) out += '<b>' + inl(m[11], tt, (depth || 0) + 1) + '</b>';
      else if (m[12]) out += '<b>' + inl(m[12], tt, (depth || 0) + 1) + '</b>';
      else if (m[13]) out += '<s>' + inl(m[13], tt, (depth || 0) + 1) + '</s>';
      else if (m[14] || m[15]) out += '<i>' + inl(m[14] || m[15], tt, (depth || 0) + 1) + '</i>';
      else out += esc(m[0]);
    }
    return out + plain(s.slice(pos), tt);
  };
  let t = String(window.__majFr(md || ''));
  t = t.replace(/<!--[^]*?-->/g, '').replace(/\r/g, '')
    .replace(/<img\b[^>]*?\bsrc=["']([^"']+)["'][^>]*?(?:\balt=["']([^"']*)["'])?[^>]*>/gi, (x, u, a) => '![' + (a || '') + '](' + u + ')')
    .replace(/<a\b[^>]*?\bhref=["']([^"']+)["'][^>]*>([^]*?)<[/]a>/gi, (x, u, a) => /^\s*(!\[|<)/.test(a) ? '[' + a.trim() + '](' + u + ')' : '[' + a.replace(/<[^>]+>/g, '') + '](' + u + ')')
    .replace(/<br\s*[/]?>/gi, NL).replace(/<summary[^>]*>([^]*?)<[/]summary>/gi, (x, a) => NL + '**' + a.replace(/<[^>]+>/g, '').trim() + '**' + NL)
    .replace(/<li[^>]*>/gi, NL + '- ').replace(/<(?:b|strong)>([^]*?)<[/](?:b|strong)>/gi, '**$1**').replace(/<(?:i|em)>([^]*?)<[/](?:i|em)>/gi, '*$1*').replace(/<code>([^]*?)<[/]code>/gi, '`$1`')
    .replace(/<h([1-6])[^>]*>([^]*?)<[/]h\1>/gi, (x, n, a) => NL + '#'.repeat(+n) + ' ' + a.replace(/<[^>]+>/g, '') + NL)
    .replace(/<[/]?(?:p|div|ul|ol|details|center|table|thead|tbody|tr|td|th|span|font|sup|sub|kbd|hr|blockquote)\b[^>]*>/gi, NL);
  const L = t.split(NL), out = [];
  const M = 'font-family:ui-monospace,Menlo,Consolas,monospace';
  let i = 0, para = [];
  const flush = () => { if (para.length) { out.push('<div style="font-size:11.5px;line-height:1.45;color:var(--primary-text-color);padding:2px 0;min-width:0;overflow-wrap:anywhere">' + para.map(x => inl(x, true, 0)).join('<br>') + '</div>'); para = []; } };
  while (i < L.length) {
    const l = L[i], tl = l.trim();
    let m;
    if ((m = /^(\s*)(`{3,}|~{3,})\s*([\w+#.-]*)/.exec(l))) {
      flush();
      const ind = m[1].length, fe = m[2][0], buf = [];
      i++;
      while (i < L.length && !new RegExp('^\\s*' + (fe === '`' ? '`' : '~') + '{' + m[2].length + ',}\\s*$').test(L[i])) { buf.push(L[i].slice(Math.min(ind, (/^\s*/.exec(L[i])[0] || '').length))); i++; }
      i++;
      while (buf.length && !buf[buf.length - 1].trim()) buf.pop();
      out.push('<div style="margin:4px 0;border-radius:8px;overflow:hidden;background:color-mix(in srgb, var(--primary-text-color) 8%, transparent);border:1px solid color-mix(in srgb, var(--primary-text-color) 10%, transparent)">' + '<div style="display:flex;align-items:center;gap:6px;padding:2px 4px 2px 8px;font-size:9.5px;font-weight:800;letter-spacing:.4px;text-transform:uppercase;color:var(--secondary-text-color);background:color-mix(in srgb, var(--primary-text-color) 6%, transparent)"><span style="flex:1;min-width:0">' + esc(m[3] || 'code') + '</span><span role="button" onclick="window.__majCopy(this)" style="flex:none;cursor:pointer;user-select:none;touch-action:manipulation;padding:3px 10px;border-radius:10px;font-size:10.5px;font-weight:800;letter-spacing:.2px;text-transform:none;color:var(--primary-text-color);background:color-mix(in srgb, var(--primary-text-color) 12%, transparent)">Copier</span></div>' + '<pre style="margin:0;padding:6px 8px;' + M + ';font-size:11px;line-height:1.4;white-space:pre;overflow-x:auto;-webkit-overflow-scrolling:touch;color:var(--primary-text-color);user-select:text">' + esc(buf.join(NL)) + '</pre></div>');
      continue;
    }
    if (!tl) { flush(); i++; continue; }
    if (/^([-*_])(\s*\1){2,}$/.test(tl) || /^={3,}$/.test(tl)) { flush(); out.push('<div style="height:1px;margin:5px 0;background:var(--divider-color)"></div>'); i++; continue; }
    if ((m = /^\s{0,3}(#{1,6})\s*(.*?)\s*#*\s*$/.exec(l))) {
      flush();
      const lv = m[1].length;
      out.push('<div style="font-size:' + (lv <= 2 ? 12 : 11.5) + 'px;font-weight:800;margin-top:7px;padding:1px 0;color:var(--primary-text-color)">' + inl(m[2], true, 0) + '</div>');
      i++; continue;
    }
    if (/^\s*[|]/.test(l) && i + 1 < L.length && /^\s*[|]?\s*:?-{2,}/.test(L[i + 1])) {
      flush();
      const rows = [];
      while (i < L.length && /^\s*[|]/.test(L[i])) { rows.push(L[i]); i++; }
      const cells = r => r.trim().replace(/^[|]/, '').replace(/[|]$/, '').split('|').map(c => c.trim());
      const hd = cells(rows[0]), body = rows.slice(2).map(cells);
      out.push('<div style="margin:4px 0;overflow-x:auto;-webkit-overflow-scrolling:touch"><table style="border-collapse:collapse;font-size:11px;color:var(--primary-text-color)"><tr>' + hd.map(c => '<th style="text-align:left;padding:2px 8px;border-bottom:1px solid var(--divider-color);white-space:nowrap">' + inl(c, false, 0) + '</th>').join('') + '</tr>' + body.map(r => '<tr>' + r.map(c => '<td style="padding:2px 8px;border-bottom:1px solid color-mix(in srgb, var(--divider-color) 60%, transparent);vertical-align:top">' + inl(c, false, 0) + '</td>').join('') + '</tr>').join('') + '</table></div>');
      continue;
    }
    if (/^\s*>/.test(l)) {
      flush();
      const q = [];
      while (i < L.length && /^\s*>/.test(L[i])) { q.push(L[i].replace(/^\s*>\s?/, '')); i++; }
      out.push('<div style="margin:3px 0;padding:2px 0 2px 8px;border-left:3px solid color-mix(in srgb, var(--primary-text-color) 25%, transparent);font-size:11.5px;color:var(--secondary-text-color);overflow-wrap:anywhere">' + inl(q.join(' '), true, 0) + '</div>');
      continue;
    }
    if ((m = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/.exec(l))) {
      flush();
      const lvl = Math.min(4, Math.floor(m[1].replace(/\t/g, '  ').length / 2));
      let body = m[3];
      const tk = /^\[([ xX])\]\s+/.exec(body);
      if (tk) body = body.slice(tk[0].length);
      i++;
      while (i < L.length && L[i].trim() && /^\s{2,}\S/.test(L[i]) && !/^\s*([-*+]|\d+[.)])\s+/.test(L[i]) && !/^\s*(`{3,}|~{3,})/.test(L[i])) { body += ' ' + L[i].trim(); i++; }
      const mk = /^\d/.test(m[2]) ? '<span style="flex:none;min-width:16px;color:var(--secondary-text-color);font-weight:700;text-align:right">' + esc(m[2]) + '</span>' : (tk ? '<span style="flex:none">' + (/[xX]/.test(tk[1]) ? '☑' : '☐') + '</span>' : '<span style="flex:none;color:var(--secondary-text-color)">' + (lvl ? '◦' : '•') + '</span>');
      out.push('<div style="font-size:11.5px;line-height:1.45;color:var(--primary-text-color);display:flex;gap:5px;padding:1px 0 1px ' + lvl * 12 + 'px">' + mk + '<span style="min-width:0;flex:1;overflow-wrap:anywhere">' + inl(body, true, 0) + '</span></div>');
      continue;
    }
    para.push(tl);
    i++;
  }
  flush();
  return out.join('');
};

/* Traduction à la demande d'un changelog avec une entité « AI Task » de Home Assistant */
window.__majTrLang = () => { const ha = document.querySelector('home-assistant'), h = ha && ha.hass; return String((h && ((h.locale && h.locale.language) || h.language)) || 'fr').split('-')[0]; };
window.__majAiList = () => {
  const ha = document.querySelector('home-assistant'), h = ha && ha.hass;
  if (!h) return [];
  return Object.keys(h.states).filter(id => id.indexOf('ai_task.') === 0 && h.states[id].state !== 'unavailable' && !/evaluation/i.test(id)).map(id => ({ id: id, name: String((h.states[id].attributes || {}).friendly_name || id) }));
};
window.__majTranslate = (hh, ai, text, lang) => {
  let ln = lang; try { ln = new Intl.DisplayNames(['en'], { type: 'language' }).of(lang) || lang; } catch (e) { }
  const src = String(text || '').slice(0, 15000);
  const prompt = 'Translate the following software release notes (Markdown) into ' + ln + '. Rules: keep the Markdown structure exactly (headings, lists, tables, links, images, blank lines). Do NOT translate or change code blocks, inline code, URLs, version numbers, entity ids, file names, configuration keys, product names or user names. Reply with the translated Markdown only, without any comment.\n\n---\n' + src;
  return hh.callWS({ type: 'call_service', domain: 'ai_task', service: 'generate_data', service_data: { entity_id: ai, task_name: 'Traduction du changelog', instructions: prompt }, return_response: true })
    .then(r => { const d = r && r.response && r.response.data; if (typeof d !== 'string' || !d.trim()) throw new Error('réponse vide'); return d; });
};
window.__majTrCache = {
  get: k => { try { return JSON.parse(localStorage.getItem('majtr_' + k) || 'null'); } catch (e) { return null; } },
  set: (k, v) => {
    try {
      const ix = JSON.parse(localStorage.getItem('majtr_ix') || '[]').filter(x => x !== k); ix.push(k);
      while (ix.length > 40) localStorage.removeItem('majtr_' + ix.shift());
      localStorage.setItem('majtr_ix', JSON.stringify(ix)); localStorage.setItem('majtr_' + k, JSON.stringify(v));
    } catch (e) { }
  }
};
window.__majTrS = {};
window.__majTrBar = (key, att) => {
  const E = window.__majE, S = window.__majTrS[key] || {}, tr = S.tr || {}, ais = window.__majAiList();
  const col = 'color-mix(in srgb, hsl(205, 85%, 55%) 85%, var(--primary-text-color))', bg = 'color-mix(in srgb, hsl(205, 85%, 55%) 14%, transparent)', sm = 'font-size:10.5px;color:var(--secondary-text-color)';
  const btn = (act, t, ex) => '<span ' + att(act, ex) + ' style="cursor:pointer;touch-action:manipulation;user-select:none;padding:2px 9px;border-radius:10px;font-size:10.5px;font-weight:800;color:' + col + ';background:' + bg + '">' + E(t) + '</span>';
  if (tr.loading) return '<div style="margin-bottom:4px;' + sm + '">Traduction en cours avec ' + E(tr.name || tr.ai) + '… (peut prendre une minute)</div>';
  if (S.showTr && tr.text) return '<div style="display:flex;align-items:center;gap:6px;margin-bottom:4px;' + sm + '"><span style="flex:1;min-width:0">Traduction automatique (' + E(tr.name || tr.ai) + ') : peut contenir des erreurs.</span>' + btn('trsw', 'Voir l’original') + '</div>';
  if (!ais.length) return '';
  return '<div style="display:flex;flex-wrap:wrap;align-items:center;gap:5px;margin-bottom:4px"><span style="' + sm + '">Traduire avec</span>' + ais.map(x => btn('tr', x.name, 'data-ai="' + E(x.id) + '"')).join('') + (tr.text ? btn('trsw', 'Voir la dernière traduction') : '') + (tr.err ? '<span style="flex:1 0 100%;font-size:10.5px;color:var(--error-color)">Traduction impossible : ' + E(tr.err) + '</span>' : '') + '</div>';
};
window.__majTrText = key => { const S = window.__majTrS[key]; return S && S.showTr && S.tr && S.tr.text ? S.tr.text : null; };
window.__majTrAct = (hh, key, act, ai, src, refresh) => {
  const S = (window.__majTrS[key] = window.__majTrS[key] || {});
  if (act === 'trsw') { S.showTr = !S.showTr; refresh(); return; }
  const lang = window.__majTrLang(), aiN = (window.__majAiList().filter(x => x.id === ai)[0] || { name: ai }).name, ck = lang + '_' + ai + '_' + key;
  const hit = window.__majTrCache.get(ck);
  if (hit && hit.text) { S.tr = { text: hit.text, ai: ai, name: aiN }; S.showTr = true; refresh(); return; }
  if (!src) return;
  if (!window.confirm('Envoyer ce changelog à « ' + aiN + ' » pour le traduire (' + lang + ') ? Le texte part chez le fournisseur de cette IA et peut consommer ton quota.')) return;
  S.tr = { loading: true, ai: ai, name: aiN }; refresh();
  window.__majTranslate(hh, ai, src, lang).then(t => { window.__majTrCache.set(ck, { text: t, at: Date.now() }); S.tr = { text: t, ai: ai, name: aiN }; S.showTr = true; refresh(); })
    .catch(er => { S.tr = { err: window.__majErr(er), ai: ai, name: aiN }; S.showTr = false; refresh(); });
};
window.__majFr = md => {
  const txt = String(md == null ? '' : md);
  const NL = String.fromCharCode(10);
  const LG = { fr: 'fr|fra|fre|fr-fr|fr_fr|francais|français|french|francaise|française|france|🇫🇷', en: 'en|eng|en-us|en-gb|english|anglais|🇬🇧|🇺🇸', de: 'de|deu|ger|deutsch|german|allemand|🇩🇪', es: 'es|spa|espanol|español|spanish|espagnol|🇪🇸', it: 'it|ita|italiano|italian|italien|🇮🇹', nl: 'nl|nld|dutch|nederlands|néerlandais|🇳🇱', pt: 'pt|por|portugues|português|portuguese|portugais|🇵🇹|🇧🇷', pl: 'pl|pol|polski|polish|polonais|🇵🇱', ru: 'ru|rus|русский|russian|russe|🇷🇺', zh: 'zh|chi|中文|chinese|chinois|🇨🇳', ja: 'ja|jpn|日本語|japanese|japonais|🇯🇵', ko: 'ko|한국어|korean|coréen|🇰🇷', cs: 'cs|čeština|czech|tchèque|🇨🇿', sv: 'sv|svenska|swedish|suédois|🇸🇪', tr: 'tr|türkçe|turkish|turc|🇹🇷' };
  const MAP = {};
  Object.keys(LG).forEach(k => LG[k].split('|').forEach(n => { MAP[n] = k; }));
  const norm = l => l.replace(/<[^>]*>/g, ' ').replace(/[*_`#>:|\\/()[\]\-–—.]+/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
  const lines = txt.split(NL);
  const mk = lines.map(l => {
    const n = norm(l);
    if (!n || n.length > 40) return null;
    const parts = n.split(' ').filter(x => x);
    if (parts.length > 3) return null;
    const ks = parts.map(x => MAP[x]);
    const found = ks.filter(x => x);
    const rest = parts.filter((x, i) => !ks[i] && !/^(version|release|notes|changelog|language|langue)$/.test(x));
    return found.length && !rest.length ? found[0] : null;
  });
  const known = new Set(mk.filter(x => x));
  if (known.has('fr') && known.size > 1) {
    const out = []; let cur = null;
    lines.forEach((l, i) => {
      if (mk[i]) { cur = mk[i]; return; }
      if (cur === null || cur === 'fr') out.push(l);
    });
    return out.join(NL);
  }
  const PFX = /^(\s*(?:[-*+]\s*)?)(?:\[|\()?(?:(🇫🇷|🇬🇧|🇺🇸|🇩🇪|🇪🇸|🇮🇹|🇳🇱|🇵🇹|🇧🇷|🇵🇱|🇷🇺|🇨🇳|🇯🇵|🇰🇷)|(FR|EN|DE|ES|IT|NL|PT|PL|RU|ZH|JA|KO))(?:\]|\))?\s*[:\-–—]?\s+/;
  const pf = lines.map(l => { const m = PFX.exec(l); if (!m) return null; return m[2] ? (m[2] === '🇫🇷' ? 'fr' : 'x') : (m[3] === 'FR' ? 'fr' : 'x'); });
  if (pf.indexOf('fr') >= 0 && pf.indexOf('x') >= 0) {
    return lines.filter((l, i) => pf[i] !== 'x').map(l => l.replace(PFX, '$1')).join(NL);
  }
  return txt;
};
/* Versions : lecture et comparaison (« v1.2.3 », « 2026.12.0b3 », « 1.2.3-beta.1 » : on garde les chiffres de tête) */
window.__majVn = x => { const m = String(x == null ? '' : x).trim().match(/^[vV]?(\d+(?:\.\d+)*)/); return m ? m[1].split('.').map(Number) : null; };
window.__majVc = (a, b) => {
  const p = window.__majVn(a), q = window.__majVn(b);
  if (!p || !q) return null;
  for (let i = 0; i < Math.max(p.length, q.length); i++) { const x = p[i] || 0, y = q[i] || 0; if (x !== y) return x > y ? 1 : -1; }
  return 0;
};

/* Changelog : un fichier qui empile toutes les versions (la dernière en haut) ne garde que celles
   qui concernent la mise à jour, c'est-à-dire de la version juste après la tienne jusqu'à la dernière. */
window.__majSlice = (md, inst, latest) => {
  const txt = String(md == null ? '' : md), NL = String.fromCharCode(10), out = { text: txt, cut: false, n: 0, total: 0, from: '', to: '' };
  const lo = window.__majVn(inst), hi = window.__majVn(latest);
  if (!lo) return out;
  const lines = txt.split(NL), marks = [];
  const HEAD = /^\s*(?:#{1,6}\s*|\*\*|__|<h[1-6][^>]*>\s*)?\[?\s*(?:version|release|ver[.]?|v)?\s*[vV]?(\d+[.]\d+(?:[.]\d+){0,3}(?:[-+][0-9A-Za-z.]+)?)\]?(.*)$/i;
  let fence = false;
  lines.forEach((l, i) => {
    if (/^\s*(```|~~~)/.test(l)) { fence = !fence; return; }
    if (fence || /^\s*(?:[-*+]|\d+[.)])\s/.test(l)) return;
    const m = HEAD.exec(l);
    if (!m) return;
    const hashed = /^\s*(?:#{1,6}|<h[1-6])/.test(l), bold = /^\s*(?:\*\*|__)/.test(l);
    const rest = String(m[2] || '').replace(/<[^>]*>/g, '').replace(/[*_`\]]/g, '').trim();
    /* un titre de version : « ## 1.2.3 », « ## [1.2.3] - 2026-01-02 », « **v1.2.3** », « Version 1.2.3 (date) » */
    if (!hashed && !bold && (/^\s*(?:version|release|ver)/i.test(l) === false) && !/^\s*[vV]?\d/.test(l)) return;
    if (rest.length > 70) return;
    if (!hashed && !bold && /[a-zA-Z]{4,}.*[a-zA-Z]{4,}.*[a-zA-Z]{4,}/.test(rest)) return;
    marks.push({ i: i, v: m[1] });
  });
  if (marks.length < 2) return out;
  const keep = [];
  marks.forEach((mk, k) => {
    const c = window.__majVc(mk.v, inst), h = hi ? window.__majVc(mk.v, latest) : -1;
    if (c !== null && c > 0 && (h === null || h <= 0)) keep.push([mk, lines.slice(mk.i, k + 1 < marks.length ? marks[k + 1].i : lines.length)]);
  });
  out.total = marks.length;
  if (!keep.length) return out;
  out.text = keep.map(x => x[1].join(NL)).join(NL);
  out.n = keep.length; out.cut = keep.length < marks.length;
  out.from = keep[keep.length - 1][0].v; out.to = keep[0][0].v;
  return out;
};

/* Changelog d'origine : certaines apps (dépôt alexbelgium…) n'écrivent que « Update to latest version from
   auteur/projet (changelog : https://github.com/auteur/projet/releases) ». On retrouve les versions du projet
   d'origine comprises entre l'installée et la nouvelle, et on lit leurs notes. */
window.__majUpRef = (text, inst, ver, own) => {
  const lo = window.__majVn(inst), refs = [];
  let head = null, fence = false;
  String(text || '').split(String.fromCharCode(10)).forEach(l => {
    if (/^\s*(```|~~~)/.test(l)) { fence = !fence; return; }
    if (fence) return;
    const h = /^\s*#{1,6}\s*\[?\s*(?:version\s*)?[vV]?(\d+(?:[.]\d+)+)/.exec(l);
    if (h) { head = h[1]; return; }
    if (!/change ?log|release notes|notes de version|journal/i.test(l)) return;
    const m = /https?:[/][/]github[.]com[/]([\w.-]+[/][\w.-]+?)(?:[.]git)?(?:[/](?:releases|tags)(?:[/]tag[/]([^\s)\]>"'?#]+))?[/]?)?(?=[\s)\]>"',;]|[.]?$)/i.exec(l);
    if (!m || (own && m[1].toLowerCase() === String(own).toLowerCase())) return;
    const v = head || String(ver || '');
    if (!window.__majVn(v)) return;
    if (lo && !(window.__majVc(v, inst) > 0)) return;
    if (window.__majVn(ver) && window.__majVc(v, ver) > 0) return;
    let tag = m[2] || '';
    try { tag = decodeURIComponent(tag); } catch (e) { }
    refs.push({ repo: m[1], v: v, tag: tag });
  });
  if (!refs.length) return null;
  const top = refs.reduce((a, b) => (window.__majVc(b.v, a.v) > 0 ? b : a));
  return { repo: top.repo, v: top.v, tag: top.tag, url: 'https://github.com/' + top.repo + '/releases' };
};
/* une seule publication par version : stable d'abord, puis nom de tag le plus simple, puis la plus récente */
window.__majUpPick = (list, inst, target) => {
  const by = {}, BETA = /(?:alpha|beta|nightly|dev|preview|canary|[-.]?rc)[-.]?\d*/i;
  list.forEach(x => {
    const m = /\d+(?:[.]\d+)+/.exec(x.tag);
    if (!m) return;
    const v = m[0], c = window.__majVc(v, target);
    if (c > 0 || (c < 0 && !(window.__majVn(inst) && window.__majVc(v, inst) > 0))) return;
    const o = { v: v, tag: x.tag, at: x.at, body: x.body, pre: x.pre || BETA.test(x.tag), sfx: !/^[vV]?\d/.test(x.tag), same: c === 0 };
    if (o.pre && !o.same) return;
    const k = window.__majVn(v).join('.').replace(/(?:[.]0)+$/, ''), p = by[k];
    if (!p || (p.pre !== o.pre ? p.pre : p.sfx !== o.sfx ? p.sfx : o.at > p.at)) by[k] = o;
  });
  return Object.keys(by).map(k => by[k]).sort((a, b) => window.__majVc(b.v, a.v));
};
window.__majUpC = {};
window.__majUpLoad = (ref, inst) => {
  const key = ref.repo + '|' + ref.v + '|' + (inst || '') + '|' + ref.tag + (ref.latest && !ref.v ? '|' + Math.floor(Date.now() / 3600000) : ''), C = window.__majUpC, MAX = 6;
  if (C[key]) return C[key];
  const out = { repo: ref.repo, url: ref.url, v: ref.v, items: [], more: 0, err: '' };
  const body = async tag => {
    const r = await window.__majGH.fetch('https://api.github.com/repos/' + ref.repo + '/releases/tags/' + encodeURIComponent(tag));
    if (!r.ok) throw new Error('GitHub ' + r.status);
    return r.json();
  };
  return (C[key] = (async () => {
    try {
      if (ref.latest && !ref.v) {
        const g0 = await window.__majMkt.gh(ref.repo, 30), l0 = g0.list.filter(z => !z.pre && window.__majVn(z.tag))[0];
        if (!l0) throw new Error('aucune release publiée');
        ref = Object.assign({}, ref, { v: l0.tag }); out.v = l0.tag;
      }
      if (ref.tag) {
        const j = await body(ref.tag);
        out.items = [{ v: ref.v, tag: ref.tag, at: 0, body: String(j.body || ''), pre: false }];
        return out;
      }
      let its = [];
      for (const per of [30, 100]) {
        const g = await window.__majMkt.gh(ref.repo, per);
        its = window.__majUpPick(g.list, inst, ref.v);
        if (its.some(x => x.same) || g.list.length < per) break;
      }
      out.more = Math.max(0, its.length - MAX);
      out.items = its.slice(0, MAX);
      /* la liste ne garde que le début des notes récentes : on relit la version entière si besoin */
      for (const x of out.items) if (!x.body || x.body.length >= 3000) { try { x.body = String((await body(x.tag)).body || '') || x.body; } catch (e) { x.cut = true; } }
    } catch (e) { out.err = window.__majErr(e); delete C[key]; }
    return out;
  })());
};
/* texte Markdown (traduction, alertes) */
window.__majUpText = u => (!u || !u.items ? '' : u.items.filter(x => x.body).map(x => '## ' + x.tag + '\n\n' + x.body).join('\n\n'));
window.__majUpHtml = u => {
  if (!u) return '';
  const E = window.__majE, sm = 'font-size:10.5px;color:var(--secondary-text-color)';
  const A = (h, t) => '<a href="' + E(h) + '" target="_blank" rel="noopener noreferrer" style="color:inherit;text-decoration:underline;overflow-wrap:anywhere">' + E(t) + '</a>';
  const top = '<div style="display:flex;align-items:flex-start;gap:5px;margin-top:10px;padding-top:7px;border-top:1px dashed color-mix(in srgb, var(--primary-text-color) 22%, transparent);' + sm + '"><ha-icon icon="mdi:source-branch" style="flex:none;--mdc-icon-size:13px;width:13px;height:13px;margin-top:1px"></ha-icon><span style="min-width:0;flex:1">';
  const wrap = t => '<div data-up>' + top + t;
  if (u.loading) return wrap('Lecture du changelog d’origine (' + E(u.repo) + ')…</span></div></div>');
  if (u.err) return wrap('Changelog d’origine non lu (' + E(u.err) + ') : ' + A(u.url, u.repo) + '</span></div></div>');
  const has = u.items.filter(x => x.body);
  if (!has.length) return wrap('Changelog d’origine introuvable pour la version ' + E(u.v) + ' : ' + A(u.url, u.repo) + '</span></div></div>');
  return wrap('Changelog d’origine, repris de ' + A(u.url, u.repo) + '</span></div>' + has.map(x => {
    const d = x.at ? new Date(x.at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }) : '', lk = 'https://github.com/' + u.repo + '/releases/tag/' + encodeURIComponent(x.tag);
    return '<div style="margin-top:6px"><div style="font-size:11px;font-weight:800;color:var(--secondary-text-color)">' + A(lk, x.tag) + '<span style="font-weight:600">' + (d ? ' · ' + d : '') + (x.pre ? ' · pré-version' : '') + '</span></div>' + window.__majMd(x.body) + (x.cut ? '<div style="' + sm + '">Suite sur GitHub.</div>' : '') + '</div>';
  }).join('') + (u.more ? '<div style="margin-top:6px;' + sm + '">+ ' + u.more + ' version' + (u.more > 1 ? 's' : '') + ' plus ancienne' + (u.more > 1 ? 's' : '') + ' : ' + A(u.url, 'voir sur GitHub') + '</div>' : '') + '</div>');
};
window.__majOwnRepo = url => { const m = /github[.]com[/]([\w.-]+[/][\w.-]+)/i.exec(String(url || '')); return m ? m[1] : ''; };

/* Prérequis annoncés dans un changelog : version minimale de Home Assistant, autre composant ou application,
   version minimale d'un autre composant. Ne lit que les lignes qui contiennent un mot « exigence ». */
window.__majReqs = text => {
  const NL = String.fromCharCode(10), out = [], seen = {};
  const KC = /\b(requires?|required|requirements?|minimum|min[.]|at least|needs?|prerequisites?|pre-requisites?)\b|nécessit|necessit|requier|requis|prérequis|pré-requis|au moins|minimale?|>=|≥|\b(?:or|and) (?:newer|later|above|higher|up)\b|\d\s*\+(?![\d])/i;
  const KD = /\b(?:requires?|requiert|nécessite|necessite|needs?|depends? on|dépend de|depend de|prerequisites?|prérequis|pre-requisites?)\b[:\s]+(?:at least |minimum |au moins |the |le |la |l['’]|une? |an? )?((?:[^.;\n(]|[.](?=\d)){2,70})/i;
  const HAW = '(?:home[ -]?assistant(?: core| os)?|\\bHA(?: core)?\\b)', VER = '(20\\d{2}[.]\\d{1,2}(?:[.]\\d+)?)';
  const RC1 = new RegExp(HAW + '[^\\n]{0,60}?' + VER, 'i'), RC2 = new RegExp(VER + '[^\\n]{0,40}?' + HAW, 'i');
  const NOUN = /\b(integrations?|intégrations?|add-?ons?|apps?|applications?|cards?|cartes?|components?|composants?|plugins?|themes?|thèmes?|libraries|library|bibliothèques?)\b/gi;
  const STOP = /^(a |an |the |you|your|this|that|it\b|to |restart|reboot|redémarr|reconfig|re-?auth|manual|action|user|admin|internet|network|access|login|account|python|node|docker|root|permission|configuration|config\b|yaml|setup|reload|update|upgrade|new |some |any |all |no |not |home ?assistant|ha\b|core\b)/i;
  String(window.__majFr(text || '')).split(NL).forEach(l0 => {
    const l = l0.replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/<[^>]+>/g, '').replace(/[*_`]{1,3}/g, '').replace(/^\s*(?:[-+]|\*|\d+[.)]|#+)\s+/, '').replace(/\s+/g, ' ').trim();
    if (!l || l.length > 400) return;
    const add = o => { const k = o.k + '|' + String(o.name).toLowerCase() + '|' + (o.ver || ''); if (seen[k]) return; seen[k] = 1; o.line = l.length > 160 ? l.slice(0, 157) + '…' : l; out.push(o); };
    const m1 = KC.test(l) && (RC1.exec(l) || RC2.exec(l));
    if (m1) add({ k: 'core', name: 'Home Assistant', op: '>=', ver: m1[1] });
    const md = KD.exec(l);
    if (md) {
      md[1].split(/,| and | et | \+ | & /i).forEach(part0 => {
        let part = part0.trim();
        if (!part || RC1.test(part) || /home[ -]?assistant/i.test(part)) return;
        const vm = /(\d+(?:[.]\d+){1,3}(?:[-+][0-9A-Za-z.]+)?)/.exec(part), ver = vm ? vm[1] : '';
        const op = /(?:>(?!=)|\bstrictly\b)/.test(part) && !/>=|≥/.test(part) ? '>' : '>=';
        const noun = (part.match(NOUN) || [])[0] || '';
        let name = part.replace(vm ? vm[0] : '', ' ').replace(/(>=|≥|>|\bor (?:newer|later|above|higher)\b|\band (?:newer|later|above|up)\b|\bversion\b|\bver[.]?|\bv(?=\s|$)|\bminimum\b|\bat least\b|\bau moins\b|\bor\b|\bou\b|\+)/gi, ' ').replace(NOUN, ' ').replace(/\b(installed|installé|installée|enabled|activé|activée|to be|être|the|le|la|les)\b/gi, ' ').replace(/[:"'`«»]/g, ' ').replace(/\s+/g, ' ').trim();
        if (name.length < 3 || name.length > 40 || !/[a-z]/i.test(name) || name.split(' ').length > 5 || STOP.test(name)) return;
        if (!ver && !noun) return;
        add({ k: 'dep', name: name, op: op, ver: ver, noun: noun });
      });
    }
  });
  return out;
};
/* Paire application + intégration : version de l'autre demandée dans le changelog.
   to = rôle de l'élément demandé ('app', 'int' ou 'dash'), name = son nom. Renvoie { op, ver, line } ; ver vide = « à mettre à jour ensemble » */
window.__majPairReqs = (text, to, name) => {
  const ROLE = { app: /\b(?:add-?ons?|apps?|applications?)\b/gi, int: /\b(?:custom[ _-]components?|integrations?|intégrations?|components?|composants?)\b/gi, dash: /\b(?:cards?|cartes?|plugins?)\b/gi };
  const KEY = /\b(?:requires?|required|requiring|needs?|needed|minimum|at least|must|depends? on|compatible (?:only )?with|only works? with|works? only with|pairs? with|paired(?: with)?|companion release|goes with|use with|alongside|prerequisites?)\b|nécessit|necessit|requier|requis|prérequis|au moins|minimal|demande|doit|compatible (?:uniquement )?avec|>=|≥|<=|≤|\b(?:or|and) (?:newer|later|above|higher|up|older|lower|earlier)\b|ou (?:plus|ultérieure|supérieure)/i;
  const NOT = /\b(?:no longer|not required|not needed|doesn.t (?:need|require)|does not (?:need|require)|optional)\b|(?:n.est|ne .{0,20}) plus|facultati|optionnel/i;
  const BOTH = /\b(?:both|together|same time|also|as well|too|first|matching|same version)\b|les deux|ensemble|en même temps|aussi|d.abord|même version/i;
  /* une consigne (« update the add-on… »), pas une phrase qui raconte (« the integration now updates… ») */
  const NOUN = '(?:add-?ons?|apps?|applications?|custom[ _-]components?|integrations?|intégrations?|components?|composants?|cards?|cartes?|plugins?)';
  const ASK = new RegExp('(?:^|[.,:;!(—–-] *|\\b(?:please|must|should|to|also|and|then|always|aussi|pensez à|pense à|faut|de) +)(?:update|upgrade|install|mets? à jour|mettez à jour|mettre à jour|installe[rz]?) (?:[^.,;]{0,40} )?' + NOUN + '(?= *(?:$|[.,;:!()&/+]|(?:and|too|first|also|as|via|to|together|at|before|in|from|then|with|et|aussi|ensemble|en|avant|d.abord|via|avec)\\b))', 'i');
  const SAME = new RegExp('(?:' + NOUN + '.*\\b(?:must|should|needs?|have|has|doivent|doit)\\b.*(?:updated|upgraded|installed|same version|matching|à jour|même version))|(?:\\b(?:must|should|needs?|doivent|doit)\\b.*(?:same|matching|même) version.*' + NOUN + ')', 'i');
  /* « versions older than X are no longer supported » veut dire « X ou plus » */
  const DROP = /\b(?:no longer (?:supported|compatible|works?)|not (?:supported|compatible)|unsupported|incompatible|drop(?:s|ped|ping)? support|won.t work|will not work|does(?:n.t| not) work)\b|plus (?:pris en charge|compatibles?|supportée?s?)|pas compatibles?/i;
  const UNDER = /(?:\b(?:older|lower|earlier|less) than|\bbelow|\bbefore|\bprior to|\bunder|<|antérieure?s? à|inférieure?s? à|avant(?: la)?)\s*(?:version )?[vV]?$/i;
  const FIX = /^(?:fix\w*|resolv\w*|corrig\w*|correct\w*)\b[^(;:—–]*$/i;
  const nrm = x => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const nn = nrm(name), out = [];
  /* lu phrase par phrase : la consigne est souvent noyée dans un paragraphe */
  const lines = [];
  const raw = [];
  let glue = false, code = false;
  String(window.__majFr(text || '')).split(/\r?\n/).forEach(l => {
    if (/^\s*(?:```|~~~)/.test(l)) { code = !code; glue = false; return; }
    if (code) return;
    /* une ligne sans puce ni titre continue la précédente (texte coupé à 80 colonnes) */
    if (glue && l.trim() && !/^\s*(?:[-*+•] |\d+[.)] |#|\||>|<)/.test(l)) raw[raw.length - 1] += ' ' + l.trim();
    else raw.push(l);
    glue = !!l.trim() && !/^\s*(?:#|\|)/.test(l);
  });
  raw.forEach(l => lines.push(...l.split(/(?<=[a-zà-ü)*\d][.!?]) +(?=[*_"«A-ZÀ-Ü])/)));
  lines.forEach(l0 => {
    const l = l0.replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/<[^>]+>/g, '').replace(/[*_`]{1,3}/g, '').replace(/^\s*(?:[-+]|\d+[.)]|#+)\s+/, '').replace(/\b(?:mobile|companion|android|ios|phone|desktop) apps?\b/gi, ' ').replace(/\s+/g, ' ').trim();
    if (!l || l.length > 400 || FIX.test(l)) return;
    const drop = DROP.test(l);
    if (!drop && NOT.test(l)) return;
    const nouns = [];
    Object.keys(ROLE).forEach(r => { ROLE[r].lastIndex = 0; let m; while ((m = ROLE[r].exec(l))) nouns.push({ r: r, i: m.index, e: m.index + m[0].length }); });
    const line = l.length > 160 ? l.slice(0, 157) + '…' : l, key = drop || KEY.test(l) || (ASK.test(l) && /\b(?:please|must|should|first|before|also|too|make sure|as well)\b|d.abord|avant|aussi/i.test(l));
    const vr = /(?:^|[^\w.])([vV]?(\d+(?:[.]\d+){1,3}(?:[-+][0-9A-Za-z.]+)?))(?![\w])/g;
    let m, hit = false;
    while (key && (m = vr.exec(l))) {
      const at = m.index + m[0].length - m[1].length, end = at + m[1].length, bef = l.slice(Math.max(0, at - 45), at), aft = l.slice(end, end + 40);
      if (/^20\d{2}[.]\d{1,2}/.test(m[2]) && (/(?:home[ -]?assistant|\bHA\b)[^\d]{0,30}$/i.test(bef) || /^[^\d]{0,25}(?:home[ -]?assistant|\bHA\b)/i.test(aft))) continue;
      /* le mot « application » ou « intégration » le plus proche dit de qui on parle */
      const b = nouns.filter(z => z.e <= at && at - z.e <= 45).sort((x, y) => y.e - x.e)[0], a = nouns.filter(z => z.i >= end && z.i - end <= 25).sort((x, y) => x.i - y.i)[0];
      const who = b || a;
      if (who ? who.r !== to : !(nn.length >= 4 && !nouns.length && nrm(l).indexOf(nn) >= 0)) continue;
      const op = drop ? '>=' : /(?:<=|≤|<|\bup to|at most|au plus|maximum)\s*[vV]?$/i.test(bef) || /^\s*(?:or|and|ou|et) (?:older|lower|earlier|below|antérieure|moins)/i.test(aft) ? '<=' : /(?:\bexactly|\bexact version|\bonly with|\bstrictement|\bexactement|uniquement avec|(?<![<>])==?)\s*(?:version )?[vV]?$/i.test(bef) || (/\b(?:exactly|exactement|only works? with|works? only with)\b/i.test(l) && !/^\s*(?:\+|or|and|ou)/i.test(aft)) ? '=' : '>=';
      hit = true;
      const under = UNDER.test(bef);
      if (drop && !under) continue;
      const old = out.filter(z => z.op === op && z.ver)[0];
      if (!old) out.push({ op: op, ver: m[2], line: line });
      else if (op === '>=' && window.__majVc(m[2], old.ver) > 0) { old.ver = m[2]; old.line = line; }
    }
    if (!hit && !/\d+[.]\d+/.test(l) && nouns.some(z => z.r === to) && BOTH.test(l) && (ASK.test(l) || SAME.test(l)) && !out.some(z => !z.ver)) out.push({ op: '', ver: '', line: line });
  });
  return out.some(z => z.ver) ? out.filter(z => z.ver) : out;
};
window.__majPrq = (reqs, hass) => {
  const cp = s => String(s == null ? '' : s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');
  const have0 = hass && hass.config ? hass.config.version : '';
  const comps = (hass && hass.config && Array.isArray(hass.config.components)) ? hass.config.components : [];
  const ups = Object.keys((hass && hass.states) || {}).filter(id => id.indexOf('update.') === 0).map(id => ({ id: id, s: hass.states[id], a: hass.states[id].attributes || {} }));
  return (reqs || []).map(r => {
    const x = { k: r.k, name: r.name, ver: r.ver, op: r.op, line: r.line, st: 'unk', have: '', note: '' };
    const lab = (r.op === '>' ? '> ' : '≥ ') + r.ver;
    if (r.k === 'core') {
      x.label = 'Home Assistant ' + lab; x.short = 'HA ' + lab; x.have = have0 || '';
      const c = window.__majVc(have0, r.ver);
      if (c === null) { x.st = 'unk'; x.note = 'version de Home Assistant illisible'; } else x.st = (r.op === '>' ? c > 0 : c >= 0) ? 'ok' : 'ko';
      return x;
    }
    const t = cp(r.name);
    let best = null;
    ups.forEach(u => {
      const tt = cp(String(u.a.title || u.a.friendly_name || '').replace(/ (mise à jour|update)$/i, ''));
      if (!tt) return;
      if (tt === t) best = u;
      else if (!best && t.length >= 5 && tt.length >= 5 && (tt.indexOf(t) >= 0 || t.indexOf(tt) >= 0)) best = u;
    });
    const dom = comps.filter(d => cp(d) === t)[0];
    x.label = r.name + (r.ver ? ' ' + lab : '') + (r.noun ? '' : '');
    x.short = r.name + (r.ver ? ' ' + lab : '');
    if (r.ver) {
      if (best && window.__majVn(best.a.installed_version)) {
        x.have = String(best.a.installed_version);
        const c = window.__majVc(x.have, r.ver);
        x.st = c === null ? 'unk' : ((r.op === '>' ? c > 0 : c >= 0) ? 'ok' : 'ko');
        if (x.st === 'ko' && best.s.state === 'on' && window.__majVc(best.a.latest_version, r.ver) >= 0) x.note = 'mise à jour disponible : ' + best.a.latest_version;
      } else if (best || dom) { x.st = 'unk'; x.have = 'installé'; x.note = 'version non vérifiable'; }
      else { x.st = 'unk'; x.note = 'composant non retrouvé chez toi'; }
    } else {
      if (best || dom) { x.st = 'ok'; x.have = best && best.a.installed_version ? String(best.a.installed_version) : 'installé'; }
      else { x.st = 'unk'; x.note = 'composant non retrouvé chez toi'; }
    }
    return x;
  });
};
window.__majE = t => String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
window.__majEditor = (schema, labels, help) => class extends HTMLElement {
  setConfig(c) { this._c = c || {}; this._r(); }
  set hass(h) { this._h = h; if (this._f) this._f.hass = h; }
  _r() {
    if (!this._f) {
      this._f = document.createElement('ha-form');
      this._f.computeLabel = s => labels[s.name] || s.name;
      this._f.computeHelper = s => help[s.name] || '';
      this._f.addEventListener('value-changed', ev => {
        ev.stopPropagation();
        this._c = ev.detail.value;
        this.dispatchEvent(new CustomEvent('config-changed', { detail: { config: this._c }, bubbles: true, composed: true }));
      });
      this.appendChild(this._f);
    }
    const dflt = {};
    schema.forEach(s => { if (s.default !== undefined && s.default !== '') dflt[s.name] = s.default; });
    this._f.hass = this._h;
    this._f.schema = schema;
    this._f.data = Object.assign({}, dflt, this._c);
  }
};

}

/* ===== collecteur ===== */
{
const G = (window.__majGH = window.__majGH || {});
G.st = G.st || { rem: null, lim: null, reset: 0, t: 0, err: '' };
G.bg = G.bg || {};
G.rate = async () => {
  if (!(await G.up())) throw new Error('intégration MAJ Watch indisponible');
  G.srvSt(await G.sv('maj_watch/status'));
  return { ok: true, status: 200, json: async () => ({ resources: { core: { limit: G.st.lim, remaining: G.st.rem, reset: G.st.reset / 1000 } } }) };
};
G.sv = async (type, extra) => {
  const ha = document.querySelector('home-assistant'), h = ha && ha.hass;
  if (!h || !h.callWS) throw new Error('hass');
  return h.callWS(Object.assign({ type: type }, extra || {}));
};
G.srvSt = s => {
  if (s && s.limit) G.st = { rem: s.remaining, lim: s.limit, reset: (s.reset || 0) * 1000, t: Date.now(), err: '' };
  if (s && Array.isArray(s.quota)) G.q = s.quota;
  G.tok = !!(s && s.authenticated);
};
G.probe = async () => {
  if (G.srv || Date.now() - (G.pt || 0) < 300000) return;
  G.pt = Date.now();
  try { const s = await G.sv('maj_watch/status'); G.srv = true; G.srvSt(s); } catch (e) { }
};
G.mk = h => ({ status: h.status, ok: h.status >= 200 && h.status < 300, json: async () => JSON.parse(h.text || 'null'), text: async () => h.text || '' });
G.fetch = async (url, init) => {
  const prio = init && init.prio !== undefined ? init.prio : 2;
  if (!(await G.up())) throw new Error('intégration MAJ Watch indisponible');
  const r = await G.sv('maj_watch/github', { path: String(url).replace('https://api.github.com/', ''), prio: prio });
  G.srvSt(r.rate);
  if (r.paused && r.status === 429) { (window.__majMkt = window.__majMkt || {}).rl = Date.now(); throw new Error('limite GitHub atteinte'); }
  return G.mk({ status: r.status, text: r.text });
};
G.tags = ['maj-prerelease-card', 'maj-fork-card', 'maj-histo-card'];
G.tick = () => {
  try {
    const ha = document.querySelector('home-assistant'), h = ha && ha.hass;
    if (!h || !h.states) return;
    const L = window.__majLive || {};
    G.tags.forEach(tag => {
      const live = L[tag] && L[tag].isConnected;
      if (live) {
        if (G.bg[tag]) { try { G.bg[tag].disconnectedCallback(); } catch (e) { } delete G.bg[tag]; }
        return;
      }
      if (!customElements.get(tag)) return;
      if (!G.bg[tag]) {
        const el = document.createElement(tag);
        el._bg = true;
        el.setConfig(tag === 'maj-histo-card' ? { days: 7 } : {});
        G.bg[tag] = el;
      }
      G.bg[tag].hass = h;
    });
    G.probe();
    if (!G.st.t || Date.now() - G.st.t > 120000) G.rate().catch(() => { });
  } catch (e) { }
};
if (!G.iv) { G.iv = setInterval(G.tick, 30000); setTimeout(G.tick, 8000); }

}

/* ===== serveur ===== */
{

const G = window.__majGH;
G.up = async () => {
  if (G.srv) return true;
  if (!G.pp || Date.now() - (G.pt || 0) > 300000) { G.pt = 0; G.pp = G.probe(); }
  try { await G.pp; } catch (e) { }
  return !!G.srv;
};
const KV_KEYS = ['majh_store', 'majp_store', 'majf_store', 'majpins', 'majnotes', 'majread', 'majtasks', 'majlinks'];
window.__majKV = {
  ws: async (hass, msg) => {
    const t = msg.type, key = msg.key;
    if (KV_KEYS.indexOf(key) >= 0 && (t === 'frontend/get_user_data' || t === 'frontend/set_user_data') && await G.up()) {
      try {
        if (t === 'frontend/get_user_data') {
          const r = await hass.callWS({ type: 'maj_watch/kv_get', key: key });
          if (r && r.value != null) return { value: r.value };
          const old = await hass.callWS(msg);
          if (old && old.value != null) { try { await hass.callWS({ type: 'maj_watch/kv_set', key: key, value: old.value }); } catch (e) { } }
          return old;
        }
        await hass.callWS({ type: 'maj_watch/kv_set', key: key, value: msg.value });
        return null;
      } catch (e) { }
    }
    return hass.callWS(msg);
  },
  /* modifie quelques éléments côté serveur sans écraser ceux ajoutés depuis un autre appareil */
  patch: async (hass, key, set, del) => {
    if (!(await G.up())) return null;
    try { const r = await hass.callWS({ type: 'maj_watch/kv_patch', key: key, set: set || {}, delete: del || [] }); return r && r.value ? r.value : null; } catch (e) { return null; }
  }
};
const P = window.__majPins = {
  s: {}, subs: new Set(), ld: false,
  has: k => !!P.s[k],
  hass: () => { const ha = document.querySelector('home-assistant'); return ha && ha.hass; },
  fire: () => P.subs.forEach(el => { try { if (el.isConnected) el._render(); } catch (e) { } }),
  load: async () => {
    if (P.ld || P.lp) return;
    const h = P.hass(); if (!h) return;
    P.lp = true;
    try { const r = await window.__majKV.ws(h, { type: 'frontend/get_user_data', key: 'majpins' }); P.s = (r && r.value && r.value.p) || {}; P.ld = true; P.fire(); N.load(); R.load(); T.load(); LK.load(); } catch (e) { }
    P.lp = false;
  },
  toggle: async k => {
    const on = !P.s[k], set = {};
    if (on) P.s[k] = set[k] = Date.now(); else delete P.s[k];
    P.fire();
    const h = P.hass(); if (!h) return;
    const r = await window.__majKV.patch(h, 'majpins', set, on ? [] : [k]);
    if (r) { P.s = r.p || {}; P.fire(); }
    else window.__majKV.ws(h, { type: 'frontend/set_user_data', key: 'majpins', value: { v: 1, p: P.s } }).catch(() => { });
  }
};
window.__majPinBtn = (key, mode) => {
  const on = P.has(key), att = mode === 'maj' ? 'data-maj="pin" data-mid="' + window.__majE(key) + '"' : 'data-act="pin" data-k="' + window.__majE(key) + '"';
  const st = on
    ? 'gap:3px;height:18px;padding:0 7px 0 4px;border-radius:9px;font-size:10px;font-weight:800;white-space:nowrap;color:var(--text-primary-color, #fff);background:var(--primary-color);border:1px solid var(--primary-color)'
    : 'width:22px;height:18px;border-radius:9px;color:var(--primary-color);background:color-mix(in srgb, var(--primary-color) 8%, transparent);border:1px solid color-mix(in srgb, var(--primary-color) 45%, transparent);box-sizing:border-box';
  return '<span ' + att + ' title="' + (on ? 'Désépingler' : 'Épingler en haut de la liste') + '" style="cursor:pointer;user-select:none;touch-action:manipulation;display:inline-flex;align-items:center;justify-content:center;' + st + '"><ha-icon icon="' + (on ? 'mdi:pin' : 'mdi:pin-outline') + '" style="display:flex;--mdc-icon-size:13px;width:13px;height:13px"></ha-icon>' + (on ? 'Épinglé' : '') + '</span>';
};
window.__majPinRow = on => on ? 'background:color-mix(in srgb, var(--primary-color) 9%, transparent);box-shadow:inset 0 0 0 1px color-mix(in srgb, var(--primary-color) 35%, transparent);border-radius:0 8px 8px 0;' : '';

const N = window.__majUN = {
  s: {}, subs: new Set(), ld: false,
  hass: () => P.hass(),
  fire: () => { N.subs.forEach(el => { try { if (el.isConnected) el._render(); } catch (e) { } }); P.fire(); },
  load: async () => {
    if (N.ld || N.lp) return;
    const h = P.hass(); if (!h) return;
    N.lp = true;
    try { const r = await window.__majKV.ws(h, { type: 'frontend/get_user_data', key: 'majnotes' }); N.s = (r && r.value && r.value.n) || {}; N.ld = true; N.fire(); } catch (e) { }
    N.lp = false;
  },
  get: k => (N.s[k] && N.s[k].t) || '',
  save: (k, t) => {
    t = String(t || '').trim().slice(0, 500);
    if (t) N.s[k] = { t: t, at: Math.floor(Date.now() / 1000) }; else delete N.s[k];
    N.fire();
    const h = P.hass(); if (!h) return;
    const set = {}; if (t) set[k] = N.s[k];
    window.__majKV.patch(h, 'majnotes', set, t ? [] : [k]).then(r => {
      if (r) { N.s = r.n || {}; N.fire(); }
      else window.__majKV.ws(h, { type: 'frontend/set_user_data', key: 'majnotes', value: { v: 1, n: N.s } }).catch(() => { });
    });
  },
  edit: k => {
    const old = document.getElementById('maj-note-dlg'); if (old) old.remove();
    const w = document.createElement('div'); w.id = 'maj-note-dlg';
    w.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center;padding:16px';
    const b = document.createElement('div');
    b.style.cssText = 'width:100%;max-width:420px;box-sizing:border-box;padding:14px;border-radius:14px;background:var(--card-background-color,#fff);color:var(--primary-text-color,#000);box-shadow:0 8px 30px rgba(0,0,0,.4)';
    const bt = 'cursor:pointer;touch-action:manipulation;padding:7px 14px;border-radius:14px;font-size:12.5px;font-weight:800;border:0;';
    b.innerHTML = '<div style="font-size:13px;font-weight:800;margin-bottom:8px">Note sur ' + window.__majE(k.replace(/^(upd|repo):/, '')) + '</div><textarea rows="4" maxlength="500" style="width:100%;box-sizing:border-box;font-size:13px;border-radius:8px;border:1px solid var(--divider-color);padding:8px;background:var(--card-background-color);color:var(--primary-text-color)"></textarea><div style="display:flex;gap:8px;justify-content:flex-end;margin-top:10px"><button data-n="x" style="' + bt + 'background:transparent;color:var(--secondary-text-color)">Annuler</button>' + (N.get(k) ? '<button data-n="d" style="' + bt + 'background:hsl(6,85%,56%);color:#fff">Supprimer</button>' : '') + '<button data-n="s" style="' + bt + 'background:var(--primary-color);color:#fff">Enregistrer</button></div>';
    const ta = b.querySelector('textarea'); ta.value = N.get(k);
    b.addEventListener('click', ev => {
      const t = ev.target.closest && ev.target.closest('[data-n]'); if (!t) return;
      const a = t.getAttribute('data-n');
      if (a === 's') N.save(k, ta.value); else if (a === 'd') N.save(k, '');
      w.remove();
    });
    w.addEventListener('click', ev => { if (ev.target === w) w.remove(); });
    w.appendChild(b); document.body.appendChild(w);
    setTimeout(() => { try { ta.focus(); } catch (e) { } }, 50);
  }
};
window.__majNoteBtn = (key, mode) => {
  const on = !!N.get(key), att = mode === 'maj' ? 'data-maj="note" data-mid="' + window.__majE(key) + '"' : 'data-act="note" data-k="' + window.__majE(key) + '"';
  return '<span ' + att + ' title="' + (on ? 'Modifier la note' : 'Ajouter une note') + '" style="cursor:pointer;user-select:none;touch-action:manipulation;display:inline-flex;align-items:center;justify-content:center;width:20px;height:18px;border-radius:9px;color:' + (on ? 'var(--primary-color)' : 'var(--secondary-text-color)') + ';background:' + (on ? 'color-mix(in srgb, var(--primary-color) 16%, transparent)' : 'transparent') + '"><ha-icon icon="mdi:note-text" style="display:flex;--mdc-icon-size:14px;width:14px;height:14px"></ha-icon></span>';
};
window.__majNoteHtml = key => {
  const t = N.get(key); if (!t) return '';
  return '<div style="flex:0 0 100%;box-sizing:border-box;margin-top:2px;padding:3px 8px;border-left:3px solid var(--primary-color);border-radius:4px;font-size:11.5px;line-height:1.35;white-space:pre-wrap;color:var(--primary-text-color);background:color-mix(in srgb, var(--primary-color) 8%, transparent)">' + window.__majE(t) + '</div>';
};
window.__majNoteFor = (id, url) => {
  if (N.get('upd:' + id)) return N.get('upd:' + id);
  const m = /github[.]com[/]([^/\s]+)[/]([^/#?\s]+)/i.exec(String(url || ''));
  if (!m) return '';
  const full = (m[1] + '/' + m[2].replace(/[.]git$/, '')).toLowerCase(), k = Object.keys(N.s).filter(x => x.indexOf('repo:') === 0 && x.slice(5).toLowerCase() === full)[0];
  return k ? N.get(k) : '';
};
const mkKV = (key, field) => {
  const S = { s: {}, subs: new Set(), ld: false, t: 0 };
  S.fire = () => { S.subs.forEach(el => { try { if (el.isConnected) el._render(); } catch (e) { } }); P.fire(); };
  S.load = async () => {
    if (S.lp || (S.ld && Date.now() - S.t < 60000)) return;
    const h = P.hass(); if (!h) return;
    S.lp = true; S.t = Date.now();
    try {
      const r = await window.__majKV.ws(h, { type: 'frontend/get_user_data', key: key }), n = (r && r.value && r.value[field]) || {};
      const ch = !S.ld || JSON.stringify(n) !== JSON.stringify(S.s);
      S.s = n; S.ld = true; if (ch) S.fire();
    } catch (e) { }
    S.lp = false;
  };
  S.save = () => {
    S.fire();
    const h = P.hass(), v = { v: 1 }; v[field] = S.s;
    if (h) window.__majKV.ws(h, { type: 'frontend/set_user_data', key: key, value: v }).catch(() => { });
  };
  /* enregistre seulement les éléments modifiés (les autres appareils gardent les leurs) */
  S.patch = async (set, del) => {
    S.fire();
    const h = P.hass(); if (!h) return;
    const r = await window.__majKV.patch(h, key, set, del);
    if (r) { S.s = r[field] || {}; S.t = Date.now(); S.fire(); } else S.save();
  };
  return S;
};
window.__majToast = msg => { const ha = document.querySelector('home-assistant'); if (ha) ha.dispatchEvent(new CustomEvent('hass-notification', { detail: { message: msg }, bubbles: true, composed: true })); };
/* Dépôt d'origine d'une application choisi à la main (majlinks, clé up:<entité>) : il passe avant le lien lu dans le changelog de l'app, qui reste le repli.
   Aides au choix : suggestion du Superviseur (adresse du projet de l'app) et d'une IA, toutes deux vérifiées sur GitHub avant d'être proposées. */
window.__majUpM = {
  edit: null, ai: {}, sup: {},
  man: id => String(((window.__majLinks && window.__majLinks.s) || {})['up:' + id] || ''),
  muted: id => !!(((window.__majLinks && window.__majLinks.s) || {})['nl:' + id]),
  ref: (id, text, inst, ver, own) => {
    const repo = window.__majUpM.man(id);
    if (!repo) return window.__majUpRef(text, inst, ver, own);
    const lo = window.__majVn(inst);
    let best = '';
    String(text || '').split(String.fromCharCode(10)).forEach(l => {
      const h = /^\s*#{1,6}\s*\[?\s*(?:version\s*)?[vV]?(\d+(?:[.]\d+)+)/.exec(l);
      if (!h || (lo && !(window.__majVc(h[1], inst) > 0)) || (window.__majVn(ver) && window.__majVc(h[1], ver) > 0)) return;
      if (!best || window.__majVc(h[1], best) > 0) best = h[1];
    });
    return { repo: repo, v: best, tag: '', latest: true, man: true, url: 'https://github.com/' + repo + '/releases' };
  },
  /* nom et identifiant Supervisor de l'app */
  who: (hh, id) => {
    const a = ((hh.states[id] || {}).attributes) || {}, m = /[/]api[/]hassio[/]addons[/]([^/]+)[/]/.exec(String(a.entity_picture || ''));
    return { slug: m ? m[1] : '', name: String(a.friendly_name || id).replace(/\s*(?:mise à jour|update)\s*$/i, '') };
  },
  /* adresse du projet déclarée par le Superviseur, gardée si c'est un dépôt GitHub qui publie des releases */
  supLoad: (hh, id, done) => {
    const U = window.__majUpM;
    if (U.sup[id]) return;
    const w = U.who(hh, id);
    if (!w.slug) return;
    U.sup[id] = { loading: true };
    hh.callWS({ type: 'supervisor/api', endpoint: '/addons/' + w.slug + '/info', method: 'get' }).then(async r => {
      const d = (r && r.data) || r || {}, m = /github[.]com[/]([\w.-]+[/][\w.-]+?)(?:[.]git)?(?:[/#?]|$)/i.exec(String(d.url || ''));
      const o = { repo: m ? m[1] : '', url: String(d.url || '') };
      if (o.repo) o.chk = await window.__majDock.aiCheck(o.repo).catch(er => ({ ok: false, why: window.__majErr(er) }));
      U.sup[id] = o; done();
    }).catch(() => { U.sup[id] = { none: true }; done(); });
  },
  html: (id, mode, k, up, isApp) => {
    if (!isApp) return '';
    const E = window.__majE, U = window.__majUpM, man = U.man(id), ex = ' data-uid="' + E(id) + '"';
    const sm = 'font-size:11px;color:var(--secondary-text-color);margin-top:6px', lk = 'cursor:pointer;color:var(--primary-color);text-decoration:underline;touch-action:manipulation';
    const cur = man || (up && up.repo) || '';
    if (U.edit === id) {
      const sp = U.sup[id] || {}, S = U.ai[id] || {}, ais = window.__majAiList();
      let help = '';
      if (sp.loading) help += '<div style="margin-top:6px">Lecture du projet déclaré par le Superviseur…</div>';
      else if (sp.repo && sp.chk && sp.chk.ok && sp.repo.toLowerCase() !== cur.toLowerCase()) help += '<div style="margin-top:6px;padding:6px 8px;border-radius:8px;background:color-mix(in srgb, hsl(205, 85%, 55%) 12%, transparent)"><b>Le Superviseur indique : ' + E(sp.repo) + '</b><br>Vérifié sur GitHub : ' + sp.chk.n + ' release(s), dernière ' + E(sp.chk.last) + '. <span ' + mAtt(mode, 'upsup', k, ex) + ' style="' + lk + ';font-weight:700">Utiliser</span></div>';
      else if (sp.repo && sp.chk && !sp.chk.ok) help += '<div style="margin-top:6px">Le Superviseur indique ' + E(sp.repo) + ', mais ce dépôt ' + E(sp.chk.why) + '.</div>';
      if (S.loading) help += '<div style="margin-top:6px">' + E(S.name) + ' cherche le projet de cette app…</div>';
      else if (S.err) help += '<div style="margin-top:6px">IA : ' + E(S.err) + '</div>';
      else if (S.res) {
        const q = S.res, good = q.repo && q.chk && q.chk.ok;
        help += '<div style="margin-top:6px;padding:6px 8px;border-radius:8px;background:color-mix(in srgb, hsl(205, 85%, 55%) 12%, transparent)">'
          + (good ? '<b>' + E(S.name) + ' propose : ' + E(q.repo) + '</b><br>Vérifié sur GitHub : ' + q.chk.n + ' release(s), dernière ' + E(q.chk.last) + '.' : (q.repo ? E(S.name) + ' propose ' + E(q.repo) + ', mais ce dépôt ' + E((q.chk || {}).why || 'est introuvable') + '. Non retenu.' : E(S.name) + ' n’a rien trouvé de sûr.'))
          + '<div style="margin-top:5px;display:flex;gap:10px">' + (good ? '<span ' + mAtt(mode, 'upuse', k, ex) + ' style="' + lk + ';font-weight:700">Utiliser</span><span ' + mAtt(mode, 'upign', k, ex) + ' style="' + lk + '">Ignorer</span>' : '<span ' + mAtt(mode, 'upign', k, ex) + ' style="' + lk + '">Fermer</span>') + '</div></div>';
      }
      const aib = ais.length && !S.loading ? '<div style="margin-top:6px">Demander à l’IA : ' + ais.map(z => '<span ' + mAtt(mode, 'upai', k, ex + ' data-ai="' + E(z.id) + '"') + ' style="' + lk + ';margin-right:8px">' + E(z.name) + '</span>').join('') + '</div>' : '';
      return '<div style="' + sm + '"><div style="margin-bottom:4px">Dépôt GitHub du projet d’origine (<b>owner/nom</b> ou son adresse) :</div><div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center">'
        + '<input data-upin value="' + E(cur) + '" placeholder="owner/nom" autocapitalize="off" autocorrect="off" spellcheck="false" style="flex:1 1 150px;min-width:0;box-sizing:border-box;padding:6px 8px;border-radius:8px;border:1px solid var(--divider-color);background:var(--card-background-color);color:var(--primary-text-color);font-size:13px">'
        + '<span ' + mAtt(mode, 'upok', k, ex) + ' style="' + lk + ';font-weight:700">Enregistrer</span><span ' + mAtt(mode, 'upno', k, ex) + ' style="' + lk + '">Annuler</span>'
        + (man ? '<span ' + mAtt(mode, 'uprm', k, ex) + ' style="' + lk + '">Retirer mon choix</span>' : '') + '</div>' + aib + help + '</div>';
    }
    return '<div style="' + sm + '">' + (cur ? 'Changelog d’origine : <b>' + E(cur) + '</b> (' + (man ? 'choisi par toi' : 'lu dans le changelog de l’app') + ') · ' : 'Aucun projet d’origine détecté · ') + '<span ' + mAtt(mode, 'uppick', k, ex) + ' style="' + lk + '">' + (cur ? 'Changer' : 'Choisir le dépôt') + '</span></div>';
  },
  /* done(true) = le dépôt a changé : la carte relit le changelog d'origine ; done(false) = simple réaffichage */
  act: async (hh, a, el, done) => {
    const U = window.__majUpM, id = el.getAttribute('data-uid'), save = async (v, msg) => { await window.__majLinks.patch({ ['up:' + id]: v }, []); U.edit = null; delete U.ai[id]; window.__majToast(msg + v); done(true); };
    if (a === 'nlmute') { await window.__majLinks.patch({ ['nl:' + id]: '1' }, []); done(false); return; }
    if (a === 'nlon') { await window.__majLinks.patch({}, ['nl:' + id]); done(false); return; }
    if (a === 'uppick') { U.edit = id; done(false); U.supLoad(hh, id, () => done(false)); return; }
    if (a === 'upno') { U.edit = null; done(false); return; }
    if (a === 'upign') { delete U.ai[id]; done(false); return; }
    if (a === 'upai') {
      const ai = el.getAttribute('data-ai'), nm = (window.__majAiList().filter(z => z.id === ai)[0] || { name: ai }).name, w = U.who(hh, id);
      U.ai[id] = { loading: true, name: nm }; done(false);
      try {
        const q = await window.__majDock.aiAsk(hh, ai, w.name + (w.slug ? ' (' + w.slug + ')' : ''), 'app');
        if (q.repo) q.chk = await window.__majDock.aiCheck(q.repo).catch(er => ({ ok: false, why: window.__majErr(er) }));
        U.ai[id] = { res: q, name: nm };
      } catch (er) { U.ai[id] = { err: window.__majErr(er), name: nm }; }
      done(false); return;
    }
    if (a === 'upuse') { const q = (U.ai[id] || {}).res; if (q && q.repo && q.chk && q.chk.ok) await save(q.repo, 'Dépôt d’origine enregistré : '); return; }
    if (a === 'upsup') { const q = U.sup[id]; if (q && q.repo && q.chk && q.chk.ok) await save(q.repo, 'Dépôt d’origine enregistré : '); return; }
    if (a === 'uprm') { await window.__majLinks.patch({}, ['up:' + id]); U.edit = null; window.__majToast('Choix retiré : le lien du changelog de l’app est de nouveau utilisé.'); done(true); return; }
    const i = el.parentElement && el.parentElement.querySelector('[data-upin]'), raw = i ? String(i.value).trim() : '';
    const m = /^(?:https?:[/][/])?(?:www[.])?(?:github[.]com[/])?([\w.-]+[/][\w.-]+?)(?:[.]git)?(?:[/#?].*)?$/i.exec(raw);
    if (!m) { window.__majToast('Écris le dépôt sous la forme owner/nom.'); return; }
    await save(m[1], 'Dépôt d’origine enregistré : ');
  }
};
/* Bandeau « changelog non trouvé » : ni détecté, ni désigné, à chercher à la main (apps et conteneurs) */
window.__majNoLog = (why, links, id, mode, k) => {
  const E = window.__majE, ex = ' data-uid="' + E(id || '') + '"', lk = 'cursor:pointer;color:var(--primary-color);text-decoration:underline;touch-action:manipulation';
  if (id && window.__majUpM.muted(id)) return '<div style="margin:0 0 6px;font-size:10.5px;color:var(--secondary-text-color)">Bandeau « changelog non trouvé » masqué pour cet élément · <span ' + mAtt(mode, 'nlon', k, ex) + ' style="' + lk + '">Le réafficher</span></div>';
  return '<div style="display:flex;flex-wrap:wrap;align-items:center;gap:4px 10px;margin:0 0 6px;padding:6px 9px;border-radius:10px;font-size:11px;line-height:1.4;color:var(--primary-text-color);background:color-mix(in srgb, hsl(38, 95%, 50%) 16%, transparent);border:1px solid color-mix(in srgb, hsl(38, 95%, 50%) 40%, transparent)">'
    + '<ha-icon icon="mdi:magnify" style="--mdc-icon-size:15px;flex:none;color:hsl(38, 90%, 42%)"></ha-icon>'
    + '<span style="flex:1;min-width:160px"><b>Changelog non trouvé</b> : ' + E(why) + '. À chercher à la main, ou à désigner avec « Choisir le dépôt » plus bas.</span>'
    + (links || []).filter(l => l && /^https:[/][/]/.test(l.u || '')).map(l => '<a href="' + E(l.u) + '" target="_blank" rel="noopener noreferrer" style="color:var(--primary-color);font-weight:700;text-decoration:underline">' + E(l.t) + '</a>').join('')
    + (id ? '<span ' + mAtt(mode, 'nlmute', k, ex) + ' style="' + lk + ';font-size:10.5px;color:var(--secondary-text-color)">Ne plus signaler</span>' : '') + '</div>';
};
const mAtt = (mode, act, key, extra) => (mode === 'maj' ? 'data-maj="' + act + '" data-mid="' : 'data-act="' + act + '" data-k="') + window.__majE(key) + '"' + (extra || '');
const mIc = (i, s) => '<ha-icon icon="' + i + '" style="display:flex;--mdc-icon-size:' + s + 'px;width:' + s + 'px;height:' + s + 'px"></ha-icon>';

/* « Lu » : grise la ligne (et, pour une mise à jour en attente, la marque prête dans Update Manager) */
const R = window.__majRead = mkKV('majread', 'r');
R.has = k => !!R.s[k];
R.toggle = k => {
  const on = !R.s[k], set = {};
  if (on) { R.s[k] = set[k] = Math.floor(Date.now() / 1000); R.patch(set, []); } else { delete R.s[k]; R.patch({}, [k]); }
  return on;
};
window.__majReadBtn = (key, mode) => {
  const on = R.has(key);
  const st = on
    ? 'gap:3px;padding:0 7px 0 4px;font-size:10px;font-weight:800;white-space:nowrap;color:var(--card-background-color, #fff);background:var(--secondary-text-color);border:1px solid var(--secondary-text-color)'
    : 'width:22px;color:var(--secondary-text-color);background:transparent;border:1px solid color-mix(in srgb, var(--secondary-text-color) 45%, transparent);box-sizing:border-box';
  return '<span ' + mAtt(mode, 'read', key) + ' title="' + (on ? 'Marquer non lu' : 'Marquer lu') + '" style="cursor:pointer;user-select:none;touch-action:manipulation;display:inline-flex;align-items:center;justify-content:center;height:18px;border-radius:9px;' + st + '">' + mIc(on ? 'mdi:eye-check' : 'mdi:eye-outline', 13) + (on ? 'Lu' : '') + '</span>';
};
window.__majReadRow = on => on ? 'opacity:.5;filter:grayscale(1);' : '';
/* « Tout lu » / « Rien lu » : agit sur les éléments affichés dans la carte (après filtre) */
R.bulk = (keys, on) => {
  const now = Math.floor(Date.now() / 1000), set = {}, del = [];
  keys.forEach(k => { if (on) { if (!R.s[k]) { R.s[k] = set[k] = now; } } else if (R.s[k]) { delete R.s[k]; del.push(k); } });
  if (Object.keys(set).length || del.length) R.patch(set, del);
  return { set: Object.keys(set), del: del };
};
/* Liens application + intégration compagnon (manuels ; une valeur vide = délié volontairement) */
const LK = window.__majLinks = mkKV('majlinks', 'l');
/* ===== paires application + intégration compagnon, communes à toutes les cartes ===== */
window.__majGrp = (hass, s) => {
  const RG = hass.entities || {}, DV = hass.devices || {};
  const id = s.entity_id, a = s.attributes || {}, r = RG[id] || {};
  const pl = String(r.platform || '');
  const dv = r.device_id ? DV[r.device_id] : null;
  const md = dv && dv.model ? String(dv.model).toLowerCase() : '';
  if (pl === 'hassio') return /^update[.]home_assistant_(core|supervisor|operating_system|host)/.test(id) ? 'ha' : 'app';
  if (pl === 'marketplace' || pl === 'hacs') {
    if (md === 'integration') return 'mkint';
    if (md === 'plugin' || md === 'theme' || md === 'lovelace' || md === 'dashboard') return 'dash';
    if (!md && String(a.entity_picture || '').indexOf('/api/brands/') === 0) return 'mkint';
    return md ? 'mkoth' : 'dash';
  }
  if (a.device_class === 'firmware') return 'fw';
  return 'off';
};
window.__majRole = (hass, st) => { const g = window.__majGrp(hass, st); return g === 'app' ? 'app' : (g === 'dash' ? 'dash' : 'int'); };
window.__majRoles = { app: ['Application', 'mdi:package-variant-closed', 'hsl(188, 70%, 42%)', 'l’application'], int: ['Intégration', 'mdi:puzzle-outline', 'hsl(280, 60%, 58%)', 'l’intégration'], dash: ['Carte', 'mdi:view-dashboard-outline', 'hsl(262, 70%, 58%)', 'la carte'] };
/* détection par nom ou dépôt GitHub, puis liens manuels. Renvoie { COMP: id -> l'autre, PRIM: id -> élément principal } */
window.__majPairs = (hass, auto) => {
  const normN = x => String(x == null ? '' : x).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[(][^)]*[)]/g, ' ').replace(/\b(mise a jour|update|add-?on|addon|app|application|integration|home assistant|hacs)\b/g, ' ').replace(/[^a-z0-9]/g, '');
  const repoN = st => { const m = String((st.attributes || {}).release_url || '').match(/github[.]com[/][^/]+[/]([^/#?]+)/); return m ? normN(m[1].replace(/^(hassio-)?(addon|app|ha)-/i, '').replace(/[-_]/g, ' ')) : ''; };
  const COMP = {}, PRIM = {};
  if (!hass || !hass.states) return { COMP: COMP, PRIM: PRIM };
  if (auto === undefined) auto = window.__majCfgGet('maj-updates-card').auto_pairs !== false;
  window.__majLinks.load();
  const allU = Object.keys(hass.states).filter(id => id.indexOf('update.') === 0).map(id => hass.states[id]), grpOf = x => window.__majGrp(hass, x);
  const lnk = (window.__majLinks && window.__majLinks.s) || {};
  const unl = x => { const o = COMP[x]; if (o) { delete COMP[o]; delete PRIM[o]; } delete COMP[x]; delete PRIM[x]; };
  const link = (a, b) => { COMP[a] = b; COMP[b] = a; PRIM[a] = a; PRIM[b] = a; };
  if (auto) {
    const apps = allU.filter(x => grpOf(x) === 'app'), ints = allU.filter(x => { const g = grpOf(x); return g !== 'app' && g !== 'ha' && g !== 'fw'; });
    const cand = {}, inv = {};
    /* noms normalisés une seule fois par élément (avant : une fois par couple application × intégration, très lent avec beaucoup de mises à jour) */
    const iKeys = ints.map(I => ({ id: I.entity_id, ki: normN((I.attributes || {}).title || (I.attributes || {}).friendly_name), kr: repoN(I) }));
    apps.forEach(A => {
      const ka = normN((A.attributes || {}).title || (A.attributes || {}).friendly_name);
      if (ka.length < 4) return;
      cand[A.entity_id] = iKeys.filter(I => I.ki === ka || I.kr === ka || (Math.min(I.ki.length, ka.length) >= 8 && (I.ki.indexOf(ka) === 0 || ka.indexOf(I.ki) === 0))).map(I => I.id);
      cand[A.entity_id].forEach(i => { (inv[i] = inv[i] || []).push(A.entity_id); });
    });
    Object.keys(cand).forEach(a => { if (cand[a].length === 1 && inv[cand[a][0]].length === 1) link(a, cand[a][0]); });
  }
  Object.keys(lnk).forEach(a => {
    const b = lnk[a];
    if (!hass.states[a]) return;
    unl(a);
    if (b && hass.states[b]) { unl(b); link(a, b); }
  });
  return { COMP: COMP, PRIM: PRIM };
};
/* une paire compte pour un seul élément */
window.__majPairUniq = (P, ids) => { const u = {}; ids.forEach(id => { u[P.PRIM[id] || id] = 1; }); return Object.keys(u).length; };
/* les deux éléments d'une paire, l'application d'abord */
window.__majPairOrd = (hass, P, id) => {
  const s = hass.states[id], c = hass.states[P.COMP[id]];
  if (!s || !c) return null;
  const a = window.__majRole(hass, s) === 'app', b = window.__majRole(hass, c) === 'app';
  return b && !a ? [c, s] : (a || P.PRIM[id] === id ? [s, c] : [c, s]);
};
const pMx = c => 'color-mix(in srgb, ' + c + ' 85%, var(--primary-text-color))';
window.__majPairPill = () => '<span style="display:inline-flex;flex:none;align-items:center;gap:3px;padding:0 6px 0 4px;border-radius:8px;font-size:9.5px;font-weight:800;line-height:15px;white-space:nowrap;color:' + pMx('hsl(188, 70%, 42%)') + ';background:color-mix(in srgb, hsl(188, 70%, 42%) 16%, transparent)">' + mIc('mdi:link-variant', 11) + 'Liée</span>';
/* nom suivi de la pastille « Liée » : le nom passe à la ligne au lieu d'être coupé, et la pastille reste collée au dernier mot */
window.__majPairName = name => {
  const w = String(name == null ? '' : name).trim().split(/\s+/), last = w.pop() || '', E = window.__majE, p = window.__majPairPill().replace('display:inline-flex', 'display:inline-flex;vertical-align:middle;margin:-2px 0 0 6px');
  return (w.length ? E(w.join(' ')) + ' ' : '') + '<span style="' + (last.length > 16 ? 'overflow-wrap:anywhere' : 'white-space:nowrap') + '">' + E(last) + p + '</span>';
};
/* une ligne « Application 1.0 → 1.1 » ; html = partie droite */
window.__majRoleLine = (role, html) => { const R = window.__majRoles[role]; return '<div style="display:flex;align-items:flex-start;gap:5px;font-size:11.5px;line-height:1.45;color:var(--secondary-text-color)"><span style="flex:none;display:flex;margin-top:1px;color:' + pMx(R[2]) + '">' + mIc(R[1], 14) + '</span><span style="flex:none;width:68px">' + R[0] + '</span><span style="min-width:0;overflow-wrap:anywhere">' + html + '</span></div>'; };
/* versions actuelles des deux éléments d'une paire (vide si l'élément n'a pas de compagnon) */
window.__majPairLines = (hass, P, id) => {
  const two = window.__majPairOrd(hass, P, id), E = window.__majE;
  return !two ? '' : two.map(x => { const a = x.attributes || {}; return window.__majRoleLine(window.__majRole(hass, x), E(a.installed_version || '?') + (x.state === 'on' ? ' → <b style="color:' + pMx('hsl(38, 95%, 50%)') + '">' + E(a.latest_version || '?') + '</b>' : (a.skipped_version ? (window.__majLinks.s['wait:' + x.entity_id] ? ' · en attente de l’autre' : ' · ' + E(a.skipped_version) + ' ignorée') : ' · à jour'))); }).join('');
};
/* une version demandée (r, voir __majPairReqs) comparée à ce que l'autre a : t = { inst, lat, both: une mise à jour l'attend } */
window.__majNeed = (r, rf, rt, t) => {
  const okv = ver => { const k = window.__majVc(ver, r.ver); return k === null ? null : (r.op === '=' ? k === 0 : (r.op === '<=' ? k <= 0 : k >= 0)); };
  const now = r.ver ? okv(t.inst) : !t.both, next = r.ver ? okv(t.lat) : true, both = t.both;
  const st = now === null ? 'unk' : (now ? 'ok' : (both && next ? 'soon' : 'ko'));
  const a = window.__majRoles[rf][3], b = window.__majRoles[rt][3], op = { '>=': ' ≥ ', '<=': ' ≤ ', '=': ' exactement en ' }[r.op];
  return { st: st, line: r.line, rf: rf, rt: rt, ver: r.ver || '', op: r.ver ? op : '', label: r.ver ? (a.charAt(0).toUpperCase() + a.slice(1)) + ' demande ' + b + op + r.ver : (a.charAt(0).toUpperCase() + a.slice(1)) + ' demande de mettre aussi à jour ' + b,
    sub: st === 'ok' ? (both && next === false ? 'Déjà rempli (tu as ' + t.inst + '), mais la ' + t.lat + ' ne conviendrait plus : n’installe pas les deux.' : (r.ver ? 'Déjà rempli : tu as ' + t.inst + '.' : 'L’autre est déjà à jour.')) : st === 'soon' ? (r.ver ? 'Tu as ' + t.inst + ' : rempli avec la ' + t.lat + ', donc installe les deux.' : 'Installe les deux.') : st === 'unk' ? 'À vérifier : version installée illisible.' : 'Tu as ' + t.inst + (both ? ' et la ' + t.lat + ' disponible ne convient pas.' : ' et aucune mise à jour ne convient pour l’instant : mieux vaut attendre.'), warn: st === 'ok' && both && next === false };
};
/* demandes identiques réunies : même phrase répétée, ou les deux éléments qui se demandent la même chose */
window.__majNeedMerge = list => {
  const out = [];
  list.forEach(x => {
    const y = out.filter(o => o.st === x.st && !o.warn === !x.warn && o.op === x.op && o.ver === x.ver)[0];
    if (!y) { out.push(Object.assign({}, x, { lines: [x.line], subs: [x.sub] })); return; }
    if (y.lines.indexOf(x.line) < 0) y.lines.push(x.line);
    if (y.subs.indexOf(x.sub) < 0) y.subs.push(x.sub);
    if (y.two || y.label === x.label) return;
    y.two = true;
    const a = window.__majRoles[y.rf][3], b = window.__majRoles[x.rf][3], who = a === b ? 'Les deux' : a.charAt(0).toUpperCase() + a.slice(1) + ' et ' + b;
    y.label = who + (y.ver ? ' demandent chacune l’autre en version' + y.op + y.ver : ' demandent à être mises à jour ensemble');
  });
  return out;
};
/* entité d'une clé « upd:<entité> » ou « repo:<dépôt> » */
window.__majKeyEnt = (hass, k) => {
  if (!hass) return null;
  if (k.indexOf('upd:') === 0) return hass.states[k.slice(4)] ? k.slice(4) : null;
  const full = 'github.com/' + k.slice(5).toLowerCase();
  return Object.keys(hass.states).filter(id => { const u = id.indexOf('update.') === 0 ? String((hass.states[id].attributes || {}).release_url || '').toLowerCase() : '', i = u.indexOf(full); return i >= 0 && !/[\w.-]/.test(u.charAt(i + full.length)) && window.__majGrp(hass, hass.states[id]) !== 'app'; })[0] || null;
};
window.__majPairCss = (() => { const C = 'hsl(188, 70%, 42%)', mx = pMx; return `.majp{container-type:inline-size}.majp-both{margin-top:4px;padding:8px 10px 10px;border-radius:10px;border:1.5px solid ${C};background:color-mix(in srgb, ${C} 9%, transparent)}.majp-h{display:flex;align-items:center;gap:6px;margin-bottom:8px;font-size:11px;font-weight:800;letter-spacing:.4px;text-transform:uppercase;color:${mx(C)}}.majp-x{margin-left:auto;display:inline-flex;align-items:center;gap:4px;padding:4px 2px;font-size:11.5px;letter-spacing:0;text-transform:none;cursor:pointer;touch-action:manipulation;user-select:none}.majp-g{display:grid;grid-template-columns:1fr 1fr;gap:6px}.majp-b{display:flex;align-items:center;justify-content:center;gap:6px;min-height:38px;box-sizing:border-box;padding:4px 6px;border-radius:7px;border:1.5px solid ${C};font-size:12px;line-height:1.2;font-weight:800;text-align:center;cursor:pointer;touch-action:manipulation;user-select:none;color:${mx(C)};background:var(--card-background-color)}.majp-b.f{grid-column:1/-1;min-height:42px;font-size:13px;color:#fff;background:hsl(188, 75%, 32%);border-color:hsl(188, 75%, 32%)}.majp-need{display:flex;align-items:flex-start;gap:8px;margin-bottom:8px;padding:8px 10px;border-radius:8px;border:1.5px solid var(--nc);background:color-mix(in srgb, var(--nc) 16%, var(--card-background-color));color:var(--primary-text-color)}.majp-tabs{display:flex;gap:4px;margin:10px 0 8px;padding:4px;border-radius:12px;background:color-mix(in srgb, var(--primary-text-color) 9%, transparent)}.majp-t{flex:1;min-width:0;display:flex;align-items:center;justify-content:center;gap:5px;min-height:38px;border-radius:9px;font-size:12.5px;font-weight:800;color:var(--secondary-text-color);cursor:pointer;touch-action:manipulation;user-select:none}.majp-t[data-on="1"]{color:color-mix(in srgb, var(--rc) 85%, var(--primary-text-color));background:var(--card-background-color);box-shadow:0 1px 3px rgba(0,0,0,.25)}.majp-p{min-width:0;box-sizing:border-box;padding:8px 10px 10px;border-radius:10px;border-top:3px solid var(--rc);background:color-mix(in srgb, var(--primary-text-color) 4%, transparent)}.majp-p[data-on="0"]{display:none}.majp-ph{display:none;align-items:center;gap:6px;margin-bottom:6px;font-size:13.5px;font-weight:800;color:color-mix(in srgb, var(--rc) 85%, var(--primary-text-color))}@container (min-width:640px){.majp-tabs{display:none}.majp-cols{display:grid;grid-template-columns:1fr 1fr;gap:12px;align-items:start;margin-top:10px}.majp-p[data-on="0"]{display:block}.majp-ph{display:flex}.majp-g{display:flex;flex-wrap:wrap}.majp-b{padding:4px 14px}.majp-row .majp-x{display:none}}`; })();
window.__majLinkPick = el => {
  const a0 = el.getAttribute('data-a'), b0 = el.value, ha = document.querySelector('home-assistant'), E = (ha && ha.hass && ha.hass.entities) || {};
  if (!a0 || !b0) return;
  const isApp = id => (E[id] || {}).platform === 'hassio';
  const pr = isApp(a0) ? a0 : (isApp(b0) ? b0 : a0), sc = pr === a0 ? b0 : a0;
  LK.patch({ [pr]: sc }, []);
  window.__majLinkOpen = null;
  window.__majToast('Liées : ' + a0.replace(/^update[.]/, '') + ' et ' + b0.replace(/^update[.]/, ''));
};
window.__majRA = window.__majRA || {};
window.__majReadAllBar = (mode, reg, keys, c) => {
  if ((c && c.show_readall === false) || !keys.length) return '';
  window.__majRA[reg] = keys;
  const nu = keys.filter(k => !R.has(k)).length, nr = keys.length - nu;
  const b = (on, n, ico, lab) => n ? '<span ' + mAtt(mode, 'readall', reg, ' data-on="' + (on ? 1 : 0) + '"') + ' style="cursor:pointer;user-select:none;touch-action:manipulation;display:inline-flex;align-items:center;gap:4px;height:28px;padding:0 10px;border-radius:14px;box-sizing:border-box;font-size:11.5px;font-weight:800;color:color-mix(in srgb, var(--secondary-text-color) 90%, var(--primary-text-color));background:color-mix(in srgb, var(--secondary-text-color) 10%, transparent);border:1px solid color-mix(in srgb, var(--secondary-text-color) 35%, transparent)">' + mIc(ico, 15) + lab + ' · ' + n + '</span>' : '';
  return '<div style="display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-top:8px"><span style="font-size:10px;font-weight:800;letter-spacing:.4px;text-transform:uppercase;color:var(--secondary-text-color)">Lecture</span>' + b(true, nu, 'mdi:eye-check-outline', 'Tout lu') + b(false, nr, 'mdi:eye-off-outline', 'Rien lu') + '</div>';
};
window.__majReadAllRun = (reg, on, hh) => {
  const keys = window.__majRA[reg] || [], todo = keys.filter(k => on ? !R.has(k) : R.has(k));
  if (!todo.length) return 0;
  const um = on && hh && hh.states && hh.states['switch.update_manager'] && todo.some(k => /^upd:/.test(k));
  if (um && !window.confirm('Marquer ' + todo.length + ' mise' + (todo.length > 1 ? 's' : '') + ' à jour comme lue' + (todo.length > 1 ? 's' : '') + ' les déclare aussi « prêtes » dans Update Manager. Continuer ?')) return 0;
  const r = R.bulk(todo, on);
  if (um) {
    let ok = 0;
    r.set.forEach(k => {
      const m = /^upd:([^@]+)@(.*)$/.exec(k); if (!m) return;
      const st0 = hh.states[m[1]]; if (!st0 || !(Number((st0.attributes || {}).supported_features || 0) & 1)) return;
      hh.callWS({ type: 'update_manager/force_ready', entity_id: m[1], to_version: m[2] }).then(() => { ok++; }).catch(() => { });
    });
    window.__majToast(r.set.length + ' lue' + (r.set.length > 1 ? 's' : '') + ' · envoyée' + (r.set.length > 1 ? 's' : '') + ' à Update Manager');
  } else window.__majToast(todo.length + (on ? ' marquée' : ' remise') + (todo.length > 1 ? 's' : '') + (on ? ' lue' : ' non lue') + (todo.length > 1 ? 's' : ''));
  return todo.length;
};

/* Tâches liées à une version précise */
const T = window.__majTasks = mkKV('majtasks', 't');
T.list = () => Object.keys(T.s).map(id => Object.assign({ id: id }, T.s[id]));
T.of = k => T.list().filter(x => x.k === k).sort((a, b) => (a.done ? 1 : 0) - (b.done ? 1 : 0) || a.at - b.at);
T.add = (k, ver, name, txt, ex) => {
  txt = String(txt || '').trim().slice(0, 300); if (!txt) return;
  const id = 't' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  T.s[id] = Object.assign({ k: k, ver: String(ver || '').trim().slice(0, 60), name: String(name || '').slice(0, 120), txt: txt, done: false, at: Math.floor(Date.now() / 1000) }, ex);
  const set = {}; set[id] = T.s[id]; T.patch(set, []);
};
/* tâche « donner mon avis » d'une version : ajoutée depuis l'encart, retirée depuis la tâche (l'encart revient alors) */
T.fbOf = (k, ver) => T.of(k).filter(x => x.fb && x.ver === String(ver || '').trim().slice(0, 60))[0];
T.fbTap = el => {
  const g = n => el.getAttribute(n) || '', k = g('data-k') || g('data-mid'), ver = g('data-ver');
  if (T.fbOf(k, ver)) return;
  T.add(k, ver, g('data-nm'), 'Donner mon avis : « ' + g('data-q') + ' »', { fb: 1, u: g('data-u') });
  window.__majToast('Ajouté à tes tâches');
};
T.fbDel = id => { T.del(id); window.__majToast('Tâche retirée'); };
/* boutons d'une tâche « donner mon avis » */
T.fbBtns = (x, mode) => {
  if (!x.fb || x.done) return '';
  const b = (act, i, t, st, ex) => '<span ' + mAtt(mode, act, x.id, ex) + ' style="cursor:pointer;user-select:none;touch-action:manipulation;display:inline-flex;align-items:center;gap:3px;white-space:nowrap;' + st + '">' + mIc(i, 12) + t + '</span>';
  return '<div data-fbt style="display:flex;flex-wrap:wrap;align-items:center;gap:0 5px;margin:3px 0 1px">' + (/^https:[/][/]github[.]com[/]/.test(x.u || '') ? b('open', 'mdi:github', 'Ouvrir GitHub', 'padding:2px 8px;border-radius:11px;font-size:10.5px;font-weight:800;color:color-mix(in srgb, hsl(205, 85%, 55%) 85%, var(--primary-text-color));background:color-mix(in srgb, hsl(205, 85%, 55%) 14%, transparent)', ' data-url="' + window.__majE(x.u) + '"') : '') + b('fbdel', 'mdi:close', 'Ne plus donner mon avis', 'padding:5px 2px;font-size:10px;font-weight:600;color:var(--secondary-text-color)') + '</div>';
};
T.done = id => { const x = T.s[id]; if (!x) return; x.done = !x.done; x.dt = x.done ? Math.floor(Date.now() / 1000) : 0; const set = {}; set[id] = x; T.patch(set, []); };
T.del = id => { delete T.s[id]; T.patch({}, [id]); };
T.edit = (k, ver, name) => {
  const old = document.getElementById('maj-note-dlg'); if (old) old.remove();
  const w = document.createElement('div'); w.id = 'maj-note-dlg';
  w.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center;padding:16px';
  const b = document.createElement('div');
  b.style.cssText = 'width:100%;max-width:420px;box-sizing:border-box;padding:14px;border-radius:14px;background:var(--card-background-color,#fff);color:var(--primary-text-color,#000);box-shadow:0 8px 30px rgba(0,0,0,.4)';
  const bt = 'cursor:pointer;touch-action:manipulation;padding:7px 14px;border-radius:14px;font-size:12.5px;font-weight:800;border:0;';
  const inp = 'width:100%;box-sizing:border-box;font-size:13px;border-radius:8px;border:1px solid var(--divider-color);padding:8px;background:var(--card-background-color);color:var(--primary-text-color)';
  const cur = T.of(k).filter(x => !x.done);
  b.innerHTML = '<div style="font-size:13px;font-weight:800;margin-bottom:8px">Nouvelle tâche · ' + window.__majE(name || k.replace(/^(upd|repo):/, '')) + '</div>'
    + (cur.length ? '<div style="font-size:11px;color:var(--secondary-text-color);margin-bottom:8px">Déjà en cours : ' + cur.map(x => window.__majE(x.txt) + (x.ver ? ' (' + window.__majE(x.ver) + ')' : '')).join(' · ') + '</div>' : '')
    + '<label style="font-size:11px;font-weight:800;color:var(--secondary-text-color)">Version</label><input data-f="ver" maxlength="60" style="' + inp + ';margin:3px 0 8px">'
    + '<label style="font-size:11px;font-weight:800;color:var(--secondary-text-color)">À faire</label><textarea data-f="txt" rows="3" maxlength="300" placeholder="Ex. : vérifier la carte du salon après la mise à jour" style="' + inp + ';margin-top:3px"></textarea>'
    + '<div style="display:flex;gap:8px;justify-content:flex-end;margin-top:10px"><button data-n="x" style="' + bt + 'background:transparent;color:var(--secondary-text-color)">Annuler</button><button data-n="s" style="' + bt + 'background:var(--primary-color);color:var(--text-primary-color, #fff)">Ajouter</button></div>';
  const fv = b.querySelector('[data-f="ver"]'), ft = b.querySelector('[data-f="txt"]'); fv.value = ver || '';
  b.addEventListener('click', ev => {
    const t = ev.target.closest && ev.target.closest('[data-n]'); if (!t) return;
    if (t.getAttribute('data-n') === 's') T.add(k, fv.value, name, ft.value);
    w.remove();
  });
  w.addEventListener('click', ev => { if (ev.target === w) w.remove(); });
  w.appendChild(b); document.body.appendChild(w);
  setTimeout(() => { try { ft.focus(); } catch (e) { } }, 50);
};
window.__majTaskBtn = (key, ver, name, mode) => {
  const n = T.of(key).filter(x => !x.done).length;
  return '<span ' + mAtt(mode, 'task', key, ' data-ver="' + window.__majE(ver) + '" data-nm="' + window.__majE(name) + '"') + ' title="Ajouter une tâche pour cette version" style="cursor:pointer;user-select:none;touch-action:manipulation;display:inline-flex;align-items:center;justify-content:center;gap:2px;height:18px;padding:0 ' + (n ? '6px 0 4px' : '0') + ';' + (n ? '' : 'width:22px;') + 'border-radius:9px;box-sizing:border-box;font-size:10px;font-weight:800;color:' + (n ? 'hsl(262, 60%, 58%)' : 'var(--secondary-text-color)') + ';background:' + (n ? 'color-mix(in srgb, hsl(262, 60%, 58%) 16%, transparent)' : 'transparent') + ';border:1px solid color-mix(in srgb, ' + (n ? 'hsl(262, 60%, 58%)' : 'var(--secondary-text-color)') + ' 45%, transparent)">' + mIc('mdi:clipboard-check-outline', 13) + (n ? n : '') + '</span>';
};
window.__majTaskHtml = (key, mode, only) => {
  const ts = T.of(key).filter(x => !x.done && (!only || x.id === only));
  if (!ts.length) return '';
  const V = 'hsl(262, 60%, 58%)';
  return '<div style="flex:0 0 100%;box-sizing:border-box;margin-top:2px;display:flex;flex-direction:column;gap:2px">' + ts.map(x => '<div style="display:flex;' + (x.fb ? 'flex-wrap:wrap;' : '') + 'align-items:center;gap:6px;padding:2px 8px 2px 4px;border-left:3px solid ' + V + ';border-radius:4px;font-size:11.5px;line-height:1.35;color:var(--primary-text-color);background:color-mix(in srgb, ' + V + ' 8%, transparent)"><span ' + mAtt(mode, 'tdone', x.id) + ' title="Marquer faite" style="flex:none;cursor:pointer;touch-action:manipulation;width:16px;height:16px;border-radius:5px;box-sizing:border-box;border:2px solid ' + V + '"></span><span style="flex:1;min-width:0;white-space:pre-wrap;word-break:break-word">' + window.__majE(x.txt) + '</span>' + (x.ver ? '<span style="flex:none;padding:0 6px;border-radius:8px;font-size:9.5px;font-weight:800;line-height:15px;color:color-mix(in srgb, ' + V + ' 85%, var(--primary-text-color));background:color-mix(in srgb, ' + V + ' 16%, transparent)">' + window.__majE(x.ver) + '</span>' : '') + (x.fb ? '<div style="flex:0 0 100%;box-sizing:border-box;padding-left:4px;margin-top:-4px">' + T.fbBtns(x, mode) + '</div>' : '') + '</div>').join('') + '</div>';
};

/* Rangée d'actions : épingle, note, tâche, lu en boutons de 32 px avec libellé, sous la ligne */
window.__majActBtn = (att, icon, label, c, on, onTxt) => '<span ' + att + ' style="flex:1 1 0;min-width:0;max-width:120px;cursor:pointer;user-select:none;touch-action:manipulation;display:inline-flex;align-items:center;justify-content:center;gap:3px;height:32px;padding:0 4px;border-radius:10px;box-sizing:border-box;font-size:11px;font-weight:800;white-space:nowrap;overflow:hidden;'
  + (on ? 'color:' + (onTxt || 'var(--text-primary-color, #fff)') + ';background:' + c + ';border:1px solid ' + c : 'color:color-mix(in srgb, ' + c + ' 85%, var(--primary-text-color));background:color-mix(in srgb, ' + c + ' 10%, transparent);border:1px solid color-mix(in srgb, ' + c + ' 30%, transparent)')
  + '">' + mIc(icon, 15) + '<span style="overflow:hidden;text-overflow:ellipsis">' + label + '</span></span>';
window.__majActs = (o) => {
  const m = o.mode, b = [];
  if (o.pin) { const on = P.has(o.pin); b.push(window.__majActBtn(mAtt(m, 'pin', o.pin), on ? 'mdi:pin' : 'mdi:pin-outline', on ? 'Épinglé' : 'Épingler', 'var(--primary-color)', on)); }
  if (o.note) { const on = !!N.get(o.note); b.push(window.__majActBtn(mAtt(m, 'note', o.note), 'mdi:note-text-outline', 'Note', 'hsl(200, 18%, 46%)', on)); }
  if (o.task) { const n = T.of(o.task).filter(x => !x.done).length; b.push(window.__majActBtn(mAtt(m, 'task', o.task, ' data-ver="' + window.__majE(o.ver) + '" data-nm="' + window.__majE(o.name) + '"'), 'mdi:clipboard-check-outline', n ? 'Tâche · ' + n : 'Tâche', 'hsl(262, 60%, 58%)', n > 0)); }
  if (o.read) { const on = R.has(o.read); b.push(window.__majActBtn(mAtt(m, 'read', o.read), on ? 'mdi:eye-check' : 'mdi:eye-outline', 'Lu', 'var(--secondary-text-color)', on, 'var(--card-background-color, #fff)')); }
  return '<div style="flex:0 0 100%;box-sizing:border-box;display:flex;gap:6px;margin:4px 0 2px' + (o.pad ? ';padding-left:' + o.pad + 'px' : '') + '">' + b.join('') + '</div>';
};

/* Filtres : chaque carte choisit dans son éditeur quels filtres afficher */
window.__majHid = (c, k) => Array.isArray(c && c.hidden_filters) && c.hidden_filters.indexOf(k) >= 0;
window.__majShowSort = c => (c && c.show_sort !== undefined) ? c.show_sort !== false : !(c && c.show_filters === false);
window.__majFltEditor = (sch, lab, hlp, opts, sort, readall) => {
  const base = sch.filter(x => x.name !== 'show_filters' && x.name !== 'show_sort' && x.name !== 'hidden_filters' && x.name !== 'show_readall');
  const add = [{ name: 'show_filters', selector: { boolean: {} }, default: true }].concat(sort ? [{ name: 'show_sort', selector: { boolean: {} }, default: true }] : []).concat(readall ? [{ name: 'show_readall', selector: { boolean: {} }, default: true }] : []).concat([{ name: 'hidden_filters', selector: { select: { multiple: true, mode: 'list', options: opts } } }]);
  return window.__majEditor(base.concat(add), Object.assign({}, lab, { show_filters: 'Afficher les filtres', show_sort: 'Afficher le tri', show_readall: 'Raccourci « Tout lu / Rien lu »', hidden_filters: 'Filtres à masquer' }), Object.assign({}, hlp, { hidden_filters: 'Coche les puces de filtre à ne pas afficher sur cette carte. Les autres cartes ne sont pas touchées.' }));
};
const I = window.__majInfo = {
  m: {}, t: 0,
  load: async () => {
    if (Date.now() - I.t < 600000 || I.p) return;
    const h = P.hass(); if (!h) return;
    if (!(await G.up())) { I.t = Date.now(); return; }
    I.p = true;
    try {
      const r = await h.callWS({ type: 'maj_watch/repo_info' }), d = (r && r.data) || {}, m = {};
      Object.keys(d).forEach(k => { m[k.toLowerCase()] = d[k]; });
      I.m = m; I.at = r && r.t;
      P.fire();
    } catch (e) { }
    I.t = Date.now(); I.p = false;
  },
  of: full => I.m[String(full || '').toLowerCase()] || null
};
window.__majPinned = (id, url) => {
  if (P.has('upd:' + id)) return true;
  const m = /github[.]com[/]([^/\s]+)[/]([^/#?\s]+)/i.exec(String(url || ''));
  if (!m) return false;
  const full = (m[1] + '/' + m[2].replace(/[.]git$/, '')).toLowerCase();
  return Object.keys(P.s).some(k => k.indexOf('repo:') === 0 && k.slice(5).toLowerCase() === full);
};
window.__majInfoArc = full => { const i = I.of(full); return !!(i && i.archived); };
window.__majInfoChips = full => {
  const i = I.of(full), out = [];
  if (!i) return out;
  const RED = 'hsl(6, 85%, 56%)', AMB = 'hsl(38, 95%, 50%)', GRY = 'hsl(220, 10%, 55%)';
  if (i.gone) return [['Dépôt introuvable', RED, 'mdi:alert-circle-outline']];
  if (i.archived) out.push(['Archivé', RED, 'mdi:archive']);
  if (i.renamed && i.name) out.push(['Renommé : ' + i.name, AMB, 'mdi:rename']);
  const c = Date.parse(i.commit || i.pushed || '');
  if (c) { const mo = Math.floor((Date.now() - c) / 2629800000); out.push(['dernier commit : ' + (mo < 1 ? 'ce mois-ci' : mo >= 24 ? Math.floor(mo / 12) + ' ans' : mo + ' mois'), mo >= 6 ? AMB : GRY, 'mdi:source-commit']); }
  if (i.issues > 0) out.push([i.issues + ' issue' + (i.issues > 1 ? 's' : '') + ' ouverte' + (i.issues > 1 ? 's' : ''), GRY, 'mdi:alert-circle-outline']);
  return out;
};

}

/* ===== header ===== */
{
const MH = { BLU: 'hsl(205, 85%, 55%)', PUR: 'hsl(280, 60%, 58%)', AMB: 'hsl(38, 95%, 50%)', GRN: 'hsl(135, 55%, 42%)', RED: 'hsl(6, 85%, 56%)', GRY: 'hsl(220, 10%, 55%)', TEAL: 'hsl(188, 70%, 42%)' };
class MajHeaderCard extends HTMLElement {
  setConfig(c) {
    this._c = c || {};
    this._el = this._el || {};
    if (!this._root) { this._root = document.createElement('div'); this.appendChild(this._root); this._root.addEventListener('click', ev => this._click(ev)); }
    this._render();
  }
  getCardSize() { return 4; }
  static getStubConfig() { return {}; }
  set hass(h) {
    this._hass = h;
    if (Date.now() - (this._t || 0) < 4000) return;
    this._t = Date.now();
    this._rl();
    this._render();
  }
  async _rl() {
    if (Date.now() - (this._gt || 0) < 60000 || this._gb) return;
    this._gt = Date.now(); this._gb = true;
    try {
      const r = await (window.__majGH ? window.__majGH.rate : fetch)('https://api.github.com/rate_limit', { headers: { Accept: 'application/vnd.github+json' } });
      if (!r.ok) throw new Error(String(r.status));
      const j = await r.json(), c = (j.resources && j.resources.core) || j.rate || {};
      this._ghs = { rem: c.remaining, lim: c.limit, reset: (c.reset || 0) * 1000, err: '' };
    } catch (er) { this._ghs = { err: window.__majErr(er) }; }
    this._gb = false; this._render();
  }
  _ghPill() {
    const s = this._ghs, M = window.__majMkt || {}, lk = M.rl && Date.now() - M.rl < 600000;
    const hm = ms => new Date(ms).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
    const nf = x => Number(x).toLocaleString('fr-FR');
    let c = '#bdbdbd', t = '…';
    if (s && s.err) { c = '#ff5252'; t = 'injoignable'; }
    else if (s && s.rem !== undefined) {
      if (s.rem <= 0) { c = '#ff5252'; t = 'saturée · ' + hm(s.reset); }
      else if (s.rem <= 12) { c = '#ffb300'; t = nf(s.rem) + '/' + nf(s.lim) + ' · pause'; }
      else { c = '#66bb6a'; t = nf(s.rem) + '/' + nf(s.lim); }
    } else if (lk) { c = '#ff5252'; t = 'saturée · ' + hm(M.rl + 600000); }
    const G = window.__majGH || {}, q = (G.q || []).slice(-48).map(x => [x[0], Math.max(0, (x[2] || 0) - x[1]), x[2] || 0]);
    if (s && s.rem !== undefined && s.lim) q.push([Date.now() / 1000, Math.max(0, s.lim - s.rem), s.lim]);
    let spark = '';
    if (q.length >= 2) {
      const W = 56, H = 18, mx = Math.max(1, Math.max.apply(null, q.map(x => x[1])) * 1.15);
      const pts = q.map((x, i) => (i / (q.length - 1) * W).toFixed(1) + ',' + (H - 1 - x[1] / mx * (H - 2)).toFixed(1));
      spark = '<svg viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '" style="display:block;flex:none"><polygon points="0,' + H + ' ' + pts.join(' ') + ' ' + W + ',' + H + '" fill="rgba(255,255,255,.22)"/><polyline points="' + pts.join(' ') + '" fill="none" stroke="#fff" stroke-width="1.4" stroke-linejoin="round"/></svg>';
    }
    return '<span data-act="rl" title="Requêtes GitHub utilisées sur 24 h · restantes / limite de l’heure" style="cursor:pointer;user-select:none;touch-action:manipulation;flex:none;display:inline-flex;align-items:center;gap:6px;padding:3px 8px;border-radius:12px;color:#fff;background:rgba(255,255,255,.16);border:1px solid rgba(255,255,255,.3)">' + spark + '<span style="display:flex;flex-direction:column;line-height:1.1"><span style="display:flex;align-items:center;gap:4px;font-size:9px;font-weight:800;letter-spacing:.3px;text-transform:uppercase;opacity:.85"><span style="width:7px;height:7px;border-radius:4px;background:' + c + '"></span>GitHub</span><span style="font-size:10px;font-weight:700;white-space:nowrap">' + this._esc(t) + '</span></span></span>';
  }
  _esc(x) { return String(x == null ? '' : x).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'); }
  _deep(sel, root, out) {
    root = root || document; out = out || [];
    try {
      root.querySelectorAll(sel).forEach(x => out.push(x));
      root.querySelectorAll('*').forEach(x => { if (x.shadowRoot) this._deep(sel, x.shadowRoot, out); });
    } catch (e) { }
    return out;
  }
  _find(tag) {
    const c = this._el[tag];
    if (c && c.isConnected) return c;
    const r = this._deep(tag)[0] || null;
    this._el[tag] = r;
    return r;
  }
  _stats() {
    const h = this._hass, S = { n: 0, maj: 0, pre: 0, sec: 0, auto: 0 };
    const PRE = /^v?\d+(?:[.]\d+)+[-+._]?(?:alpha|beta|rc|pre|preview|dev|snapshot|a|b)(?![a-z])/i;
    const ANA = window.__majAna || {}, FL = window.__majPreFlag || {};
    const num = x => { const m = String(x == null ? '' : x).trim().match(/^v?(\d+(?:[.]\d+)*)/i); return m ? m[1].split('.').map(Number) : null; };
    const sch = h.states['sensor.scheduled_installs_update_manager'];
    const sc = {}; if (sch && sch.attributes && Array.isArray(sch.attributes.entities)) sch.attributes.entities.forEach(i => { if (i && i.entity_id) sc[i.entity_id] = 1; });
    /* une paire application + intégration compte pour 1 */
    const P = window.__majPairs(h), K = { n: {}, maj: {}, pre: {}, sec: {}, auto: {} };
    Object.keys(h.states).forEach(id => {
      if (id.indexOf('update.') !== 0) return;
      const s = h.states[id], a = s.attributes || {}, pk = P.PRIM[id] || id;
      if (s.state !== 'on' && !a.in_progress) return;
      K.n[pk] = 1;
      const p = num(a.installed_version), q = num(a.latest_version);
      if (p && q && (q[0] || 0) !== (p[0] || 0)) K.maj[pk] = 1;
      const lv = String(a.latest_version == null ? '' : a.latest_version);
      if (PRE.test(lv) || (FL[id] && FL[id] === lv)) K.pre[pk] = 1;
      const an = ANA[id + '|' + a.latest_version + '|' + a.installed_version];
      if (an && (an.sec || an.hot)) K.sec[pk] = 1;
      if (sc[id]) K.auto[pk] = 1;
    });
    Object.keys(K).forEach(k => { S[k] = Object.keys(K[k]).length; });
    return S;
  }
  _render() {
    if (!this._root || !this._hass) return;
    const e = this._esc.bind(this);
    const mx = c => 'color-mix(in srgb, ' + c + ' 85%, var(--primary-text-color))';
    const ic = (i, s) => '<span style="display:inline-flex;flex:none;align-items:center;justify-content:center;width:' + s + 'px;height:' + s + 'px;line-height:0"><ha-icon icon="' + i + '" style="display:flex;width:' + s + 'px;height:' + s + 'px;--mdc-icon-size:' + s + 'px"></ha-icon></span>';
    const circ = (c, i, s) => '<span style="width:' + s + 'px;height:' + s + 'px;border-radius:' + s / 2 + 'px;flex:none;display:flex;align-items:center;justify-content:center;background:color-mix(in srgb, ' + c + ' 16%, transparent);color:' + mx(c) + '">' + ic(i, Math.round(s * 0.58)) + '</span>';
    const btn = (act, txt, i, c, dis) => '<span data-act="' + act + '" style="cursor:' + (dis ? 'default' : 'pointer') + ';user-select:none;touch-action:manipulation;display:inline-flex;align-items:center;gap:5px;padding:6px 14px;border-radius:16px;font-size:12px;font-weight:800;opacity:' + (dis ? '.6' : '1') + ';color:' + mx(c) + ';background:color-mix(in srgb, ' + c + ' 14%, transparent);border:1px solid color-mix(in srgb, ' + c + ' 30%, transparent)">' + ic(i, 16) + e(txt) + '</span>';
    const ghp = this._ghPill();
    const bb = (act, txt, i, bg, dis) => '<span data-act="' + act + '" style="cursor:' + (dis ? 'default' : 'pointer') + ';user-select:none;touch-action:manipulation;display:inline-flex;align-items:center;gap:4px;padding:5px 11px 5px 8px;border-radius:15px;font-size:11.5px;font-weight:800;color:#fff;opacity:' + (dis ? '.55' : '1') + ';background:' + bg + ';border:1px solid rgba(255,255,255,.3)">' + ic(i, 15) + e(txt) + '</span>';
    const chip = (t, c) => '<span style="padding:0 7px;border-radius:9px;font-size:10.5px;font-weight:800;line-height:17px;white-space:nowrap;color:' + mx(c) + ';background:color-mix(in srgb, ' + c + ' 16%, transparent)">' + e(t) + '</span>';
    const BOX = 'border-radius:14px;padding:10px 12px;background:color-mix(in srgb, var(--primary-text-color) 5%, var(--card-background-color));border:1px solid var(--divider-color)';
    const S = this._stats();
    const pe = this._find('maj-prerelease-card'), de = this._find('maj-deprec-card'), he = this._find('maj-histo-card');
    let np = null, dep = null, urg = 0, ev = null, man = 0, aut = 0, sus = 0;
    try { if (pe && pe._items) np = pe._items().length; } catch (er) { }
    try { if (de && de._data && de._items) { const it = de._items(); dep = it.length; urg = it.filter(g => de._urg(g).l === 'Urgent').length; } } catch (er) { }
    try { if (he && Array.isArray(he._ev)) { ev = he._ev.filter(x => !x.sch).length; aut = he._ev.filter(x => x.auto).length; man = he._ev.filter(x => he._isMan(x)).length; sus = he._ev.filter(x => he._flags(x).some(f => f[2])).length; } } catch (er) { }
    const sc = pe && pe._scanning ? (pe._prog ? pe._prog.i + '/' + pe._prog.n : '…') : '';
    const tile = (tag, c, icn, label, big, chips) => '<div data-act="go" data-t="' + tag + '" style="cursor:pointer;user-select:none;touch-action:manipulation;min-width:0;padding:8px 10px;border-radius:12px;border-left:4px solid ' + c + ';background:color-mix(in srgb, ' + c + ' 10%, transparent)"><div style="display:flex;align-items:center;gap:6px">' + circ(c, icn, 22) + '<span style="flex:1;min-width:0;font-size:10.5px;font-weight:800;letter-spacing:.2px;text-transform:uppercase;color:var(--secondary-text-color);line-height:1.15;overflow-wrap:anywhere">' + e(label) + '</span><span style="font-size:24px;font-weight:800;line-height:1;color:' + mx(c) + '">' + big + '</span></div><div style="display:flex;flex-wrap:wrap;gap:4px;margin-top:6px;min-height:17px">' + chips.filter(z => z).join('') + '</div></div>';
    const t1 = tile('maj-updates-card', S.n ? MH.AMB : MH.GRN, S.n ? 'mdi:package-up' : 'mdi:check-circle-outline', 'En attente', S.n, S.n ? [S.maj ? chip(S.maj + ' maj.', MH.RED) : '', S.sec ? chip(S.sec + ' sécu', MH.RED) : '', S.pre ? chip(S.pre + ' pré', MH.PUR) : '', S.auto ? chip(S.auto + ' auto', MH.TEAL) : ''] : [chip('à jour', MH.GRN)]);
    const t2 = tile('maj-prerelease-card', np ? MH.PUR : MH.GRY, 'mdi:flask-outline', 'Pré-vers.', sc ? sc : (np === null ? '…' : np), [sc ? chip('analyse…', MH.PUR) : '']);
    const dc = dep === null ? MH.GRY : (urg ? MH.RED : (dep ? MH.BLU : MH.GRN));
    const t3 = tile('maj-deprec-card', dc, 'spook:shape-clock', 'Dépréc.', dep === null ? '…' : dep, [urg ? chip(urg + ' urg.', MH.RED) : '', dep === 0 ? chip('RAS', MH.GRN) : '']);
    const t4 = tile('maj-histo-card', MH.BLU, 'mdi:history', 'Historique', ev === null ? '…' : ev, ev ? [man ? chip(man + ' man.', MH.BLU) : '', aut ? chip(aut + ' auto', MH.TEAL) : '', sus ? chip(sus + ' susp.', MH.RED) : ''] : []);
    const upd = this._last ? 'actualisé à ' + new Date(this._last).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : '';
    this._root.innerHTML = '<div style="border-radius:14px;overflow:hidden;border:1px solid var(--divider-color);background:color-mix(in srgb, var(--primary-text-color) 4%, var(--card-background-color))"><div style="background:linear-gradient(135deg,#546e7a,#37474f);padding:12px 14px;color:#fff"><div style="display:flex;align-items:center;gap:10px"><span style="width:38px;height:38px;border-radius:19px;flex:none;display:flex;align-items:center;justify-content:center;background:rgba(255,255,255,.18)">' + ic('mdi:update', 22) + '</span><div style="min-width:0;flex:1"><div style="font-size:17px;font-weight:800;letter-spacing:.3px;line-height:1.1">' + e(this._c.title || 'Mises à jour') + '</div><div style="font-size:11.5px;opacity:.85;margin-top:2px">' + e(this._busy ? 'Actualisation en cours…' : (upd || 'Touche une tuile pour y aller')) + '</div></div>' + (this._c.show_quota === false ? '' : ghp) + '</div><div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:10px">' + (this._c.show_refresh === false ? '' : bb('all', this._busy ? '…' : 'Actualiser', 'mdi:refresh', 'rgba(255,255,255,.18)', this._busy)) + (this._c.show_purge === false ? '' : bb('purge', 'Purger', 'mdi:delete-sweep-outline', 'rgba(255,255,255,.18)', this._busy)) + (this._c.show_restart === false ? '' : bb('restart', 'Redémarrer', 'mdi:restart', 'rgba(255,152,0,.55)', this._busy)) + '</div></div><div style="padding:10px 12px">'
      + '<div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-top:10px">' + t1 + t2 + t3 + t4 + '</div>'
      + (this._msg ? '<div style="margin-top:8px;padding:6px 10px;border-radius:10px;font-size:11.5px;color:var(--primary-text-color);background:color-mix(in srgb, ' + (this._msg.ok ? MH.GRN : MH.RED) + ' 14%, transparent)">' + e(this._msg.text) + '</div>' : '') + '</div></div>';
  }
  _flash(ok, text) {
    this._msg = { ok: ok, text: text };
    this._render();
    clearTimeout(this._mt);
    this._mt = setTimeout(() => { this._msg = null; this._render(); }, 15000);
  }
  _go(tag) {
    const el = this._find(tag);
    if (!el) { this._flash(false, 'Carte introuvable sur cette vue.'); return; }
    el.style.scrollMarginTop = '72px';
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  async _all() {
    if (this._busy) return;
    this._busy = true; this._render();
    const out = [];
    try {
      window.__majNotes = {}; window.__majAna = {};
      if (window.__majRep) window.__majRep.t = 0;
      if (window.__majTok) window.__majTok.t = 0;
      if (window.__majMkt) window.__majMkt._rp = null;
      this._deep('maj-updates-card').forEach(c => { try { c._render(); } catch (er) { } });
      out.push('MAJ en attente');
      const de = this._find('maj-deprec-card'), he = this._find('maj-histo-card'), pe = this._find('maj-prerelease-card');
      const jobs = [];
      if (de && de._load) { jobs.push(de._load()); out.push('dépréciations'); }
      if (he && he._fetch) { he._loading = false; jobs.push(he._fetch()); out.push('historique'); }
      await Promise.allSettled(jobs);
      if (pe && pe._scan && !pe._scanning) { pe._scan(true); out.push('pré-versions (analyse en arrière-plan)'); }
      this._last = Date.now();
      this._busy = false;
      this._flash(true, 'Actualisé : ' + out.join(', ') + '.');
    } catch (er) { this._busy = false; this._flash(false, 'Échec : ' + window.__majErr(er)); }
  }
  async _restart() {
    if (this._busy) return;
    const h = this._hass;
    this._busy = true; this._render();
    let bad = '';
    try {
      const r = await h.callWS({ type: 'config/core/check_config' });
      if (r && r.result && r.result !== 'valid') bad = String(r.errors || 'configuration invalide');
    } catch (er) { bad = ''; }
    this._busy = false; this._render();
    if (bad) { this._flash(false, 'Redémarrage annulé, configuration invalide : ' + bad); return; }
    if (this._c.confirm_restart !== false && !window.confirm('Redémarrer Home Assistant ?\n\nLa configuration a été vérifiée (valide). L’interface sera indisponible une à deux minutes.')) return;
    try { await h.callService('homeassistant', 'restart'); this._flash(true, 'Redémarrage demandé : l’interface va se déconnecter puis revenir.'); }
    catch (er) { this._flash(false, 'Échec du redémarrage : ' + window.__majErr(er)); }
  }
  async _purge() {
    if (this._busy) return;
    const h = this._hass;
    const sz = async k => { try { const r = await window.__majKV.ws(h, { type: 'frontend/get_user_data', key: k }); return r && r.value ? Math.round(JSON.stringify(r.value).length / 1024) : 0; } catch (er) { return 0; } };
    const a = await sz('majh_store'), b = await sz('majp_store');
    if (!window.confirm('Purger toutes les mémoires de la vue MAJ ?\n\n• Changelogs de l’historique : ' + a + ' Ko\n• Analyse des pré-versions : ' + b + ' Ko\n• Caches de la page (changelogs, analyses, jetons)\n\nTout sera relu depuis GitHub et Home Assistant (la première analyse des pré-versions est un peu longue).')) return;
    this._busy = true; this._render();
    try {
      const he = this._find('maj-histo-card'), pe = this._find('maj-prerelease-card');
      if (he) { clearTimeout(he._ssT); he._nst = {}; he._fxm = {}; he._notes = {}; he._rl = 0; }
      if (pe) { clearTimeout(pe._ssT); pe._st = { v: 1, repos: {}, notes: {} }; pe._nl = {}; }
      try { await window.__majKV.ws(h, { type: 'frontend/set_user_data', key: 'majh_store', value: { v: 1, notes: {}, fx: {} } }); } catch (er) { }
      try { await window.__majKV.ws(h, { type: 'frontend/set_user_data', key: 'majp_store', value: { v: 1, repos: {}, notes: {} } }); } catch (er) { }
      try { ['majh_store', 'majh_fx1', 'majp_store'].forEach(k => localStorage.removeItem(k)); } catch (er) { }
      window.__majPreFlag = {}; window.__majRep = undefined; window.__majTok = undefined;
      const M = window.__majMkt; if (M) { M._rp = null; M.rl = 0; M.noWs = false; M.wsKo = 0; M.wsOk = 0; M.pfx = null; M.vr = {}; }
      this._busy = false;
      await this._all();
      this._flash(true, 'Mémoires purgées (' + (a + b) + ' Ko effacés) et cartes actualisées.');
    } catch (er) { this._busy = false; this._flash(false, 'Échec de la purge : ' + window.__majErr(er)); }
  }
  _click(ev) {
    const t = ev.target && ev.target.closest ? ev.target.closest('[data-act]') : null;
    if (!t) return;
    const a = t.getAttribute('data-act');
    if (a === 'go') this._go(t.getAttribute('data-t'));
    else if (a === 'all') this._all();
    else if (a === 'purge') this._purge();
    else if (a === 'restart') this._restart();
    else if (a === 'rl') { this._gt = 0; this._rl(); }
  }
}
if (!customElements.get('maj-header-card')) customElements.define('maj-header-card', MajHeaderCard);

(() => {
  const sch = [{"name": "title", "selector": {"text": {}}}, {"name": "show_quota", "selector": {"boolean": {}}, "default": true}, {"name": "show_refresh", "selector": {"boolean": {}}, "default": true}, {"name": "show_purge", "selector": {"boolean": {}}, "default": true}, {"name": "show_restart", "selector": {"boolean": {}}, "default": true}, {"name": "confirm_restart", "selector": {"boolean": {}}, "default": true}], lab = {"title": "Titre", "show_quota": "Afficher le quota GitHub", "show_refresh": "Bouton Actualiser", "show_purge": "Bouton Purger", "show_restart": "Bouton Redémarrer", "confirm_restart": "Demander confirmation avant de redémarrer"}, hlp = {"title": "Laisser vide pour « Mises à jour »", "confirm_restart": "La configuration est toujours vérifiée avant le redémarrage"};
  if (!customElements.get('maj-header-card-editor')) customElements.define('maj-header-card-editor', window.__majEditor(sch, lab, hlp));
  MajHeaderCard.getConfigElement = () => document.createElement('maj-header-card-editor');
})();

window.customCards = window.customCards || [];
window.customCards.push({ type: 'maj-header-card', name: 'En-tête MAJ', description: 'Résumé, accès rapide aux cartes, actualisation et purge' });

}

/* ===== updates ===== */
{
class MajUpdatesCard extends HTMLElement {
  setConfig(c) { this._c = c || {}; if (!window.__majF && this._c.default_filter) window.__majF = this._c.default_filter; if (!window.__majS && this._c.default_sort) window.__majS = this._c.default_sort; this._sig = null; if (this._hass && this._root) this._render(); }
  getCardSize() { return 6; }
  getGridOptions() { return { columns: 'full', min_columns: 6 }; }
  static getStubConfig() { return {}; }
  set hass(h) {
    this._hass = h;
    const sig = Object.keys(h.states).filter(id => id.indexOf('update.') === 0).map(id => { const s = h.states[id], a = s.attributes || {}; return id + '|' + s.state + '|' + a.installed_version + '|' + a.latest_version + '|' + a.in_progress + '|' + a.update_percentage + '|' + a.skipped_version; }).join(';') + '#' + (h.entities ? Object.keys(h.entities).length : 0) + '#' + ((h.states['sensor.scheduled_installs_update_manager'] || {}).last_updated || '') + '#' + (window.__majF || '') + (window.__majS || '');
    /* la date du prochain redémarrage change aussi sans nouvelle mise à jour */
    if (sig === this._sig && this._root) { const R = window.__majRep; if (R && window.__majRepRun && Date.now() - R.t > 300000) window.__majRepRun(); return; }
    this._sig = sig;
    this._render();
  }
  connectedCallback() { if (this._hass && !this._root) this._render(); }
  _render() {
    (window.__majUpdCards = window.__majUpdCards || new Set()).add(this);
    window.__majPins.subs.add(this); window.__majPins.load(); window.__majRead.load(); window.__majTasks.load(); window.__majCfgSet('maj-updates-card', this._c);
    if (!this._root) { this._root = this.attachShadow({ mode: 'open' }); }
    let html = '';
    try { html = build(this._c || {}, this._hass); } catch (e) { html = '<div style="color:var(--error-color);padding:8px">Erreur : ' + String(e && e.message || e) + '</div>'; }
    this._root.innerHTML = html;
  }
}
window.__majPopClose = () => { window.__majPop = null; const w = document.getElementById('majp-dlg'); if (w) w.remove(); };
window.addEventListener('popstate', () => window.__majPopClose());
window.addEventListener('location-changed', () => window.__majPopClose());
const build = (variables, hass) => {
  const v = variables || {};
  const esc = x => String(x == null ? '' : x).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const GRY = 'hsl(220, 10%, 55%)', AMB = 'hsl(38, 95%, 50%)', ORA = 'hsl(24, 92%, 52%)', RED = 'hsl(6, 85%, 56%)', BLU = 'hsl(205, 85%, 55%)', GRN = 'hsl(135, 55%, 42%)', PUR = 'hsl(280, 60%, 58%)', TEAL = 'hsl(188, 70%, 42%)';
  const mixC = c => `color-mix(in srgb, ${c} 85%, var(--primary-text-color))`;
  const ic = (i, s) => `<span style="display:inline-flex;flex:none;align-items:center;justify-content:center;width:${s}px;height:${s}px;line-height:0"><ha-icon icon="${i}" style="display:flex;width:${s}px;height:${s}px;--mdc-icon-size:${s}px"></ha-icon></span>`;
  const BOX = 'border-radius:14px;padding:10px 12px;background:color-mix(in srgb, var(--primary-text-color) 5%, var(--card-background-color));border:1px solid var(--divider-color)';
  const S = id => hass.states[id];
  const sv = id => { const s = S(id); return s ? s.state : undefined; };
  const sa = (id, k) => { const s = S(id); return s && s.attributes ? s.attributes[k] : undefined; };
  const ok = x => x !== undefined && x !== null && x !== 'unknown' && x !== 'unavailable' && x !== '';
  const nf = (x, d) => (Math.round(Number(x) * Math.pow(10, d)) / Math.pow(10, d)).toFixed(d).replace('.', ',');
  const circ = (c, icn, s) => `<span style="width:${s}px;height:${s}px;border-radius:${s / 2}px;flex:none;display:flex;align-items:center;justify-content:center;background:color-mix(in srgb, ${c} 16%, transparent);color:${mixC(c)}">${ic(icn, Math.round(s * 0.58))}</span>`;
  const chip = (t, c) => `<span style="display:inline-block;padding:1px 8px;border-radius:9px;font-size:11px;font-weight:800;white-space:nowrap;background:color-mix(in srgb, ${c} 16%, transparent);color:${mixC(c)}">${esc(t)}</span>`;
  const title = (t, sub) => `<div style="font-size:11px;font-weight:800;letter-spacing:.4px;text-transform:uppercase;color:var(--secondary-text-color)">${esc(t)}</div>${sub ? `<div style="font-size:12px;color:var(--secondary-text-color);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${sub}</div>` : ''}`;
  const NOTES = (window.__majNotes = window.__majNotes || {});
  const OPEN = (window.__majOpen = window.__majOpen || {});
  const SEL = (window.__majSel = window.__majSel || {});
  const deep = (root, sel, out) => {
    try {
      root.querySelectorAll(sel).forEach(x => out.push(x));
      root.querySelectorAll('*').forEach(x => { if (x.shadowRoot) deep(x.shadowRoot, sel, out); });
    } catch (e) {}
    return out;
  };
  /* parcours limité aux cartes Mises à jour (avant : tout le DOM de Home Assistant, très lent, à chaque appui et à chaque changelog reçu) */
  const upCards = () => { const S = (window.__majUpdCards = window.__majUpdCards || new Set()), o = []; S.forEach(c => { if (c.isConnected && c.shadowRoot) o.push(c); else if (!c.isConnected) S.delete(c); }); return o; };
  const deepAll = sel => { const out = []; upCards().forEach(c => deep(c.shadowRoot, sel, out)); const d = document.getElementById('majp-dlg'); if (d) deep(d, sel, out); return out; };
  /* au plus 3 chargements de changelog à la fois */
  const LIM = (window.__majLim = window.__majLim || { n: 0, q: [] });
  const lim = fn => new Promise((ok, ko) => { const run = () => { LIM.n++; Promise.resolve().then(fn).then(ok, ko).then(() => { LIM.n--; const nx = LIM.q.shift(); if (nx) nx(); }); }; if (LIM.n < 3) run(); else LIM.q.push(run); });
  window.__majC = window.__majC || {};
  const majTxt = () => 'v7 · évts ' + Object.keys(window.__majC).map(k => k.replace('pointer', 'p').replace('touch', 't').replace('mouse', 'm') + ':' + window.__majC[k]).join(' ') + ' · actions ' + (window.__majA || 0) + ' · ' + (window.__majDbg || '-');
  const majShow = () => { deepAll('[data-majdbg]').forEach(x => { x.textContent = majTxt(); }); };
  const majAttr = el => el && el.getAttribute && el.getAttribute('data-maj') ? el : null;
  const majFind = ev => {
    const p = ev.composedPath ? ev.composedPath() : [ev.target];
    for (let i = 0; i < p.length; i++) { if (majAttr(p[i])) return p[i]; }
    return null;
  };
  const majHit = (x, y) => {
    const hits = deepAll('[data-maj]').filter(el => {
      const r = el.getBoundingClientRect();
      return r.width > 0 && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
    });
    return hits.filter(el => el.getAttribute('data-maj') !== 'toggle')[0] || hits[0] || null;
  };
  /* élément « en attente » : lu et ignoré dans HA jusqu'à la mise à jour de son compagnon (mémorisé côté serveur) */
  const waiting = id => { const w = ((window.__majLinks && window.__majLinks.s) || {})['wait:' + id], st = hass.states[id]; return !!(w && st && st.state !== 'on' && String((st.attributes || {}).latest_version) === w); };
  const stopWait = (hh, id) => { hh.callService('update', 'clear_skipped', { entity_id: id }).catch(() => { }); window.__majLinks.patch({}, ['wait:' + id]); };
  const okInst = st => !!(st && st.state === 'on' && !(st.attributes || {}).in_progress && canInst(st));
  /* sélection étendue aux compagnons (application + intégration), dans l'ordre choisi */
  const expandSel = hh => {
    const out = [], add = id => { if (id && out.indexOf(id) < 0 && okInst(hh.states[id])) out.push(id); };
    Object.keys(SEL).filter(id => SEL[id]).forEach(id => {
      if (!COMP[id]) { add(id); return; }
      const pr = PRIM[id], q = COMP[pr];
      if (v.pair_order === 'integration') { add(q); add(pr); } else { add(pr); add(q); }
    });
    return out;
  };
  const canInst = st => !!(st && Number((st.attributes || {}).supported_features || 0) & 1);
  const majRefresh = () => upCards().forEach(c => { try { c._render(); } catch (e) {} });
  const isCore = id => /^update[.]home_assistant_(core|supervisor|operating_system|host)/.test(id);
  const majRun = hh => {
    if (window.__majRun && window.__majRun.on) return;
    const ids = expandSel(hh);
    if (!ids.length) return;
    ids.sort((x, y) => (isCore(x) ? 1 : 0) - (isCore(y) ? 1 : 0));
    const nm = id => String(hh.states[id].attributes.friendly_name || id).replace(/ (Mise à jour|Update)$/i, '') + (isPre(hh.states[id]) ? ' (pré-version)' : '');
    const msg = 'Installer ' + ids.length + ' mise' + (ids.length > 1 ? 's' : '') + ' à jour' + (ids.filter(x => isPre(hh.states[x])).length ? ' (dont ' + ids.filter(x => isPre(hh.states[x])).length + ' pré-version(s))' : '') + ' ?\n\n' + ids.map(id => '• ' + nm(id)).join('\n') + (ids.some(isCore) ? '\n\n⚠ Home Assistant sera mis à jour en dernier et redémarrera.' : '');
    if (!window.confirm(msg)) return;
    const R = (window.__majRun = { on: true, i: 0, n: ids.length, name: nm(ids[0]), ok: 0, err: [] });
    majRefresh();
    (async () => {
      for (let k = 0; k < ids.length; k++) {
        R.i = k; R.name = nm(ids[k]); majRefresh();
        try { await hh.callService('update', 'install', { entity_id: ids[k] }); R.ok++; delete SEL[ids[k]]; } catch (e) { R.err.push(nm(ids[k]) + ' : ' + window.__majErr(e)); }
      }
      R.on = false; majRefresh();
    })();
  };
  const majAct = el => {
    window.__majA = (window.__majA || 0) + 1;
    const a = el.getAttribute('data-maj'), id = el.getAttribute('data-mid');
    const hh = document.querySelector('home-assistant').hass;
    if (a === 'toggle') {
      const d = el.parentNode;
      d.open = !d.open;
      OPEN[id] = d.open;
      const ch = el.querySelector('.maj-chev');
      if (ch) ch.style.transform = d.open ? 'rotate(180deg)' : 'none';
    } else if (a === 'pin') {
      window.__majPins.toggle(id);
    } else if (a === 'note') {
      window.__majUN.edit(id);
    } else if (a === 'read') {
      const on = window.__majRead.toggle(id), m = /^upd:([^@]+)@(.*)$/.exec(id || '');
      if (on && m && hh.states['switch.update_manager'] && canInst(hh.states[m[1]])) {
        const nm0 = String(((hh.states[m[1]] || {}).attributes || {}).friendly_name || m[1]);
        hh.callWS({ type: 'update_manager/force_ready', entity_id: m[1], to_version: m[2] })
          .then(() => window.__majToast(nm0 + ' : prête pour Update Manager'))
          .catch(er => window.__majToast('Update Manager n’a pas pu marquer ' + nm0 + ' prête : ' + window.__majErr(er)));
      }
    } else if (a === 'pinst') {
      const pr = PRIM[id], q = COMP[pr], seq = (v.pair_order === 'integration' ? [q, pr] : [pr, q]).filter(x => okInst(hh.states[x]) || (waiting(x) && canInst(hh.states[x])));
      const nmS = x => String((hh.states[x].attributes || {}).friendly_name || x).replace(/ (Mise à jour|Update)$/i, '');
      if (seq.length && window.confirm('Installer ' + seq.map(nmS).join(' puis ') + ' ?')) {
        seq.filter(waiting).forEach(x => stopWait(hh, x));
        (async () => { for (let k = 0; k < seq.length; k++) { try { await hh.callService('update', 'install', { entity_id: seq[k] }); } catch (e) { window.__majToast('Échec pour ' + nmS(seq[k]) + ' : ' + window.__majErr(e)); break; } } })();
      }
    } else if (a === 'pread') {
      const ents = [PRIM[id], COMP[PRIM[id]]].filter(x => x && hh.states[x] && (hh.states[x].state === 'on' || waiting(x)));
      const keys = ents.map(x => 'upd:' + x + '@' + (hh.states[x].attributes || {}).latest_version), on = !keys.every(k => window.__majRead.has(k));
      const rr = window.__majRead.bulk(keys, on);
      if (on) ents.filter(waiting).forEach(x => stopWait(hh, x));
      if (on && hh.states['switch.update_manager']) ents.forEach(x => { if (canInst(hh.states[x])) hh.callWS({ type: 'update_manager/force_ready', entity_id: x, to_version: String((hh.states[x].attributes || {}).latest_version) }).catch(() => { }); });
      window.__majToast(on ? 'Les deux sont marquées lues' : 'Les deux sont remises non lues');
    } else if (a === 'pwait') {
      const st = hh.states[id];
      if (!st || st.state !== 'on') return;
      const ver = String((st.attributes || {}).latest_version), key = 'upd:' + id + '@' + ver, nm0 = String((st.attributes || {}).friendly_name || id).replace(/ (Mise à jour|Update)$/i, '');
      window.__majRead.bulk([key], true);
      window.__majLinks.patch({ ['wait:' + id]: ver }, []);
      hh.callService('update', 'skip', { entity_id: id })
        .then(() => window.__majToast(nm0 + ' attend : lue et ignorée jusqu’à la mise à jour de l’autre'))
        .catch(er => { window.__majRead.bulk([key], false); window.__majLinks.patch({}, ['wait:' + id]); window.__majToast('Impossible d’ignorer ' + nm0 + ' : ' + window.__majErr(er)); });
    } else if (a === 'pwaitoff') {
      const w = [id, COMP[id]].filter(x => x && waiting(x))[0];
      if (w) { window.__majRead.bulk(['upd:' + w + '@' + (hh.states[w].attributes || {}).latest_version], false); stopWait(hh, w); window.__majToast('Plus en attente : la mise à jour est de nouveau proposée'); }
    } else if (a === 'ptab') {
      OPEN[el.getAttribute('data-k')] = id;
      const box = el.closest('.majp');
      box.querySelectorAll('.majp-t').forEach(x => x.setAttribute('data-on', x === el ? '1' : '0'));
      box.querySelectorAll('.majp-p').forEach(x => x.setAttribute('data-on', x.getAttribute('data-pan') === id ? '1' : '0'));
    } else if (a === 'pbig') {
      popOpen(id);
    } else if (a === 'pclose') {
      window.__majPopClose();
    } else if (a === 'unlink') {
      const pr = PRIM[id];
      if (pr && window.confirm('Délier ces deux éléments ?')) window.__majLinks.patch({ [pr]: '' }, []);
    } else if (a === 'lkopen') {
      window.__majLinkOpen = window.__majLinkOpen === id ? null : id;
      majRefresh();
    } else if (a === 'readall') {
      window.__majReadAllRun(id, el.getAttribute('data-on') === '1', hh);
    } else if (a === 'tr' || a === 'trsw') {
      const ne = NOTES[id];
      if (!ne) return;
      const upT = v.show_upstream !== false ? window.__majUpText(ne.up) : '';
      const refreshN = () => deepAll('[data-notes="' + ne.id + '"]').forEach(x => { x.innerHTML = notesHtml(ne); });
      if (a === 'trsw') { ne.showTr = !ne.showTr; refreshN(); return; }
      const ai = el.getAttribute('data-ai'), lang = window.__majTrLang(), srcT = (ne.showAll && ne.full != null ? ne.full : ne.text) + (upT ? '\n\n' + upT : '');
      const aiN = (window.__majAiList().filter(x => x.id === ai)[0] || { name: ai }).name, ck = lang + '_' + ai + '_' + ne.key + (ne.showAll ? '_all' : '') + (upT ? '_up' : '');
      const hit = window.__majTrCache.get(ck);
      if (hit && hit.text) { ne.tr = { text: hit.text, ai: ai, name: aiN }; ne.showTr = true; refreshN(); return; }
      if (!window.confirm('Envoyer ce changelog à « ' + aiN + ' » pour le traduire (' + lang + ') ? Le texte part chez le fournisseur de cette IA et peut consommer ton quota.')) return;
      ne.tr = { loading: true, ai: ai, name: aiN }; refreshN();
      window.__majTranslate(hh, ai, srcT, lang).then(t => { window.__majTrCache.set(ck, { text: t, at: Date.now() }); ne.tr = { text: t, ai: ai, name: aiN }; ne.showTr = true; refreshN(); })
        .catch(er => { ne.tr = { err: window.__majErr(er), ai: ai, name: aiN }; ne.showTr = false; refreshN(); });
    } else if (/^(up(pick|no|ok|rm|ai|use|ign|sup)|nl(mute|on))$/.test(a)) {
      const ne = NOTES[id];
      if (ne) window.__majUpM.act(hh, a, el, reload => {
        let n2 = ne;
        if (reload) { const at = ((hh.states[ne.id] || {}).attributes) || {}; delete NOTES[id]; n2 = fetchNotes(ne.id, at.latest_version, at.installed_version); }
        deepAll('[data-notes="' + ne.id + '"]').forEach(x => { x.innerHTML = notesHtml(n2); });
      });
    } else if (a === 'nall') {
      const ne = NOTES[id];
      if (ne) { ne.showAll = !ne.showAll; ne.showTr = false; if (ne.tr && !ne.tr.loading) ne.tr = null; deepAll('[data-notes="' + ne.id + '"]').forEach(x => { x.innerHTML = notesHtml(ne); }); }
    } else if (a === 'task') {
      window.__majTasks.edit(id, el.getAttribute('data-ver'), el.getAttribute('data-nm'));
    } else if (a === 'fbt') {
      window.__majTasks.fbTap(el);
    } else if (a === 'fbdel') {
      window.__majTasks.fbDel(id);
    } else if (a === 'tdone') {
      window.__majTasks.done(id);
    } else if (a === 'chk') {
      if (SEL[id]) delete SEL[id]; else SEL[id] = true;
      majRefresh();
    } else if (a === 'selall') {
      listF.forEach(s => { if (s.state === 'on' && !(s.attributes || {}).in_progress && canInst(s)) SEL[s.entity_id] = true; });
      majRefresh();
    } else if (a === 'flt') {
      window.__majF = id; majRefresh();
    } else if (a === 'srt') {
      window.__majS = id; majRefresh();
    } else if (a === 'selstable') {
      listF.forEach(s => { if (s.state === 'on' && !(s.attributes || {}).in_progress && canInst(s)) { if (isPre(s)) delete SEL[s.entity_id]; else SEL[s.entity_id] = true; } });
      majRefresh();
    } else if (a === 'unpre') {
      list.forEach(s => { if (isPre(s)) delete SEL[s.entity_id]; });
      majRefresh();
    } else if (a === 'beta0') {
      const s0 = hh.states[id], M = window.__majMkt;
      if (!M || !M.setBeta) { window.alert('La carte des pré-versions n’est pas chargée.'); }
      else if (window.confirm('Ne plus inclure les pré-versions pour ' + (el.getAttribute('data-mname') || id) + ' ?')) {
        M.setBeta(hh, M.fullName((s0 && s0.attributes) || {}), false).then(() => { window.alert('Réglage modifié : la liste se met à jour dans quelques secondes.'); }).catch(x => { window.alert('Échec : ' + window.__majErr(x)); });
      }
    } else if (a === 'selnone') {
      Object.keys(SEL).forEach(k => { delete SEL[k]; });
      majRefresh();
    } else if (a === 'runsel') {
      majRun(hh);
    } else if (a === 'install') {
      if (window.confirm('Installer la mise à jour ' + (el.getAttribute('data-mname') || id) + ' ?')) hh.callService('update', 'install', { entity_id: id });
    } else if (a === 'installbk') {
      if (window.confirm('Sauvegarder puis installer la mise à jour ' + (el.getAttribute('data-mname') || id) + ' ?')) hh.callService('update', 'install', { entity_id: id, backup: true });
    } else if (a === 'unskip') {
      hh.callService('update', 'clear_skipped', { entity_id: id });
    } else if (a === 'skip') {
      hh.callService('update', 'skip', { entity_id: id });
    } else if (a === 'info') {
      const ev = new Event('hass-more-info', { bubbles: true, composed: true });
      ev.detail = { entityId: id };
      /* depuis le popup : le fermer d'abord, sinon il recouvre la fenêtre de Home Assistant */
      if (el.closest('#majp-dlg')) { window.__majPopClose(); document.querySelector('home-assistant').dispatchEvent(ev); } else el.dispatchEvent(ev);
    } else if (a === 'nav') {
      window.__majPopClose();
      window.history.pushState(null, '', el.getAttribute('data-url'));
      window.dispatchEvent(new CustomEvent('location-changed', { detail: { replace: false } }));
    } else if (a === 'open') {
      window.open(el.getAttribute('data-url'), '_blank', 'noopener');
    }
  };
  const majH = type => ev => {
    try {
      window.__majC[type] = (window.__majC[type] || 0) + 1;
      const pt = ev.changedTouches && ev.changedTouches[0] ? ev.changedTouches[0] : ev;
      if (type === 'pointerdown' || type === 'touchstart' || type === 'mousedown') {
        /* un geste = un appui : seuls pointerdown (ou touchstart sans Pointer Events) ouvrent un nouveau geste ;
           les mousedown/mouseup/click qu'Android envoie ensuite appartiennent au même appui */
        if (type === 'pointerdown' || (!window.PointerEvent && type !== 'mousedown') || (!window.PointerEvent && !('ontouchstart' in window))) { window.__majG = (window.__majG || 0) + 1; window.__majD = [pt.clientX, pt.clientY]; }
        return;
      }
      let el = majFind(ev);
      if (!el) {
        const pth = ev.composedPath ? ev.composedPath() : [];
        const inRoot = pth.some(x => x && x.classList && x.classList.contains && x.classList.contains('maj-root'));
        if (inRoot) el = majHit(pt.clientX, pt.clientY);
      }
      window.__majDbg = (el ? 'ok ' : 'non ') + type + ' ' + (ev.composedPath ? ev.composedPath().slice(0, 3).map(e => e.localName || '?').join('<') : '');
      majShow();
      if (!el) return;
      let moved = false;
      if (type !== 'click') { const d = window.__majD; moved = !!d && (Math.abs(pt.clientX - d[0]) > 12 || Math.abs(pt.clientY - d[1]) > 12); }
      if (type === 'click') { ev.preventDefault(); ev.stopPropagation(); }
      /* une seule action par geste ; le délai se compte après l'action, car un téléphone lent
         peut mettre plus de 700 ms à redessiner et livrer le click en retard (sinon « lu » puis « non lu ») */
      const kbd = type === 'click' && ev.detail === 0;
      const same = !kbd && window.__majActG === (window.__majG || 0);
      if (!moved && !same && Date.now() - (window.__majLast || 0) > 700) {
        window.__majActG = window.__majG || 0; window.__majLast = Date.now();
        try { majAct(el); } finally { window.__majLast = Date.now(); }
      }
    } catch (e) { window.__majDbg = 'err ' + e; majShow(); }
  };
  if (window.__majL) Object.keys(window.__majL).forEach(t => document.removeEventListener(t, window.__majL[t], true));
  window.__majL = {};
  ['pointerdown', 'pointerup', 'touchstart', 'touchend', 'mousedown', 'mouseup', 'click'].forEach(t => { window.__majL[t] = majH(t); document.addEventListener(t, window.__majL[t], true); });
  const TR = [[/^#+ */, ''], [/Full Changelog/gi, 'Journal complet'], [/Bug ?fix(es)?/gi, 'Corrections'], [/New features?/gi, 'Nouveautés'], [/Features?/g, 'Nouveautés'], [/Improvements?/gi, 'Améliorations'], [/Enhancements?/gi, 'Améliorations'], [/What.s Changed/gi, 'Changements'], [/New Contributors?/gi, 'Nouveaux contributeurs'], [/Added/g, 'Ajouté'], [/Fixed/g, 'Corrigé'], [/(?<!Breaking )Changed/g, 'Modifié'], [/Removed/g, 'Supprimé'], [/Deprecated/g, 'Obsolète'], [/Updated/g, 'Mis à jour']];
  const clean = md => {
    if (!md) return [];
    const out = [];
    String(window.__majFr(md)).replace(/<!--[^]*?-->/g, '').split(String.fromCharCode(10)).forEach(l0 => {
      let l = l0.replace(/![[][^[]*](?:[(][^)]*[)])/g, '').replace(/[[]([^[]*)](?:[(][^)]*[)])/g, '$1').replace(/<[^>]+>/g, '').replace(/[*_`]{1,3}/g, '').replace(/https?:[/][/][^ ]*/g, '').trim();
      if (!l || /^[-=]{3,}$/.test(l)) return;
      const head = /^#+ /.test(l);
      const bul = /^[-*+] +/.test(l0.trim());
      l = l.replace(/^[-*+] +/, '');
      TR.forEach(t => { l = l.replace(t[0], t[1]); });
      out.push({ h: head, b: bul, t: l });
    });
    return out;
  };
  const notesHtml = e => {
    if (!e || e.loading) return `<div style="font-size:11px;color:var(--secondary-text-color)">Lecture du changelog…</div>`;
    if (e.err) return `<div style="font-size:11px;color:var(--secondary-text-color)">Changelog indisponible.</div>`;
    const ls = clean(e.showAll && e.full != null ? e.full : e.text);
    const cutB = e.sl && e.sl.cut ? `<div style="display:flex;align-items:center;gap:6px;margin-bottom:4px;font-size:10.5px;color:var(--secondary-text-color)"><span style="flex:1;min-width:0">${e.showAll ? 'Changelog complet (' + e.sl.total + ' versions)' : e.sl.n + ' version' + (e.sl.n > 1 ? 's' : '') + ' sur ' + e.sl.total + ' : de la ' + esc(e.sl.from) + ' à la ' + esc(e.sl.to)}</span><span data-maj="nall" data-mid="${esc(e.key)}" style="flex:none;cursor:pointer;touch-action:manipulation;padding:2px 8px;border-radius:10px;font-size:10.5px;font-weight:800;color:${mixC(BLU)};background:color-mix(in srgb, ${BLU} 14%, transparent)">${e.showAll ? 'Seulement cette mise à jour' : 'Tout le changelog'}</span></div>` : '';
    const st0 = hass.states[e.id], isApp = !!st0 && v.show_upstream !== false && window.__majGrp(hass, st0) === 'app', ru = st0 && st0.attributes && st0.attributes.release_url;
    const noLog = isApp && ls.length <= 3 && !window.__majUpText(e.up) && !(e.up && e.up.loading)
      ? window.__majNoLog(ls.length ? 'les notes de l’app tiennent en ' + ls.length + ' ligne' + (ls.length > 1 ? 's' : '') + ' et aucun projet d’origine n’est détecté' : 'l’app ne fournit aucune note et aucun projet d’origine n’est détecté', [{ t: 'Page de la version', u: ru }], e.id, 'maj', e.key) : '';
    const ais = window.__majAiList(), tr = e.tr || {};
    const trBtn = (act, t, ex) => `<span data-maj="${act}" data-mid="${esc(e.key)}" ${ex || ''} style="cursor:pointer;touch-action:manipulation;user-select:none;padding:2px 9px;border-radius:10px;font-size:10.5px;font-weight:800;color:${mixC(BLU)};background:color-mix(in srgb, ${BLU} 14%, transparent)">${esc(t)}</span>`;
    let trRow = '';
    if (ls.length && (v.show_translate !== false)) {
      if (tr.loading) trRow = `<div style="margin-bottom:4px;font-size:10.5px;color:var(--secondary-text-color)">Traduction en cours avec ${esc(tr.name || tr.ai)}… (peut prendre une minute)</div>`;
      else if (e.showTr && tr.text) trRow = `<div style="display:flex;align-items:center;gap:6px;margin-bottom:4px;font-size:10.5px;color:var(--secondary-text-color)"><span style="flex:1;min-width:0">Traduction automatique (${esc(tr.name || tr.ai)}) : peut contenir des erreurs.</span>${trBtn('trsw', 'Voir l’original')}</div>`;
      else if (ais.length) trRow = `<div style="display:flex;flex-wrap:wrap;align-items:center;gap:5px;margin-bottom:4px"><span style="font-size:10.5px;color:var(--secondary-text-color)">Traduire avec</span>${ais.map(x => trBtn('tr', x.name, 'data-ai="' + esc(x.id) + '"')).join('')}${tr.text ? trBtn('trsw', 'Voir la dernière traduction') : ''}${tr.err ? `<span style="flex:1 0 100%;font-size:10.5px;color:var(--error-color)">Traduction impossible : ${esc(tr.err)}</span>` : ''}</div>`;
    }
    if (e.showTr && tr.text) return cutB + trRow + window.__majMd(tr.text);
    return noLog + cutB + trRow + (ls.length ? window.__majMd(e.showAll && e.full != null ? e.full : e.text) : `<div style="font-size:11px;color:var(--secondary-text-color)">Aucune note de version fournie.${e.keys ? ' (format : ' + esc(e.keys) + ')' : ''}</div>`) + (v.show_upstream !== false ? window.__majUpHtml(e.up) + window.__majUpM.html(e.id, 'maj', e.key, e.up, !!hass.states[e.id] && window.__majGrp(hass, hass.states[e.id]) === 'app') : '');
  };
  const toText = r => {
    if (typeof r === 'string') return r;
    if (!r || typeof r !== 'object') return '';
    const ks = ['release_notes', 'notes', 'changelog', 'body', 'text', 'content', 'markdown', 'description', 'result'];
    for (let i = 0; i < ks.length; i++) { const t = toText(r[ks[i]]); if (t) return t; }
    const vs = Object.keys(r).map(k => toText(r[k])).filter(t => t);
    return vs.length ? vs.join(String.fromCharCode(10)) : '';
  };
  const fetchNotes = (id, ver, inst) => {
    const k = id + '|' + ver;
    const loadUp = x => {
      x.up = { loading: true, repo: x.rf.repo, url: x.rf.url, items: [] }; x.upT = Date.now();
      lim(() => window.__majUpLoad(x.rf, inst)).then(u => { x.up = u; delete ANA[id + '|' + ver + '|' + inst]; if (x.tr && !x.tr.loading) { x.tr = null; x.showTr = false; } x.done(); });
    };
    if (NOTES[k]) {
      const x = NOTES[k];
      if (x.rf && x.up && x.up.err && Date.now() - x.upT > 600000) loadUp(x); /* nouvel essai après 10 min */
      return x;
    }
    const e = (NOTES[k] = { loading: true, text: null, err: null, key: k, id: id });
    const done = () => {
      e.loading = false;
      const nl = clean(e.text).length + clean(window.__majUpText(e.up)).length;
      if (!window.__majRT) window.__majRT = setTimeout(() => { window.__majRT = 0; majRefresh(); }, 3000);
      deepAll('[data-notes="' + id + '"]').forEach(x => {
        x.innerHTML = notesHtml(e);
        const d = x.parentNode;
        const cn = d && d.querySelector ? d.querySelector('[data-ncnt]') : null;
        if (cn) cn.textContent = nl ? '· ' + nl + ' lignes' : '';
        if (d && d.tagName === 'DETAILS' && nl > 12 && OPEN['n:' + id] === undefined) { d.open = false; const ch = d.querySelector('.maj-chev'); if (ch) ch.style.transform = 'none'; }
      });
    };
    try {
      lim(() => hass.callWS({ type: 'update/release_notes', entity_id: id }))
        .then(r => { e.full = toText(r); e.sl = window.__majSlice(e.full, inst, ver); e.text = e.sl.text; e.keys = (r && typeof r === 'object') ? Object.keys(r).join(',') : typeof r;
          e.rf = v.show_upstream === false ? null : window.__majUpM.ref(id, e.text, inst, ver, window.__majOwnRepo(((hass.states[id] || {}).attributes || {}).release_url));
          e.done = done;
          if (e.rf) loadUp(e);
          done();
        })
        .catch(x => { e.err = window.__majErr(x); done(); });
    } catch (x) { e.err = String(x); e.loading = false; }
    return e;
  };
  const brandTok = () => {
    const T = (window.__majTok = window.__majTok || { v: null, t: 0, p: false });
    if (!T.p && Date.now() - T.t > 600000) {
      T.p = true;
      try {
        hass.callWS({ type: 'brands/access_token' }).then(r => {
          const v = r && typeof r === 'object' ? r.token : r;
          T.v = typeof v === 'string' ? v : null;
          T.t = Date.now();
          T.p = false;
          if (T.v) deep(document, '[data-majimg]', []).forEach(x => { x.src = x.getAttribute('data-majimg') + '?token=' + T.v; });
        }).catch(() => { T.t = Date.now(); T.p = false; });
      } catch (e) { T.p = false; T.t = Date.now(); }
    }
    return T.v;
  };
  const ago = ms => { const m = Math.max(0, Math.round(ms / 60000)); if (m < 1) return 'à l’instant'; if (m < 60) return 'il y a ' + m + ' min'; const h = Math.floor(m / 60); if (h < 24) return 'il y a ' + h + ' h'; return 'il y a ' + Math.floor(h / 24) + ' j'; };
  const REP = (window.__majRep = window.__majRep || { t: 0, p: false, d: null });
  const RSN = { 'Deprecated by the owner': 'Abandonné par l’auteur', 'Repository is no longer maintained': 'Dépôt plus maintenu', 'Repository is archived': 'Dépôt archivé', 'Request from author': 'Retiré à la demande de l’auteur', 'No activity in the repository for over two years': 'Aucune activité depuis plus de 2 ans' };
  const rsn = t => RSN[t] || (/no longer exists/.test(t) ? 'Dépôt supprimé par l’auteur' : t);
  const KN = { '157618389': ['thomasloven/hass-fontawesome', 'Deprecated by the owner'], '163363577': ['custom-cards/bar-card', 'Repository is no longer maintained'], '173955605': ['custom-cards/spotify-card', 'Repository is no longer maintained'], '194824532': ['Imbuzi/meteo-france-weather-card', 'no longer exists'], '196605143': ['RobHofmann/HomeAssistant-PhilipsAndroid2014', 'Repository is archived'], '258012818': ['vigonotion/hass-simpleicons', 'Repository is archived'], '269011342': ['Deejayfool/hass-shutter-card', 'Request from author'], '277068969': ['ricardoquecria/caule-themes-pack-1', 'No activity in the repository for over two years'], '366482637': ['AitorDB/home-assistant-sun-card', 'Repository is archived'], '449218690': ['rautesamtr/thermal_comfort_icons', 'No activity in the repository for over two years'], '458237432': ['meichthys/uptime_kuma', 'Repository is archived'], '488086721': ['Makin-Things/platinum-weather-card', 'No activity in the repository for over two years'], '573233876': ['Sian-Lee-SA/Home-Assistant-Switch-Manager', 'Deprecated by the owner'], '618101233': ['YorkshireIoT/ha-google-fit', 'Repository is archived'], '639953950': ['flixlix/energy-period-selector-plus', 'No activity in the repository for over two years'], '665501829': ['mlamberts78/weather-chart-card', 'Deprecated by the owner'], '779268034': ['chaptergy/homeassistant-theme-dark-pastel', 'Repository is archived'] };
  const nextTxt = iso => {
    const d = new Date(iso), day = x => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime(), n = Math.round((day(d) - day(new Date())) / 86400000);
    return (n === 0 ? (d.getHours() >= 18 ? 'ce soir' : 'aujourd’hui') : n === 1 ? 'demain' : d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })) + ' à\u00a0' + d.getHours() + '\u00a0h\u00a0' + String(d.getMinutes()).padStart(2, '0');
  };
  /* intégrations prévues par Update Manager avant le prochain redémarrage (les autres mises à jour n'en ont pas besoin) */
  const beforeRst = iso => {
    const lim = Date.parse(iso), today = new Date().toDateString();
    const hm = t => { const d = new Date(t), h = d.getHours() + '\u00a0h\u00a0' + String(d.getMinutes()).padStart(2, '0'); return d.toDateString() === today ? h : d.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric' }) + ' ' + h; };
    return Object.keys(SCHE).map(id => ({ t: Date.parse(SCHE[id].execute_at), v: SCHE[id].to_version, s: hass.states[id] })).filter(x => x.t && x.t < lim && x.s && grpOf(x.s) === 'mkint').sort((a, b) => a.t - b.t).map(x => ({ n: sNm(x.s), v: x.v, h: hm(x.t) }));
  };
  const repBlock = kind => {
    const is = REP.d || [];
    if (kind === 'restart') {
      const rs = is.filter(i => String(i.issue_id).indexOf('restart_required') >= 0 && !i.ignored);
      /* prochain passage : calculé par l'intégration à partir des automatisations qui redémarrent HA */
      const ri = v.show_next_restart !== false ? REP.ri : null, au = ri && ri.automation, nx = au && ri.next ? nextTxt(ri.next) : '';
      const nm = i => { const ph = i.translation_placeholders || {}; return String(i.title || '').replace(/^Restart required for /i, '') || ph.name || i.issue_domain || i.domain || ''; };
      const done = rs.map(i => ({ n: nm(i), v: (String(i.issue_id).match(/_tags\/(.+)$/) || [])[1] || '' })).filter((x, k, arr) => x.n && arr.findIndex(y => y.n === x.n) === k).sort((a, b) => a.n.localeCompare(b.n));
      const soon = nx ? beforeRst(ri.next) : [];
      if (!done.length && !soon.length) return nx ? `<div data-rs style="display:flex;align-items:center;gap:6px;margin:8px 2px 2px;font-size:11.5px;line-height:1.3;color:var(--secondary-text-color)">${ic('mdi:restart', 16)}<span style="min-width:0">Prochain redémarrage : <b>${esc(nx)}</b>${au.conditional ? ', seulement si nécessaire' : ''}</span></div>` : '';
      const C = au ? BLU : AMB, open = !!OPEN.rsin, pl = (n, a, b) => n + ' ' + (n > 1 ? b : a);
      const sum = [done.length ? pl(done.length, 'intégration installée', 'intégrations installées') : '', soon.length ? pl(soon.length, done.length ? 'prévue avant' : 'intégration prévue avant', done.length ? 'prévues avant' : 'intégrations prévues avant') : ''].filter(x => x).join(' · ');
      const line = (x, tag, c, icn) => `<span style="display:inline-flex;align-items:center;gap:4px;font-weight:800;white-space:nowrap;color:${mixC(c)}">${ic(icn, 15)}${esc(tag)}</span><span style="min-width:0;overflow-wrap:anywhere;color:var(--primary-text-color)">${esc(x.n)} <span style="color:var(--secondary-text-color)">${esc(x.v)}</span></span>`;
      return `<div data-rs style="display:flex;align-items:flex-start;gap:10px;margin:8px 0 2px;padding:8px 10px;border-radius:12px;background:color-mix(in srgb, ${C} 14%, transparent);border:1px solid color-mix(in srgb, ${C} 40%, transparent)">${circ(C, 'mdi:restart-alert', 30)}<div style="min-width:0;flex:1"><div style="font-size:12.5px;font-weight:800;color:var(--primary-text-color)">${nx ? 'Prochain redémarrage : ' + esc(nx) : au ? 'Redémarrage de Home Assistant planifié' : 'Redémarrage de Home Assistant requis'}</div>${ri && !au ? '<div style="font-size:11px;color:var(--secondary-text-color);margin-top:1px">Aucun redémarrage n’est planifié.</div>' : ''}<details ${open ? 'open' : ''}><summary data-maj="toggle" data-mid="rsin" style="touch-action:manipulation;cursor:pointer;list-style:none;display:flex;align-items:center;gap:6px;padding:3px 0;font-size:11.5px;line-height:1.3;color:var(--secondary-text-color)"><span style="flex:1;min-width:0">${sum}</span><span class="maj-chev" style="display:flex;flex:none;transform:${open ? 'rotate(180deg)' : 'none'}">${ic('mdi:chevron-down', 18)}</span></summary><div style="display:grid;grid-template-columns:auto minmax(0,1fr);gap:5px 10px;align-items:start;margin-top:3px;font-size:12px;line-height:1.3">${done.map(x => line(x, 'installée', GRN, 'mdi:check-circle')).join('')}${soon.map(x => line(x, x.h, BLU, 'mdi:clock-outline')).join('')}</div></details>${ri && !au ? `<div style="display:flex;margin-top:6px">${btn('nav', 'rsplan', 'Planifier', 'mdi:calendar-clock', BLU, 'data-url="/config/blueprint/dashboard"')}</div>` : ''}</div></div>`;
    }
    const rm = is.filter(i => String(i.issue_id).indexOf('removed_') === 0 && i.domain === 'marketplace');
    if (!rm.length) return '';
    const info = i => {
      const d = String(i.description || ''), ph = i.translation_placeholders || {}, rid = String(i.issue_id).replace('removed_', ''), kn = KN[rid] || [];
      const m = d.match(/`([^`]+)`/), r = d.match(/reason given: ([^\n]+)/);
      const pv = Object.keys(ph).map(k => [k, String(ph[k])]);
      const pn = pv.filter(x => /^[^\s/]+[/][^\s/]+$/.test(x[1]))[0];
      const pr = pv.filter(x => /reason|raison/i.test(x[0]))[0];
      return { rid: rid, name: (m && m[1]) || (pn && pn[1]) || kn[0] || ('Dépôt ' + rid), reason: (r && r[1].trim()) || (pr && pr[1]) || kn[1] || '' };
    };
    const rows = rm.map(info).sort((a, b) => a.name.toLowerCase().localeCompare(b.name.toLowerCase())).map(x => {
      return `<div style="display:flex;align-items:center;gap:8px;padding:5px 0;font-size:12px"><div style="min-width:0;flex:1"><div style="font-weight:700;color:var(--primary-text-color);word-break:break-word">${esc(x.name)}</div><div style="font-size:11px;color:var(--secondary-text-color)">${esc(x.reason ? rsn(x.reason) : 'Retiré du catalogue')}</div></div>${btn('nav', 'rem' + x.rid, 'Ouvrir', 'spook:hacs', BLU, 'data-url="/marketplace/repository/' + esc(x.rid) + '"')}</div>`;
    }).join('');
    return `<details ${OPEN.rem ? 'open' : ''} style="margin-top:10px;border-top:1px solid var(--divider-color);padding-top:6px"><summary data-maj="toggle" data-mid="rem" style="touch-action:manipulation;cursor:pointer;list-style:none;display:flex;align-items:center;gap:6px;font-size:11px;font-weight:800;letter-spacing:.4px;text-transform:uppercase;color:var(--secondary-text-color)">${ic('spook:shape-clock', 16)}<span style="flex:1">Composants abandonnés (plus de mises à jour)</span>${chip(String(rm.length), RED)}<span class="maj-chev" style="display:flex;transform:${OPEN.rem ? 'rotate(180deg)' : 'none'}">${ic('mdi:chevron-down', 18)}</span></summary>${rows}</details>`;
  };
  const fetchRep = () => {
    if (REP.p || Date.now() - REP.t < 60000) return;
    REP.p = true;
    const fin = () => { REP.t = Date.now(); REP.p = false; deep(document, '[data-rep]', []).forEach(x => { x.innerHTML = repBlock(x.getAttribute('data-rep')); }); };
    const ask = m => { try { return Promise.resolve(hass.callWS(m)).catch(() => null); } catch (x) { return Promise.resolve(null); } };
    Promise.all([ask({ type: 'repairs/list_issues' }), ask({ type: 'maj_watch/restart' })]).then(r => { REP.d = r[0] ? r[0].issues || [] : REP.d || []; REP.ri = r[1] && Array.isArray(r[1].pending) ? r[1] : null; fin(); });
  };
  window.__majRepRun = fetchRep;
  const { COMP, PRIM } = window.__majPairs(hass, v.auto_pairs !== false);
  const list = Object.keys(hass.states).filter(id => id.indexOf('update.') === 0).map(id => hass.states[id]).filter(s => s.state === 'on' || (s.attributes && s.attributes.in_progress)).sort((a, b) => ((b.attributes.in_progress ? 1 : 0) - (a.attributes.in_progress ? 1 : 0)) || String(a.attributes.friendly_name || a.entity_id).localeCompare(String(b.attributes.friendly_name || b.entity_id)));
  const PRE_RX = /^v?\d+(?:[.]\d+)+[-+._]?(?:alpha|beta|rc|pre|preview|dev|snapshot|a|b)(?![a-z])/i;
  const isPre = s => { const a = (s && s.attributes) || {}, v = String(a.latest_version == null ? '' : a.latest_version); return PRE_RX.test(v) || ((window.__majPreFlag || {})[s.entity_id] === v && v !== ''); };
  const SEC_RX = /(CVE-\d{4}-\d+|GHSA-[\w-]+|security (fix|update|release|patch|advisory)|vulnerabilit|exploit|\bRCE\b|\bXSS\b|\bCSRF\b|\bSSRF\b|privilege escalation|auth(entication)? bypass|path traversal|zero-?day)/i;
  const HOT_RX = /(hot ?fix|emergency|urgent|critical (fix|bug|issue|regression)|out-of-band|show-?stopper|data (loss|corruption)|crash(es|ed)? (on|at|during) (start|boot|load))/i;
  const REG_RX = /(regression|revert(s|ed)?\b|roll(ed)? ?back|\bbroke\b|broken (in|by|since|with)|introduced (in|by|with)|caused by|missed in|follow-?up (to|of|for)|yank(ed)?|withdrawn|(previous|last) (release|version|update))/i;
  const ANA = (window.__majAna = window.__majAna || {});
  const nv0 = x => String(x == null ? '' : x).replace(/^[vV]/, '');
  const anOf = s => {
    const a = s.attributes || {}, k = s.entity_id + '|' + a.latest_version + '|' + a.installed_version, n0 = NOTES[s.entity_id + '|' + a.latest_version];
    if (ANA[k] !== undefined) return ANA[k];
    if (!n0 || n0.loading || n0.err) return null;
    const r = { sec: false, hot: false, fix: false, brk: false }, ins = nv0(a.installed_version), vr = /\b[vV]?(\d+[.]\d+(?:[.]\d+){0,2}(?:[-+][0-9A-Za-z.]+)?)\b/g;
    (window.__majFr(n0.text || '') + String.fromCharCode(10) + (n0.up && n0.up.items ? n0.up.items.map(x => window.__majFr(x.body || '')).join(String.fromCharCode(10)) : '')).split(String.fromCharCode(10)).forEach(l => {
      if (window.__majBrkRx.test(l)) r.brk = true;
      const sc0 = SEC_RX.test(l), ht = HOT_RX.test(l), rg0 = REG_RX.test(l);
      if (!sc0 && !ht && !rg0) return;
      if (sc0) r.sec = true;
      if (ht) r.hot = true;
      let m; vr.lastIndex = 0;
      while ((m = vr.exec(l))) { if (m[1].replace(/[.]+$/, '') === ins) r.fix = true; }
    });
    r.reqs = window.__majReqs(n0.text || '');
    const own = window.__majOwnRepo(a.release_url), wr = (l, repo) => l.map(x => Object.assign({ repo: repo }, x));
    r.fbk = wr(window.__majFbk(n0.text || ''), own);
    if (n0.up && n0.up.items) n0.up.items.forEach(x => { r.fbk = r.fbk.concat(wr(window.__majFbk(x.body || ''), n0.up.repo).filter(y => !r.fbk.some(z => z.q === y.q))); });
    return (ANA[k] = r);
  };
  const fbkOf = s => { const an2 = anOf(s), a = s.attributes || {}, pf = (window.__majPreFlag || {})[s.entity_id]; return an2 ? window.__majFbkKeep(an2.fbk, a.latest_version, [a.installed_version], pf === undefined ? undefined : pf !== '' && pf === a.latest_version) : []; };
  const prqOf = s => {
    const an2 = anOf(s);
    if (!an2 || !an2.reqs || !an2.reqs.length) return null;
    const it = window.__majPrq(an2.reqs, hass);
    return { it: it, ko: it.filter(x => x.st === 'ko'), unk: it.filter(x => x.st === 'unk'), ok: it.filter(x => x.st === 'ok') };
  };
  const SCHE = {};
  { const ss = hass.states['sensor.scheduled_installs_update_manager'], en = ss && ss.attributes && ss.attributes.entities; if (Array.isArray(en)) en.forEach(it => { if (it && it.entity_id) SCHE[it.entity_id] = it; }); }
  const fmtAt = x => { const d = new Date(x); if (isNaN(d)) return ''; const t = d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }); return d.toDateString() === new Date().toDateString() ? t : d.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric' }) + ' ' + t; };
  const VK = { maj: ['MAJEUR', RED], min: ['MINEUR', AMB], pat: ['PATCH', GRN], unk: ['BUILD', GRY] };
  const vparse = x => { const t = String(x == null ? '' : x).trim(); if (!/^[vV]?[0-9]+([.][0-9]+)*([-+][^ ]*)?$/.test(t)) return null; return t.replace(/^[vV]/, '').split(/[-+]/)[0].split('.').map(Number); };
  const vkind = s => {
    const a = s.attributes || {}, p = vparse(a.installed_version), q = vparse(a.latest_version);
    if (!p || !q) return 'unk';
    for (let k = 0; k < Math.max(p.length, q.length); k++) {
      const x = p[k] || 0, y = q[k] || 0;
      if (x !== y) return k === 0 ? 'maj' : (k === 1 ? 'min' : 'pat');
    }
    return 'unk';
  };
  const cc = { maj: 0, min: 0, pat: 0, unk: 0 };
  /* une paire compte pour 1, avec le changement le plus important des deux */
  { const by = {}, W = { maj: 3, min: 2, pat: 1, unk: 0 }; list.forEach(s => { const k = PRIM[s.entity_id] || s.entity_id, x = vkind(s); if (by[k] === undefined || W[x] > W[by[k]]) by[k] = x; }); Object.keys(by).forEach(k => { cc[by[k]]++; }); }
  const cnt = [cc.maj ? cc.maj + ' majeur' + (cc.maj > 1 ? 's' : '') : '', cc.min ? cc.min + ' mineur' + (cc.min > 1 ? 's' : '') : '', cc.pat ? cc.pat + ' patch' + (cc.pat > 1 ? 's' : '') : ''].filter(x => x).join(' · ');
  const uniq = arr => window.__majPairUniq({ PRIM: PRIM }, arr.map(x => x.entity_id));
  const n = uniq(list), nPair = list.length - n;
  const c0 = n ? AMB : GRN;
  const head = `<div style="display:flex;align-items:center;gap:10px">${circ(c0, n ? 'mdi:package-up' : 'mdi:check-circle-outline', 34)}<div style="min-width:0;flex:1">${title(v.title || 'Mises à jour', esc(n ? n + ' à installer' + (nPair ? ' (dont ' + nPair + ' paire' + (nPair > 1 ? 's' : '') + ')' : '') + (cnt ? ' : ' + cnt : '') : 'Tout est à jour'))}</div>${n ? `<span style="font-size:22px;font-weight:800;color:${mixC(c0)}">${n}</span>` : ''}</div>`;
  const kv = (k, val) => ok(val) ? `<div style="display:flex;gap:8px;font-size:11.5px;padding:1px 0"><span style="color:var(--secondary-text-color);min-width:92px">${esc(k)}</span><span style="color:var(--primary-text-color);font-weight:600;min-width:0;word-break:break-word">${esc(val)}</span></div>` : '';
  const btn = (act, id, txt, icn, c, extra) => `<span data-maj="${act}" data-mid="${id}" ${extra || ''} style="cursor:pointer;user-select:none;display:inline-flex;align-items:center;gap:4px;padding:4px 10px;border-radius:14px;font-size:11.5px;font-weight:800;color:${mixC(c)};background:color-mix(in srgb, ${c} 14%, transparent);border:1px solid color-mix(in srgb, ${c} 30%, transparent)">${ic(icn, 14)}${esc(txt)}</span>`;
  const risksOf = s => {
    const g = grpOf(s), out = [], vk = vkind(s);
    if (g === 'ha') out.push(['Redémarre Home Assistant', RED, 'La mise à jour du cœur de Home Assistant le redémarre.', 'spook:server-refresh', true]);
    else if (g === 'mkint') out.push(['Redémarrage HA requis', AMB, 'Une intégration personnalisée n’est active qu’après un redémarrage de Home Assistant.', 'mdi:restart-alert', true]);
    else if (g === 'app') out.push(['Coupe le service', AMB, 'L’application est arrêtée puis relancée pendant l’installation.', 'spook:container-refresh', true]);
    else if (g === 'dash') out.push(['Recharger la page', GRY, 'Une carte ou un thème se recharge dans le navigateur (vider le cache si besoin).', 'mdi:refresh', false]);
    else if (g === 'fw') out.push(['L’appareil redémarre', GRY, 'Le firmware est flashé : l’appareil est indisponible quelques minutes.', 'spook:chip-arrow-up', false]);
    else if (g === 'off') out.push(['Redémarrage possible', GRY, 'Certaines intégrations officielles demandent un redémarrage.', 'mdi:restart', false]);
    if (vk === 'maj') out.push(['Changements majeurs possibles', RED, 'Changement de version majeure : lire le changelog avant d’installer.', 'mdi:alert-decagram-outline', true]);
    return out;
  };
  /* éléments communs à la ligne et aux détails */
  const pill = (t, c, i2, tip) => '<span title="' + esc(tip || '') + '" style="display:inline-flex;align-items:center;gap:3px;padding:0 6px 0 4px;border-radius:8px;font-size:9.5px;font-weight:800;line-height:15px;white-space:nowrap;color:' + mixC(c) + ';background:color-mix(in srgb, ' + c + ' 16%, transparent)">' + ic(i2, 11) + esc(t) + '</span>';
  const ban = (c, i2, t, wrap) => '<div style="display:flex;align-items:' + (wrap ? 'flex-start' : 'center') + ';gap:6px;margin-top:4px;padding:1px 8px 1px 6px;border-radius:6px;border-left:3px solid ' + c + ';font-size:11px;font-weight:800;line-height:18px;' + (wrap ? '' : 'white-space:nowrap;') + 'overflow:hidden;color:' + mixC(c) + ';background:color-mix(in srgb, ' + c + ' 14%, transparent)"><span style="flex:none;margin-top:' + (wrap ? '2' : '0') + 'px">' + ic(i2, 13) + '</span><span style="min-width:0;' + (wrap ? 'word-break:break-word' : 'overflow:hidden;text-overflow:ellipsis') + '">' + esc(t) + '</span></div>';
  const sNm = st => String((st.attributes || {}).friendly_name || st.entity_id).replace(/ (Mise à jour|Update)$/i, '');
  const roleK = st => window.__majRole(hass, st);
  const ROLES = window.__majRoles;
  const roleOf = st => ROLES[roleK(st)][0];
  const cap = t => t.charAt(0).toUpperCase() + t.slice(1);
  /* ce que chaque élément d'une paire demande à l'autre, d'après son changelog */
  const needsOf = s => {
    const c = COMP[s.entity_id] ? hass.states[COMP[s.entity_id]] : null;
    if (!c) return [];
    const one = (from, to) => {
      const n0 = NOTES[from.entity_id + '|' + (from.attributes || {}).latest_version], t = to.attributes || {};
      if (!(from.state === 'on' || waiting(from.entity_id)) || !n0 || n0.loading || n0.err) return [];
      if (n0.pq === undefined) n0.pq = window.__majPairReqs(n0.text || '', roleK(to), sNm(to));
      return n0.pq.map(r => window.__majNeed(r, roleK(from), roleK(to), { inst: t.installed_version, lat: t.latest_version, both: to.state === 'on' || waiting(to.entity_id) }));
    };
    return one(s, c).concat(one(c, s));
  };
  const NC = { ok: [GRN, 'mdi:check-circle'], soon: [AMB, 'mdi:link-variant'], ko: [RED, 'mdi:alert-circle'], unk: [AMB, 'mdi:help-circle'] };
  /* prérequis généraux, sans ceux qui visent l'autre élément de la paire (affichés à part) */
  const prqRow = s => {
    const q = prqOf(s), ln = needsOf(s).map(x => x.line);
    if (!q || !ln.length) return q;
    const f = arr => arr.filter(x => x.k === 'core' || ln.indexOf(x.line) < 0), r = { it: f(q.it), ko: f(q.ko), unk: f(q.unk), ok: f(q.ok) };
    return r.it.length ? r : null;
  };
  /* alertes d'un élément : [couleur, icône, texte, long] */
  const alertsOf = s => {
    const an = anOf(s), prq = prqRow(s), out = [];
    const prqShort = arr => arr.slice(0, 3).map(x => x.short + (x.have && x.st !== 'unk' ? ' (tu as ' + x.have + ')' : '')).join(' · ') + (arr.length > 3 ? ' · +' + (arr.length - 3) : '');
    if (prq && prq.ko.length) out.push([RED, 'mdi:alert-circle-outline', 'Prérequis non remplis : ' + prqShort(prq.ko) + (prq.ko[0].note ? ' · ' + prq.ko[0].note : ''), true]);
    if (an && an.sec) out.push([RED, 'mdi:shield-alert-outline', 'Correctif de sécurité']);
    if (an && an.hot) out.push([ORA, 'mdi:fire-alert', 'Correctif critique ou urgent']);
    if (an && an.brk) out.push([RED, 'mdi:alert-octagon-outline', 'Rupture de compatibilité annoncée']);
    if (prq && !prq.ko.length) out.push(prq.unk.length ? [AMB, 'mdi:help-circle-outline', 'Prérequis à vérifier : ' + prq.unk.slice(0, 3).map(x => x.short).join(' · ') + (prq.unk.length > 3 ? ' · +' + (prq.unk.length - 3) : ''), true] : [GRN, 'mdi:check-circle-outline', 'Prérequis remplis : ' + prqShort(prq.ok), true]);
    return out;
  };
  /* bandeaux d'une ligne ; dans une paire, chacun dit de qui il vient, et une alerte commune aux deux n'a qu'un bandeau */
  const bansOf = els => {
    if (els.length < 2 && !COMP[els[0].entity_id]) return alertsOf(els[0]).map(x => ban(x[0], x[1], x[2], x[3])).join('');
    const out = [];
    els.forEach(el => alertsOf(el).forEach(x => {
      const y = out.filter(o => o.x[0] === x[0] && o.x[2] === x[2])[0];
      if (y) y.w.push(roleOf(el)); else out.push({ x: x, w: [roleOf(el)] });
    }));
    return out.map(o => ban(o.x[0], o.x[1], (o.w.length < 2 ? o.w[0] : o.w[0] === o.w[1] ? 'Les deux' : o.w[0] + ' et ' + o.w[1].toLowerCase()) + ' : ' + o.x[2], true)).join('');
  };
  /* détails complets d'un élément ; big = changelog toujours ouvert (popup) */
  const detailOf = (s, big) => {
    const id = s.entity_id, a = s.attributes || {}, on = s.state === 'on', prog = a.in_progress;
    const pct = typeof a.update_percentage === 'number' ? a.update_percentage : null, ep = a.entity_picture ? String(a.entity_picture) : '';
    const nm = a.friendly_name || id, rk = on ? risksOf(s) : [], pre = isPre(s), sc = SCHE[id], prq = prqRow(s);
    const rkChips = rk.length ? `<div style="display:flex;flex-wrap:wrap;gap:5px;margin:2px 0 6px">${rk.map(x => `<span title="${esc(x[2])}" style="display:inline-flex;align-items:center;gap:3px;padding:1px 8px 1px 5px;border-radius:9px;font-size:10.5px;font-weight:800;color:${mixC(x[1])};background:color-mix(in srgb, ${x[1]} 16%, transparent)">${ic(x[3], 12)}${esc(x[0])}</span>`).join('')}</div>` : '';
    const feat = Number(a.supported_features || 0);
    const rg = RG[id] || {}, dvc = rg.device_id ? DV[rg.device_id] : null;
    const cu = dvc && dvc.configuration_url ? String(dvc.configuration_url) : '';
    const spg = ep.match(/[/]api[/]hassio[/]addons[/]([^/]+)[/]/);
    const navp = cu.indexOf('homeassistant://') === 0 ? '/' + cu.slice(16) : (spg ? '/config/app/' + spg[1] : '');
    const navb = navp ? btn('nav', id, navp.indexOf('marketplace') >= 0 ? 'Page du marketplace' : (navp.indexOf('/app/') >= 0 ? 'Page de l’application' : 'Page de l’appareil'), navp.indexOf('marketplace') >= 0 ? 'spook:hacs' : 'mdi:application-outline', BLU, 'data-url="' + esc(navp) + '"') : '';
    let notes = '';
    if (feat & 16) notes = notesHtml(fetchNotes(id, a.latest_version, a.installed_version));
    else if (a.release_summary) notes = `<div style="font-size:11.5px;color:var(--primary-text-color)">${esc(a.release_summary)}</div>`;
    const infos = kv('Installée', a.installed_version) + kv('Disponible', a.latest_version) + kv('Ignorée', a.skipped_version) + kv('Titre', a.title) + kv('Résumé', a.release_summary) + kv('Auto-mise à jour', a.auto_update ? 'Oui' : 'Non') + kv('Détectée', !on && !prog ? '' : ago(Date.now() - Date.parse(s.last_changed))) + kv('Entité', id) + (pre ? kv('Type', 'Pré-version (bêta)') : '') + (sc ? kv('Planifiée', 'Update Manager · ' + fmtAt(sc.execute_at)) : '');
    const manual = !prog && on && !canInst(s) ? `<div style="flex:1 0 100%;font-size:11.5px;font-weight:700;color:${mixC(AMB)}">${ic('mdi:hand-back-right-outline', 14)} Installation manuelle : cette mise à jour ne peut pas être installée depuis Home Assistant.</div>` : '';
    const acts = `<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px">${manual}${prog || !on || !canInst(s) ? '' : btn('install', id, 'Installer', 'mdi:download', GRN, 'data-mname="' + esc(nm) + '"')}${prog || !on || !(feat & 1) || !(feat & 8) ? '' : btn('installbk', id, 'Sauvegarde + installer', 'mdi:backup-restore', BLU, 'data-mname="' + esc(nm) + '"')}${prog || !on ? '' : btn('skip', id, 'Ignorer', 'spook:package-up-off', GRY)}${pre && !prog && RG[id] && (RG[id].platform === 'marketplace' || RG[id].platform === 'hacs') ? btn('beta0', id, 'Ne plus inclure les pré-versions', 'mdi:flask-off-outline', PUR, 'data-mname="' + esc(nm) + '"') : ''}${btn('info', id, 'Détails', 'mdi:information-outline', BLU)}${navb}${a.release_url ? btn('open', id, 'Notes complètes', 'mdi:open-in-new', BLU, 'data-url="' + esc(a.release_url) + '"') : ''}</div>`;
    const bar = prog && pct !== null ? `<div style="height:5px;border-radius:3px;margin:4px 0 8px;background:color-mix(in srgb, var(--primary-text-color) 8%, transparent)"><div style="width:${pct}%;height:100%;border-radius:3px;background:${BLU}"></div></div>` : '';
    const nk = id + '|' + a.latest_version, ne = NOTES[nk];
    const nOpen = OPEN['n:' + id] !== undefined ? OPEN['n:' + id] : !(ne && !ne.loading && clean(ne.text).length + clean(window.__majUpText(ne.up)).length > 12);
    const PQC = { ok: [GRN, 'mdi:check-circle'], ko: [RED, 'mdi:close-circle'], unk: [AMB, 'mdi:help-circle'] };
    const prqBlk = prq ? `<div style="margin-top:6px;padding:6px 8px;border-radius:10px;background:color-mix(in srgb, ${prq.ko.length ? RED : (prq.unk.length ? AMB : GRN)} 9%, transparent)"><div style="font-size:10px;font-weight:800;letter-spacing:.4px;text-transform:uppercase;color:var(--secondary-text-color);margin-bottom:3px">Prérequis annoncés dans le changelog</div>${prq.it.map(x => `<div style="display:flex;align-items:flex-start;gap:6px;padding:2px 0"><span style="flex:none;display:flex;margin-top:1px;color:${mixC(PQC[x.st][0])}">${ic(PQC[x.st][1], 15)}</span><div style="min-width:0;flex:1"><div style="font-size:12px;font-weight:700;color:var(--primary-text-color);word-break:break-word">${esc(x.label)}<span style="font-weight:600;color:var(--secondary-text-color)">${x.have && x.have !== 'installé' ? ' · tu as ' + esc(x.have) : ''}${x.note ? ' · ' + esc(x.note) : ''}</span></div><div style="font-size:10.5px;color:var(--secondary-text-color);word-break:break-word">« ${esc(x.line)} »</div></div></div>`).join('')}</div>` : '';
    const notesBlk = !notes ? '' : big ? `<div style="margin-top:6px;padding:8px 10px;border-radius:10px;background:color-mix(in srgb, var(--primary-text-color) 5%, transparent)"><div style="font-size:10px;font-weight:800;letter-spacing:.4px;text-transform:uppercase;color:var(--secondary-text-color)">Changelog</div><div data-notes="${id}" style="margin-top:4px">${notes}</div></div>` : `<details ${nOpen ? 'open' : ''} style="margin-top:6px;padding:6px 8px;border-radius:10px;background:color-mix(in srgb, var(--primary-text-color) 5%, transparent)"><summary data-maj="toggle" data-mid="n:${id}" style="touch-action:manipulation;list-style:none;cursor:pointer;display:flex;align-items:center;gap:6px;font-size:10px;font-weight:800;letter-spacing:.4px;text-transform:uppercase;color:var(--secondary-text-color)"><span>Changelog</span><span data-ncnt style="font-weight:600;letter-spacing:0;text-transform:none"></span><span style="flex:1"></span><span class="maj-chev" style="display:flex;transform:${nOpen ? 'rotate(180deg)' : 'none'}">${ic('mdi:chevron-down', 18)}</span></summary><div data-notes="${id}" style="margin-top:4px">${notes}</div></details>`;
    const fbkBlk = window.__majFbkHtml(fbkOf(s), (u, t) => btn('open', id, t, 'mdi:github', BLU, 'data-url="' + esc(u) + '"'), { k: 'upd:' + id, ver: a.latest_version, name: nm, mode: 'maj' });
    return { top: bar + rkChips + infos + prqBlk, end: fbkBlk + notesBlk + acts };
  };
  /* paire : boutons communs, puis un onglet par élément (deux colonnes dès que la place le permet) */
  const PCSS = window.__majPairCss;
  const pairOrd = s => window.__majPairOrd(hass, { COMP: COMP, PRIM: PRIM }, s.entity_id);
  const pairHtml = (s, big) => {
    const id = s.entity_id, c = hass.states[COMP[id]], two = pairOrd(s), pend = x => x.state === 'on' || waiting(x.entity_id), key = 'pt:' + PRIM[id];
    const wt = [s, c].filter(x => waiting(x.entity_id))[0], bothOn = [s, c].every(x => okInst(x) || (waiting(x.entity_id) && canInst(x))), anyOn = pend(s) || pend(c), solo = [s, c].filter(x => x.state === 'on'), one = solo.length === 1 && !wt;
    const cur = two.some(x => x.entity_id === OPEN[key]) ? OPEN[key] : (two.filter(pend)[0] || two[0]).entity_id;
    const pb = (act, t, i2, f, m) => `<span class="majp-b${f ? ' f' : ''}" data-maj="${act}" data-mid="${m || id}">${ic(i2, f ? 18 : 15)}<span>${esc(t)}</span></span>`;
    const need = window.__majNeedMerge(needsOf(s)).map(x => `<div class="majp-need" style="--nc:${x.warn ? RED : NC[x.st][0]}"><span style="display:flex;margin-top:1px;color:${mixC(x.warn ? RED : NC[x.st][0])}">${ic(NC[x.st][1], 20)}</span><div style="min-width:0;flex:1"><div style="font-size:13px;font-weight:800;overflow-wrap:anywhere">${esc(x.label)}</div><div style="font-size:12px;font-weight:600">${esc(x.subs.join(' '))}</div>${x.lines.map(l => `<div style="margin-top:2px;font-size:11px;color:var(--secondary-text-color);overflow-wrap:anywhere">« ${esc(l)} »</div>`).join('')}</div></div>`).join('');
    const info = one ? ban(AMB, 'mdi:link-variant', 'Un seul des deux a une mise à jour : l’autre n’est peut-être pas encore prête.', true) : (wt && solo.length ? ban(BLU, 'mdi:timer-sand', 'L’autre attendait cette mise à jour : « Lu pour les deux » les envoie ensemble à Update Manager.', true) : '');
    const both = `<div class="majp-both"><div class="majp-h">${ic('mdi:link-variant', 15)}<span>Pour les deux</span>${big ? '' : `<span class="majp-x" data-maj="pbig" data-mid="${id}">${ic('mdi:arrow-expand', 15)}Agrandir</span>`}</div>${need}${info ? `<div style="margin-bottom:8px">${info}</div>` : ''}<div class="majp-g">${bothOn ? pb('pinst', 'Installer les deux', 'mdi:download-multiple', true) : ''}${anyOn ? pb('pread', 'Lu pour les deux', 'mdi:eye-check-outline') : ''}${one ? pb('pwait', 'Attendre l’autre', 'mdi:timer-sand', false, solo[0].entity_id) : ''}${wt ? pb('pwaitoff', 'Ne plus attendre', 'mdi:timer-sand-off') : ''}${pb('unlink', 'Délier', 'mdi:link-variant-off')}</div></div>`;
    const flag = x => { const an = anOf(x), q = prqRow(x); return !pend(x) ? ['mdi:check-circle-outline', GRN] : (an && (an.brk || an.sec || an.hot)) || (q && q.ko.length) ? ['mdi:alert-octagon-outline', RED] : waiting(x.entity_id) ? ['mdi:timer-sand', BLU] : null; };
    const tabs = `<div class="majp-tabs">${two.map(x => { const r = ROLES[roleK(x)], f = flag(x); return `<div class="majp-t" data-maj="ptab" data-mid="${x.entity_id}" data-k="${esc(key)}" data-on="${x.entity_id === cur ? 1 : 0}" style="--rc:${r[2]}">${ic(r[1], 17)}<span>${r[0]}</span>${f ? `<span style="display:flex;color:${mixC(f[1])}">${ic(f[0], 15)}</span>` : ''}</div>`; }).join('')}</div>`;
    const pans = two.map(x => {
      const r = ROLES[roleK(x)], dt = detailOf(x, big), xa = x.attributes || {}, vk = VK[vkind(x)], k0 = 'upd:' + x.entity_id, own = x.entity_id === id;
      const st = pend(x) ? (waiting(x.entity_id) ? chip('En attente de l’autre', BLU) : '') : chip('À jour', GRN);
      return `<div class="majp-p" data-pan="${x.entity_id}" data-on="${x.entity_id === cur ? 1 : 0}" style="--rc:${r[2]}"><div class="majp-ph">${ic(r[1], 18)}<span style="flex:1">${r[0]}</span>${pend(x) ? chip(vk[0], vk[1]) : ''}</div><div style="font-size:12.5px;font-weight:700;color:var(--primary-text-color);overflow-wrap:anywhere;margin-bottom:4px">${esc(sNm(x))} ${st}</div>${dt.top}${own ? '' : window.__majNoteHtml(k0) + window.__majTaskHtml(k0, 'maj')}${dt.end}</div>`;
    }).join('');
    return `<div class="majp${big ? '' : ' majp-row'}">${both}${tabs}<div class="majp-cols">${pans}</div></div>`;
  };
  /* popup « Agrandir » d'une paire : plein écran sur téléphone, deux colonnes sur grand écran */
  const popFill = () => {
    const w = document.getElementById('majp-dlg'), id = window.__majPop;
    if (!w) return;
    const s = hass.states[id];
    if (!s || !COMP[id]) { window.__majPopClose(); return; }
    w.querySelector('[data-pt]').textContent = sNm(s);
    w.querySelector('[data-pb]').innerHTML = '<style>summary::-webkit-details-marker{display:none}' + PCSS + '</style>' + pairHtml(s, true);
  };
  const popOpen = id => {
    window.__majPopClose();
    window.__majPop = id;
    const w = document.createElement('div'), t0 = Date.now();
    w.id = 'majp-dlg';
    w.style.cssText = 'position:fixed;inset:0;z-index:99998;background:rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center;padding:max(8px, env(safe-area-inset-top)) 8px max(8px, env(safe-area-inset-bottom));box-sizing:border-box';
    w.innerHTML = `<div class="maj-root" role="dialog" aria-modal="true" style="width:100%;max-width:1100px;max-height:100%;display:flex;flex-direction:column;box-sizing:border-box;border-radius:14px;overflow:hidden;background:var(--card-background-color, #fff);color:var(--primary-text-color, #000);box-shadow:0 8px 30px rgba(0,0,0,.4);font-family:var(--ha-font-family-body, Roboto, sans-serif)"><div style="flex:none;display:flex;align-items:center;gap:10px;padding:6px 6px 6px 14px;border-bottom:1px solid var(--divider-color)"><b data-pt style="flex:1;min-width:0;font-size:15px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap"></b><span data-maj="pclose" role="button" aria-label="Fermer" style="flex:none;width:44px;height:44px;display:flex;align-items:center;justify-content:center;cursor:pointer;touch-action:manipulation">${ic('mdi:close', 24)}</span></div><div data-pb style="flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;padding:10px 12px 14px"></div></div>`;
    w.addEventListener('click', ev => { if (ev.target === w && Date.now() - t0 > 600) window.__majPopClose(); });
    document.body.appendChild(w);
    popFill();
  };
  const row = (s, i, flat) => {
    const id = s.entity_id, a = s.attributes || {};
    const vk = VK[vkind(s)], kc = vk[1];
    const kb = `<span style="flex:none;padding:1px 7px;border-radius:8px;font-size:9.5px;font-weight:800;letter-spacing:.5px;color:${mixC(kc)};background:color-mix(in srgb, ${kc} 18%, transparent);border:1px solid color-mix(in srgb, ${kc} 45%, transparent)">${vk[0]}</span>`;
    const nm = a.title && a.friendly_name && a.title !== a.friendly_name ? a.friendly_name : (a.friendly_name || id);
    const prog = a.in_progress;
    const pct = typeof a.update_percentage === 'number' ? a.update_percentage : null;
    const ep = a.entity_picture ? String(a.entity_picture) : '';
    const isBr = ep.indexOf('/api/brands/') === 0;
    const gh = String(a.release_url || '').match(/github[.]com[/]([^/]+)/);
    const avatar = isBr && gh ? 'https://github.com/' + gh[1] + '.png?size=64' : '';
    const tk = isBr ? brandTok() : null;
    const isrc = isBr ? (tk ? ep + '?token=' + tk : '') : ep;
    const pic = `<span style="position:relative;flex:none;width:28px;height:28px;display:block">${circ(AMB, 'mdi:package-up', 28)}${ep ? `<img alt="" ${isrc ? 'src="' + esc(isrc) + '"' : ''} ${isBr ? 'data-majimg="' + esc(ep) + '"' : ''} data-fb="${esc(avatar)}" style="position:absolute;left:0;top:0;width:28px;height:28px;border-radius:8px;object-fit:contain" onerror="if(this.dataset.fb&&!this.dataset.t){this.dataset.t=1;this.src=this.dataset.fb}else{this.style.display='none'}">` : ''}</span>`;
    const rk = risksOf(s);
    if (COMP[id] && hass.states[COMP[id]] && hass.states[COMP[id]].state === 'on') risksOf(hass.states[COMP[id]]).forEach(x => { if (!rk.some(y => y[0] === x[0])) rk.push(x); });
    const rkIcon = rk.length ? `<span style="flex:none;display:flex;gap:3px;align-items:center">${rk.slice().sort((p, q) => (q[4] ? 1 : 0) - (p[4] ? 1 : 0) || (q[1] === RED ? 1 : 0) - (p[1] === RED ? 1 : 0)).map(x => `<span title="${esc(x[0])}" style="display:flex;color:${mixC(x[1])};opacity:${x[4] ? 1 : .7}">${ic(x[3], x[4] ? 17 : 15)}</span>`).join('')}</span>` : '';
    const an = anOf(s), pre = isPre(s), sc = SCHE[id];
    const cid = COMP[id], cst = cid ? hass.states[cid] : null, cOn = !!cst && (cst.state === 'on' || waiting(cid)), csc = cst && SCHE[cid];
    if (cst && Number((cst.attributes || {}).supported_features || 0) & 16) fetchNotes(cid, cst.attributes.latest_version, cst.attributes.installed_version);
    const rk0 = 'upd:' + id + '@' + a.latest_version, rd = window.__majRead.has(rk0);
    const needB = cst ? window.__majNeedMerge(needsOf(s).filter(x => x.st !== 'ok' || x.warn)).map(x => `<div style="display:flex;align-items:flex-start;gap:6px;margin-top:5px;padding:5px 8px;border-radius:7px;border:1.5px solid ${NC[x.warn ? 'ko' : x.st][0]};font-size:11.5px;font-weight:800;line-height:1.3;color:var(--primary-text-color);background:color-mix(in srgb, ${NC[x.warn ? 'ko' : x.st][0]} 18%, transparent)"><span style="display:flex;color:${mixC(NC[x.warn ? 'ko' : x.st][0])}">${ic(NC[x.warn ? 'ko' : x.st][1], 15)}</span><span style="min-width:0">${esc(x.label)}</span></div>`).join('') : '';
    const bans = needB + bansOf(cst ? pairOrd(s).filter(x => x === s || cOn) : [s]);
    const vLine = x => { const xa = x.attributes || {}, on = x.state === 'on' || waiting(x.entity_id), r = ROLES[roleK(x)]; return `<div style="display:flex;align-items:center;gap:4px;min-width:0"><span style="display:flex;color:${mixC(r[2])}">${ic(r[1], 14)}</span><span style="flex:none;width:68px">${r[0]}</span><span style="min-width:0;overflow-wrap:anywhere">${esc(xa.installed_version || '?')}${on ? ' → <b style="color:' + mixC(VK[vkind(x)][1]) + '">' + esc(xa.latest_version || '?') + '</b>' + (waiting(x.entity_id) ? ' · en attente' : '') : ' · à jour'}</span></div>`; };
    const pills = [pre ? pill('Pré-version', PUR, 'mdi:flask-outline', 'Version bêta : peut être décochée pour ne pas l’installer avec les autres.') : '', an && an.fix ? pill('Corrige ta version', AMB, 'mdi:bandage', 'Le changelog mentionne un problème de ta version installée.') : '', fbkOf(s).length || (cOn && fbkOf(cst).length) ? pill('Avis demandé', BLU, 'mdi:comment-question-outline', window.__majFbkTip) : '', sc ? pill('Auto ' + fmtAt(sc.execute_at) + (csc ? ' · ' + roleOf(s).toLowerCase() : ''), TEAL, 'spook:backup-clock', 'Installation planifiée par Update Manager.') : '', csc ? pill('Auto ' + fmtAt(csc.execute_at) + ' · ' + roleOf(cst).toLowerCase(), TEAL, 'spook:backup-clock', 'Installation planifiée par Update Manager.') : ''].filter(z => z).join('');
    const gg = flat ? GR.filter(z => z[0] === grpOf(s))[0] : null;
    const gt = gg ? '<span style="font-weight:700;color:' + mixC(gg[3]) + '">' + esc(gg[1]) + '</span> · ' : '';
    const sel = !!SEL[id];
    const chk = prog || !canInst(s) ? '' : `<span data-maj="chk" data-mid="${id}" style="flex:none;width:32px;height:32px;margin:-4px -2px -4px -6px;display:flex;align-items:center;justify-content:center;cursor:pointer;touch-action:manipulation"><span style="width:20px;height:20px;border-radius:6px;box-sizing:border-box;display:flex;align-items:center;justify-content:center;color:#fff;border:2px solid ${sel ? GRN : 'var(--secondary-text-color)'};background:${sel ? GRN : 'transparent'}">${sel ? ic('mdi:check', 15) : ''}</span></span>`;
    const sum = `<summary data-maj="toggle" data-mid="${id}" style="touch-action:manipulation;list-style:none;cursor:pointer;display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px;padding:8px 0;outline:none">${chk}${pic}<div style="min-width:0;flex:1"><div style="font-size:13px;font-weight:700;color:var(--primary-text-color);${cst ? 'line-height:1.35' : 'white-space:nowrap;overflow:hidden;text-overflow:ellipsis'}">${cst ? window.__majPairName(sNm(s)) : esc(nm)}</div><div style="font-size:11px;color:var(--secondary-text-color);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${cst ? '' : `${gt}${esc(a.installed_version || '?')} → <b style="color:${mixC(kc)}">${esc(a.latest_version || '?')}</b>`}</div>${pills ? '<div style="display:flex;flex-wrap:wrap;gap:4px;margin-top:3px">' + pills + '</div>' : ''}</div>${kb}${rkIcon}${prog ? chip(pct !== null ? Math.round(pct) + ' %' : 'En cours', BLU) : ''}<span class="maj-chev" style="color:var(--secondary-text-color);display:flex;transform:${OPEN[id] ? 'rotate(180deg)' : 'none'}">${ic('mdi:chevron-down', 20)}</span>${(cst ? '<div style="flex:0 0 100%;box-sizing:border-box;margin-top:-2px;padding-left:' + (prog ? 38 : 62) + 'px;font-size:12px;line-height:1.5;color:var(--secondary-text-color)">' + pairOrd(s).map(vLine).join('') + '</div>' : '') + (bans ? '<div style="flex:0 0 100%;box-sizing:border-box;margin-top:-2px;padding-left:' + (prog ? 38 : 62) + 'px">' + bans + '</div>' : '') + window.__majActs({ mode: 'maj', pin: 'upd:' + id, note: 'upd:' + id, task: 'upd:' + id, ver: a.latest_version, name: nm, read: rk0 }) + (window.__majNoteHtml('upd:' + id) ? '<div style="flex:0 0 100%;box-sizing:border-box;padding-left:' + (prog ? 38 : 62) + 'px">' + window.__majNoteHtml('upd:' + id) + '</div>' : '') + (window.__majTaskHtml('upd:' + id, 'maj') ? '<div style="flex:0 0 100%;box-sizing:border-box;padding-left:' + (prog ? 38 : 62) + 'px">' + window.__majTaskHtml('upd:' + id, 'maj') + '</div>' : '')}</summary>`;
    let pairBlk = '';
    if (!cst && !prog && ['app', 'mkint', 'off', 'mkoth', 'dash'].indexOf(grpOf(s)) >= 0) {
      const isA = grpOf(s) === 'app', open = window.__majLinkOpen === id;
      const opts = open ? allU.filter(x => x.entity_id !== id && (grpOf(x) === 'app') !== isA && grpOf(x) !== 'ha' && grpOf(x) !== 'fw').sort((x, y) => sNm(x).localeCompare(sNm(y))).map(x => `<option value="${esc(x.entity_id)}">${esc(sNm(x))}${x.state === 'on' ? ' · à installer' : ''}</option>`).join('') : '';
      pairBlk = `<div style="margin-top:6px;display:flex;flex-wrap:wrap;align-items:center;gap:6px">${btn('lkopen', id, isA ? 'Lier à une intégration' : 'Lier à une application', 'mdi:link-variant-plus', GRY)}${open ? `<select data-a="${esc(id)}" onchange="window.__majLinkPick(this)" style="max-width:100%;padding:5px 8px;border-radius:10px;font-size:12px;color:var(--primary-text-color);background:var(--card-background-color);border:1px solid var(--divider-color)"><option value="">Choisir…</option>${opts}</select>` : ''}</div>`;
    }
    const dt = cst ? null : detailOf(s);
    const det = cst ? `<div style="padding:0 0 10px">${pairHtml(s)}</div>` : `<div style="padding:0 0 10px 38px">${dt.top}${pairBlk}${dt.end}</div>`;
    const dtl = `<details ${OPEN[id] ? 'open' : ''}>${sum}${det}</details>`;
    return `<div style="${i ? 'border-top:1px solid var(--divider-color);' : ''}${sel ? 'background:color-mix(in srgb, ' + GRN + ' 9%, transparent);' : ''}${window.__majPinRow(window.__majPins.has('upd:' + id))}${window.__majReadRow(rd)}border-left:3px solid ${kc};padding-left:8px;margin:1px 0">${dtl}</div>`;
  };
  const RG = hass.entities || {}, DV = hass.devices || {};
  const GR = [
    ['ha', 'Home Assistant', 'mdi:home-assistant', BLU],
    ['dash', 'Tableaux de bord : cartes et thèmes', 'mdi:view-dashboard-outline', 'hsl(262, 70%, 58%)'],
    ['off', 'Intégrations officielles', 'mdi:home-assistant', GRN],
    ['mkint', 'Intégrations du marketplace', 'spook:hacs', ORA],
    ['app', 'Applications', 'spook:container-arrow-up', 'hsl(190, 70%, 42%)'],
    ['fw', 'Firmware des appareils', 'spook:chip-arrow-up', GRY],
    ['mkoth', 'Autres du marketplace', 'mdi:package-variant', AMB]
  ];
  const grpOf = s => window.__majGrp(hass, s);
  const allU = Object.keys(hass.states).filter(id => id.indexOf('update.') === 0).map(id => hass.states[id]);
  const FLT = window.__majF || 'all', SRT = window.__majS || 'grp';
  const inProg = s => ((s.attributes || {}).in_progress ? 1 : 0);
  const nmOf = s => String((s.attributes || {}).friendly_name || s.entity_id);
  const sevOf = s => { const an2 = anOf(s); return (an2 && an2.sec ? 1000 : 0) + (an2 && an2.hot ? 500 : 0) + (an2 && an2.brk ? 400 : 0) + (() => { const q = prqRow(s); return (q && q.ko.length) || needsOf(s).some(x => x.st === 'ko' || x.warn) ? 450 : 0; })() + (an2 && an2.fix ? 200 : 0) + ({ maj: 300, min: 100, pat: 50, unk: 0 }[vkind(s)] || 0) + (risksOf(s).some(x => x[4]) ? 20 : 0); };
  const PRED = {
    all: () => true,
    pin: s => window.__majPins.has('upd:' + s.entity_id),
    maj: s => vkind(s) === 'maj',
    brk: s => { const an2 = anOf(s); return !!(an2 && an2.brk); },
    prq: s => { const q = prqRow(s); return !!(q && (q.ko.length || q.unk.length)) || needsOf(s).some(x => x.st !== 'ok' || x.warn); },
    unread: s => !window.__majRead.has('upd:' + s.entity_id + '@' + (s.attributes || {}).latest_version),
    read: s => window.__majRead.has('upd:' + s.entity_id + '@' + (s.attributes || {}).latest_version),
    sec: s => { const an2 = anOf(s); return !!(an2 && (an2.sec || an2.hot)); },
    fix: s => { const an2 = anOf(s); return !!(an2 && an2.fix); },
    fbk: s => fbkOf(s).length > 0,
    rst: s => risksOf(s).some(x => x[4]),
    pre: s => isPre(s),
    app: s => grpOf(s) === 'app',
    sch: s => !!SCHE[s.entity_id]
  };
  const FL = [['all', 'Toutes'], ['pin', 'Épinglées'], ['unread', 'Non lues'], ['read', 'Lues'], ['maj', 'Majeures'], ['brk', 'Ruptures'], ['prq', 'Prérequis'], ['sec', 'Sécurité'], ['fix', 'Corrige ta version'], ['fbk', 'Avis demandé'], ['rst', 'Redémarrage'], ['pre', 'Pré-versions'], ['app', 'Apps'], ['sch', 'Auto']];
  const fc = {};
  FL.forEach(f => { fc[f[0]] = uniq(list.filter(PRED[f[0]])); });
  const flt = PRED[FLT] ? FLT : 'all';
  let listF = list.filter(PRED[flt]);
  if (SRT === 'sev') listF = listF.slice().sort((x, y) => (inProg(y) - inProg(x)) || (sevOf(y) - sevOf(x)) || nmOf(x).localeCompare(nmOf(y)));
  else if (SRT === 'rec') listF = listF.slice().sort((x, y) => (inProg(y) - inProg(x)) || (Date.parse(y.last_changed) - Date.parse(x.last_changed)));
  else if (SRT === 'nom') listF = listF.slice().sort((x, y) => (inProg(y) - inProg(x)) || nmOf(x).localeCompare(nmOf(y)));
  { const inF = {}; listF.forEach(x => { inF[x.entity_id] = 1; }); listF = listF.filter(x => !(COMP[x.entity_id] && PRIM[x.entity_id] !== x.entity_id && inF[PRIM[x.entity_id]])); }
  listF = listF.filter(s => window.__majPins.has('upd:' + s.entity_id)).concat(listF.filter(s => !window.__majPins.has('upd:' + s.entity_id)));
  const chipF = (act, k, t, on, cn) => `<span data-maj="${act}" data-mid="${k}" style="cursor:pointer;user-select:none;touch-action:manipulation;padding:3px 10px;border-radius:14px;font-size:11.5px;font-weight:800;color:${on ? '#fff' : 'var(--primary-text-color)'};background:${on ? BLU : 'color-mix(in srgb, var(--primary-text-color) 8%, transparent)'}">${esc(t)}${cn === undefined ? '' : ' ' + cn}</span>`;
  const fltHtml = v.show_filters !== false ? FL.filter(f => !window.__majHid(v, f[0]) && (f[0] === 'all' || fc[f[0]] || f[0] === flt)).map(f => chipF('flt', f[0], f[1], flt === f[0], fc[f[0]])).join('') : '';
  const ctlHtml = !n ? '' : (fltHtml ? `<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px">${fltHtml}</div>` : '') + (window.__majShowSort(v) ? `<div style="display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-top:6px"><span style="font-size:10px;font-weight:800;letter-spacing:.4px;text-transform:uppercase;color:var(--secondary-text-color)">Tri</span>${[['grp', 'Catégories'], ['sev', 'Gravité'], ['rec', 'Récentes'], ['nom', 'A → Z']].map(f => chipF('srt', f[0], f[1], SRT === f[0])).join('')}</div>` : '');
  const emptyF = n && !listF.length ? `<div style="margin-top:10px;font-size:12px;color:var(--secondary-text-color)">Aucune mise à jour ne correspond à ce filtre.</div>` : '';
  const gHtml = SRT !== 'grp' ? (listF.length ? '<div style="margin-top:8px">' + listF.map((s, i) => row(s, i, true)).join('') + '</div>' : '') : GR.map(g => {
    const its = listF.filter(s => grpOf(s) === g[0]);
    if (!its.length) return '';
    const gtx = g[3] === AMB ? '#1b1b1b' : '#fff';
    const gh = `<div style="display:flex;align-items:center;gap:8px;margin:12px 0 2px;padding:5px 8px;border-radius:10px;background:${g[3]};color:${gtx}"><span style="width:22px;height:22px;border-radius:11px;flex:none;display:flex;align-items:center;justify-content:center;background:rgba(255,255,255,.25)">${ic(g[2], 14)}</span><div style="flex:1;min-width:0;font-size:12px;font-weight:800;letter-spacing:.3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(g[1])}</div><span style="padding:1px 8px;border-radius:9px;font-size:11px;font-weight:800;background:rgba(255,255,255,.25)">${its.length}</span></div>`;
    return gh + its.map((s, i) => row(s, i)).join('');
  }).join('');
  const skipped = Object.keys(hass.states).filter(id => id.indexOf('update.') === 0).map(id => hass.states[id]).filter(s => s.state !== 'on' && s.attributes && s.attributes.skipped_version);
  const skHtml = skipped.length && v.show_skipped !== false ? `<details style="margin-top:10px;border-top:1px solid var(--divider-color);padding-top:6px"><summary style="cursor:pointer;list-style:none;display:flex;align-items:center;gap:6px;font-size:11px;font-weight:800;letter-spacing:.4px;text-transform:uppercase;color:var(--secondary-text-color)">${ic('spook:package-up-off', 16)}<span style="flex:1">Mises à jour ignorées</span>${chip(String(skipped.length), GRY)}</summary>${skipped.map(s => `<div style="display:flex;align-items:center;gap:8px;padding:5px 0;font-size:12px"><div style="min-width:0;flex:1"><div style="font-weight:700;color:var(--primary-text-color);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(s.attributes.friendly_name || s.entity_id)}</div><div style="font-size:11px;color:var(--secondary-text-color)">version ignorée : ${esc(s.attributes.skipped_version)}</div></div>${btn('unskip', s.entity_id, 'Réactiver', 'mdi:undo', GRN)}</div>`).join('')}</details>` : '';
  const nHA = list.filter(x => { const g = grpOf(x); return g === 'ha' || g === 'mkint'; }).length, nApp = list.filter(x => grpOf(x) === 'app').length, nMaj = cc.maj;
  const planBits = [nHA ? chip(nHA + ' redémarrage' + (nHA > 1 ? 's' : '') + ' de HA', AMB) : '', nApp ? chip(nApp + ' application' + (nApp > 1 ? 's' : '') + ' coupée' + (nApp > 1 ? 's' : ''), AMB) : '', nMaj ? chip(nMaj + ' changement' + (nMaj > 1 ? 's' : '') + ' majeur' + (nMaj > 1 ? 's' : ''), RED) : ''].filter(x => x);
  const planHtml = planBits.length && v.show_plan !== false ? `<div style="display:flex;flex-wrap:wrap;align-items:center;gap:5px;margin-top:8px"><span style="font-size:10px;font-weight:800;letter-spacing:.4px;text-transform:uppercase;color:var(--secondary-text-color)">À prévoir</span>${planBits.join('')}</div>` : '';
  const body = gHtml + emptyF + skHtml;
  const RN = window.__majRun || null;
  const nSel = expandSel(hass).length;
  const nPreL = list.filter(isPre).length, nPreSel = list.filter(x => isPre(x) && SEL[x.entity_id] && !(x.attributes || {}).in_progress && canInst(x)).length;
  const lnk = (act, t) => `<span data-maj="${act}" style="cursor:pointer;user-select:none;font-size:11.5px;font-weight:800;padding:3px 8px;color:${mixC(BLU)}">${t}</span>`;
  const bigBase = 'display:flex;align-items:center;justify-content:center;gap:10px;margin-top:10px;padding:14px 12px;border-radius:14px;font-size:15px;font-weight:800;letter-spacing:.2px;user-select:none;touch-action:manipulation;';
  let runHtml = '';
  if (RN && RN.on) runHtml = `<div style="${bigBase}color:#fff;background:${BLU};opacity:.92"><span style="display:inline-flex;animation:majspin 1s linear infinite">${ic('mdi:loading', 22)}</span><span style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">Installation ${RN.i + 1}/${RN.n} : ${esc(RN.name)}</span></div>`;
  else if (n) runHtml = `<div data-maj="runsel" style="${bigBase}cursor:${nSel ? 'pointer' : 'default'};color:${nSel ? '#fff' : 'var(--secondary-text-color)'};background:${nSel ? GRN : 'color-mix(in srgb, var(--primary-text-color) 8%, transparent)'};${nSel ? 'box-shadow:0 2px 8px color-mix(in srgb, ' + GRN + ' 45%, transparent)' : ''}">${ic('mdi:download-multiple', 22)}<span>${nSel ? 'Mettre à jour (' + nSel + (nPreSel ? ' · dont ' + nPreSel + ' pré-version' + (nPreSel > 1 ? 's' : '') : '') + ')' : 'Cocher des lignes à mettre à jour'}</span></div><div style="display:flex;justify-content:flex-end;gap:4px;margin-top:2px">${lnk('selall', 'Tout cocher')}${nPreL ? lnk('selstable', 'Tout sauf pré-versions') : ''}${nPreSel ? lnk('unpre', 'Décocher les pré-versions') : ''}${nSel ? lnk('selnone', 'Tout décocher') : ''}</div>`;
  if (RN && !RN.on && (RN.err.length || RN.ok)) runHtml += `<div style="margin-top:6px;padding:6px 10px;border-radius:10px;font-size:11.5px;color:var(--primary-text-color);background:color-mix(in srgb, ${RN.err.length ? RED : GRN} 12%, transparent)">${RN.ok ? '<div><b>' + RN.ok + ' mise' + (RN.ok > 1 ? 's' : '') + ' à jour lancée' + (RN.ok > 1 ? 's' : '') + '</b></div>' : ''}${RN.err.map(x => '<div style="color:' + mixC(RED) + '">Échec : ' + esc(x) + '</div>').join('')}</div>`;
  fetchRep();
  if (window.__majPop) popFill();
  return `<style>summary::-webkit-details-marker{display:none}@keyframes majspin{to{transform:rotate(360deg)}}${PCSS}</style><div class="maj-root" style="${BOX}">${head}${planHtml}${ctlHtml}${n ? window.__majReadAllBar('maj', 'upd', listF.reduce((o, x) => { o.push('upd:' + x.entity_id + '@' + (x.attributes || {}).latest_version); const c = hass.states[COMP[x.entity_id]]; if (c && c.state === 'on' && PRIM[x.entity_id] === x.entity_id) o.push('upd:' + c.entity_id + '@' + (c.attributes || {}).latest_version); return o; }, []), v) : ''}${runHtml}<div data-rep="restart">${repBlock('restart')}</div><div style="margin-top:4px">${body}</div><div data-rep="removed">${repBlock('removed')}</div></div>`;
};
if (!customElements.get('maj-updates-card')) customElements.define('maj-updates-card', MajUpdatesCard);

(() => {
  const sch = [{"name": "title", "selector": {"text": {}}}, {"name": "default_filter", "selector": {"select": {"mode": "dropdown", "options": [{"value": "all", "label": "Toutes"}, {"value": "unread", "label": "Non lues"}, {"value": "read", "label": "Lues"}, {"value": "maj", "label": "Majeures"}, {"value": "brk", "label": "Ruptures annoncées"}, {"value": "prq", "label": "Prérequis non remplis ou à vérifier"}, {"value": "sec", "label": "Sécurité"}, {"value": "fix", "label": "Corrige ta version"}, {"value": "fbk", "label": "Avis demandé"}, {"value": "rst", "label": "Redémarrage"}, {"value": "pre", "label": "Pré-versions"}, {"value": "app", "label": "Apps"}, {"value": "sch", "label": "Auto"}]}}, "default": "all"}, {"name": "default_sort", "selector": {"select": {"mode": "dropdown", "options": [{"value": "grp", "label": "Par catégorie"}, {"value": "sev", "label": "Par importance"}, {"value": "rec", "label": "Plus récentes"}, {"value": "nom", "label": "Par nom"}]}}, "default": "grp"}, {"name": "show_translate", "selector": {"boolean": {}}, "default": true}, {"name": "show_upstream", "selector": {"boolean": {}}, "default": true}, {"name": "auto_pairs", "selector": {"boolean": {}}, "default": true}, {"name": "pair_order", "selector": {"select": {"mode": "dropdown", "options": [{"value": "app", "label": "L’application d’abord"}, {"value": "integration", "label": "L’intégration d’abord"}]}}, "default": "app"}, {"name": "show_filters", "selector": {"boolean": {}}, "default": true}, {"name": "show_plan", "selector": {"boolean": {}}, "default": true}, {"name": "show_skipped", "selector": {"boolean": {}}, "default": true}, {"name": "show_next_restart", "selector": {"boolean": {}}, "default": true}], lab = {"title": "Titre", "default_filter": "Filtre au chargement", "default_sort": "Tri au chargement", "show_translate": "Proposer la traduction des changelogs (IA)", "show_upstream": "Afficher aussi le changelog du projet d’origine", "auto_pairs": "Lier automatiquement application et intégration", "pair_order": "Installer les deux : ordre", "show_filters": "Afficher les filtres et le tri", "show_plan": "Afficher « À prévoir »", "show_skipped": "Afficher les mises à jour ignorées", "show_next_restart": "Afficher le prochain redémarrage planifié"}, hlp = {"auto_pairs": "Repère les paires par leur nom ou leur dépôt GitHub ; tu peux délier ou lier à la main", "default_filter": "S’applique à l’ouverture ; tes choix sur les puces restent prioritaires", "title": "Laisser vide pour « Mises à jour »"};
  if (!customElements.get('maj-updates-card-editor')) customElements.define('maj-updates-card-editor', window.__majFltEditor(sch, lab, hlp, [{ value: 'all', label: 'Toutes' }, { value: 'pin', label: 'Épinglées' }, { value: 'unread', label: 'Non lues' }, { value: 'read', label: 'Lues' }, { value: 'maj', label: 'Majeures' }, { value: 'brk', label: 'Ruptures' }, { value: 'prq', label: 'Prérequis' }, { value: 'sec', label: 'Sécurité' }, { value: 'fix', label: 'Corrige ta version' }, { value: 'fbk', label: 'Avis demandé' }, { value: 'rst', label: 'Redémarrage' }, { value: 'pre', label: 'Pré-versions' }, { value: 'app', label: 'Apps' }, { value: 'sch', label: 'Auto' }], true, true));
  MajUpdatesCard.getConfigElement = () => document.createElement('maj-updates-card-editor');
})();

window.customCards = window.customCards || [];
window.customCards.push({ type: 'maj-updates-card', name: 'Mises à jour', description: 'Mises à jour Home Assistant classées par catégorie' });

}

/* ===== prerelease ===== */
{
const PU_BLU = 'hsl(205, 85%, 55%)', PU_PUR = 'hsl(280, 60%, 58%)', PU_AMB = 'hsl(38, 95%, 50%)', PU_GRN = 'hsl(135, 55%, 42%)', PU_RED = 'hsl(6, 85%, 56%)', PU_GRY = 'hsl(220, 10%, 55%)';
const PU_PRE = /^v?\d+(?:[.]\d+)+[-+._]?(?:alpha|beta|rc|pre|preview|dev|snapshot|a|b)(?![a-z])/i;
const puNum = x => { const m = String(x == null ? '' : x).trim().match(/^v?(\d+(?:[.]\d+)*)/i); return m ? m[1].split('.').map(Number) : null; };
const puCmp = (x, y) => { const a = puNum(x), b = puNum(y); if (!a || !b) return 0; for (let i = 0; i < Math.max(a.length, b.length); i++) { const p = a[i] || 0, q = b[i] || 0; if (p !== q) return p > q ? 1 : -1; } return 0; };
const puKind = (x, y) => { const a = puNum(x), b = puNum(y); if (!a || !b) return 'unk'; for (let i = 0; i < Math.max(a.length, b.length); i++) { const p = a[i] || 0, q = b[i] || 0; if (p !== q) return i === 0 ? 'maj' : (i === 1 ? 'min' : 'pat'); } return 'unk'; };
const MKT = (window.__majMkt = window.__majMkt || {});
MKT.fullName = a => { const m = String((a || {}).release_url || '').match(/github[.]com[/]([^/]+[/][^/#?]+)/i); return m ? m[1].replace(/[.]git$/i, '') : ''; };
MKT.ws = async (hass, tail, variants) => {
  const first = MKT.vr ? MKT.vr[tail] : undefined;
  const idx = variants.map((v, k) => k).sort((p, q) => (q === first ? 1 : 0) - (p === first ? 1 : 0));
  const pf = MKT.pfx ? [MKT.pfx] : ['marketplace', 'hacs'];
  let last = null;
  for (let i = 0; i < pf.length; i++) {
    for (let j = 0; j < idx.length; j++) {
      try {
        const r = await hass.callWS(Object.assign({ type: pf[i] + '/' + tail }, variants[idx[j]]));
        MKT.pfx = pf[i]; MKT.vr = MKT.vr || {}; MKT.vr[tail] = idx[j];
        return r;
      } catch (e) { last = e; if (e && e.code === 'unknown_command') break; }
    }
  }
  throw last || new Error('Marketplace indisponible');
};
MKT.repos = async hass => {
  if (MKT._rp && Date.now() - MKT._rp.t < 600000) return MKT._rp.m;
  const r = await MKT.ws(hass, 'repositories/list', [{}]);
  const arr = Array.isArray(r) ? r : ((r && (r.repositories || r.items)) || []);
  const m = {};
  arr.forEach(x => { if (x && x.full_name) m[String(x.full_name).toLowerCase()] = x; });
  if (!Object.keys(m).length) throw new Error('Liste du marketplace vide');
  MKT._rp = { t: Date.now(), m: m };
  return m;
};
MKT.gh = async (full, per) => {
  if (MKT.rl && Date.now() - MKT.rl < 600000) throw new Error('limite GitHub atteinte');
  const r = await (window.__majGH ? window.__majGH.fetch : fetch)('https://api.github.com/repos/' + full + '/releases?per_page=' + (per || 30), { headers: { Accept: 'application/vnd.github+json' } });
  if (r.status === 403 || r.status === 429) { MKT.rl = Date.now(); throw new Error('limite GitHub atteinte'); }
  if (!r.ok) throw new Error('GitHub ' + r.status);
  const j = await r.json();
  return { src: 'GitHub', list: j.filter(x => !x.draft).map(x => ({ tag: String(x.tag_name || ''), name: String(x.name || ''), at: Date.parse(x.published_at || x.created_at || '') || 0, pre: !!x.prerelease, body: String(x.body || '') })) };
};
MKT.releases = async (hass, full, row) => {
  if (!MKT.noWs && row && row.id !== undefined && row.id !== null) {
    try {
      const r = await MKT.ws(hass, 'repository/releases', [{ repository_id: String(row.id) }, { repository: String(row.id) }]);
      const arr = Array.isArray(r) ? r : ((r && r.releases) || []);
      if (arr.length && typeof arr[0] === 'object' && arr[0] !== null && 'prerelease' in arr[0]) {
        MKT.wsOk = (MKT.wsOk || 0) + 1; MKT.wsKo = 0;
        return { src: 'marketplace', list: arr.map(x => ({ tag: String(x.tag || x.tag_name || x.name || ''), name: String(x.name || ''), at: Date.parse(x.published_at || x.date || x.created_at || '') || 0, pre: !!x.prerelease })) };
      }
      MKT.wsKo = (MKT.wsKo || 0) + 1;
    } catch (e) { MKT.wsKo = (MKT.wsKo || 0) + 1; MKT.wsErr = window.__majErr(e); }
    if (MKT.wsKo >= 4 && !MKT.wsOk) MKT.noWs = true;
  }
  return await MKT.gh(full, 30);
};
MKT.setBeta = async (hass, full, on) => {
  const rows = await MKT.repos(hass);
  const row = rows[String(full).toLowerCase()];
  if (!row) throw new Error('Dépôt introuvable dans le marketplace : ' + full);
  const id = String(row.id);
  await MKT.ws(hass, 'repository/beta', [{ repository: id, show_beta: !!on }, { repository_id: id, show_beta: !!on }]);
  MKT._rp = null;
  return true;
};
const puGap = x => x.stable ? x.at - x.stable.at : 0;
let PU_OLD = 183 * 864e5, PU_REC = 7 * 864e5;
const puOld = x => puGap(x) > PU_OLD;
const puMo = ms => Math.round(ms / 2629800000);
const PU_TY = { rc: ['RC', PU_GRN], beta: ['BÊTA', PU_AMB], alpha: ['ALPHA', PU_RED], dev: ['DEV', PU_GRY] };
const puType = t => { t = String(t); return /(^|[^a-z])(rc|candidate)/i.test(t) ? 'rc' : /beta|(^|[-.])b[0-9]/i.test(t) ? 'beta' : /alpha|(^|[-.])a[0-9]/i.test(t) ? 'alpha' : /dev|nightly|snapshot|canary|next|pre/i.test(t) ? 'dev' : 'x'; };
const PU_KO = { maj: 0, min: 1, pat: 2, unk: 3 }, PU_TO = { rc: 0, beta: 1, alpha: 2, dev: 3, x: 4 };
const PU_GL = { maj: 'Changements majeurs', min: 'Nouveautés (mineures)', pat: 'Correctifs (patch)', unk: 'Autres / build', rc: 'Release candidates (proches de la stable)', beta: 'Bêta', alpha: 'Alpha', dev: 'Développement', x: 'Autres' };
const PU_FLT = {
  all: () => true,
  maj: x => puKind(x.inst, x.tag) === 'maj', min: x => puKind(x.inst, x.tag) === 'min', pat: x => puKind(x.inst, x.tag) === 'pat', unk: x => puKind(x.inst, x.tag) === 'unk',
  rc: x => puType(x.tag) === 'rc', beta: x => puType(x.tag) === 'beta', alpha: x => puType(x.tag) === 'alpha', dev: x => puType(x.tag) === 'dev',
  pin: x => window.__majPins.has('repo:' + x.full),
  unread: x => !window.__majRead.has('pre:' + x.full + '@' + x.tag), read: x => window.__majRead.has('pre:' + x.full + '@' + x.tag),
  rec: (x, n) => n - x.at < PU_REC, fbk: x => PU_FBK(x).length > 0, multi: x => x.pres.length > 1, old: x => puOld(x)
};
/* demandes d'avis des pré-versions d'un élément (relevées avant la coupe des notes à 5 000 caractères) */
const PU_FBK = x => {
  const c = x._nt, out = [];
  const kn = [x.stable && x.stable.tag, x.inst, x.latest].concat(x.pres.map(p => p.tag));
  if (c && c.m) x.pres.forEach(p => window.__majFbkKeep((c.f ? c.f[p.tag] : window.__majFbk(c.m[p.tag])) || [], p.tag, kn, true).forEach(y => { if (!out.some(z => z.q === y.q)) out.push(Object.assign({ repo: x.full }, y)); }));
  return out;
};
const PU_SRT = {
  rec: (a, b) => b.at - a.at,
  cat: (a, b) => PU_KO[puKind(a.inst, a.tag)] - PU_KO[puKind(b.inst, b.tag)] || b.at - a.at,
  typ: (a, b) => PU_TO[puType(a.tag)] - PU_TO[puType(b.tag)] || b.at - a.at,
  az: (a, b) => a.name.localeCompare(b.name, 'fr'),
  cum: (a, b) => b.pres.length - a.pres.length || b.at - a.at,
  gap: (a, b) => puGap(b) - puGap(a)
};
class MajPreCard extends HTMLElement {
  _thr() { PU_OLD = (Number(this._c.old_months) || 6) * 30.5 * 864e5; PU_REC = (Number(this._c.recent_days) || 7) * 864e5; }
  _view(all) {
    this._thr();
    if (this._f === undefined) { let v = null; try { v = JSON.parse(localStorage.getItem('majp_view') || 'null'); } catch (er) { } this._f = v && PU_FLT[v.f] ? v.f : (PU_FLT[this._c.default_filter] ? this._c.default_filter : 'all'); this._s = v && PU_SRT[v.s] ? v.s : (PU_SRT[this._c.default_sort] ? this._c.default_sort : 'rec'); }
    const now = Date.now(), f = PU_FLT[this._f] || PU_FLT.all;
    const r = all.filter(x => f(x, now)).sort(PU_SRT[this._s] || PU_SRT.rec), Pn = window.__majPins;
    return r.filter(x => Pn.has('repo:' + x.full)).concat(r.filter(x => !Pn.has('repo:' + x.full)));
  }
  setConfig(c) {
    this._c = Object.assign({}, this._bg ? window.__majCfgGet('maj-prerelease-card') : (c || {}));
    if (!this._bg) window.__majCfgSet('maj-prerelease-card', this._c);
    this._open = this._open || {};
    if (!this._bg) (window.__majLive = window.__majLive || {})['maj-prerelease-card'] = this;
    this._st = this._st || { v: 1, repos: {}, notes: {} };
    this._nl = this._nl || {};
    if (!this._root) { this._root = document.createElement('div'); this.appendChild(this._root); this._root.addEventListener('click', ev => this._click(ev)); }
    this._render();
  }
  getCardSize() { return 5; }
  getGridOptions() { return { columns: 'full', min_columns: 6 }; }
  static getStubConfig() { return {}; }
  set hass(h) {
    this._hass = h;
    if (!this._started) { this._started = true; this._boot(); return; }
    if (Date.now() - (this._sgT || 0) < 15000) return;
    this._sgT = Date.now();
    const sg = this._sig();
    if (sg !== this._sg) {
      this._sg = sg;
      if (!this._scanning) { clearTimeout(this._rt); this._rt = setTimeout(() => this._scan(false), 20000); }
      this._render();
    }
  }
  disconnectedCallback() { clearInterval(this._iv); clearTimeout(this._rt); this._started = false; }
  _esc(x) { return String(x == null ? '' : x).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'); }
  _sig() { return this._cands().map(c => c.id + '>' + c.inst + '>' + c.latest).join('|'); }
  _cands() {
    const h = this._hass, out = [];
    if (!h) return out;
    Object.keys(h.states).forEach(id => {
      if (id.indexOf('update.') !== 0) return;
      const rg = (h.entities || {})[id];
      if (!rg || (rg.platform !== 'marketplace' && rg.platform !== 'hacs')) return;
      const st = h.states[id], a = st.attributes || {};
      if (st.state === 'unavailable') return;
      const full = MKT.fullName(a), iv = String(a.installed_version == null ? '' : a.installed_version);
      if (!full || !/^v?\d+([.]\d+)+/.test(iv)) return;
      out.push({ id: id, full: full, inst: iv, latest: String(a.latest_version == null ? '' : a.latest_version), name: String(a.friendly_name || a.title || id).replace(/ (Mise à jour|Update)$/i, ''), feat: Number(a.supported_features || 0), prog: !!a.in_progress });
    });
    return out;
  }
  async _boot() {
    await this._storeLoad();
    this._sg = this._sig();
    this._render();
    this._scan(false);
    clearInterval(this._iv);
    this._iv = setInterval(() => { if ((this.isConnected || this._bg) && !this._scanning) this._scan(false); }, 900000);
  }
  _storeLoad() {
    if (this._sl) return this._sl;
    this._sl = (async () => {
      let v = null;
      try { const r = await window.__majKV.ws(this._hass, { type: 'frontend/get_user_data', key: 'majp_store' }); v = r && r.value; } catch (e) { }
      if (!v) { try { v = JSON.parse(localStorage.getItem('majp_store') || 'null'); } catch (e) { } }
      if (v && v.repos) this._st = { v: 1, repos: v.repos || {}, notes: v.notes || {} };
    })();
    return this._sl;
  }
  _storeSave() {
    if (this._ssT) clearTimeout(this._ssT);
    this._ssT = setTimeout(async () => {
      const known = {}; this._cands().forEach(c => { known[c.full] = 1; });
      Object.keys(this._st.repos).forEach(k => { if (!known[k]) delete this._st.repos[k]; });
      Object.keys(this._st.notes).forEach(k => { const r = this._st.repos[k]; if (!r || !r.res) delete this._st.notes[k]; });
      const v = { v: 1, repos: this._st.repos, notes: this._st.notes };
      try { await window.__majKV.ws(this._hass, { type: 'frontend/set_user_data', key: 'majp_store', value: v }); } catch (e) { try { localStorage.setItem('majp_store', JSON.stringify(v)); } catch (e2) { } }
    }, 2500);
  }
  _eval(c, list) {
    const ls = list.filter(x => x.tag).slice().sort((a, b) => b.at - a.at);
    const nv = v => String(v).replace(/^[vV]/, '');
    const same = (x, t) => nv(x) === nv(t);
    const stable = ls.filter(x => !x.pre)[0] || null;
    const instRel = ls.filter(x => same(x.tag, c.inst))[0] || null;
    const latRel = ls.filter(x => same(x.tag, c.latest))[0] || null;
    const instPre = PU_PRE.test(c.inst) || !!(instRel && instRel.pre);
    window.__majPreFlag = window.__majPreFlag || {};
    window.__majPreFlag[c.id] = latRel && latRel.pre ? c.latest : '';
    const pres = ls.filter(x => x.pre && !same(x.tag, c.inst) && !same(x.tag, c.latest)).filter(x => {
      if (stable) { const k = puCmp(x.tag, stable.tag); if (k < 0 || (k === 0 && x.at <= stable.at)) return false; }
      const ci = puCmp(x.tag, c.inst);
      if (ci < 0) return false;
      if (ci === 0 && (!instPre || (instRel && x.at <= instRel.at))) return false;
      if (c.latest) { const cl = puCmp(x.tag, c.latest); if (cl < 0 || (cl === 0 && latRel && x.at <= latRel.at)) return false; }
      return true;
    });
    if (!pres.length) return null;
    return { tag: pres[0].tag, at: pres[0].at, pres: pres.slice(0, 8).map(x => ({ tag: x.tag, at: x.at })), stable: stable ? { tag: stable.tag, at: stable.at } : null };
  }
  async _scan(force) {
    if (this._scanning || !this._hass) return;
    this._scanning = true; this._errs = []; this._srcs = {};
    const h = this._hass, TTL = 10800000, now = Date.now();
    const todo = this._cands().filter(c => { const r = this._st.repos[c.full]; return force || !r || now - r.t > TTL || r.inst !== c.inst || r.lat !== c.latest; });
    this._prog = { i: 0, n: todo.length };
    this._render();
    let rows = null;
    if (todo.length) { try { rows = await MKT.repos(h); } catch (e) { rows = null; this._errs.push('liste du marketplace : ' + window.__majErr(e)); } }
    let k = 0;
    const worker = async () => {
      while (k < todo.length) {
        const c = todo[k++];
        try {
          const row = rows ? (rows[c.full.toLowerCase()] || null) : null;
          const r = await MKT.releases(h, c.full, row);
          this._srcs[r.src] = (this._srcs[r.src] || 0) + 1;
          this._st.repos[c.full] = { t: Date.now(), inst: c.inst, lat: c.latest, res: this._eval(c, r.list) };
        } catch (e) {
          const m = window.__majErr(e);
          if (this._errs.indexOf(m) < 0 && this._errs.length < 3) this._errs.push(m);
          if (/limite/.test(m)) k = todo.length;
        }
        this._prog.i++;
        if (this._prog.i % 10 === 0) this._render();
      }
    };
    await Promise.all([worker(), worker(), worker(), worker()]);
    this._scanning = false; this._lastScan = Date.now(); this._sg = this._sig();
    this._storeSave(); this._render();
    this._prefetch();
  }
  _items() {
    const out = [];
    this._cands().forEach(c => { const r = this._st.repos[c.full]; if (r && r.res && r.inst === c.inst) out.push(Object.assign({}, c, r.res)); });
    out.sort((x, y) => y.at - x.at);
    return out;
  }
  /* ce que les pré-versions d'un élément demandent à son compagnon */
  _needs(it, P) {
    const h = this._hass, c = h.states[P.COMP[it.id]], n = this._st.notes[it.full];
    if (!c || !n || !n.m) return [];
    const rt = window.__majRole(h, c), a = c.attributes || {}, other = this._items().filter(x => x.id === c.entity_id)[0];
    const tx = it.pres.map(p => n.m[p.tag] || '').join('\n\n');
    const nm = String(a.friendly_name || c.entity_id).replace(/ (Mise à jour|Update)$/i, '');
    return window.__majPairReqs(tx, rt, nm).map(r => {
      const q = window.__majNeed(r, window.__majRole(h, h.states[it.id]), rt, { inst: a.installed_version, lat: a.latest_version, both: c.state === 'on' });
      const b = window.__majRoles[rt][3], byPre = r.ver && q.st === 'ko' && other && window.__majNeed(r, 'int', rt, { inst: other.tag, lat: other.tag, both: false }).st === 'ok';
      if (byPre) { q.st = 'soon'; q.sub = 'Tu as ' + a.installed_version + ' : il faudrait aussi sa pré-version ' + other.tag + '.'; }
      else if (q.st === 'soon') q.sub = r.ver ? 'Tu as ' + a.installed_version + ' : mets d’abord à jour ' + b + ' en ' + a.latest_version + '.' : 'Mets aussi à jour ' + b + '.';
      else if (q.st === 'ko') q.sub = 'Tu as ' + a.installed_version + ' et aucune version disponible ne convient : mieux vaut ne pas installer cette pré-version.';
      else if (q.st === 'ok' && !r.ver) q.sub = 'Aucune mise à jour stable de l’autre n’est disponible : vérifie son dépôt.';
      return q;
    });
  }
  async _prefetch() {
    if (this._pf) return;
    this._pf = true;
    try {
      const its = this._items();
      for (let i = 0; i < its.length; i++) { if (MKT.rl && Date.now() - MKT.rl < 600000) break; await this._loadNotes(its[i]); }
    } catch (e) { }
    this._pf = false;
  }
  async _loadNotes(it) {
    const cached = this._st.notes[it.full];
    const need = it.pres.some(p => !cached || !cached.m || cached.m[p.tag] === undefined || (!cached.err && !cached.f));
    if (!need || this._nl[it.full]) return;
    this._nl[it.full] = true;
    try {
      const g = await MKT.gh(it.full, 30);
      const m = {}, f = {};
      g.list.forEach(x => { const b = String(x.body || ''), q = window.__majFbk(b); m[x.tag] = b.slice(0, 5000); if (q.length) f[x.tag] = q; });
      this._st.notes[it.full] = { t: Date.now(), m: m, f: f };
      this._storeSave();
    } catch (er) { this._st.notes[it.full] = { t: Date.now(), m: {}, err: window.__majErr(er) }; }
    this._nl[it.full] = false;
    const el = this._root && this._root.querySelector('[data-notes="' + it.id + '"]');
    if (el) el.innerHTML = this._notesHtml(it);
    if (window.__majPairs(this._hass).COMP[it.id] || Object.keys((this._st.notes[it.full] || {}).f || {}).length) { clearTimeout(this._nrT); this._nrT = setTimeout(() => this._render(), 400); }
  }
  _clean(md) {
    const TR = [[/^#+ */, ''], [/Full Changelog/gi, 'Journal complet'], [/Bug ?fix(es)?/gi, 'Corrections'], [/New features?/gi, 'Nouveautés'], [/Features?/g, 'Nouveautés'], [/Improvements?/gi, 'Améliorations'], [/Enhancements?/gi, 'Améliorations'], [/What.s Changed/gi, 'Changements'], [/New Contributors?/gi, 'Nouveaux contributeurs'], [/Added/g, 'Ajouté'], [/Fixed/g, 'Corrigé'], [/(?<!Breaking )Changed/g, 'Modifié'], [/Removed/g, 'Supprimé']];
    const out = [];
    String(window.__majFr(md || '')).replace(/<!--[^]*?-->/g, '').split(String.fromCharCode(10)).forEach(l0 => {
      let l = l0.replace(/![[][^[]*](?:[(][^)]*[)])/g, '').replace(/[[]([^[]*)](?:[(][^)]*[)])/g, '$1').replace(/<[^>]+>/g, '').replace(/[*_`]{1,3}/g, '').replace(/https?:[/][/][^ ]*/g, '').trim();
      if (!l || /^[-=]{3,}$/.test(l)) return;
      const head = /^#+ /.test(l), bul = /^[-*+] +/.test(l0.trim());
      l = l.replace(/^[-*+] +/, '');
      TR.forEach(t => { l = l.replace(t[0], t[1]); });
      out.push({ h: head, b: bul, t: l });
    });
    return out;
  }
  _notesHtml(it) {
    const e = this._esc.bind(this), c = this._st.notes[it.full];
    const dfmt = t => t ? new Date(t).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }) : '';
    const html = it.pres.map(p => {
      const tx = c && c.m ? c.m[p.tag] : undefined;
      let body = '';
      if (this._nl[it.full]) body = '<div style="font-size:11px;color:var(--secondary-text-color)">Lecture du changelog…</div>';
      else if (tx === undefined) body = '<div style="font-size:11px;color:var(--secondary-text-color)">Changelog indisponible' + (c && c.err ? ' (' + e(c.err) + ')' : '') + ' : ouvre les notes complètes.</div>';
      else {
        const ls = this._clean(tx);
        body = ls.length ? window.__majMd(tx) : '<div style="font-size:11px;color:var(--secondary-text-color)">Aucune note de version fournie.</div>';
      }
      return '<div style="margin-top:6px"><div style="font-size:11px;font-weight:800;color:color-mix(in srgb, ' + PU_PUR + ' 85%, var(--primary-text-color))">' + e(p.tag) + ' <span style="font-weight:600;color:var(--secondary-text-color)">· ' + dfmt(p.at) + '</span></div>' + body + '</div>';
    }).join('');
    const key = this._trKey(it), src = this._trSrc(it), trT = window.__majTrText(key);
    const bar = src && this._c.show_translate !== false ? window.__majTrBar(key, (act, ex) => 'data-act="' + act + '" data-k="' + e(key) + '" data-id="' + e(it.id) + '" ' + (ex || '')) : '';
    if (trT) return bar + window.__majMd(trT);
    return bar + html;
  }
  _trKey(it) { return 'p:' + it.full + ':' + it.pres.map(p => p.tag).join(','); }
  _trSrc(it) {
    const c = this._st.notes[it.full];
    return it.pres.map(p => { const tx = c && c.m ? c.m[p.tag] : undefined; return tx === undefined ? '' : '## ' + p.tag + '\n\n' + tx; }).filter(x => x).join('\n\n');
  }
  _flash(ok, text) {
    this._msg = { ok: ok, text: text };
    this._render();
    clearTimeout(this._mt);
    this._mt = setTimeout(() => { this._msg = null; this._render(); }, 20000);
  }
  _render() {
    this._thr();
    if (!this._bg) { window.__majPins.subs.add(this); window.__majPins.load(); window.__majInfo.load(); window.__majRead.load(); window.__majTasks.load(); }
    if (!this._root || this._bg) return;
    const e = this._esc.bind(this);
    const mx = c => 'color-mix(in srgb, ' + c + ' 85%, var(--primary-text-color))';
    const ic = (i, s) => '<span style="display:inline-flex;flex:none;align-items:center;justify-content:center;width:' + s + 'px;height:' + s + 'px;line-height:0"><ha-icon icon="' + i + '" style="display:flex;width:' + s + 'px;height:' + s + 'px;--mdc-icon-size:' + s + 'px"></ha-icon></span>';
    const circ = (c, i, s) => '<span style="width:' + s + 'px;height:' + s + 'px;border-radius:' + s / 2 + 'px;flex:none;display:flex;align-items:center;justify-content:center;background:color-mix(in srgb, ' + c + ' 16%, transparent);color:' + mx(c) + '">' + ic(i, Math.round(s * 0.58)) + '</span>';
    const btn = (act, txt, i, c, extra) => '<span data-act="' + act + '" ' + (extra || '') + ' style="cursor:pointer;user-select:none;touch-action:manipulation;display:inline-flex;align-items:center;gap:4px;padding:4px 10px;border-radius:14px;font-size:11.5px;font-weight:800;color:' + mx(c) + ';background:color-mix(in srgb, ' + c + ' 14%, transparent);border:1px solid color-mix(in srgb, ' + c + ' 30%, transparent)">' + ic(i, 14) + e(txt) + '</span>';
    const BOX = 'border-radius:14px;padding:10px 12px;background:color-mix(in srgb, var(--primary-text-color) 5%, var(--card-background-color));border:1px solid var(--divider-color)';
    const KC = { maj: ['MAJEUR', PU_RED], min: ['MINEUR', PU_AMB], pat: ['PATCH', PU_GRN], unk: ['BUILD', PU_GRY] };
    const ago = ms => { const m = Math.max(0, Math.round(ms / 60000)); if (m < 1) return 'à l’instant'; if (m < 60) return 'il y a ' + m + ' min'; const hh = Math.floor(m / 60); if (hh < 24) return 'il y a ' + hh + ' h'; return 'il y a ' + Math.floor(hh / 24) + ' j'; };
    const dfmt = t => t ? new Date(t).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }) : '';
    const kv = (k, v) => v ? '<div style="display:flex;gap:8px;font-size:11.5px;padding:1px 0"><span style="color:var(--secondary-text-color);min-width:92px">' + e(k) + '</span><span style="color:var(--primary-text-color);font-weight:600;min-width:0;word-break:break-word">' + e(v) + '</span></div>' : '';
    const all = this._items(); all.forEach(x => { x._nt = this._st.notes[x.full]; });
    const n = all.length, items = this._view(all), pg = this._prog || { i: 0, n: 0 };
    const c0 = n ? PU_PUR : PU_GRY;
    const srcs = Object.keys(this._srcs || {}).join(' + ');
    const sub = this._scanning ? 'Analyse du marketplace… ' + pg.i + '/' + pg.n : (n ? n + ' élément' + (n > 1 ? 's' : '') + ' avec une pré-version non proposée dans les mises à jour' : 'Aucune pré-version en plus de celles déjà proposées') + (this._lastScan ? ' · vérifié ' + ago(Date.now() - this._lastScan).replace('il y a ', 'il y a ') + (srcs ? ' (' + srcs + ')' : '') : '');
    let body = '<div style="display:flex;align-items:center;gap:10px">' + circ(c0, 'mdi:flask-outline', 34) + '<div style="min-width:0;flex:1"><div style="font-size:11px;font-weight:800;letter-spacing:.4px;text-transform:uppercase;color:var(--secondary-text-color)">' + window.__majE(this._c.title || 'Pré-versions disponibles') + '</div><div style="font-size:12px;color:var(--secondary-text-color)">' + e(sub) + '</div></div>' + (n ? '<span style="font-size:22px;font-weight:800;color:' + mx(c0) + '">' + n + '</span>' : '') + btn('rf', this._scanning ? '…' : 'Actualiser', 'mdi:refresh', PU_BLU) + '</div>';
    if (this._scanning && pg.n) body += '<div style="height:4px;border-radius:2px;margin-top:8px;background:color-mix(in srgb, var(--primary-text-color) 8%, transparent)"><div style="width:' + Math.round(pg.i / pg.n * 100) + '%;height:100%;border-radius:2px;background:' + PU_PUR + '"></div></div>';
    if (this._msg) body += '<div style="margin-top:8px;padding:6px 10px;border-radius:10px;font-size:11.5px;color:var(--primary-text-color);background:color-mix(in srgb, ' + (this._msg.ok ? PU_GRN : PU_RED) + ' 14%, transparent)">' + e(this._msg.text) + '</div>';
    if (!this._scanning && (this._errs || []).length) body += '<div style="margin-top:6px;font-size:11px;color:var(--error-color)">Analyse partielle : ' + e(this._errs.join(' · ')) + (MKT.rl && Date.now() - MKT.rl < 600000 ? ' (reprise automatique dans 10 min)' : '') + '</div>';
    if (n > 1 || this._f !== 'all') {
      const f = this._f, s = this._s, now = Date.now();
      const cnt = k => all.filter(x => PU_FLT[k](x, now)).length;
      const chip = (act, v, txt, on, c) => '<span data-act="' + act + '" data-v="' + v + '" style="cursor:pointer;user-select:none;touch-action:manipulation;padding:3px 10px;border-radius:13px;font-size:11px;font-weight:800;white-space:nowrap;color:' + (on ? '#fff' : mx(c)) + ';background:' + (on ? c : 'color-mix(in srgb, ' + c + ' 12%, transparent)') + ';border:1px solid color-mix(in srgb, ' + c + ' 40%, transparent)">' + e(txt) + '</span>';
      const lab = t => '<div style="font-size:10px;font-weight:800;letter-spacing:.4px;text-transform:uppercase;color:var(--secondary-text-color);margin:8px 0 4px">' + e(t) + '</div>';
      const FL = [['all', 'Toutes', PU_PUR], ['pin', 'Épinglées', PU_PUR], ['unread', 'Non lues', PU_BLU], ['read', 'Lues', PU_GRY], ['maj', 'Majeures', PU_RED], ['min', 'Mineures', PU_AMB], ['pat', 'Patch', PU_GRN], ['unk', 'Build', PU_GRY], ['rc', 'RC', PU_GRN], ['beta', 'Bêta', PU_AMB], ['alpha', 'Alpha', PU_RED], ['dev', 'Dev', PU_GRY], ['rec', Math.round(PU_REC / 864e5) + ' derniers jours', PU_BLU], ['fbk', 'Avis demandé', PU_BLU], ['multi', 'Plusieurs pré-versions', PU_PUR], ['old', 'Stable périmée', PU_AMB]];
      const SO = [['rec', 'Récentes'], ['cat', 'Catégories'], ['typ', 'Maturité'], ['az', 'A→Z'], ['cum', 'Cumul'], ['gap', 'Écart stable']];
      const fh = this._c.show_filters !== false ? FL.filter(x => !window.__majHid(this._c, x[0]) && (x[0] === 'all' || x[0] === f || cnt(x[0]) > 0)).map(x => chip('pf', x[0], x[1] + ' ' + cnt(x[0]), f === x[0], x[2])).join('') : '';
      body += (fh ? lab('Filtrer' + (items.length !== n ? ' · ' + items.length + ' / ' + n + ' affichées' : '')) + '<div style="display:flex;flex-wrap:wrap;gap:5px">' + fh + '</div>' : '') + (window.__majShowSort(this._c) ? lab('Trier') + '<div style="display:flex;flex-wrap:wrap;gap:5px">' + SO.map(x => chip('ps', x[0], x[1], s === x[0], PU_BLU)).join('') + '</div>' : '');
    }
    if (items.length) body += window.__majReadAllBar(null, 'pre', items.map(it => 'pre:' + it.full + '@' + it.tag), this._c);
    if (!items.length && n) body += '<div style="margin-top:8px;font-size:12px;color:var(--secondary-text-color)">Aucune pré-version ne correspond à ce filtre.</div>';
    let lastG = null;
    const PP = window.__majPairs(this._hass);
    /* deux éléments liés se suivent (sauf quand la liste est classée par groupes) */
    if (this._s !== 'cat' && this._s !== 'typ') items.slice().forEach(x => { const a = items.indexOf(x), b = items.findIndex(y => y.id === PP.COMP[x.id]); if (b > a + 1) items.splice(a + 1, 0, items.splice(b, 1)[0]); });
    items.forEach((it, i) => {
      const lk = PP.COMP[it.id], joined = lk && i > 0 && items[i - 1].id === lk, needs = lk ? this._needs(it, PP) : [];
      const NCL = { ok: [PU_GRN, 'mdi:check-circle'], soon: [PU_AMB, 'mdi:link-variant'], ko: [PU_RED, 'mdi:alert-circle'], unk: [PU_AMB, 'mdi:help-circle'] };
      const needH = needs.map(q => '<div class="majp-need" style="--nc:' + NCL[q.st][0] + ';margin:6px 0 0"><span style="display:flex;margin-top:1px;color:' + mx(NCL[q.st][0]) + '">' + ic(NCL[q.st][1], 18) + '</span><div style="min-width:0;flex:1"><div style="font-size:12.5px;font-weight:800;overflow-wrap:anywhere">' + e(q.label) + '</div><div style="font-size:11.5px;font-weight:600">' + e(q.sub.replace(/ :/g, '\u00a0:')) + '</div><div style="margin-top:2px;font-size:10.5px;color:var(--secondary-text-color);overflow-wrap:anywhere">« ' + e(q.line) + ' »</div></div></div>').join('');
      const cSt = lk ? this._hass.states[lk] : null, cA = cSt ? cSt.attributes || {} : {}, cPre = lk ? items.filter(x => x.id === lk)[0] : null;
      const lkH = !lk ? '' : '<div style="margin-top:3px">' + window.__majRoleLine(window.__majRole(this._hass, this._hass.states[it.id]), e(it.inst) + ' → <b style="color:' + mx(PU_PUR) + '">' + e(it.tag) + '</b>') + window.__majRoleLine(window.__majRole(this._hass, cSt), e(cA.installed_version || '?') + (cPre ? ' → <b style="color:' + mx(PU_PUR) + '">' + e(cPre.tag) + '</b>' : (cSt.state === 'on' ? ' → ' + e(cA.latest_version || '?') : ' · à jour'))) + '</div>';
      const kd = KC[puKind(it.inst, it.tag)], kc = kd[1], op = !!this._open[it.id];
      const gk = this._s === 'cat' ? puKind(it.inst, it.tag) : (this._s === 'typ' ? puType(it.tag) : null);
      if (gk !== null && gk !== lastG) { lastG = gk; const gc = this._s === 'cat' ? KC[gk][1] : (PU_TY[gk] ? PU_TY[gk][1] : PU_GRY); body += '<div style="margin-top:12px;font-size:10.5px;font-weight:800;letter-spacing:.5px;text-transform:uppercase;color:' + mx(gc) + '">' + e(PU_GL[gk]) + ' · ' + items.filter(x => (this._s === 'cat' ? puKind(x.inst, x.tag) : puType(x.tag)) === gk).length + '</div>'; }
      const canInst = (it.feat & 2) && !it.prog, fbk = PU_FBK(it);
      const ch = [['PRÉ-VERSION', PU_PUR, 'mdi:flask-outline']].concat(puType(it.tag) !== 'x' ? [[PU_TY[puType(it.tag)][0], PU_TY[puType(it.tag)][1], 'mdi:tag-outline']] : []).concat([[dfmt(it.at), PU_GRY, 'mdi:calendar-blank-outline']]).concat(it.pres.length > 1 ? [['+' + (it.pres.length - 1) + ' pré-version' + (it.pres.length > 2 ? 's' : '') + ' précédente' + (it.pres.length > 2 ? 's' : ''), PU_GRY, 'mdi:layers-outline']] : []).concat(it.stable ? [['stable : ' + it.stable.tag, PU_GRN, 'mdi:check-decagram-outline']] : []).concat(puOld(it) ? [['stable vieille de ' + puMo(puGap(it)) + ' mois', PU_AMB, 'mdi:history']] : [])
        .concat(fbk.length ? [['Avis demandé', PU_BLU, 'mdi:comment-question-outline']] : []).concat(window.__majInfoChips(it.full));
      const rk0 = 'pre:' + it.full + '@' + it.tag;
      const pills = '<div style="display:flex;flex-wrap:wrap;gap:4px;margin-top:3px;align-items:center">' + ch.map(x => '<span style="display:inline-flex;align-items:center;gap:3px;padding:0 6px 0 4px;border-radius:8px;font-size:9.5px;font-weight:800;line-height:15px;white-space:nowrap;color:' + mx(x[1]) + ';background:color-mix(in srgb, ' + x[1] + ' 16%, transparent)">' + ic(x[2], 11) + e(x[0]) + '</span>').join('') + '</div>';
      /* sur toute la largeur, pour que rien ne soit coupé sur téléphone */
      const below = '<div style="padding:0 0 8px">' + needH + window.__majActs({ pin: 'repo:' + it.full, note: 'repo:' + it.full, task: 'repo:' + it.full, ver: it.tag, name: it.name, read: rk0 }) + window.__majNoteHtml('repo:' + it.full) + window.__majTaskHtml('repo:' + it.full) + '</div>';
      body += '<div style="' + (i ? 'border-top:1px ' + (joined ? 'dashed' : 'solid') + ' var(--divider-color);' : 'margin-top:8px;') + 'border-left:3px solid ' + (puOld(it) ? PU_AMB : PU_PUR) + ';padding-left:8px;' + (puOld(it) ? 'background:color-mix(in srgb, ' + PU_AMB + ' 8%, transparent);' : '') + window.__majPinRow(window.__majPins.has('repo:' + it.full)) + window.__majReadRow(window.__majRead.has(rk0)) + 'margin-top:' + (i ? '1px' : '8px') + '">'
        + '<div data-act="tog" data-k="' + e(it.id) + '" style="cursor:pointer;display:flex;align-items:center;gap:10px;padding:8px 0;user-select:none;touch-action:manipulation">' + circ(PU_PUR, 'mdi:flask-outline', 28)
        + '<div style="min-width:0;flex:1"><div style="font-size:13px;font-weight:700;color:var(--primary-text-color);' + (lk ? 'line-height:1.35' : 'white-space:nowrap;overflow:hidden;text-overflow:ellipsis') + '">' + (lk ? window.__majPairName(it.name) : e(it.name)) + '</div>' + (lk ? lkH : '<div style="font-size:11px;color:var(--secondary-text-color);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + e(it.inst) + ' → <b style="color:' + mx(PU_PUR) + '">' + e(it.tag) + '</b></div>') + pills + '</div>'
        + '<span style="flex:none;padding:1px 7px;border-radius:8px;font-size:9.5px;font-weight:800;letter-spacing:.5px;color:' + mx(kc) + ';background:color-mix(in srgb, ' + kc + ' 18%, transparent);border:1px solid color-mix(in srgb, ' + kc + ' 45%, transparent)">' + kd[0] + '</span>'
        + '<span class="pu-chev" style="color:var(--secondary-text-color);display:flex;transform:' + (op ? 'rotate(180deg)' : 'none') + '">' + ic('mdi:chevron-down', 20) + '</span></div>' + below
        + '<div data-body="' + e(it.id) + '" style="display:' + (op ? 'block' : 'none') + ';padding:0 0 10px 38px">'
        + kv('Installée', it.inst) + kv('Stable disponible', it.stable ? it.stable.tag + ' (' + dfmt(it.stable.at) + ')' : 'aucune') + kv('Pré-version', it.tag + ' (' + dfmt(it.at) + ')') + kv('Entité', it.id) + kv('Projet repris ?', puOld(it) ? 'dernière stable ' + new Date(it.stable.at).toLocaleDateString('fr-FR', { month: 'short', year: 'numeric' }) + ', pré-version ' + dfmt(it.at) : '')
        + window.__majFbkHtml(fbk, (u, t) => btn('open', t, 'mdi:github', PU_BLU, 'data-url="' + e(u) + '"'), { k: 'repo:' + it.full, ver: it.tag, name: it.name })
        + '<div style="margin-top:6px;padding:6px 8px;border-radius:10px;background:color-mix(in srgb, var(--primary-text-color) 5%, transparent)"><div style="font-size:10px;font-weight:800;letter-spacing:.4px;text-transform:uppercase;color:var(--secondary-text-color)">Changelog : partie pré-version</div><div data-notes="' + e(it.id) + '">' + (op ? this._notesHtml(it) : '') + '</div></div>'
        + '<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px">' + (canInst ? btn('inst', 'Installer cette pré-version seule', 'mdi:download', PU_PUR, 'data-id="' + e(it.id) + '"') : '') + btn('beta', 'Inclure les pré-versions', 'mdi:flask-plus-outline', PU_AMB, 'data-id="' + e(it.id) + '"') + btn('info', 'Détails', 'mdi:information-outline', PU_BLU, 'data-id="' + e(it.id) + '"') + btn('open', 'Notes complètes', 'mdi:open-in-new', PU_BLU, 'data-url="' + e('https://github.com/' + it.full + '/releases/tag/' + it.tag) + '"') + '</div>'
        + '<div style="margin-top:6px;font-size:10.5px;color:var(--secondary-text-color)">« Installer seule » n’active pas l’option du marketplace. « Inclure » l’active pour ce dépôt : la mise à jour apparaît ensuite dans la liste des mises à jour en attente.' + (canInst ? '' : ' Cette entité n’accepte pas l’installation d’une version précise.') + '</div>'
        + '</div></div>';
    });
    this._root.innerHTML = '<style>' + window.__majPairCss + '</style><div style="' + BOX + '">' + body + '</div>';
    if (this._open) Object.keys(this._open).forEach(id => { if (this._open[id]) { const it = items.filter(x => x.id === id)[0]; if (it) this._loadNotes(it); } });
  }
  async _click(ev) {
    const t = ev.target && ev.target.closest ? ev.target.closest('[data-act]') : null;
    if (!t) return;
    const a = t.getAttribute('data-act'), id = t.getAttribute('data-id'), k = t.getAttribute('data-k'), h = this._hass;
    const it = id ? this._items().filter(x => x.id === id)[0] : null;
    if ((a === 'tr' || a === 'trsw') && it) { window.__majTrAct(h, k, a, t.getAttribute('data-ai'), this._trSrc(it), () => { const el = this._root.querySelector('[data-notes="' + it.id + '"]'); if (el) el.innerHTML = this._notesHtml(it); }); return; }
    if (a === 'pin') { window.__majPins.toggle(k); return; }
    if (a === 'note') { window.__majUN.edit(k); return; }
    if (a === 'read') { window.__majRead.toggle(k); return; }
    if (a === 'readall') { window.__majReadAllRun(k, t.getAttribute('data-on') === '1', this._hass); return; }
    if (a === 'task') { window.__majTasks.edit(k, t.getAttribute('data-ver'), t.getAttribute('data-nm')); return; }
    if (a === 'fbt') { window.__majTasks.fbTap(t); return; }
    if (a === 'fbdel') { window.__majTasks.fbDel(k); return; }
    if (a === 'tdone') { window.__majTasks.done(k); return; }
    if (a === 'tog') {
      const b = Array.prototype.filter.call(this._root.querySelectorAll('[data-body]'), x => x.getAttribute('data-body') === k)[0];
      if (!b) return;
      const op = b.style.display === 'none';
      b.style.display = op ? 'block' : 'none';
      this._open[k] = op;
      const ch = t.querySelector('.pu-chev'); if (ch) ch.style.transform = op ? 'rotate(180deg)' : 'none';
      const cur = this._items().filter(x => x.id === k)[0];
      if (op && cur) { const nb = b.querySelector('[data-notes]'); if (nb) nb.innerHTML = this._notesHtml(cur); this._loadNotes(cur); }
    } else if (a === 'pf' || a === 'ps') {
      const v = t.getAttribute('data-v');
      if (a === 'pf') this._f = v; else this._s = v;
      try { localStorage.setItem('majp_view', JSON.stringify({ f: this._f, s: this._s })); } catch (er) { }
      this._render();
    } else if (a === 'rf') { if (!this._scanning) this._scan(true); }
    else if (a === 'open') window.open(t.getAttribute('data-url'), '_blank', 'noopener');
    else if (a === 'info' && it) { const x = new Event('hass-more-info', { bubbles: true, composed: true }); x.detail = { entityId: it.id }; t.dispatchEvent(x); }
    else if (a === 'inst' && it) {
      if (!window.confirm('Installer la pré-version ' + it.tag + ' de ' + it.name + ' ?\n\nSeule cette pré-version est installée : l’option « inclure les pré-versions » du marketplace reste désactivée.')) return;
      try { await h.callService('update', 'install', { entity_id: it.id, version: it.tag }); this._flash(true, 'Installation de ' + it.name + ' ' + it.tag + ' lancée.'); clearTimeout(this._rt); this._rt = setTimeout(() => this._scan(false), 60000); }
      catch (er) { this._flash(false, 'Échec de l’installation : ' + window.__majErr(er)); }
    } else if (a === 'beta' && it) {
      if (!window.confirm('Inclure les pré-versions pour ' + it.name + ' dans le marketplace ?\n\nLa pré-version ' + it.tag + ' apparaîtra ensuite dans la liste des mises à jour en attente, avec les autres.')) return;
      try { await MKT.setBeta(h, it.full, true); this._flash(true, 'Pré-versions incluses pour ' + it.name + ' : la mise à jour apparaît dans la liste des mises à jour en attente dans quelques secondes.'); clearTimeout(this._rt); this._rt = setTimeout(() => this._scan(false), 20000); }
      catch (er) { this._flash(false, 'Échec : ' + window.__majErr(er)); }
    }
  }
}
if (!customElements.get('maj-prerelease-card')) customElements.define('maj-prerelease-card', MajPreCard);

(() => {
  const sch = [{"name": "title", "selector": {"text": {}}}, {"name": "default_filter", "selector": {"select": {"mode": "dropdown", "options": [{"value": "all", "label": "Toutes"}, {"value": "unread", "label": "Non lues"}, {"value": "read", "label": "Lues"}, {"value": "maj", "label": "Majeures"}, {"value": "min", "label": "Mineures"}, {"value": "pat", "label": "Correctifs"}, {"value": "unk", "label": "Autres"}, {"value": "rc", "label": "RC"}, {"value": "beta", "label": "Bêta"}, {"value": "alpha", "label": "Alpha"}, {"value": "dev", "label": "Dev"}, {"value": "rec", "label": "Récentes"}, {"value": "fbk", "label": "Avis demandé"}, {"value": "multi", "label": "Plusieurs pré-versions"}, {"value": "old", "label": "Stable périmée"}]}}, "default": "all"}, {"name": "default_sort", "selector": {"select": {"mode": "dropdown", "options": [{"value": "rec", "label": "Plus récentes"}, {"value": "cat", "label": "Par catégorie"}, {"value": "typ", "label": "Par type"}, {"value": "az", "label": "A → Z"}, {"value": "cum", "label": "Cumul"}, {"value": "gap", "label": "Écart stable"}]}}, "default": "rec"}, {"name": "old_months", "selector": {"number": {"min": 1, "max": 36, "mode": "box", "unit_of_measurement": "mois"}}, "default": 6}, {"name": "recent_days", "selector": {"number": {"min": 1, "max": 60, "mode": "box", "unit_of_measurement": "jours"}}, "default": 7}, {"name": "show_translate", "selector": {"boolean": {}}, "default": true}], lab = {"title": "Titre", "show_translate": "Proposer la traduction des changelogs (IA)", "default_filter": "Filtre au chargement", "default_sort": "Tri au chargement", "old_months": "« Stable périmée » au-delà de", "recent_days": "« Récentes » : moins de"}, hlp = {"old_months": "Écart entre la dernière stable et la pré-version", "default_filter": "S’applique tant que tu n’as pas choisi une puce"};
  if (!customElements.get('maj-prerelease-card-editor')) customElements.define('maj-prerelease-card-editor', window.__majFltEditor(sch, lab, hlp, [{ value: 'all', label: 'Toutes' }, { value: 'pin', label: 'Épinglées' }, { value: 'unread', label: 'Non lues' }, { value: 'read', label: 'Lues' }, { value: 'maj', label: 'Majeures' }, { value: 'min', label: 'Mineures' }, { value: 'pat', label: 'Patch' }, { value: 'unk', label: 'Build' }, { value: 'rc', label: 'RC' }, { value: 'beta', label: 'Bêta' }, { value: 'alpha', label: 'Alpha' }, { value: 'dev', label: 'Dev' }, { value: 'rec', label: 'Récentes' }, { value: 'fbk', label: 'Avis demandé' }, { value: 'multi', label: 'Plusieurs pré-versions' }, { value: 'old', label: 'Stable périmée' }], true, true));
  MajPreCard.getConfigElement = () => document.createElement('maj-prerelease-card-editor');
})();

window.customCards = window.customCards || [];
window.customCards.push({ type: 'maj-prerelease-card', name: 'Pré-versions du marketplace', description: 'Pré-versions disponibles mais non proposées dans les mises à jour en attente' });

}

/* ===== fork ===== */
{
const MF_BLU = 'hsl(205, 85%, 55%)', MF_PUR = 'hsl(280, 60%, 58%)', MF_AMB = 'hsl(38, 95%, 50%)', MF_GRN = 'hsl(135, 55%, 42%)', MF_RED = 'hsl(6, 85%, 56%)', MF_GRY = 'hsl(220, 10%, 55%)', MF_TEAL = 'hsl(188, 70%, 42%)';
let MF_6M = 183 * 864e5, MF_MIN = 3;
const MF_30J = 30 * 864e5;
const MF_GEN = /^(index|main|card|bundle|dist|script|app|component)[.]js$/i;
const MF_FLT = {
  rel: it => it.alts.length > 0 || it.forks.length > 0,
  pin: it => window.__majPins.has('repo:' + it.full),
  arc: it => window.__majInfoArc(it.full),
  unread: it => !window.__majRead.has('aband:' + it.full), read: it => window.__majRead.has('aband:' + it.full),
  all: () => true,
  mkt: it => it.alts.length > 0,
  frk: it => it.forks.length > 0,
  old: it => Date.now() - it.at > 365 * 864e5
};
const MF_SRT = {
  age: (a, b) => a.at - b.at,
  star: (a, b) => b.stars - a.stars,
  rel: (a, b) => b.last - a.last
};
const mfAge = ms => { const m = Math.floor(ms / 2629800000); return m >= 24 ? Math.floor(m / 12) + ' ans' : m + ' mois'; };
class MajForkCard extends HTMLElement {
  _thr() { MF_6M = (Number(this._c.inactive_months) || 6) * 30.5 * 864e5; MF_MIN = Number(this._c.min_commits) || 3; }
  setConfig(c) {
    this._c = Object.assign({}, this._bg ? window.__majCfgGet('maj-fork-card') : (c || {}));
    if (!this._bg) window.__majCfgSet('maj-fork-card', this._c);
    this._open = this._open || {};
    if (!this._bg) (window.__majLive = window.__majLive || {})['maj-fork-card'] = this;
    this._st = this._st || { v: 1, repos: {} };
    this._items = this._items || [];
    if (!this._root) { this._root = document.createElement('div'); this.appendChild(this._root); this._root.addEventListener('click', ev => this._click(ev)); }
    this._render();
  }
  getCardSize() { return 5; }
  getGridOptions() { return { columns: 'full', min_columns: 6 }; }
  static getStubConfig() { return {}; }
  set hass(h) {
    this._hass = h;
    if (!this._started) { this._started = true; this._boot(); }
  }
  disconnectedCallback() { clearInterval(this._iv); this._started = false; }
  _esc(x) { return String(x == null ? '' : x).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'); }
  async _boot() {
    await this._storeLoad();
    this._render();
    await this._load();
    clearInterval(this._iv);
    this._iv = setInterval(() => { if ((this.isConnected || this._bg) && !this._fl) this._forks(); }, 1200000);
  }
  _storeLoad() {
    return (async () => {
      let v = null;
      try { const r = await window.__majKV.ws(this._hass, { type: 'frontend/get_user_data', key: 'majf_store' }); v = r && r.value; } catch (e) { }
      if (!v) { try { v = JSON.parse(localStorage.getItem('majf_store') || 'null'); } catch (e) { } }
      if (v && v.repos) this._st = { v: 1, repos: v.repos };
      let w = null; try { w = JSON.parse(localStorage.getItem('majf_view') || 'null'); } catch (e) { }
      this._f = w && MF_FLT[w.f] ? w.f : (MF_FLT[this._c.default_filter] ? this._c.default_filter : 'rel');
      this._s = w && MF_SRT[w.s] ? w.s : (MF_SRT[this._c.default_sort] ? this._c.default_sort : 'age');
    })();
  }
  _storeSave() {
    clearTimeout(this._ssT);
    this._ssT = setTimeout(async () => {
      const keep = {}; this._items.forEach(i => { keep[i.full] = 1; });
      Object.keys(this._st.repos).forEach(k => { if (!keep[k]) delete this._st.repos[k]; });
      const v = { v: 1, repos: this._st.repos };
      try { await window.__majKV.ws(this._hass, { type: 'frontend/set_user_data', key: 'majf_store', value: v }); } catch (e) { try { localStorage.setItem('majf_store', JSON.stringify(v)); } catch (e2) { } }
    }, 2500);
  }
  async _load() {
    this._busy = true; this._err = ''; this._render();
    try {
      const M = window.__majMkt || {};
      let k = 0;
      while (!M.repos && k++ < 20) await new Promise(r => setTimeout(r, 500));
      if (!window.__majMkt.repos) throw new Error('carte des pré-versions non chargée');
      const m = await window.__majMkt.repos(this._hass);
      this._rows = Object.keys(m).map(x => m[x]);
    } catch (e) { this._err = window.__majErr(e); this._rows = null; }
    this._busy = false;
    this._build(); this._render();
    if (this._rows) { const fo = this._force; this._force = false; this._forks(fo); }
  }
  _build() {
    this._thr();
    const rows = this._rows || [], now = Date.now();
    const ts = r => Date.parse(r.last_updated || '') || 0;
    const dom = {}, fil = {}, inst = {};
    rows.forEach(r => {
      if (r.installed && r.full_name) inst[String(r.full_name).toLowerCase()] = 1;
      if (r.domain) (dom[r.domain] = dom[r.domain] || []).push(r);
      if (r.file_name && !MF_GEN.test(r.file_name)) (fil[r.file_name] = fil[r.file_name] || []).push(r);
    });
    this._items = rows.filter(r => r.installed && ts(r) && (now - ts(r) > MF_6M || window.__majInfoArc(r.full_name))).map(r => {
      const t = ts(r), alt = {};
      [(r.domain && dom[r.domain]) || [], (r.file_name && fil[r.file_name]) || []].forEach(l => l.forEach(o => {
        const to = ts(o);
        if (o.full_name !== r.full_name && o.category === r.category && to > t + MF_30J && now - to <= MF_6M) alt[o.full_name] = { full: o.full_name, name: o.name || o.full_name, at: to, stars: o.stars || 0, inst: !!o.installed };
      }));
      const alts = Object.keys(alt).map(x => alt[x]).sort((a, b) => b.at - a.at);
      const s = this._st.repos[r.full_name];
      const fa = ((s && s.forks) || []).filter(x => now - x.at <= MF_6M), forks = fa.filter(x => x.ahead >= MF_MIN), pend = fa.slice(0, 3).filter(x => x.ahead === undefined).length;
      const last = Math.max(alts.length ? alts[0].at : 0, forks.length ? forks[0].at : 0);
      forks.forEach(x => { x.inst = !!inst[String(x.full).toLowerCase()]; });
      return { full: r.full_name, name: r.name || r.full_name, cat: r.category, at: t, stars: r.stars || 0, alts: alts, forks: forks, pend: pend, last: last, ok: !!s };
    });
  }
  async _gh(path) {
    if (window.__majMkt.rl && Date.now() - window.__majMkt.rl < 600000) throw new Error('limite GitHub atteinte');
    const r = await (window.__majGH ? window.__majGH.fetch : fetch)('https://api.github.com/' + path, { headers: { Accept: 'application/vnd.github+json' }, prio: this._man ? 0 : 2 });
    if (r.status === 403 || r.status === 429) { window.__majMkt.rl = Date.now(); throw new Error('limite GitHub atteinte'); }
    if (r.status === 404) return null;
    if (!r.ok) throw new Error('GitHub ' + r.status);
    return await r.json();
  }
  async _forks(force) {
    if (this._fl || !this._rows) return;
    this._fl = true; this._ferr = '';
    const now = Date.now();
    if (force) this._items.forEach(i => { delete this._st.repos[i.full]; });
    const todo = this._items.filter(i => { const s = this._st.repos[i.full]; return !s || now - s.t > 259200000; }).sort((a, b) => b.stars - a.stars).slice(0, 8);
    this._fp = { i: 0, n: todo.length }; this._render();
    for (let q = 0; q < todo.length; q++) {
      const it = todo[q];
      try {
        const j = await this._gh('repos/' + it.full + '/forks?sort=stargazers&per_page=100');
        const f = (j || []).filter(x => !x.archived && Date.parse(x.pushed_at) > now - 1095 * 864e5 && Date.parse(x.pushed_at) > it.at + MF_30J && (x.stargazers_count > 0 || Date.parse(x.pushed_at) - Date.parse(x.created_at) > 14 * 864e5))
          .map(x => ({ full: x.full_name, at: Date.parse(x.pushed_at), stars: x.stargazers_count || 0, def: x.default_branch || 'main' }))
          .sort((a, b) => b.at - a.at).slice(0, 5);
        this._st.repos[it.full] = { t: Date.now(), forks: f };
      } catch (e) { this._ferr = window.__majErr(e); if (/limite/.test(this._ferr)) break; }
      this._fp.i++;
      if (q % 5 === 4) { this._build(); this._render(); }
    }
    const cand = [];
    this._items.forEach(it => { const sv = this._st.repos[it.full]; if (sv && sv.forks) sv.forks.slice(0, 3).forEach(f => { if (f.ahead === undefined) cand.push([it.full, f]); }); });
    cand.sort((a, b) => b[1].stars - a[1].stars || b[1].at - a[1].at);
    const vl = cand.slice(0, 8);
    this._fp = { i: 0, n: vl.length };
    for (let q = 0; q < vl.length; q++) {
      const full = vl[q][0], f = vl[q][1];
      try {
        const ow = f.full.split('/')[0];
        const j = await this._gh('repos/' + full + '/compare/' + encodeURIComponent(f.def) + '...' + encodeURIComponent(ow) + ':' + encodeURIComponent(f.def));
        f.ahead = j ? j.ahead_by : null;
      } catch (e) { this._ferr = window.__majErr(e); if (/limite/.test(this._ferr)) break; }
      this._fp.i++;
    }
    this._fl = false; this._fp = null; this._lastF = Date.now();
    this._storeSave(); this._build(); this._render();
  }
  async _cmp(full) {
    const s = this._st.repos[full]; if (!s || this._cl) return;
    this._cl = true; this._man = true; this._render();
    try {
      for (let i = 0; i < Math.min(3, s.forks.length); i++) {
        const f = s.forks[i]; if (f.ahead !== undefined) continue;
        const ow = f.full.split('/')[0];
        const j = await this._gh('repos/' + full + '/compare/' + encodeURIComponent(f.def) + '...' + encodeURIComponent(ow) + ':' + encodeURIComponent(f.def));
        f.ahead = j ? j.ahead_by : null;
      }
    } catch (e) { this._ferr = window.__majErr(e); }
    this._cl = false; this._man = false; this._storeSave(); this._build(); this._render();
  }
  _render() {
    this._thr();
    if (!this._bg) { window.__majPins.subs.add(this); window.__majPins.load(); window.__majInfo.load(); window.__majRead.load(); window.__majTasks.load(); }
    if (!this._root || this._bg) return;
    const e = this._esc.bind(this);
    const mx = c => 'color-mix(in srgb, ' + c + ' 85%, var(--primary-text-color))';
    const ic = (i, s) => '<span style="display:inline-flex;flex:none;align-items:center;justify-content:center;width:' + s + 'px;height:' + s + 'px;line-height:0"><ha-icon icon="' + i + '" style="display:flex;width:' + s + 'px;height:' + s + 'px;--mdc-icon-size:' + s + 'px"></ha-icon></span>';
    const circ = (c, i, s) => '<span style="width:' + s + 'px;height:' + s + 'px;border-radius:' + s / 2 + 'px;flex:none;display:flex;align-items:center;justify-content:center;background:color-mix(in srgb, ' + c + ' 16%, transparent);color:' + mx(c) + '">' + ic(i, Math.round(s * 0.58)) + '</span>';
    const pill = (t, c, i) => '<span style="display:inline-flex;align-items:center;gap:3px;padding:0 6px 0 4px;border-radius:8px;font-size:9.5px;font-weight:800;line-height:15px;white-space:nowrap;color:' + mx(c) + ';background:color-mix(in srgb, ' + c + ' 16%, transparent)">' + (i ? ic(i, 11) : '') + e(t) + '</span>';
    const btn = (act, txt, i, c, extra) => '<span data-act="' + act + '" ' + (extra || '') + ' style="cursor:pointer;user-select:none;touch-action:manipulation;display:inline-flex;align-items:center;gap:4px;padding:4px 10px;border-radius:14px;font-size:11.5px;font-weight:800;color:' + mx(c) + ';background:color-mix(in srgb, ' + c + ' 14%, transparent);border:1px solid color-mix(in srgb, ' + c + ' 30%, transparent)">' + ic(i, 14) + e(txt) + '</span>';
    const chip = (act, v, txt, on, c) => '<span data-act="' + act + '" data-v="' + v + '" style="cursor:pointer;user-select:none;touch-action:manipulation;padding:3px 10px;border-radius:13px;font-size:11px;font-weight:800;white-space:nowrap;color:' + (on ? '#fff' : mx(c)) + ';background:' + (on ? c : 'color-mix(in srgb, ' + c + ' 12%, transparent)') + ';border:1px solid color-mix(in srgb, ' + c + ' 40%, transparent)">' + e(txt) + '</span>';
    const lab = t => '<div style="font-size:10px;font-weight:800;letter-spacing:.4px;text-transform:uppercase;color:var(--secondary-text-color);margin:8px 0 4px">' + e(t) + '</div>';
    const dfmt = t => t ? new Date(t).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
    const BOX = 'border-radius:14px;padding:10px 12px;background:color-mix(in srgb, var(--primary-text-color) 5%, var(--card-background-color));border:1px solid var(--divider-color)';
    const all = this._items, now = Date.now();
    const nr = all.filter(MF_FLT.rel).length;
    const f = this._f || 'rel', s = this._s || 'age';
    const items0 = all.filter(MF_FLT[f]).sort(MF_SRT[s]), items = items0.filter(x => window.__majPins.has('repo:' + x.full)).concat(items0.filter(x => !window.__majPins.has('repo:' + x.full)));
    const c0 = nr ? MF_TEAL : MF_GRY;
    let sub;
    if (this._busy) sub = 'Lecture du marketplace…';
    else if (this._err) sub = 'Marketplace illisible';
    else if (this._fp) sub = 'Recherche de forks GitHub… ' + this._fp.i + '/' + this._fp.n;
    else sub = all.length + ' sans mise à jour depuis plus de 6 mois · ' + nr + ' avec une relève';
    let body = '<div style="display:flex;align-items:center;gap:10px">' + circ(c0, 'mdi:source-fork', 34) + '<div style="min-width:0;flex:1"><div style="font-size:11px;font-weight:800;letter-spacing:.4px;text-transform:uppercase;color:var(--secondary-text-color)">' + window.__majE(this._c.title || 'Projets abandonnés') + '</div><div style="font-size:12px;color:var(--secondary-text-color)">' + e(sub) + '</div></div>' + btn('rf', 'Actualiser', 'mdi:refresh', MF_BLU) + '</div>';
    if (this._fp && this._fp.n) body += '<div style="height:4px;border-radius:2px;margin-top:8px;background:color-mix(in srgb, var(--primary-text-color) 8%, transparent)"><div style="width:' + Math.round(this._fp.i / this._fp.n * 100) + '%;height:100%;border-radius:2px;background:' + MF_PUR + '"></div></div>';
    if (this._err) body += '<div style="margin-top:6px;font-size:11px;color:var(--error-color)">' + e(this._err) + '</div>';
    if (this._ferr) body += '<div style="margin-top:6px;font-size:11px;color:var(--error-color)">Forks GitHub : ' + e(this._ferr) + (/limite/.test(this._ferr) ? ' (reprise automatique dans 10 min)' : '') + '</div>';
    if (all.length) {
      const FL = [['rel', 'Avec relève', MF_TEAL], ['pin', 'Épinglés', MF_PUR], ['unread', 'Non lus', MF_BLU], ['read', 'Lus', MF_GRY], ['arc', 'Archivés', MF_RED], ['all', 'Tous', MF_GRY], ['mkt', 'Marketplace', MF_TEAL], ['frk', 'Forks GitHub', MF_PUR], ['old', '+1 an', MF_RED]];
      const SO = [['age', 'Plus anciens'], ['star', 'Étoiles'], ['rel', 'Relève récente']];
      const fh = this._c.show_filters !== false ? FL.filter(x => !window.__majHid(this._c, x[0])).map(x => chip('pf', x[0], x[1] + ' ' + all.filter(MF_FLT[x[0]]).length, f === x[0], x[2])).join('') : '';
      body += (fh ? lab('Filtrer') + '<div style="display:flex;flex-wrap:wrap;gap:5px">' + fh + '</div>' : '') + (window.__majShowSort(this._c) ? lab('Trier') + '<div style="display:flex;flex-wrap:wrap;gap:5px">' + SO.map(x => chip('ps', x[0], x[1], s === x[0], MF_BLU)).join('') + '</div>' : '');
    }
    if (items.length) body += window.__majReadAllBar(null, 'aband', items.map(it => 'aband:' + it.full), this._c);
    if (!this._busy && !this._err && !items.length) body += '<div style="margin-top:8px;font-size:12px;color:var(--secondary-text-color)">' + (all.length ? 'Rien pour ce filtre.' : 'Aucun projet installé sans mise à jour depuis 6 mois.') + '</div>';
    const CI = { plugin: 'mdi:puzzle-outline', integration: 'mdi:cube-outline', theme: 'mdi:palette-outline' };
    items.forEach((it, i) => {
      const op = !!this._open[it.full], months = Math.floor((now - it.at) / 2629800000), ac = months >= 12 ? MF_RED : MF_AMB, rel = it.alts.length || it.forks.length;
      const rc = rel ? MF_TEAL : MF_GRY;
      const pills = '<div style="display:flex;flex-wrap:wrap;gap:4px;margin-top:3px;align-items:center">' + window.__majInfoChips(it.full).map(x => pill(x[0], x[1], x[2])).join('') + pill('inactif depuis ' + mfAge(now - it.at), ac, 'spook:shape-clock') + (it.alts.concat(it.forks).some(x => x.inst) ? pill(it.alts.concat(it.forks).filter(x => x.inst).length + ' relève installée', MF_GRN, 'mdi:check-circle') : '') + (it.alts.length ? pill(it.alts.length + ' alt. marketplace', MF_TEAL, 'spook:hacs') : '') + (it.forks.length ? pill(it.forks.length + ' fork' + (it.forks.length > 1 ? 's' : ''), MF_PUR, 'mdi:source-fork') : '') + (it.pend ? pill(it.pend + ' à vérifier', MF_GRY, 'mdi:timer-sand') : '') + (!it.ok && !it.alts.length ? pill('forks : en attente', MF_GRY, 'mdi:timer-sand') : '') + window.__majActs({ pin: 'repo:' + it.full, note: 'repo:' + it.full, read: 'aband:' + it.full }) + window.__majNoteHtml('repo:' + it.full) + '</div>';
      let det = '';
      const okB = '<span style="display:inline-flex;align-items:center;gap:3px;padding:0 6px 0 4px;margin-left:4px;border-radius:8px;font-size:9.5px;font-weight:800;line-height:15px;vertical-align:1px;white-space:nowrap;color:var(--card-background-color, #fff);background:' + MF_GRN + '">' + ic('mdi:check-circle', 11) + 'Installé</span>';
      const relRow = (a, inf, inst) => '<div style="display:flex;align-items:center;gap:8px;padding:4px 6px;margin:2px 0;border-radius:8px;' + (inst ? 'background:color-mix(in srgb, ' + MF_GRN + ' 10%, transparent);border-left:3px solid ' + MF_GRN : 'border-left:3px solid transparent') + '"><div style="min-width:0;flex:1"><div style="font-size:12px;font-weight:700;color:var(--primary-text-color);word-break:break-word">' + e(a.full) + (inst ? okB : '') + '</div><div style="font-size:10.5px;color:var(--secondary-text-color)">' + inf + '</div></div>' + btn('open', 'GitHub', 'mdi:open-in-new', MF_BLU, 'data-url="https://github.com/' + e(a.full) + '"') + '</div>';
      const altInf = a => 'mis à jour ' + dfmt(a.at) + ' · ★ ' + a.stars;
      const frkInf = a => 'poussé ' + dfmt(a.at) + ' · ★ ' + a.stars + (a.ahead > 0 ? ' · +' + a.ahead + ' commit' + (a.ahead > 1 ? 's' : '') + ' d’avance' : '') + (a.ahead === null ? ' · comparaison impossible' : '');
      const sub2 = t => '<div style="font-size:10px;font-weight:700;color:var(--secondary-text-color);margin:4px 0 0 2px">' + e(t) + '</div>';
      const grp = (title, arr, inf) => {
        if (!arr.length) return '';
        const yes = arr.filter(a => a.inst), no = arr.filter(a => !a.inst);
        return lab(title) + (yes.length ? sub2('Déjà installé' + (yes.length > 1 ? 's' : '') + ' chez toi · ' + yes.length) + yes.map(a => relRow(a, inf(a), true)).join('') : '') + (no.length ? (yes.length ? sub2('Pas installé' + (no.length > 1 ? 's' : '') + ' · ' + no.length) : '') + no.map(a => relRow(a, inf(a), false)).join('') : '');
      };
      det += grp('Dans le marketplace', it.alts, altInf);
      if (it.forks.length) {
        const sv = this._st.repos[it.full], fk = (sv && sv.forks) || [];
        det += grp('Forks avec ' + MF_MIN + ' commits d’avance ou plus', it.forks, frkInf);
        if (fk.slice(0, 3).some(x => x.ahead === undefined)) det += '<div style="margin-top:6px">' + btn('cmp', this._cl ? '…' : 'Vérifier l’avance des forks', 'mdi:source-branch-check', MF_PUR, 'data-k="' + e(it.full) + '"') + '</div>';
      }
      if (!det) det = '<div style="font-size:11.5px;color:var(--secondary-text-color);padding:4px 0">Aucune relève trouvée' + (it.pend ? ' pour l’instant (' + it.pend + ' fork' + (it.pend > 1 ? 's' : '') + ' en cours de vérification)' : (it.ok ? '' : ' pour l’instant (forks pas encore analysés)')) + '.</div>';
      body += '<div style="' + (i ? 'border-top:1px solid var(--divider-color);' : 'margin-top:8px;') + 'border-left:3px solid ' + rc + ';padding-left:8px;' + window.__majPinRow(window.__majPins.has('repo:' + it.full)) + window.__majReadRow(window.__majRead.has('aband:' + it.full)) + 'margin-top:' + (i ? '1px' : '8px') + '">'
        + '<div data-act="tog" data-k="' + e(it.full) + '" style="cursor:pointer;display:flex;align-items:center;gap:10px;padding:8px 0;user-select:none;touch-action:manipulation">' + circ(rc, CI[it.cat] || 'mdi:package-variant', 28)
        + '<div style="min-width:0;flex:1"><div style="font-size:13px;font-weight:700;color:var(--primary-text-color);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + e(it.name) + '</div><div style="font-size:11px;color:var(--secondary-text-color);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + e(it.full) + ' · ★ ' + it.stars + ' · ' + dfmt(it.at) + '</div>' + pills + '</div>'
        + '<span style="color:var(--secondary-text-color);display:flex;transform:' + (op ? 'rotate(180deg)' : 'none') + '">' + ic('mdi:chevron-down', 20) + '</span></div>'
        + '<div style="display:' + (op ? 'block' : 'none') + ';padding:0 0 10px 38px">' + det + '<div style="margin-top:8px">' + btn('open', 'Projet d’origine', 'mdi:github', MF_GRY, 'data-url="https://github.com/' + e(it.full) + '"') + '</div></div></div>';
    });
    this._root.innerHTML = '<div style="' + BOX + '">' + body + '</div>';
  }
  _click(ev) {
    const t = ev.target && ev.target.closest ? ev.target.closest('[data-act]') : null;
    if (!t) return;
    const a = t.getAttribute('data-act'), v = t.getAttribute('data-v'), k = t.getAttribute('data-k');
    if (a === 'pin') { window.__majPins.toggle(k); return; }
    if (a === 'note') { window.__majUN.edit(k); return; }
    if (a === 'read') { window.__majRead.toggle(k); return; }
    if (a === 'readall') { window.__majReadAllRun(k, t.getAttribute('data-on') === '1', this._hass); return; }
    if (a === 'tog') { this._open[k] = !this._open[k]; this._render(); }
    else if (a === 'pf' || a === 'ps') {
      if (a === 'pf') this._f = v; else this._s = v;
      try { localStorage.setItem('majf_view', JSON.stringify({ f: this._f, s: this._s })); } catch (er) { }
      this._render();
    }
    else if (a === 'open') window.open(t.getAttribute('data-url'), '_blank', 'noopener');
    else if (a === 'cmp') this._cmp(k);
    else if (a === 'rf') { if (!this._busy && !this._fl) { if (window.__majMkt) window.__majMkt._rp = null; this._force = true; this._load(); } }
  }
}
if (!customElements.get('maj-fork-card')) customElements.define('maj-fork-card', MajForkCard);

(() => {
  const sch = [{"name": "title", "selector": {"text": {}}}, {"name": "inactive_months", "selector": {"number": {"min": 1, "max": 36, "mode": "box", "unit_of_measurement": "mois"}}, "default": 6}, {"name": "min_commits", "selector": {"number": {"min": 1, "max": 50, "mode": "box", "unit_of_measurement": "commits"}}, "default": 3}, {"name": "default_filter", "selector": {"select": {"mode": "dropdown", "options": [{"value": "rel", "label": "Avec relève"}, {"value": "unread", "label": "Non lus"}, {"value": "read", "label": "Lus"}, {"value": "all", "label": "Tous"}, {"value": "mkt", "label": "Marketplace"}, {"value": "frk", "label": "Forks GitHub"}, {"value": "old", "label": "+1 an"}]}}, "default": "rel"}, {"name": "default_sort", "selector": {"select": {"mode": "dropdown", "options": [{"value": "age", "label": "Plus anciens"}, {"value": "star", "label": "Étoiles"}, {"value": "rel", "label": "Relève la plus récente"}]}}, "default": "age"}], lab = {"title": "Titre", "inactive_months": "Inactif depuis plus de", "min_commits": "Commits d’avance minimum d’un fork", "default_filter": "Filtre au chargement", "default_sort": "Tri au chargement"}, hlp = {"min_commits": "Écarte les forks qui ne modifient presque rien", "inactive_months": "Un élément sans mise à jour depuis ce délai est considéré abandonné"};
  if (!customElements.get('maj-fork-card-editor')) customElements.define('maj-fork-card-editor', window.__majFltEditor(sch, lab, hlp, [{ value: 'rel', label: 'Avec relève' }, { value: 'pin', label: 'Épinglés' }, { value: 'unread', label: 'Non lus' }, { value: 'read', label: 'Lus' }, { value: 'arc', label: 'Archivés' }, { value: 'all', label: 'Tous' }, { value: 'mkt', label: 'Marketplace' }, { value: 'frk', label: 'Forks GitHub' }, { value: 'old', label: '+1 an' }], true, true));
  MajForkCard.getConfigElement = () => document.createElement('maj-fork-card-editor');
})();

window.customCards = window.customCards || [];
window.customCards.push({ type: 'maj-fork-card', name: 'Projets abandonnés et relève', description: 'Éléments du marketplace sans mise à jour depuis 6 mois, avec forks ou alternatives mis à jour' });

}

/* ===== histo ===== */
{
/* Conteneurs suivis par l'intégration Dockhand : identité, entités voisines, image */
window.__majDock = {
  is: (h, id) => {
    const rg = (h.entities || {})[id], d = rg && rg.device_id ? (h.devices || {})[rg.device_id] : null;
    return (!!d && String(d.manufacturer || '').toLowerCase() === 'dockhand') || /^update[.](docker_containers|rpi5_containers)_/.test(id);
  },
  /* { name, srv, ha, slug } ; ha : 'app' (application de HA), 'core', 'sys' (autre conteneur de HA) ou '' */
  info: (h, id) => {
    const rg = (h.entities || {})[id], d = rg && rg.device_id ? (h.devices || {})[rg.device_id] : null;
    const full = String((d && d.name) || ((h.states[id] || {}).attributes || {}).friendly_name || id), p = full.split(/\s+[–—-]\s+/);
    let name = p[p.length - 1];
    ((d && d.identifiers) || []).forEach(x => { const m = /_container_[^_]+_(.+)$/.exec(String(x[1] || '')); if (m) name = m[1]; });
    const o = { name: name, srv: p.length > 1 ? p[0] : '', ha: '', slug: '' }, m = /^(?:app|addon)_((?:[0-9a-f]{8}|core|local)_.+)$/.exec(name);
    if (m) { o.ha = 'app'; o.slug = m[1]; }
    else if (name === 'homeassistant') { o.ha = 'core'; o.slug = 'core'; }
    else if (/^hassio_/.test(name)) { o.ha = 'sys'; o.slug = name === 'hassio_supervisor' ? 'supervisor' : ''; }
    o.slug = o.slug.replace(/-/g, '_').toLowerCase();
    return o;
  },
  /* nom court (slug) d'une application, du Core ou du Superviseur, pour la rapprocher de son conteneur */
  slug: (h, id) => {
    const c = /^update[.]home_assistant_(core|supervisor)_update$/.exec(id);
    if (c) return c[1];
    const pic = /[/]api[/]hassio[/]addons[/]([^/]+)[/]/.exec(String(((h.states[id] || {}).attributes || {}).entity_picture || ''));
    const rg = (h.entities || {})[id], d = rg && rg.platform === 'hassio' && rg.device_id ? (h.devices || {})[rg.device_id] : null;
    const idn = ((d && d.identifiers) || []).filter(x => x[0] === 'hassio')[0];
    return String(pic ? pic[1] : (idn ? idn[1] : '')).replace(/-/g, '_').toLowerCase();
  },
  /* entité du même conteneur : 'docker_event', 'health', 'state', 'container_auto_update' */
  sib: (h, id, key) => {
    const E = h.entities || {}, dv = (E[id] || {}).device_id;
    if (!dv) return '';
    /* index construit une fois par registre (avant : parcours de toutes les entités à chaque appel) */
    const D = window.__majDock;
    if (!D._ix || D._ix.E !== E) { const m = {}; Object.keys(E).forEach(k => { const r = E[k]; if (r.platform === 'dockhand' && r.device_id && r.translation_key) { const q = r.device_id + '|' + r.translation_key; if (!m[q]) m[q] = k; } }); D._ix = { E: E, m: m }; }
    return D._ix.m[dv + '|' + key] || '';
  },
  image: (h, id) => { const s = h.states[window.__majDock.sib(h, id, 'state')]; return String((s && s.attributes && s.attributes.image) || ''); },
  /* clé d'une image : sans étiquette ni empreinte, en minuscules (lscr.io/linuxserver/radarr:latest → lscr.io/linuxserver/radarr) */
  imgKey: img => String(img || '').replace(/@.*$/, '').replace(/:[^/:]*$/, '').toLowerCase(),
  /* images dont le dépôt GitHub ne se devine pas à partir du nom */
  FIX: {
    'adguard/adguardhome': 'AdguardTeam/AdGuardHome', 'adguardteam/adguardhome': 'AdguardTeam/AdGuardHome',
    'portainer/portainer-ce': 'portainer/portainer', 'docker.gitea.com/gitea': 'go-gitea/gitea', 'gitea/gitea': 'go-gitea/gitea',
    'henrygd/beszel-agent': 'henrygd/beszel', 'diyhue/core': 'diyhue/diyHue', 'fnsys/dockhand': 'Finsys/dockhand',
    'jc21/nginx-proxy-manager': 'NginxProxyManager/nginx-proxy-manager', 'vaultwarden/server': 'dani-garcia/vaultwarden',
    'grafana/grafana-oss': 'grafana/grafana'
  },
  /* source du changelog d'une image, par ordre : choix à la main (majlinks, clé dk:<image> : owner/nom ou adresse https), correction connue, déduction du nom.
     { repo, url (projet hors GitHub), src : 'man' | 'fix' | 'auto' | '', key, page : page publique de l'image } */
  repo: (h, id) => {
    const D = window.__majDock, img = D.image(h, id), k = D.imgKey(img) || ('id:' + id), man = String(((window.__majLinks && window.__majLinks.s) || {})['dk:' + k] || ''), pg = D.links(img).page;
    if (/^https:[/][/]/i.test(man)) return { repo: '', url: man, src: 'man', key: k, page: pg };
    if (man) return { repo: man, url: '', src: 'man', key: k, page: pg };
    if (D.FIX[k]) return { repo: D.FIX[k], url: '', src: 'fix', key: k, page: pg };
    const im = (D._img || {})[k];
    if (im && im.ok) return { repo: im.repo, url: '', src: 'img', how: im.how, key: k, page: pg };
    const r = D.links(img).repo;
    if (!r) { const m = /github[.]com[/]([\w.-]+[/][\w.-]+?)(?:[.]git)?(?:[/#?]|$)/i.exec(String(((h.states[id] || {}).attributes || {}).release_url || '')); if (m) return { repo: m[1], url: '', src: 'url', key: k, page: pg }; }
    return { repo: r, url: '', src: r ? 'auto' : '', key: k, page: pg };
  },
  _img: {},
  /* dépôt et derniers tags d'une image, lus par Home Assistant (étiquette OCI, description Docker Hub) ; le dépôt trouvé est vérifié sur GitHub */
  imgLoad: (hh, id, done) => {
    const D = window.__majDock, r0 = D.repo(hh, id), k = r0.key, img = D.image(hh, id);
    if (!img || D._img[k] || r0.src === 'man' || r0.src === 'fix') return;
    D._img[k] = { loading: true };
    hh.callWS({ type: 'maj_watch/image_info', image: img }).then(async res => {
      const o = { res: res, ok: false, repo: '', how: res.how };
      if (res.repo) { const c = await D.aiCheck(res.repo).catch(() => ({ ok: false })); if (c.ok) { o.ok = true; o.repo = res.repo; } }
      D._img[k] = o; done(o);
    }).catch(() => { D._img[k] = { err: true }; done(null); });
  },
  /* suggestion d'une entité AI Task : dépôt GitHub (vérifié ensuite sur GitHub) ou page de changelog */
  aiAsk: (hh, ai, image, kind) => {
    const prompt = (kind === 'app' ? 'Home Assistant add-on: ' + image + '\nWhich public GitHub repository holds the source code and the release notes (changelog) of the upstream project packaged by this add-on?' : 'Docker image: ' + image + '\nWhich public GitHub repository holds the source code and the release notes (changelog) of this image?') + ' Answer with ONLY a JSON object, no Markdown, no comment: {"repo":"owner/name" or null,"url":"https://... page of the changelog if the project is not on GitHub, else null"}. If you are not sure, answer null. Never invent a repository.';
    return hh.callWS({ type: 'call_service', domain: 'ai_task', service: 'generate_data', service_data: { entity_id: ai, task_name: 'Dépôt du changelog', instructions: prompt }, return_response: true })
      .then(r => {
        const d = r && r.response && r.response.data, m = typeof d === 'string' ? /[{][\s\S]*[}]/.exec(d) : null;
        if (!m) throw new Error('réponse illisible');
        const j = JSON.parse(m[0]), repo = typeof j.repo === 'string' ? j.repo.trim() : '', url = typeof j.url === 'string' ? j.url.trim() : '';
        return { repo: /^[\w.-]+[/][\w.-]+$/.test(repo) ? repo : '', url: /^https:[/][/][^\s]+$/.test(url) ? url : '' };
      });
  },
  /* un dépôt proposé existe-t-il vraiment et publie-t-il des releases ? */
  aiCheck: async repo => {
    const r = await window.__majGH.fetch('https://api.github.com/repos/' + repo + '/releases?per_page=5');
    if (!r.ok) return { ok: false, why: r.status === 404 ? 'n’existe pas sur GitHub' : 'GitHub ' + r.status };
    const l = (await r.json()) || [];
    return l.length ? { ok: true, last: String(l[0].tag_name || ''), n: l.length } : { ok: false, why: 'n’a aucune release publiée' };
  },
  /* { repo : dépôt GitHub probable, page : page publique de l'image } */
  links: img => {
    const p = String(img || '').replace(/@.*$/, '').replace(/:[^/:]*$/, '').split('/').filter(x => x), out = { repo: '', page: '' };
    if (!p.length) return out;
    const reg = p.length > 1 && /[.:]/.test(p[0]) ? p.shift() : 'docker.io', ls = p[0] === 'linuxserver' && p.length === 2;
    if (reg === 'ghcr.io' && p.length > 1) { out.repo = p[0] + '/' + (ls ? 'docker-' : '') + p[1]; out.page = 'https://ghcr.io/' + p.join('/'); }
    else if (reg === 'lscr.io' && ls) { out.repo = 'linuxserver/docker-' + p[1]; out.page = 'https://hub.docker.com/r/linuxserver/' + p[1]; }
    else if (reg === 'docker.io') { if (p.length === 2) { out.repo = p[0] + '/' + (ls ? 'docker-' : '') + p[1]; out.page = 'https://hub.docker.com/r/' + p.join('/'); } else if (p.length === 1) out.page = 'https://hub.docker.com/_/' + p[0]; }
    return out;
  },
  /* planifications de mise à jour : un conteneur (container_update) ou tout le serveur (env_update_check) */
  plans: h => {
    const E = h.entities || {}, box = {}, nx = {}, out = [];
    Object.keys(E).forEach(id => {
      const x = E[id];
      if (x.platform !== 'dockhand' || !x.device_id) return;
      if (x.translation_key === 'next_run') nx[x.device_id] = id;
      else if (x.translation_key === 'last_status') out.push({ id: id, dv: x.device_id });
      else if (id.indexOf('update.') === 0) { const i = window.__majDock.info(h, id); box[i.srv + '|' + i.name] = id; }
    });
    return out.map(o => {
      const d = (h.devices || {})[o.dv] || {}, a = (h.states[o.id] || {}).attributes || {}, full = String(d.name || '');
      const m = ((d.identifiers || [])[0] || []).map(z => /_schedule_\d+_(\w+)$/.exec(String(z))).filter(z => z)[0];
      const srv = String(a.environment || full.split(/\s+[–—-]\s+/)[0] || ''), name = (/:\s*(.+)$/.exec(full) || [])[1] || full;
      return { id: o.id, next: nx[o.dv] || '', type: m ? m[1] : String(a.schedule_type || ''), srv: srv, name: name, box: box[srv + '|' + name] || '', url: d.configuration_url || '', runs: [] };
    }).filter(o => o.type === 'container_update' || o.type === 'env_update_check');
  },
  /* passages terminés d'une planification, du plus ancien au plus récent */
  runs: rows => {
    const by = {};
    let a = {};
    (rows || []).slice().sort((x, y) => (x.lu || 0) - (y.lu || 0)).forEach(s => {
      if (s.a) a = s.a;
      const t = Date.parse(a.triggered_at);
      if (!isNaN(t) && /^(success|failed|error|skipped|warning)$/.test(s.s)) by[t] = { t: t, s: s.s, ko: s.s === 'failed' || s.s === 'error', ms: Number(a.duration_ms) || 0, err: String(a.error_message || ''), cron: a.triggered_by !== 'manual' };
    });
    return Object.keys(by).map(k => by[k]).sort((x, y) => x.t - y.t);
  },
  /* ce que Docker a fait autour d'une mise à jour, d'après l'entité « Événement Docker » */
  around: (rows, t) => {
    const seen = {}, all = [];
    (rows || []).forEach(s => { const at = Date.parse(s.s), ty = (s.a || {}).event_type; if (isNaN(at) || !ty || seen[s.s + ty]) return; seen[s.s + ty] = 1; all.push({ t: at, k: ty }); });
    const w = all.filter(x => x.t > t - 1200000 && x.t < t + 1800000).sort((a, b) => a.t - b.t), is = (x, l) => l.indexOf(x.k) >= 0;
    const sts = w.filter(x => is(x, ['start', 'restart'])), st = sts.sort((a, b) => Math.abs(a.t - t) - Math.abs(b.t - t))[0];
    const stops = st ? w.filter(x => is(x, ['stop', 'die', 'kill']) && x.t <= st.t && st.t - x.t < 600000) : [];
    const hl = st ? w.filter(x => is(x, ['health_status_healthy', 'health_status_unhealthy']) && x.t >= st.t) : [], ok = hl.filter(x => x.k === 'health_status_healthy')[0];
    /* dernier arrêt connu après la mise à jour */
    const end = all.filter(x => is(x, ['stop', 'die', 'oom']) && x.t > (st ? st.t : t)).sort((a, b) => b.t - a.t)[0];
    return { known: all.length > 0, moved: !!st || w.some(x => x.k === 'update'), down: stops.length ? st.t - stops[0].t : null, health: ok ? 'ok' : (hl.length ? 'ko' : ''), after: ok ? ok.t - st.t : null, at: st ? st.t : null, end: end ? { t: end.t, asked: all.some(x => x.k === 'stop' && Math.abs(x.t - end.t) < 60000), oom: all.some(x => x.k === 'oom' && Math.abs(x.t - end.t) < 60000) } : null };
  }
};

class MajHistoCard extends HTMLElement {
  setConfig(c) {
    this._c = Object.assign({ days: 7 }, this._bg ? window.__majCfgGet('maj-histo-card') : (c || {}));
    if (!this._bg) window.__majCfgSet('maj-histo-card', this._c);
    this._c.days = Math.max(1, Math.min(90, Number(this._c.days) || 7));
    if (!this._bg) (window.__majLive = window.__majLive || {})['maj-histo-card'] = this;
    this._open = this._open || {}; this._tab = this._tab || {}; this._notes = this._notes || {}; this._ev = this._ev || null;
    if (!this._root) { this._root = document.createElement('div'); this.appendChild(this._root); this._root.addEventListener('click', ev => this._click(ev)); this._root.addEventListener('input', ev => this._typed(ev)); }
    this._render();
  }
  getCardSize() { return 6; }
  getGridOptions() { return { columns: 'full', min_columns: 6 }; }
  set hass(h) {
    this._hass = h;
    if (!this._loading && Date.now() - (this._last || 0) > 300000) this._fetch();
  }
  async _fetch() {
    this._loading = true;
    const h = this._hass;
    try {
      const ids = Object.keys(h.states).filter(id => id.indexOf('update.') === 0);
      const now = Date.now(), st = new Date(now - this._c.days * 86400000);
      try { const r = await h.callWS({ type: 'brands/access_token' }); const v = r && typeof r === 'object' ? r.token : r; this._tok = typeof v === 'string' ? v : null; } catch (e) { this._tok = null; }
      let issues = [];
      try { const r = await h.callWS({ type: 'repairs/list_issues' }); issues = (r && r.issues) || []; } catch (e) { issues = []; }
      const res = await h.callWS({ type: 'history/history_during_period', start_time: st.toISOString(), end_time: new Date(now).toISOString(), entity_ids: ids.concat(['sensor.uptime', 'sensor.scheduled_installs_update_manager']), include_start_time_state: true, significant_changes_only: false, minimal_response: false, no_attributes: false });
      const boots = [];
      ((res || {})['sensor.uptime'] || []).forEach(s => { const t = Date.parse(s.s); if (!isNaN(t) && boots.indexOf(t) < 0) boots.push(t); });
      const HOUR = 3600000;
      let ev = [];
      const sched = [];
      ((res || {})['sensor.scheduled_installs_update_manager'] || []).forEach(s => { const en = s.a && s.a.entities; if (Array.isArray(en)) en.forEach(it => { const at = Date.parse(it.execute_at); if (it && it.entity_id && !isNaN(at)) sched.push({ id: it.entity_id, to: String(it.to_version == null ? '' : it.to_version).replace(/^[vV]/, ''), at: at }); }); });
      /* qui l'a installée toute seule : planifiée par Update Manager, sinon élément qui se met à jour seul (Supervisor, application…) */
      const selfUp = id => ((h.states[id] || {}).attributes || {}).auto_update === true;
      const autoOf = (id, to, t) => { const tv = String(to == null ? '' : to).replace(/^[vV]/, ''); return sched.some(z => z.id === id && z.to === tv && z.at <= t + 120000 && t - z.at <= 7200000); };
      Object.keys(res || {}).forEach(id => {
        if (id.indexOf('update.') !== 0) return;
        const dock = window.__majDock.is(h, id);
        let prev = null, a = {}, ip = false, ipv = null, wait = null;
        const seen = [], unav = [], mine = [];
        (res[id] || []).slice().sort((x, y) => (x.lu || 0) - (y.lu || 0)).forEach(s => {
          const t = (s.lu || 0) * 1000;
          if (s.a) a = Object.assign({}, a, s.a);
          if (s.s === 'unavailable') unav.push(t);
          const v = a.installed_version;
          if (v === undefined || v === null || v === '' || v === 'unknown' || v === 'unavailable') return;
          if (a.in_progress === true) { if (!ip) { ip = true; ipv = v; } }
          else if (ip && s.s !== 'unavailable') {
            ip = false;
            if (v === ipv && s.s === 'on') mine.push({ fail: true, from: v, to: v, t: t, latest: a.latest_version, url: a.release_url || '' });
          }
          if (prev !== null && v !== prev) {
            mine.push({ fail: false, from: prev, to: v, t: t, latest: a.latest_version, url: a.release_url || '', back: seen.indexOf(v) >= 0 || this._cmp(prev, v) > 0 });
          }
          /* conteneur : une image « latest » peut être remplacée sans changer de numéro (disponible, puis plus rien) */
          if (dock) {
            if (s.s === 'on') wait = { sha: /^sha256:/.test(String(a.latest_version)) ? String(a.latest_version) : (wait && wait.sha) || '' };
            else if (s.s === 'off') {
              const last = mine[mine.length - 1];
              if (wait && prev === v && !a.skipped_version) mine.push({ fail: false, img: true, sha: wait.sha, from: v, to: v, t: t, latest: v, url: a.release_url || '', back: false });
              else if (wait && last && last.t === t) last.sha = wait.sha;
              wait = null;
            }
          }
          if (seen.indexOf(v) < 0) seen.push(v);
          prev = v;
        });
        const cur = h.states[id] || { attributes: {} };
        const fn = String(a.friendly_name || cur.attributes.friendly_name || id).replace(/ (Mise à jour|Update)$/i, '');
        const di = dock ? window.__majDock.info(h, id) : null;
        const name = di ? di.name : a.title || fn;
        mine.sort((x, y) => x.t - y.t);
        const okN = mine.filter(x => !x.fail).length;
        let k = 0, lastT = null;
        const rg = (h.entities || {})[id], dvc = rg && rg.device_id ? (h.devices || {})[rg.device_id] : null;
        const epa = String((cur.attributes || {}).entity_picture || '');
        const app = !dock && (epa.indexOf('/api/hassio/addons/') === 0 || (!!rg && rg.platform === 'hassio' && !!dvc && /^(add-?on|app)$/i.test(String(dvc.model || ''))));
        mine.forEach(x => {
          const e0 = { dock: dock, app: app, auto: !x.fail && !dock && (autoOf(id, x.to, x.t) || selfUp(id)), who: x.fail || dock ? '' : autoOf(id, x.to, x.t) ? 'Update Manager' : selfUp(id) ? 'self' : '', id: id, name: name, from: x.from, to: x.to, t: x.t, url: x.url, fail: x.fail, back: !!x.back, n: okN, k: id + '|' + (x.fail ? 'fail' : x.to) + '|' + Math.round(x.t / 1000), after: null, unav: null, boot: null, alerts: [], latest: x.latest, img: !!x.img, sha: x.sha || '', srv: di ? di.srv : '', ha: di ? di.ha : '', slug: di ? di.slug : (app || /^update[.]home_assistant_(core|supervisor)_update$/.test(id) ? window.__majDock.slug(h, id) : '') };
          if (!x.fail) { k++; e0.nth = k; if (lastT !== null) e0.after = x.t - lastT; lastT = x.t; }
          const u = unav.filter(t => t > x.t && t <= x.t + HOUR)[0];
          if (u !== undefined && !dock) e0.unav = Math.round((u - x.t) / 60000);
          const bt = boots.filter(t => t > x.t && t <= x.t + HOUR)[0];
          if (bt !== undefined) e0.boot = Math.round((bt - x.t) / 60000);
          const tok = String(name).toLowerCase().split(/[^a-z0-9]+/).filter(z => z.length >= 4);
          issues.forEach(i => {
            const c = Date.parse(i.created);
            if (isNaN(c) || c <= x.t || c > x.t + HOUR) return;
            const iid = String(i.issue_id || '');
            if (iid.indexOf('restart_required') >= 0 || iid.indexOf('removed_') === 0) return;
            const ti = String(i.title || i.translation_key || '').toLowerCase();
            if (i.domain === id.split('.')[1] || tok.some(z => ti.indexOf(z) >= 0)) e0.alerts.push(String(i.title || i.translation_key || i.domain));
          });
          ev.push(e0);
        });
      });
      ev = await this._dockSched(h, this._bpMerge(h, await this._dockMerge(h, ev, now)), st.getTime(), now);
      ev.sort((x, y) => y.t - x.t);
      this._ev = ev; this._err = null;
    } catch (e) { this._err = window.__majErr(e); if (!this._ev) this._ev = []; }
    this._loading = false; this._last = Date.now();
    this._render();
    this._storeLoad().then(() => { (this._ev || []).forEach(x => { const s = (this._nst || {})[x.k]; if (s && s.x && !this._fxs()[x.k]) this._analyse(x, s.x); }); this._render(); this._prefetch(); });
  }
  /* blueprint vu deux fois (intégration Blueprints Updater et Spook, deux entités update du même nom) : une seule ligne */
  _bpMerge(h, ev) {
    const pf = id => ((h.entities || {})[id] || {}).platform || '', nm = x => String(x.name || '').trim().toLowerCase();
    const isB = x => !x.dock && !x.fail && !x.sch && (pf(x.id) === 'blueprints_updater' || pf(x.id) === 'spook');
    const drop = {}, H = 6 * 3600000;
    ev.filter(x => isB(x) && pf(x.id) === 'blueprints_updater').forEach(x => {
      const c = ev.filter(y => isB(y) && pf(y.id) === 'spook' && !drop[y.k] && nm(y) === nm(x) && Math.abs(y.t - x.t) <= H).sort((a, b) => Math.abs(a.t - x.t) - Math.abs(b.t - x.t))[0];
      if (!c) return;
      drop[c.k] = 1; x.also = 'Spook';
    });
    return ev.filter(x => !drop[x.k]);
  }
  /* complète les lignes Dockhand (coupure, santé), écarte les faux changements, et rattache à une application de HA
     la mise à jour que Dockhand a seulement constatée sur son conteneur */
  async _dockMerge(h, ev, now) {
    const D = window.__majDock, dk = ev.filter(x => x.dock);
    if (!dk.length) return ev;
    const evId = {}; dk.forEach(x => { evId[x.id] = D.sib(h, x.id, 'docker_event'); });
    const ids = Object.keys(evId).map(k => evId[k]).filter((z, i, l) => z && l.indexOf(z) === i);
    let res = {};
    if (ids.length) {
      try { res = (await h.callWS({ type: 'history/history_during_period', start_time: new Date(Math.min.apply(null, dk.map(x => x.t)) - 1800000).toISOString(), end_time: new Date(now).toISOString(), entity_ids: ids, include_start_time_state: true, significant_changes_only: false, minimal_response: false, no_attributes: false })) || {}; } catch (e) { res = {}; }
    }
    const isImg = v => /[/]|^sha256:/.test(String(v)), drop = {}, H = 3600000;
    dk.forEach(x => {
      x.dx = D.around(res[evId[x.id]], x.t);
      /* image seulement revérifiée, ou numéro affiché autrement après une mise à jour de Dockhand : le conteneur n'a pas bougé */
      if (!x.dx.moved && x.dx.known && x.img) drop[x.k] = 1;
      if (!x.dx.moved && !x.fail && !x.img && isImg(x.from) !== isImg(x.to)) drop[x.k] = 1;
    });
    const nv = v => String(v).replace(/^[vV]/, '');
    dk.filter(x => x.slug && !drop[x.k] && !x.fail).forEach(x => {
      const c = ev.filter(y => !y.dock && !y.fail && y.slug === x.slug).map(y => [nv(y.to) === nv(x.to) ? 0 : 1, Math.abs(y.t - x.t), y]).filter(z => z[1] <= (z[0] ? 2 : 48) * H).sort((a, b) => a[0] - b[0] || a[1] - b[1])[0];
      if (!c) return;
      drop[x.k] = 1;
      if (!c[2].seen || Math.abs(c[2].seen.t - c[2].t) > c[1]) c[2].seen = { id: x.id, name: x.name, srv: x.srv, to: x.to, t: x.t, dx: x.dx };
    });
    const out = ev.filter(x => !drop[x.k]), by = {};
    /* rangs « n sur N » recalculés après le tri des conteneurs */
    out.filter(x => x.dock && !x.fail).sort((a, b) => a.t - b.t).forEach(x => { const l = (by[x.id] = by[x.id] || []); x.after = l.length ? x.t - l[l.length - 1].t : null; l.push(x); x.nth = l.length; });
    Object.keys(by).forEach(k => by[k].forEach(x => { x.n = by[k].length; }));
    return out;
  }
  /* planifications Dockhand : ajoute les passages ratés et dit si une mise à jour vient d'un passage */
  async _dockSched(h, ev, from, now) {
    const D = window.__majDock, P = D.plans(h), M = 60000;
    const dm = this._c.dock_minutes, W = (dm === undefined || dm === null || dm === '' || isNaN(Number(dm)) ? 10 : Math.max(0, Math.min(240, Number(dm)))) * M;
    this._plan = P;
    if (!P.length) return ev;
    let res = {};
    try { res = (await h.callWS({ type: 'history/history_during_period', start_time: new Date(from).toISOString(), end_time: new Date(now).toISOString(), entity_ids: P.map(p => p.id), include_start_time_state: true, significant_changes_only: false, minimal_response: false, no_attributes: false })) || {}; } catch (e) { res = {}; }
    const out = ev.slice();
    P.forEach(p => {
      const live = h.states[p.id];
      p.runs = D.runs((res[p.id] || []).concat(live ? [{ s: live.state, a: live.attributes, lu: now / 1000 }] : []));
      /* échecs identiques qui se suivent : une seule ligne, à l'heure du dernier */
      const sets = [];
      let cur = null;
      p.runs.filter(z => z.t >= from).forEach(z => { if (!z.ko) { cur = null; return; } if (cur && cur[0].err === z.err) cur.push(z); else sets.push(cur = [z]); });
      sets.forEach(l => {
        const z = l[l.length - 1], gone = p.type === 'container_update' && !p.box && /not found/i.test(z.err);
        out.push({ dock: true, sch: p, fail: true, gone: gone, tries: l.length, first: l[0].t, err: /^container not found$/i.test(z.err) ? 'conteneur introuvable' : z.err || 'erreur non précisée', ms: z.ms, last: z === p.runs[p.runs.length - 1], app: false, auto: false, id: p.box || p.id, name: p.type === 'env_update_check' ? 'Vérification du serveur ' + p.srv : p.name, from: '', to: '', t: z.t, url: '', back: false, n: 0, k: p.id + '|ko|' + Math.round(z.t / 1000), after: null, unav: null, boot: null, alerts: [], latest: '', srv: p.srv, ha: '', slug: '' });
      });
    });
    out.filter(x => x.dock && !x.fail && !x.ha).forEach(x => {
      const at = (x.dx && x.dx.at) || x.t, mine = P.filter(p => p.srv === x.srv && (p.type === 'env_update_check' || p.box === x.id));
      let run = null;
      mine.forEach(p => p.runs.forEach(z => { if (!z.ko && !(z.s === 'skipped' && p.box) && at >= z.t - M && at <= z.t + z.ms + W && (!run || p.box)) run = z; }));
      x.run = run;
      /* heure fixe des mises à jour automatiques (outil qui installe, Dockhand ne faisant que détecter) */
      const hm = /^(\d{1,2}):(\d{2})/.exec(String(this._c.dock_time || ''));
      x.viaTime = '';
      if (hm) [0, 1].forEach(back => { const d = new Date(at); d.setDate(d.getDate() - back); d.setHours(Number(hm[1]), Number(hm[2]), 0, 0); if (at >= d.getTime() - M && at <= d.getTime() + W) x.viaTime = hm[1].padStart(2, '0') + ':' + hm[2]; });
      x.by = x.viaTime ? 'aut' : run ? (run.cron ? 'aut' : 'man') : (P.some(p => p.srv === x.srv && p.runs.some(z => z.t <= at)) ? 'man' : '');
      x.auto = x.by === 'aut';
    });
    return out;
  }
  _isMan(x) { return !x.fail && !x.auto && (!x.dock || x.by === 'man'); }
  /* dernière mise à jour d'un conteneur aujourd'hui arrêté */
  _stopped(x) {
    if (!x.dock || x.fail || x.nth !== x.n || !this._hass) return null;
    const s = this._hass.states[window.__majDock.sib(this._hass, x.id, 'state')];
    if (!s || !/^(exited|dead)$/.test(s.state)) return null;
    const c = (s.attributes || {}).exit_code, end = (x.dx || {}).end, code = c === null || c === undefined ? null : Number(c);
    return { code: code, t: end ? end.t : null, asked: !!(end && end.asked), oom: !!(end && end.oom), bad: s.state === 'dead' || !!(end && end.oom) || (!(end && end.asked) && code !== null && code !== 0 && code !== 143) };
  }
  /* « ne repart pas correctement » : jugé une fois le délai écoulé (option after_minutes), sur la dernière installation seulement.
     Conteneur Dockhand : état (redémarre en boucle, créé sans démarrer, en pause) ou santé (unhealthy). Application de HA : capteur « en cours d'exécution » éteint. */
  _after(x) {
    const h = this._hass, D = window.__majDock, mn = this._c.after_minutes === undefined ? 15 : Number(this._c.after_minutes);
    if (!h || x.fail || x.sch || !(mn > 0) || Date.now() - x.t < mn * 60000) return null;
    /* dernière installation de chaque élément, calculée une fois par liste (pas de parcours par ligne) */
    if (!this._lt || this._lt.e !== this._ev) { const m = {}; (this._ev || []).forEach(y => { if (!y.fail && !y.sch && !(m[y.id] >= y.t)) m[y.id] = y.t; }); this._lt = { e: this._ev, m: m }; }
    if (this._lt.m[x.id] > x.t) return null;
    const RED = 'hsl(6, 85%, 56%)', dm = m => m < 60 ? m + ' min' : Math.round(m / 60) + ' h', late = dm(Math.round((Date.now() - x.t) / 60000));
    const o = x.dock ? x : x.seen, why = [];
    if (o && o.id && D.sib(h, o.id, 'state')) {
      const st = h.states[D.sib(h, o.id, 'state')], he = h.states[D.sib(h, o.id, 'health')];
      if (st && /^(restarting|created|paused)$/.test(st.state)) why.push({ restarting: 'il redémarre en boucle', created: 'il est créé mais jamais démarré', paused: 'il est en pause' }[st.state]);
      if (he && he.state === 'unhealthy') why.push('son contrôle de santé échoue (unhealthy)');
    }
    if (x.app && !why.length) {
      const E = h.entities || {}, dv = (E[x.id] || {}).device_id;
      if (dv) {
        const ids = Object.keys(E).filter(k => E[k].device_id === dv && E[k].platform === 'hassio' && h.states[k]);
        const run = ids.filter(k => k.indexOf('binary_sensor.') === 0 && (E[k].translation_key === 'state' || /running|en_cours_d_execution/.test(k)))[0];
        const mem = ids.filter(k => /memory|memoire/.test(k))[0];
        if (run ? h.states[run].state === 'off' : mem && h.states[mem].state === 'unavailable') why.push('l’application est arrêtée');
      }
    }
    if (!why.length) return null;
    return ['Ne repart pas correctement', RED, true, 'Plus de ' + late + ' après l’installation, ' + why.join(' et ') + '. Si l’arrêt est voulu, tu peux ignorer ce point.'];
  }
  _cmp(f, t) {
    const p = x => { const q = String(x == null ? '' : x).trim(); if (!/^[vV]?[0-9]+([.][0-9]+)*([-+][^ ]*)?$/.test(q)) return null; return q.replace(/^[vV]/, '').split(/[-+]/)[0].split('.').map(Number); };
    const a = p(f), b = p(t);
    if (!a || !b) return 0;
    for (let i = 0; i < Math.max(a.length, b.length); i++) { const x = a[i] || 0, y = b[i] || 0; if (x !== y) return x > y ? 1 : -1; }
    return 0;
  }
  _flags(x) {
    const RED = 'hsl(6, 85%, 56%)', AMB = 'hsl(38, 95%, 50%)', GRY = 'hsl(220, 10%, 55%)';
    if (x.sch) return (x.tries > 1 ? [[x.tries + ' essais de suite', x.gone ? AMB : RED, !x.gone, 'La même erreur s’est répétée à chaque passage.']] : []).concat(x.gone ? [['Planification à supprimer', AMB, false, 'Ce conteneur n’existe plus sur le serveur. Si c’est voulu, supprime sa planification dans Dockhand et les échecs s’arrêteront.']] : x.tries > 1 ? [] : [['Mise à jour ratée', RED, true, 'Dockhand a essayé de mettre à jour ce conteneur et n’y est pas arrivé.']]);
    const r0 = this._flags0(x), af = this._after(x);
    if (!x.dock) return af ? r0.concat([af]) : r0;
    const z = this._stopped(x), when = z && z.t ? new Date(z.t).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '';
    return (af ? [af] : []).concat(z ? [[z.bad ? 'Arrêté depuis, en erreur' : 'Arrêté depuis', z.bad ? RED : GRY, z.bad, 'Le conteneur ne tourne plus' + (when ? ' depuis le ' + when : '') + '. ' + (z.oom ? 'Il a manqué de mémoire.' : z.asked ? 'L’arrêt a été demandé.' : z.bad ? 'Il s’est arrêté tout seul' + (z.code === null ? '.' : ', code d’erreur ' + z.code + '.') : 'Arrêt normal.')]] : [])
      .concat(r0.filter(f => f[0].charAt(0) !== '×').map(f => [f[0], GRY, false, f[3]]));
  }
  /* demandes d'avis du changelog installé (relevées avant la coupe à 10 000 caractères) */
  _fbk(x) {
    if (x.fail || x.dock) return [];
    const s = (this._nst || {})[x.k], n = this._notes[x.k];
    const l = s ? s.f || window.__majFbk(s.x) : n ? window.__majFbk(n.text) : [], repo = l.length ? window.__majOwnRepo(x.url) : '';
    if (!l.length) return l;
    const a = ((this._hass.states[x.id] || {}).attributes) || {}, pf = (window.__majPreFlag || {})[x.id];
    return window.__majFbkKeep(l, x.to, [a.installed_version, a.latest_version], pf === undefined || a.latest_version !== x.to ? undefined : pf === x.to).map(y => Object.assign({ repo: repo }, y));
  }
  _flags0(x) {
    const RED = 'hsl(6, 85%, 56%)', AMB = 'hsl(38, 95%, 50%)', GRY = 'hsl(220, 10%, 55%)', BLU = 'hsl(205, 85%, 55%)';
    const out = [];
    const dm = m => m < 60 ? m + ' min' : (m < 1440 ? Math.round(m / 60) + ' h' : Math.round(m / 1440) + ' j');
    if (x.fail) out.push(x.boot !== null ? ['Installation interrompue', GRY, false, 'Une installation a démarré sans changer la version, mais Home Assistant a redémarré dans l’heure : probablement le redémarrage demandé après la mise à jour.'] : ['Échec probable', RED, true, 'Une installation a démarré mais la version installée n’a pas changé.']);
    if (!x.fail && x.n >= 2) out.push(['×' + x.n + ' (' + x.nth + '/' + x.n + ')', GRY, false, 'Cette entité a changé de version ' + x.n + ' fois sur la période (celle-ci est la ' + x.nth + 'e). C’est courant pour un projet communautaire actif ; ce n’est pas un signe de problème en soi.']);
    if (x.back) out.push(['Retour en arrière', RED, true, 'La version installée est plus ancienne que la précédente, ou identique à une version déjà installée plus tôt sur la période.']);
    if (x.after !== null) { const m = Math.round(x.after / 60000); out.push([dm(m) + ' après la précédente', GRY, false, 'Délai depuis l’installation précédente de la même entité.']); }
    if (x.unav !== null) out.push(x.boot !== null ? ['Indisponible (redémarrage)', GRY, false, 'L’entité était indisponible pendant le redémarrage de Home Assistant qui a suivi l’installation : normal.'] : ['Indisponible après ' + dm(x.unav), RED, true, 'L’entité est passée en indisponible dans l’heure suivant l’installation, sans redémarrage de Home Assistant.']);
    if (x.boot !== null) out.push(['HA redémarré (+' + dm(x.boot) + ')', BLU, false, 'Home Assistant a redémarré dans l’heure suivant l’installation.']);
    x.alerts.forEach(t => out.push(['Alerte : ' + t, RED, true, 'Une alerte a été créée dans l’heure suivant l’installation.']));
    if (!x.fail && x.latest && x.latest !== x.to) out.push(['Plus récent : ' + x.latest, GRY, false, 'Une version plus récente que celle installée était déjà disponible à ce moment.']);
    const fx = this._fxOf(x), nv = v => String(v).replace(/^[vV]/, '');
    if (fx) {
      const sec = fx.c.indexOf('sec') >= 0;
      if (fx.hit.length) out.push([sec ? 'Faille de ' + fx.hit[0] + ' corrigée' : 'Corrige ' + fx.hit[0] + ' (installée)', sec ? RED : AMB, true, 'Le changelog de cette version annonce un correctif ' + (sec ? 'de sécurité' : 'urgent') + ' qui concerne la version ' + fx.hit[0] + ', que vous aviez installée : la mise à jour précédente posait probablement problème.']);
      else if (fx.refs.length || fx.c.some(k => k !== 'reg')) out.push([fx.refs.length ? (sec ? 'Faille évitée' : 'Bug évité') : 'Correctif (cible inconnue)', fx.refs.length ? BLU : GRY, false, fx.refs.length ? 'Cette version corrige un problème touchant ' + fx.refs.slice(0, 3).join(', ') + ' : une version que tu n’as jamais installée, donc le problème ne s’est jamais posé ici.' : 'Correctif urgent ou de sécurité signalé dans le changelog, sans version visée précisée.']);
    }
    if (this._fbk(x).length) out.push(['Avis demandé', BLU, false, window.__majFbkTip]);
    if (!x.fail && !x.dock) {
      const fixer = (this._ev || []).filter(y => y.id === x.id && !y.fail && y.t > x.t).filter(y => { const g = this._fxOf(y); return g && g.hit.indexOf(nv(x.to)) >= 0; })[0];
      if (fixer) out.push(['Corrigée par ' + fixer.to, AMB, true, 'Une version installée ensuite (' + fixer.to + ') déclare corriger celle-ci.']);
    }
    return out;
  }
  async _purge() {
    if (!window.confirm('Purger la mémoire des changelogs ? Ils seront relus depuis GitHub.')) return;
    if (this._ssT) clearTimeout(this._ssT);
    this._nst = {}; this._fxm = {}; this._notes = {}; this._rl = 0;
    try { await window.__majKV.ws(this._hass, { type: 'frontend/set_user_data', key: 'majh_store', value: { v: 1, notes: {}, fx: {} } }); } catch (e) { }
    try { localStorage.removeItem('majh_store'); localStorage.removeItem('majh_fx1'); } catch (e) { }
    this._render();
    this._prefetch();
  }
  _fxs() { return this._fxm || (this._fxm = {}); }
  _storeLoad() {
    if (this._sl) return this._sl;
    this._sl = (async () => {
      let v = null;
      try { const r = await window.__majKV.ws(this._hass, { type: 'frontend/get_user_data', key: 'majh_store' }); v = r && r.value; } catch (e) { }
      if (!v) { try { v = JSON.parse(localStorage.getItem('majh_store') || 'null'); } catch (e) { } }
      this._fxm = (v && v.fx) || {};
      this._nst = (v && v.notes) || {};
    })();
    return this._sl;
  }
  _storeSave() {
    if (this._ssT) clearTimeout(this._ssT);
    this._ssT = setTimeout(async () => {
      const lim = Date.now() - ((this._c && this._c.days) || 7) * 86400000, fx = this._fxs(), ns = this._nst || {};
      Object.keys(ns).forEach(k => { if (!ns[k] || (ns[k].t || 0) < lim) delete ns[k]; });
      Object.keys(fx).forEach(k => { if (!fx[k] || (fx[k].t || 0) < lim) delete fx[k]; });
      const v = { v: 1, notes: ns, fx: fx };
      try { await window.__majKV.ws(this._hass, { type: 'frontend/set_user_data', key: 'majh_store', value: v }); } catch (e) { try { localStorage.setItem('majh_store', JSON.stringify(v)); } catch (e2) { } }
    }, 2500);
  }
  _rxs() {
    if (!this._RX) this._analyse({ to: '', k: '', t: 0 }, '');
    return this._RX;
  }
  _hl(t) {
    const e = this._esc.bind(this), R = this._rxs(), rg = [];
    [['sec', R.sec], ['hot', R.hot], ['reg', R.reg]].forEach(p => { const re = new RegExp(p[1].source, 'gi'); let m; while ((m = re.exec(t)) && m[0]) rg.push([m.index, m.index + m[0].length, p[0]]); });
    if (!rg.length) return e(t);
    rg.sort((a, b) => a[0] - b[0]);
    const COL = { sec: 'hsl(6, 85%, 56%)', hot: 'hsl(24, 92%, 52%)', reg: 'hsl(38, 95%, 50%)' };
    let o = '', pos = 0;
    rg.forEach(r => {
      if (r[0] < pos) return;
      const w = t.slice(r[0], r[1]);
      this._hw[w.toLowerCase()] = r[2];
      o += e(t.slice(pos, r[0])) + '<mark style="background:color-mix(in srgb, ' + COL[r[2]] + ' 32%, transparent);color:var(--primary-text-color);border-radius:4px;padding:0 3px;font-weight:700">' + e(w) + '</mark>';
      pos = r[1];
    });
    return o + e(t.slice(pos));
  }
  _hwHtml() {
    const LB = { sec: 'Sécurité', hot: 'Urgence', reg: 'Régression' }, COL = { sec: 'hsl(6, 85%, 56%)', hot: 'hsl(24, 92%, 52%)', reg: 'hsl(38, 95%, 50%)' };
    const ks = Object.keys(this._hw);
    if (!ks.length) return '';
    return '<div style="display:flex;flex-wrap:wrap;align-items:center;gap:4px;margin-bottom:4px"><span style="font-size:10px;font-weight:800;letter-spacing:.4px;text-transform:uppercase;color:var(--secondary-text-color)">Mots repérés</span>' + ks.map(k => '<span title="' + LB[this._hw[k]] + '" style="padding:0 6px;border-radius:8px;font-size:10px;font-weight:800;line-height:16px;color:var(--primary-text-color);background:color-mix(in srgb, ' + COL[this._hw[k]] + ' 32%, transparent)">' + this._esc(k) + '</span>').join('') + '</div>';
  }
  _analyse(ev, text) {
    const SEC = /(CVE-\d{4}-\d+|GHSA-[\w-]+|security (fix|update|release|patch|advisory)|vulnerabilit|exploit|\bRCE\b|\bXSS\b|\bCSRF\b|\bSSRF\b|privilege escalation|auth(entication)? bypass|path traversal|zero-?day)/i;
    const HOT = /(hot ?fix|emergency|urgent|critical (fix|bug|issue|regression)|out-of-band|show-?stopper|data (loss|corruption)|crash(es|ed)? (on|at|during) (start|boot|load))/i;
    const REG = /(regression|revert(s|ed)?\b|roll(ed)? ?back|\bbroke\b|broken (in|by|since|with)|introduced (in|by|with)|caused by|missed in|follow-?up (to|of|for)|yank(ed)?|withdrawn|(previous|last) (release|version|update))/i;
    this._RX = { sec: SEC, hot: HOT, reg: REG };
    const vr = /\b[vV]?(\d+[.]\d+(?:[.]\d+){0,2}(?:[-+][0-9A-Za-z.]+)?)\b/g;
    const cats = {}, refs = {}, to = String(ev.to).replace(/^[vV]/, '');
    String(text || '').split(String.fromCharCode(10)).forEach(l => {
      const c = [];
      if (SEC.test(l)) c.push('sec');
      if (HOT.test(l)) c.push('hot');
      if (REG.test(l)) c.push('reg');
      if (!c.length) return;
      c.forEach(k => { cats[k] = 1; });
      let m; vr.lastIndex = 0;
      while ((m = vr.exec(l))) { const r = m[1].replace(/[.]+$/, ''); if (r !== to) refs[r] = 1; }
    });
    if (!ev.k) return;
    const fx = this._fxs();
    fx[ev.k] = { c: Object.keys(cats), r: Object.keys(refs).slice(0, 12), t: ev.t };
    this._storeSave();
  }
  _fxOf(x) {
    if (x.fail || x.dock) return null;
    const f = this._fxs()[x.k];
    if (!f) return null;
    const nv = v => String(v).replace(/^[vV]/, ''), inst = {};
    (this._ev || []).forEach(y => { if (y.id === x.id && !y.fail && y.t < x.t) { inst[nv(y.from)] = 1; inst[nv(y.to)] = 1; } });
    inst[nv(x.from)] = 1;
    const refs = (f.r || []).filter(r => r !== nv(x.to));
    return { c: f.c || [], refs: refs, hit: refs.filter(r => inst[r]) };
  }
  _prefetch() {
    if (this._pf) return;
    this._pf = true;
    (async () => {
      try {
        const todo = (this._ev || []).filter(x => !x.fail && !x.dock && !this._notes[x.k] && !(this._nst || {})[x.k]);
        for (let i = 0; i < todo.length; i++) {
          if (this._rl && Date.now() - this._rl < 600000) break;
          await this._loadNotes(todo[i]);
          if (this._pfT) clearTimeout(this._pfT);
          this._pfT = setTimeout(() => this._render(), 700);
        }
      } catch (e) { }
      this._pf = false;
    })();
  }
  _esc(x) { return String(x == null ? '' : x).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'); }
  _clean(md) {
    const TR = [[/^#+ */, ''], [/Full Changelog/gi, 'Journal complet'], [/Bug ?fix(es)?/gi, 'Corrections'], [/New features?/gi, 'Nouveautés'], [/Features?/g, 'Nouveautés'], [/Improvements?/gi, 'Améliorations'], [/Enhancements?/gi, 'Améliorations'], [/What.s Changed/gi, 'Changements'], [/New Contributors?/gi, 'Nouveaux contributeurs']];
    const out = [];
    String(window.__majFr(md || '')).replace(/<!--[^]*?-->/g, '').split(String.fromCharCode(10)).forEach(l0 => {
      let l = l0.replace(/![[][^[]*](?:[(][^)]*[)])/g, '').replace(/[[]([^[]*)](?:[(][^)]*[)])/g, '$1').replace(/<[^>]+>/g, '').replace(/[*_`]{1,3}/g, '').replace(/https?:[/][/][^ ]*/g, '').trim();
      if (!l || /^[-=]{3,}$/.test(l)) return;
      const head = /^#+ /.test(l), bul = /^[-*+] +/.test(l0.trim());
      l = l.replace(/^[-*+] +/, '');
      TR.forEach(t => { l = l.replace(t[0], t[1]); });
      out.push({ h: head, b: bul, t: l });
    });
    return out;
  }
  _notesHtml(n) {
    const e = this._esc.bind(this);
    if (!n || n.loading) return '<div style="font-size:11px;color:var(--secondary-text-color)">Lecture du changelog…</div>';
    if (n.dk) return this._dkNotes(n);
    if (n.none) return '<div style="font-size:11px;color:var(--secondary-text-color)">Changelog indisponible pour cette version.</div>';
    const ls = this._clean(n.text), st0 = n.id && this._hass.states[n.id], isApp = !!st0 && this._c.show_upstream !== false && window.__majGrp(this._hass, st0) === 'app';
    const upTxt = window.__majUpText(n.up), ru = st0 && st0.attributes && st0.attributes.release_url;
    const noLog = isApp && ls.length <= 3 && !upTxt && !(n.up && n.up.loading)
      ? window.__majNoLog(ls.length ? 'les notes de l’app tiennent en ' + ls.length + ' ligne' + (ls.length > 1 ? 's' : '') + ' et aucun projet d’origine n’est détecté' : 'l’app ne fournit aucune note et aucun projet d’origine n’est détecté', [{ t: 'Page de la version', u: ru }], n.id, 'act', n.k) : '';
    if (!ls.length) return noLog + '<div style="font-size:11px;color:var(--secondary-text-color)">Aucune note de version fournie.</div>' + (isApp ? window.__majUpHtml(n.up) + window.__majUpM.html(n.id, 'act', n.k, n.up, true) : '');
    const e2 = this._esc.bind(this), trKey = this._trK(n), trT = window.__majTrText(trKey);
    const bar = n.k && this._c.show_translate !== false ? window.__majTrBar(trKey, (act, ex) => 'data-act="' + act + '" data-k="' + e2(n.k) + '" ' + (ex || '')) : '';
    if (trT) return bar + window.__majMd(trT);
    this._hw = {};
    const bodyH = window.__majMd(n.text, { txt: t => this._hl(t) });
    return noLog + bar + this._hwHtml() + bodyH + window.__majUpHtml(n.up) + (this._c.show_upstream !== false && n.id && this._hass.states[n.id] ? window.__majUpM.html(n.id, 'act', n.k, n.up, window.__majGrp(this._hass, this._hass.states[n.id]) === 'app') : '');
  }
  /* choix de la source d'un changelog d'image : enregistré côté serveur (majlinks, clé dk:<image>), donc sur tous les appareils */
  async _dkAct(a, k, aiId) {
    const n = this._notes[k], x = n && n.dk, el = this._root.querySelector('[data-notes="' + k + '"]');
    if (!x) return;
    this._dkAi = this._dkAi || {};
    const back = () => { if (el) el.innerHTML = this._notesHtml(n); };
    const key = window.__majDock.repo(this._hass, x.id).key;
    const done = msg => {
      this._dkEdit = null; this._dkVal = null; this._dkX = {}; delete this._dkAi[x.id];
      Object.keys(this._notes).forEach(q => { if (this._notes[q].dk) this._notes[q].up = null; });
      back(); this._dkResolve(x); window.__majToast(msg);
    };
    if (a === 'dkpick') { this._dkEdit = x.id; this._dkVal = null; back(); const i = el && el.querySelector('[data-dkin]'); if (i) i.focus(); return; }
    if (a === 'dkno') { this._dkEdit = null; this._dkVal = null; back(); return; }
    if (a === 'dkign') { delete this._dkAi[x.id]; back(); return; }
    if (a === 'dkai') {
      const nm = (window.__majAiList().filter(z => z.id === aiId)[0] || { name: aiId }).name, D = window.__majDock, img = D.image(this._hass, x.id) || D.info(this._hass, x.id).name;
      this._dkAi[x.id] = { loading: true, name: nm }; back();
      D.aiAsk(this._hass, aiId, img).then(async q => { if (q.repo) q.chk = await D.aiCheck(q.repo).catch(er => ({ ok: false, why: window.__majErr(er) })); this._dkAi[x.id] = { res: q, name: nm }; back(); })
        .catch(er => { this._dkAi[x.id] = { err: window.__majErr(er), name: nm }; back(); });
      return;
    }
    if (a === 'dkuse') {
      const q = (this._dkAi[x.id] || {}).res, v = q && (q.repo && q.chk && q.chk.ok ? q.repo : q.url);
      if (!v) return;
      await window.__majLinks.patch({ ['dk:' + key]: v }, []); done('Enregistré : ' + v); return;
    }
    if (a === 'dkrm') { await window.__majLinks.patch({}, ['dk:' + key]); done('Choix retiré : la source est de nouveau déduite.'); return; }
    const i = el && el.querySelector('[data-dkin]'), raw = i ? String(i.value).trim() : '';
    const gh = /^(?:https?:[/][/])?(?:www[.])?github[.]com[/]([\w.-]+[/][\w.-]+?)(?:[.]git)?(?:[/#?].*)?$/i.exec(raw) || /^([\w.-]+[/][\w.-]+)$/.exec(raw);
    const v = gh ? gh[1] : (/^https:[/][/][^\s]+$/i.test(raw) ? raw : '');
    if (!v) { window.__majToast('Écris owner/nom, ou une adresse qui commence par https://'); return; }
    await window.__majLinks.patch({ ['dk:' + key]: v }, []);
    done('Enregistré : ' + v);
  }
  /* changelog hors GitHub : lu par Home Assistant (flux Atom/RSS, Markdown ou page Web), le navigateur n'en a pas le droit */
  _dkWebLoad(ev, url) {
    const W = (this._dkW = this._dkW || {}), c = W[url];
    if (c && (c.loading || Date.now() - c.t < 300000)) return;
    W[url] = { loading: true, t: Date.now() };
    const show = () => { const n = this._notes[ev.k], el = this._root && this._root.querySelector('[data-notes="' + ev.k + '"]'); if (n && el) el.innerHTML = this._notesHtml(n); };
    this._hass.callWS({ type: 'maj_watch/web_changelog', url: url })
      .then(r => { W[url] = { res: r, t: Date.now() }; show(); })
      .catch(er => { W[url] = { err: window.__majErr(er), t: Date.now() }; show(); });
  }
  _dkWebHtml(x, src) {
    const e = this._esc.bind(this), sm = 'font-size:11px;color:var(--secondary-text-color)', c = (this._dkW || {})[src.url] || { loading: true };
    const host = e(src.url.replace(/^https:[/][/]/, '').split('/')[0]);
    const lnk = '<a href="' + e(src.url) + '" target="_blank" rel="noopener noreferrer" style="color:inherit;text-decoration:underline">' + host + '</a>';
    if (c.loading) return '<div style="' + sm + '">Lecture du changelog sur ' + host + '…</div>';
    if (c.err) return '<div style="' + sm + '">Lecture impossible sur ' + lnk + ' : ' + e(c.err) + '.</div>';
    const r = c.res || {}, from = x.from;
    let body = '';
    if (r.kind === 'feed') {
      const all = r.entries || [], rel = all.filter(z => window.__majVn(z.title) && from && window.__majVc(z.title, from) > 0), use = (rel.length ? rel : all).slice(0, rel.length ? 8 : 3);
      body = use.map(z => '<div style="margin-top:6px"><div style="font-size:11.5px;font-weight:800">' + e(z.title) + (z.updated ? ' <span style="font-weight:400;' + sm + '">· ' + e(String(z.updated).slice(0, 16).replace('T', ' ')) + '</span>' : '') + '</div>' + (z.body ? window.__majMd(z.body) : '') + '</div>').join('');
    } else {
      const sl = from ? window.__majSlice(r.text || '', from, x.to) : { text: r.text || '' };
      body = window.__majMd(sl.text || r.text || '');
    }
    return '<div style="' + sm + ';margin-bottom:4px">Source : ' + lnk + ' (page ou flux lu par Home Assistant)</div>' + (body || '<div style="' + sm + '">Rien de lisible sur cette page.</div>');
  }
  _dkRef(x) {
    const l = window.__majDock.repo(this._hass, x.id), r = (this._dkX || {})[x.id] || {}, repo = l.repo || r.repo, v = /^[vV]?\d+[.]\d+/.test(String(x.to)) ? String(x.to) : r.v;
    return !x.ha && repo && window.__majVn(v) ? { repo: repo, v: v, tag: '', url: 'https://github.com/' + repo + '/releases' } : null;
  }
  /* repli : dépôt = lien GitHub des notes de Dockhand ; version cible = dernière release quand Dockhand ne donne qu'une empreinte */
  async _dkResolve(ev) {
    this._dkX = this._dkX || {};
    { const sw = window.__majDock.repo(this._hass, ev.id); if (sw.url && !ev.ha) { this._dkWebLoad(ev, sw.url); return; } }
    if (!ev.ha) window.__majDock.imgLoad(this._hass, ev.id, o => {
      if (!o || !o.ok) { const n0 = this._notes[ev.k], e0 = this._root && this._root.querySelector('[data-notes="' + ev.k + '"]'); if (n0 && e0) e0.innerHTML = this._notesHtml(n0); return; }
      this._dkX = {}; Object.keys(this._notes).forEach(q => { if (this._notes[q].dk) this._notes[q].up = null; });
      this._dkResolve(ev);
    });
    if (this._dkX[ev.id] || ev.ha || this._c.show_upstream === false) return;
    const x = (this._dkX[ev.id] = {});
    try {
      const repo = window.__majDock.repo(this._hass, ev.id).repo;
      if (!repo) return;
      x.repo = repo;
      if (!/^[vV]?\d+[.]\d+/.test(String(ev.to))) {
        const g = await window.__majMkt.gh(repo, 30), last = g.list.filter(z => !z.pre && window.__majVn(z.tag))[0];
        if (last) x.v = last.tag;
      }
    } catch (e) { delete this._dkX[ev.id]; return; }
    const n = this._notes[ev.k], el = this._root && this._root.querySelector('[data-notes="' + ev.k + '"]');
    if (n && el) { n.up = null; el.innerHTML = this._notesHtml(n); this._loadUp(ev); }
  }
  /* sans dépôt ni page de changelog : derniers tags publiés sur Docker Hub (dates seulement, sans notes) */
  _dkTags(x) {
    const D = window.__majDock, r = D.repo(this._hass, x.id), im = D._img[r.key], e = this._esc.bind(this);
    if (r.repo || r.url || !im || !im.res || !(im.res.tags || []).length) return '';
    const fmt = a => { const d = new Date(a); return isNaN(d) ? '' : d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }); };
    return '<div style="font-size:11px;color:var(--secondary-text-color);margin-top:6px"><div style="font-weight:800">Derniers tags sur Docker Hub (sans notes de version)</div>'
      + im.res.tags.slice(0, 6).map(z => '<div style="display:flex;justify-content:space-between;gap:8px"><span style="overflow-wrap:anywhere;color:var(--primary-text-color)">' + e(z.name) + '</span><span style="flex:none">' + e(fmt(z.at)) + '</span></div>').join('') + '</div>';
  }
  /* source du changelog : petit lien discret, formulaire en ligne (dépôt GitHub ou adresse), suggestion d'une IA vérifiée sur GitHub */
  _dkPick(x) {
    const e = this._esc.bind(this), D = window.__majDock, r = D.repo(this._hass, x.id), k = e(x.k), ais = window.__majAiList();
    const sm = 'font-size:11px;color:var(--secondary-text-color);margin-top:6px', lk = 'cursor:pointer;color:var(--primary-color);text-decoration:underline;touch-action:manipulation';
    const A = (h, t) => '<a href="' + e(h) + '" target="_blank" rel="noopener noreferrer" style="color:inherit;text-decoration:underline;overflow-wrap:anywhere">' + e(t) + '</a>';
    const S = (this._dkAi || {})[x.id] || {};
    let ai = '';
    if (S.loading) ai = '<div style="margin-top:6px">' + e(S.name) + ' cherche le projet de cette image…</div>';
    else if (S.err) ai = '<div style="margin-top:6px">IA : ' + e(S.err) + '</div>';
    else if (S.res) {
      const q = S.res;
      ai = '<div style="margin-top:6px;padding:6px 8px;border-radius:8px;background:color-mix(in srgb, hsl(205, 85%, 55%) 12%, transparent)">'
        + (q.repo ? (q.chk.ok ? '<b>' + e(S.name) + ' propose : ' + e(q.repo) + '</b><br>Vérifié sur GitHub : ' + q.chk.n + ' release(s), dernière ' + e(q.chk.last) + '.' : e(S.name) + ' propose ' + e(q.repo) + ', mais ce dépôt ' + e(q.chk.why) + '. Non retenu.')
          : (q.url ? '<b>' + e(S.name) + ' propose une page hors GitHub :</b><br>' + A(q.url, q.url) + '<br>Non vérifiable d’ici : ouvre-la avant de la garder.' : e(S.name) + ' n’a rien trouvé de sûr.'))
        + ((q.repo && q.chk.ok) || (!q.repo && q.url) ? '<div style="margin-top:5px;display:flex;gap:10px"><span data-act="dkuse" data-k="' + k + '" style="' + lk + ';font-weight:700">Utiliser</span><span data-act="dkign" data-k="' + k + '" style="' + lk + '">Ignorer</span></div>' : '<div style="margin-top:5px"><span data-act="dkign" data-k="' + k + '" style="' + lk + '">Fermer</span></div>') + '</div>';
    }
    const aib = ais.length && !S.loading ? '<div style="margin-top:6px">Demander à l’IA : ' + ais.map(z => '<span data-act="dkai" data-k="' + k + '" data-ai="' + e(z.id) + '" style="' + lk + ';margin-right:8px">' + e(z.name) + '</span>').join('') + '</div>' : '';
    if (this._dkEdit === x.id) {
      const v = this._dkVal != null ? this._dkVal : (r.repo || r.url);
      return '<div style="' + sm + '"><div style="margin-bottom:4px">Dépôt GitHub du projet (<b>owner/nom</b>) ou, s’il n’est pas sur GitHub, l’adresse de sa page de changelog :</div><div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center">'
        + '<input data-dkin="' + k + '" value="' + e(v) + '" placeholder="owner/nom" autocapitalize="off" autocorrect="off" spellcheck="false" style="flex:1 1 150px;min-width:0;box-sizing:border-box;padding:6px 8px;border-radius:8px;border:1px solid var(--divider-color);background:var(--card-background-color);color:var(--primary-text-color);font-size:13px">'
        + '<span data-act="dkok" data-k="' + k + '" style="' + lk + ';font-weight:700">Enregistrer</span><span data-act="dkno" data-k="' + k + '" style="' + lk + '">Annuler</span>'
        + (r.src === 'man' ? '<span data-act="dkrm" data-k="' + k + '" style="' + lk + '">Retirer mon choix</span>' : '') + '</div>' + aib + ai + '</div>';
    }
    const how = { man: 'choisi par toi', fix: 'correction connue', auto: 'déduit du nom de l’image', url: 'lien de la mise à jour dans Home Assistant', img: r.how === 'label' ? 'lu dans l’image' : 'trouvé dans la description Docker Hub' }[r.src];
    const cur = r.repo ? 'Dépôt : <b>' + e(r.repo) + '</b> (' + how + ') · ' : (r.url ? 'Changelog hors GitHub : ' + A(r.url, r.url.replace(/^https:[/][/]/, '')) + ' (' + how + ') · ' : (r.page ? A(r.page, 'Page de l’image') + ' · ' : ''));
    return '<div style="' + sm + '">' + cur + '<span data-act="dkpick" data-k="' + k + '" style="' + lk + '">' + (r.repo || r.url ? 'Changer' : 'Choisir le dépôt') + '</span>' + aib + ai + '</div>';
  }
  _dkNotes(n) {
    const x = n.dk, u = n.up, e = this._esc.bind(this);
    const bn = why => window.__majNoLog(why, [{ t: 'Page de l’image', u: window.__majDock.repo(this._hass, x.id).page }], x.id, 'act', x.k);
    const t = (m, why) => (why ? bn(why) : '') + '<div style="font-size:11px;color:var(--secondary-text-color)">' + m + '</div>' + this._dkTags(x) + this._dkPick(x);
    if (x.ha) return '<div style="font-size:11px;color:var(--secondary-text-color)">Le changelog est celui de l’élément dans Home Assistant.</div>';
    if (this._c.show_upstream === false) return '<div style="font-size:11px;color:var(--secondary-text-color)">Lecture du changelog du projet désactivée dans les options de la carte.</div>';
    const src = window.__majDock.repo(this._hass, x.id);
    if (src.url) return this._dkWebHtml(x, src) + this._dkPick(x);
    if (!/^[vV]?\d+[.]\d+/.test(String(x.to)) && !this._dkRef(x)) return t('L’image ne donne pas de numéro de version (« ' + e(x.to) + ' ») : changelog impossible à retrouver.', 'l’image ne donne pas de numéro de version et aucun dépôt n’est désigné');
    if (!u && !this._dkRef(x)) return t('Projet d’origine inconnu pour cette image.', 'aucun dépôt détecté pour cette image');
    if (u && /GitHub 404/.test(u.err || '')) return t('Projet d’origine non retrouvé sur GitHub.', 'le dépôt détecté n’existe pas sur GitHub');
    const key = this._trK(n), has = !!window.__majUpText(u), trT = has && window.__majTrText(key);
    const bar = has && this._c.show_translate !== false ? window.__majTrBar(key, (act, ex) => 'data-act="' + act + '" data-k="' + e(n.k) + '" ' + (ex || '')) : '';
    return (u && !u.loading && !u.err && !has ? bn('aucune note de version trouvée dans ' + (this._dkRef(x) || {}).repo) : '') + bar + (trT ? window.__majMd(trT) : window.__majUpHtml(u || { loading: true, repo: this._dkRef(x).repo })) + this._dkPick(x);
  }
  _trK(n) { return 'h:' + n.k + (window.__majUpText(n.up) ? ':up' : ''); }
  /* notes du projet d'origine, lues seulement quand la ligne est ouverte */
  _loadUp(ev) {
    const n = this._notes[ev.k];
    if (!n || n.loading || (!n.text && !n.dk && !window.__majUpM.man(ev.id)) || (n.up && !n.up.err) || this._c.show_upstream === false) return;
    if (n.up && Date.now() - n.upT < 600000) return;
    const cur = this._hass.states[ev.id], rf = n.dk ? this._dkRef(ev) : window.__majUpM.ref(ev.id, window.__majSlice(n.text, ev.from, ev.to).text, ev.from, ev.to, window.__majOwnRepo(ev.url || (cur && cur.attributes.release_url)));
    if (!rf) return;
    n.up = { loading: true, repo: rf.repo, url: rf.url, items: [] }; n.upT = Date.now();
    const show = () => { const el = this._root && this._root.querySelector('[data-notes="' + ev.k + '"]'); if (el) el.innerHTML = this._notesHtml(n); };
    show();
    window.__majUpLoad(rf, ev.from).then(u => { n.up = u; show(); });
  }
  async _loadNotes(ev) {
    if (this._notes[ev.k]) return;
    const n = (this._notes[ev.k] = { loading: true, text: '', none: false, url: ev.url, k: ev.k, id: ev.id, ev: ev });
    const h = this._hass;
    if (ev.dock) { n.loading = false; n.dk = ev; this._dkResolve(ev); return; }
    const st = (this._nst || {})[ev.k];
    if (st) {
      n.text = st.x || ''; n.loading = false; n.none = !n.text;
      if (n.text && !this._fxs()[ev.k]) this._analyse(ev, n.text);
      const el0 = this._root && this._root.querySelector('[data-notes="' + ev.k + '"]');
      if (el0) el0.innerHTML = this._notesHtml(n);
      return;
    }
    let ex = false;
    let repo = '', tag = '';
    const m = String(ev.url).match(/github[.]com[/]([^/]+[/][^/]+)[/]releases[/]tag[/]([^?#]+)/);
    const core = ev.id.match(/^update[.]home_assistant_(core|supervisor|operating_system)_update$/);
    if (m) { repo = m[1]; tag = decodeURIComponent(m[2]); }
    else if (core) { repo = { core: 'home-assistant/core', supervisor: 'home-assistant/supervisor', operating_system: 'home-assistant/operating-system' }[core[1]]; tag = ev.to; }
    try {
      if (repo) {
        const r = await (window.__majGH ? window.__majGH.fetch : fetch)('https://api.github.com/repos/' + repo + '/releases/tags/' + encodeURIComponent(tag), { headers: { Accept: 'application/vnd.github+json' } });
        if (r.ok) { const j = await r.json(); n.text = j.body || j.name || ''; } else if (r.status === 403 || r.status === 429) this._rl = Date.now();
      }
      const cur = h.states[ev.id];
      if (!n.text && cur && cur.attributes.latest_version === ev.to && (Number(cur.attributes.supported_features || 0) & 16)) {
        const r = await h.callWS({ type: 'update/release_notes', entity_id: ev.id });
        n.text = typeof r === 'string' ? r : (r && (r.release_notes || r.notes) ? String(r.release_notes || r.notes) : '');
      }
    } catch (e) { ex = true; if (/limite/.test(String((e && e.message) || ''))) this._rl = Date.now(); }
    n.loading = false; n.none = !n.text;
    if (n.text) this._analyse(ev, n.text);
    if (!ex && !(this._rl && Date.now() - this._rl < 5000)) { this._nst = this._nst || {}; const q = window.__majFbk(n.text); this._nst[ev.k] = Object.assign({ t: ev.t, x: String(n.text || '').slice(0, 10000) }, q.length ? { f: q } : {}); this._storeSave(); }
    const el = this._root.querySelector('[data-notes="' + ev.k + '"]');
    if (el) el.innerHTML = this._notesHtml(n);
  }
  /* changelogs d'une ligne ouverte (deux pour une paire) */
  _fillNotes(body) {
    body.querySelectorAll('[data-notes]').forEach(el => {
      const k = el.getAttribute('data-notes'), n = this._notes[k];
      const ev = (this._ev || []).filter(x => x.k === k)[0];
      if (n) { el.innerHTML = this._notesHtml(n); if (ev) this._loadUp(ev); return; }
      if (ev) { el.innerHTML = this._notesHtml({ loading: true }); this._loadNotes(ev).then(() => { if (ev.dock) el.innerHTML = this._notesHtml(this._notes[k]); this._loadUp(ev); }); }
    });
  }
  _click(ev) {
    const t = ev.target.closest ? ev.target.closest('[data-act]') : null;
    if (!t) return;
    const a = t.getAttribute('data-act'), k = t.getAttribute('data-k');
    if (a === 'tr' || a === 'trsw') { const n = this._notes[k]; if (n) window.__majTrAct(this._hass, this._trK(n), a, t.getAttribute('data-ai'), n.text + (window.__majUpText(n.up) ? '\n\n' + window.__majUpText(n.up) : ''), () => { const el = this._root.querySelector('[data-notes="' + k + '"]'); if (el) el.innerHTML = this._notesHtml(n); }); return; }
    if (a === 'flt') { this._f = t.getAttribute('data-f'); this._render(); return; }
    if (a === 'elt') { this._el = { k: k, n: t.getAttribute('data-n') }; this._q = ''; this._f = 'all'; const i = this._root.querySelector('[data-q]'); if (i) { i.value = ''; i.blur(); } this._render(); if (t.getAttribute('data-top')) this._root.scrollIntoView({ block: 'start', behavior: 'smooth' }); return; }
    if (a === 'fbt') { window.__majTasks.fbTap(t); return; }
    if (a === 'fbdel') { window.__majTasks.fbDel(k); return; }
    if (a === 'tdone') { window.__majTasks.done(k); return; }
    if (a === 'open') { window.open(t.getAttribute('data-url'), '_blank', 'noopener'); return; }
    if (/^(up(pick|no|ok|rm|ai|use|ign|sup)|nl(mute|on))$/.test(a)) {
      const n = this._notes[k];
      if (n) window.__majUpM.act(this._hass, a, t, reload => {
        const el = this._root.querySelector('[data-notes="' + k + '"]');
        if (reload) { n.up = null; n.upT = 0; }
        if (el) el.innerHTML = this._notesHtml(n);
        if (reload && n.ev) this._loadUp(n.ev);
      });
      return;
    }
    if (/^dk(pick|no|ok|rm|ai|use|ign)$/.test(a)) { this._dkAct(a, k, t.getAttribute('data-ai')); return; }
    if (a === 'eltx') { this._el = null; this._render(); return; }
    if (a === 'more') { this._lim = (this._lim || 150) + 150; this._render(); return; }
    if (a === 'qx') { this._q = ''; const i = this._root.querySelector('[data-q]'); if (i) { i.value = ''; i.focus(); } this._render(); return; }
    if (a === 'purge') { this._purge(); return; }
    if (a === 'tog') {
      let body = this._root.querySelector('[data-body="' + k + '"]'), chev = t.querySelector('.mh-chev');
      const open = body.style.display === 'none';
      /* le détail d'une ligne n'est construit qu'à l'ouverture (avant : pour toutes les lignes à chaque rendu, plusieurs Mo de HTML) */
      if (open && body.getAttribute('data-lazy')) {
        this._open[k] = true; this._render();
        body = this._root.querySelector('[data-body="' + k + '"]'); if (body) this._fillNotes(body);
        return;
      }
      body.style.display = open ? 'block' : 'none';
      if (chev) chev.style.transform = open ? 'rotate(180deg)' : 'none';
      this._open[k] = open;
      if (open) this._fillNotes(body);
    } else if (a === 'ptab') {
      const g = t.getAttribute('data-g'), box = t.closest('.majp');
      this._tab[g] = k;
      box.querySelectorAll('.majp-t').forEach(z => z.setAttribute('data-on', z.getAttribute('data-k') === k ? '1' : '0'));
      box.querySelectorAll('.majp-p').forEach(z => z.setAttribute('data-on', z.getAttribute('data-pan') === k ? '1' : '0'));
    } else if (a === 'url') {
      window.open(t.getAttribute('data-url'), '_blank', 'noopener');
    }
  }
  /* recherche par nom : le champ n'est jamais redessiné, le clavier du téléphone reste ouvert */
  _typed(ev) {
    if (ev.target.matches && ev.target.matches('[data-dkin]')) { this._dkVal = ev.target.value; return; }
    if (!ev.target.matches || !ev.target.matches('[data-q]')) return;
    this._q = ev.target.value; this._el = null;
    clearTimeout(this._qT); this._qT = setTimeout(() => this._render(), 180);
  }
  _norm(t) { return String(t == null ? '' : t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[-_.]+/g, ' '); }
  /* les deux éléments d'une paire partagent la même clé */
  _elKey(x) { const P = this._pk || (this._pk = this._hass ? window.__majPairs(this._hass) : { PRIM: {} }); return !x.dock && P.PRIM[x.id] ? P.PRIM[x.id] : x.id; }
  _elements(evs) {
    const m = {};
    evs.forEach(x => { const k = this._elKey(x), o = (m[k] = m[k] || { k: k, n: x.name, c: 0, hay: '' }); if (x.id === k) o.n = x.name; o.c++; o.hay += ' ' + this._norm(x.name + ' ' + (x.sch ? '' : x.id.replace(/^update[.]/, '')) + (x.seen ? ' ' + x.seen.name : '')); });
    return m;
  }
  /* éléments retenus par la recherche ou le choix en cours ; null = tous */
  _found(m) {
    if (this._el) return m[this._el.k] ? [m[this._el.k]] : [];
    const w = this._norm(this._q).split(/\s+/).filter(z => z);
    if (!w.length) return null;
    return Object.keys(m).map(k => m[k]).filter(o => w.every(z => o.hay.indexOf(z) >= 0)).sort((a, b) => b.c - a.c || a.n.localeCompare(b.n));
  }
  _kind(f, t) {
    const p = x => { const s = String(x == null ? '' : x).trim(); if (!/^[vV]?[0-9]+([.][0-9]+)*([-+][^ ]*)?$/.test(s)) return null; return s.replace(/^[vV]/, '').split(/[-+]/)[0].split('.').map(Number); };
    const a = p(f), b = p(t);
    if (!a || !b) return 'unk';
    for (let i = 0; i < Math.max(a.length, b.length); i++) { const x = a[i] || 0, y = b[i] || 0; if (x !== y) return i === 0 ? 'maj' : (i === 1 ? 'min' : 'pat'); }
    return 'unk';
  }
  /* application + intégration installées à peu de temps d'écart : une seule ligne. Renvoie des groupes [x] ou [x, y] */
  _group(evs) {
    const W = (this._c.pair_hours === undefined || this._c.pair_hours === null || this._c.pair_hours === '' ? 6 : Number(this._c.pair_hours) || 0) * 3600000;
    if (!W || !this._hass) return evs.map(x => [x]);
    const P = window.__majPairs(this._hass), cand = [], mate = {};
    const can = x => !x.fail && !x.dock && P.COMP[x.id];
    evs.forEach((x, i) => { if (can(x)) evs.slice(i + 1).forEach(y => { if (y.id === P.COMP[x.id] && can(y) && Math.abs(x.t - y.t) <= W) cand.push([Math.abs(x.t - y.t), x, y]); }); });
    cand.sort((a, b) => a[0] - b[0]).forEach(c => { if (!mate[c[1].k] && !mate[c[2].k]) { mate[c[1].k] = c[2]; mate[c[2].k] = c[1]; } });
    const seen = {}, out = [];
    evs.forEach(x => { if (seen[x.k]) return; const m = mate[x.k]; seen[x.k] = 1; if (m) seen[m.k] = 1; out.push(m ? [x, m] : [x]); });
    return out;
  }
  _render() {
    if (!this._bg) { window.__majPins.subs.add(this); window.__majPins.load(); window.__majTasks.load(); }
    if (!this._root || this._bg) return;
    this._pk = null; /* paires recalculées une seule fois par rendu (_elKey les demande pour chaque ligne) */
    const e = this._esc.bind(this);
    const GRY = 'hsl(220, 10%, 55%)', AMB = 'hsl(38, 95%, 50%)', RED = 'hsl(6, 85%, 56%)', GRN = 'hsl(135, 55%, 42%)', BLU = 'hsl(205, 85%, 55%)';
    const mixC = c => 'color-mix(in srgb, ' + c + ' 85%, var(--primary-text-color))';
    const ic = (i, s) => '<span style="display:inline-flex;flex:none;align-items:center;justify-content:center;width:' + s + 'px;height:' + s + 'px;line-height:0"><ha-icon icon="' + i + '" style="display:flex;width:' + s + 'px;height:' + s + 'px;--mdc-icon-size:' + s + 'px"></ha-icon></span>';
    const circ = (c, i, s) => '<span style="width:' + s + 'px;height:' + s + 'px;border-radius:' + s / 2 + 'px;flex:none;display:flex;align-items:center;justify-content:center;background:color-mix(in srgb, ' + c + ' 16%, transparent);color:' + mixC(c) + '">' + ic(i, Math.round(s * 0.58)) + '</span>';
    const KC = { maj: ['MAJEUR', RED], min: ['MINEUR', AMB], pat: ['PATCH', GRN], unk: ['BUILD', GRY] };
    const BOX = 'border-radius:14px;padding:10px 12px;background:color-mix(in srgb, var(--primary-text-color) 5%, var(--card-background-color));border:1px solid var(--divider-color)';
    const all = this._ev, sOn = this._c.show_search !== false, elts = sOn && all ? this._elements(all) : {}, found = sOn && all ? this._found(elts) : null;
    const keep = found && found.reduce((o, x) => { o[x.k] = 1; return o; }, {});
    const evs = keep ? all.filter(x => keep[this._elKey(x)]) : all;
    const n = evs ? evs.length : 0, nAll = all ? all.length : 0;
    const F = this._f || this._c.default_filter || 'all';
    const isSus = x => this._flags(x).some(f => f[2]);
    const isFxi = x => this._flags(x).some(f => /^(Corrige |Faille de |Corrigée par )/.test(f[0]));
    const isFxu = x => this._flags(x).some(f => f[0] === 'Faille évitée' || f[0] === 'Bug évité');
    const isFbk = x => this._fbk(x).length > 0;
    const pred = { all: () => true, fbk: isFbk, pin: x => window.__majPinned(x.id, x.url), maj: x => !x.dock && !x.fail && this._kind(x.from, x.to) === 'maj', rep: x => !x.dock && !x.fail && x.n >= 2, dk: x => x.dock, app: x => x.app, oth: x => !x.app && !x.dock, fxi: isFxi, fxu: isFxu, sus: isSus, aut: x => !!x.auto, man: x => this._isMan(x), err: x => x.fail }[F] || (() => true);
    const grps = this._group(evs || []), nPairs = grps.filter(g => g.length > 1).length;
    const vis = grps.filter(g => g.some(pred));
    const ents = {}; (evs || []).forEach(x => { if (!x.dock && !x.fail && x.n >= 2) ents[x.id] = 1; });
    const ecnt = {}; (evs || []).forEach(y => { const k = this._elKey(y); ecnt[k] = (ecnt[k] || 0) + 1; });
    const cntErr = (evs || []).filter(x => x.fail).length, nI = n - cntErr, nIAll = (all || []).filter(x => !x.fail).length, nDk = (evs || []).filter(x => x.dock && !x.fail).length, plan = !found && this._plan || [];
    const nEnt = Object.keys(ents).length, nBack = (evs || []).filter(x => !x.dock && x.back).length, nFail = cntErr, nAl = (evs || []).filter(x => x.alerts.length).length, nFx = (evs || []).filter(x => { const g = this._fxOf(x); return g && g.hit.length; }).length;
    const cnt = { pin: (evs || []).filter(x => window.__majPinned(x.id, x.url)).length, all: n, dk: (evs || []).filter(x => x.dock).length, app: (evs || []).filter(x => x.app).length, oth: (evs || []).filter(x => !x.app && !x.dock).length, fxi: (evs || []).filter(isFxi).length, fxu: (evs || []).filter(isFxu).length, fbk: (evs || []).filter(isFbk).length, maj: (evs || []).filter(x => !x.dock && !x.fail && this._kind(x.from, x.to) === 'maj').length, rep: (evs || []).filter(x => !x.dock && !x.fail && x.n >= 2).length, sus: (evs || []).filter(isSus).length, aut: (evs || []).filter(x => x.auto).length, man: (evs || []).filter(x => this._isMan(x)).length, err: (evs || []).filter(x => x.fail).length };
    const sum = [nPairs ? nPairs + ' paire' + (nPairs > 1 ? 's' : '') + ' regroupée' + (nPairs > 1 ? 's' : '') : '', cnt.pin ? cnt.pin + ' épinglée' + (cnt.pin > 1 ? 's' : '') : '', nEnt ? nEnt + ' répétée' + (nEnt > 1 ? 's' : '') : '', nBack ? nBack + ' retour' + (nBack > 1 ? 's' : '') + ' en arrière' : '', nFail ? nFail + ' échec' + (nFail > 1 ? 's' : '') : '', cnt.maj ? cnt.maj + ' majeur' + (cnt.maj > 1 ? 's' : '') : '', nAl ? nAl + ' avec alerte' : '', nFx ? nFx + ' correctif' + (nFx > 1 ? 's' : '') + ' de version installée' : ''].filter(z => z);
    const chipsF = n && this._c.show_filters !== false ? '<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px">' + [['all', 'Toutes']].concat(cnt.pin ? [['pin', 'Épinglées']] : []).concat([['sus', 'Suspectes'], ['rep', 'Répétées'], ['maj', 'Majeures']]).concat(cnt.aut ? [['man', 'Manuelles'], ['aut', 'Auto']] : []).concat(cnt.fxi ? [['fxi', 'Corrige une installée']] : []).concat(cnt.fxu ? [['fxu', 'Problème évité']] : []).concat(cnt.fbk || F === 'fbk' ? [['fbk', 'Avis demandé']] : []).concat(cnt.app ? [['app', 'Apps']] : []).concat(cnt.app && cnt.oth ? [['oth', 'Autres']] : []).concat(cnt.dk || plan.length ? [['dk', 'Dockhand']] : []).concat(cnt.err ? [['err', 'Échecs']] : []).filter(f => !window.__majHid(this._c, f[0])).map(f => '<span data-act="flt" data-f="' + f[0] + '" style="cursor:pointer;user-select:none;padding:3px 10px;border-radius:14px;font-size:11.5px;font-weight:800;color:' + (F === f[0] ? '#fff' : 'var(--primary-text-color)') + ';background:' + (F === f[0] ? BLU : 'color-mix(in srgb, var(--primary-text-color) 8%, transparent)') + '">' + f[1] + ' ' + cnt[f[0]] + '</span>').join('') + '</div>' + (sum.length ? '<div style="margin-top:6px;font-size:11.5px;color:var(--secondary-text-color)">' + sum.join(' · ') + '</div>' : '') : '';
    const head = '<div style="display:flex;align-items:center;gap:10px">' + circ(BLU, 'mdi:history', 34) + '<div style="min-width:0;flex:1"><div style="font-size:11px;font-weight:800;letter-spacing:.4px;text-transform:uppercase;color:var(--secondary-text-color)">' + window.__majE(this._c.title || 'Historique des mises à jour') + '</div><div style="font-size:12px;color:var(--secondary-text-color)">' + (evs === null ? 'Chargement…' : (found ? nI + ' sur ' + nIAll + ' installée' + (nIAll > 1 ? 's' : '') + ' : ' + (this._el ? e(this._el.n) : 'recherche « ' + e(this._q.trim()) + ' »') : nI ? nI + ' installée' + (nI > 1 ? 's' : '') + ' sur les ' + this._c.days + ' derniers jours' + ((cnt.app || nDk) ? ' (dont ' + [cnt.app ? cnt.app + ' app' + (cnt.app > 1 ? 's' : '') : '', nDk ? nDk + ' Dockhand' : ''].filter(z => z).join(', ') + ')' : '') : 'Aucune mise à jour installée sur les ' + this._c.days + ' derniers jours')) + '</div></div>' + (nI ? '<span style="font-size:22px;font-weight:800;color:' + mixC(BLU) + '">' + nI + '</span>' : '') + '</div>';
    /* filtre Dockhand : prochain passage planifié et résultat du dernier, par serveur */
    const nextOf = p => { const s = this._hass.states[p.next], t = s ? Date.parse(s.state) : NaN; return !isNaN(t) && t > Date.now() && (s.attributes || {}).enabled !== false ? t : null; };
    const whenOf = t => { const d = new Date(t), q = Math.round((new Date(t).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / 86400000); return ({ '-1': 'hier', 0: 'aujourd’hui', 1: 'demain' }[q] || d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'short' })) + ' à ' + d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }); };
    const infoRow = (k, v2, c) => v2 ? '<div style="display:flex;gap:8px;padding:1px 0;font-size:11.5px"><span style="flex:none;width:92px;color:var(--secondary-text-color)">' + k + '</span><span style="min-width:0;flex:1;overflow-wrap:anywhere;font-weight:700;color:' + (c ? mixC(c) : 'var(--primary-text-color)') + '">' + v2 + '</span></div>' : '';
    const planBox = () => plan.map(p => p.srv).filter((z, i, l) => l.indexOf(z) === i).map(srv => {
      const DKC = 'hsl(188, 75%, 36%)', mine = plan.filter(p => p.srv === srv), one = mine.filter(p => p.type === 'container_update'), env = mine.filter(p => p.type === 'env_update_check')[0], min = l => { const t = l.map(nextOf).filter(z => z); return t.length ? Math.min.apply(null, t) : null; };
      const lr = p => p.runs[p.runs.length - 1], top = Math.max.apply(null, one.map(p => (lr(p) || { t: 0 }).t).concat([0])), pass = one.filter(p => lr(p) && top - lr(p).t < 3600000), cn = f => pass.filter(p => f(lr(p))), ko = cn(z => z.ko), up = cn(z => z.s === 'success'), wa = cn(z => z.s === 'warning'), sk = cn(z => z.s === 'skipped'), nx = min(one), on = one.filter(nextOf).length, el = env && lr(env), en = env && nextOf(env), pl = (q, w) => q + ' ' + w + (q > 1 ? 's' : '');
      return '<div style="margin-top:10px;padding:7px 10px;border-radius:10px;background:color-mix(in srgb, ' + DKC + ' 10%, transparent)"><div style="display:flex;align-items:center;gap:5px;margin-bottom:3px;font-size:10px;font-weight:800;letter-spacing:.4px;text-transform:uppercase;color:' + mixC(DKC) + '">' + ic('mdi:calendar-clock', 14) + 'Mises à jour planifiées · serveur ' + e(srv) + '</div>'
        + infoRow('Prochain', nx ? whenOf(nx) + ' · ' + pl(on, 'conteneur') : one.length ? 'aucun passage prévu' : '')
        + infoRow('Dernier', top ? whenOf(top) : '')
        + infoRow('Résultat', [up.length ? pl(up.length, 'réussie') : '', sk.length ? sk.length + ' sans mise à jour' : '', wa.length ? wa.length + ' avec avertissement' : ''].filter(z => z).join(', '))
        + infoRow('Échecs', ko.map(p => e(p.name)).join(', '), RED)
        + infoRow('Vérif. serveur', env ? [el ? (el.ko ? 'ratée ' : 'faite ') + whenOf(el.t) : '', en ? 'prochaine ' + whenOf(en) : ''].filter(z => z).join(', ') : '', el && el.ko ? RED : '') + '</div>';
    }).join('');
    let body = '';
    if (found && !n) body += '<div style="margin-top:10px;font-size:12px;color:var(--secondary-text-color)">' + (this._el ? 'Aucune mise à jour de cet élément' : 'Aucun élément de ce nom mis à jour') + ' sur les ' + this._c.days + ' derniers jours.</div>';
    if (this._err) body += '<div style="margin-top:6px;font-size:11px;color:var(--error-color)">Erreur de lecture de l’historique : ' + e(this._err) + '</div>';
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const tot = vis.length;
    const fade = i => Math.max(0.22, 1 - (i / Math.max(tot, 1)) * 0.78);
    const seg = (i, dashed, part) => '<div style="position:absolute;left:9px;' + (part === 'top' ? 'top:0;height:50%;' : (part === 'bottom' ? 'top:50%;bottom:0;' : 'top:0;bottom:0;')) + 'width:0;border-left:2px ' + (dashed ? 'dashed' : 'solid') + ' color-mix(in srgb, ' + BLU + ' ' + Math.round(fade(i) * 75) + '%, transparent)"></div>';
    const dot = (col, top, big) => '<span style="position:absolute;left:' + (big ? 3 : 5) + 'px;top:' + top + ';width:' + (big ? 14 : 10) + 'px;height:' + (big ? 14 : 10) + 'px;border-radius:50%;box-sizing:border-box;background:' + col + ';border:2px solid var(--card-background-color)"></span>';
    const ring = (top) => '<span style="position:absolute;left:4px;top:' + top + ';width:12px;height:12px;border-radius:50%;box-sizing:border-box;background:var(--card-background-color);border:2px solid ' + BLU + '"></span>';
    const small = t => 'font-size:11px;font-weight:800;letter-spacing:.4px;text-transform:uppercase;color:var(--secondary-text-color)';
    const ago = ms => { const m = Math.max(0, Math.round(ms / 60000)); if (m < 1) return 'à l’instant'; if (m < 60) return 'il y a ' + m + ' min'; const hh = Math.floor(m / 60); if (hh < 24) return 'il y a ' + hh + ' h'; return 'il y a ' + Math.floor(hh / 24) + ' j'; };
    const dayN = t => { const q = new Date(t); q.setHours(0, 0, 0, 0); return Math.round((today - q) / 86400000); };
    const MODES = { man: ['Installée à la main', 'mdi:account', BLU], aut: ['Installée automatiquement', 'mdi:robot', 'hsl(280, 60%, 55%)'], dk: ['Conteneur suivi par Dockhand', 'mdi:docker', 'hsl(188, 75%, 36%)'] };
    const mBall = (m, st) => '<span role="img" aria-label="' + e(MODES[m][0]) + '" style="' + st + 'width:22px;height:22px;border-radius:50%;box-sizing:border-box;display:flex;align-items:center;justify-content:center;color:#fff;background:' + MODES[m][2] + ';box-shadow:0 0 0 2px var(--card-background-color)">' + ic(MODES[m][1], 15) + '</span>';
    let lastDay = '', prevN = null;
    if (F === 'dk' && plan.length) body += planBox();
    if (n || evs !== null) {
      body += '<div style="position:relative;padding:12px 0 2px 26px;min-height:18px">' + seg(0, false, 'bottom') + dot(BLU, '13px', true) + '<span style="' + small() + '">Maintenant</span></div>';
    }
    /* ce que Dockhand sait du conteneur */
    const dur = ms => { const q = Math.round(ms / 1000); return q < 1 ? 'moins de 1 s' : q < 60 ? q + ' s' : Math.floor(q / 60) + ' min' + (q % 60 ? ' ' + q % 60 + ' s' : ''); };
    const dockDet = x => {
      const o = x.dock ? x : x.seen;
      if (!o) return '';
      const D = window.__majDock, S = this._hass.states, st = S[D.sib(this._hass, o.id, 'state')], he = S[D.sib(this._hass, o.id, 'health')], au = S[D.sib(this._hass, o.id, 'container_auto_update')], img = D.image(this._hass, o.id), dx = o.dx || {};
      const ST = { running: 'en marche', exited: 'arrêté', paused: 'en pause', restarting: 'redémarre', created: 'créé, pas démarré', removing: 'en suppression', dead: 'bloqué' }, HE = { healthy: 'en bonne santé', unhealthy: 'en mauvaise santé', starting: 'démarrage' };
      const now = [st && ST[st.state], he && HE[he.state]].filter(z => z).join(', '), pend = x.dock && (S[o.id] || {}).state === 'on', rg = (this._hass.entities || {})[o.id], dv = rg && (this._hass.devices || {})[rg.device_id], page = D.links(img).page;
      const hhmm = new Date(o.t).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }), day = dayN(o.t) === dayN(x.t) ? '' : ' le ' + new Date(o.t).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
      const row = infoRow, pl = x.dock ? x.sch || (this._plan || []).filter(p => p.box === x.id)[0] : null, pn = pl && nextOf(pl);
      const intro = !x.dock ? 'Dockhand a aussi vu cette mise à jour' + day + ' à ' + hhmm + ', mais ne l’a pas faite : c’est Home Assistant qui l’a installée.' : x.ha ? 'Conteneur de Home Assistant : Dockhand a vu la mise à jour, mais c’est Home Assistant qui l’a faite.' : x.img ? 'Nouvelle image installée sous le même numéro de version.' : '';
      const lk = (u, i2, t2) => u ? '<span data-act="url" data-url="' + e(u) + '" style="cursor:pointer;display:inline-flex;align-items:center;gap:4px;padding:4px 10px;border-radius:14px;font-size:11.5px;font-weight:800;color:' + mixC(MODES.dk[2]) + ';background:color-mix(in srgb, ' + MODES.dk[2] + ' 14%, transparent);border:1px solid color-mix(in srgb, ' + MODES.dk[2] + ' 30%, transparent)">' + ic(i2, 14) + t2 + '</span>' : '';
      const cu = [dv && dv.configuration_url, x.sch && x.sch.url].filter(z => /^https?:/.test(String(z || '')))[0] || '';
      if (x.sch) return '<div style="margin-bottom:6px;padding:6px 8px;border-radius:10px;background:color-mix(in srgb, ' + MODES.dk[2] + ' 10%, transparent)"><div style="display:flex;align-items:center;gap:5px;margin-bottom:3px;font-size:10px;font-weight:800;letter-spacing:.4px;text-transform:uppercase;color:' + mixC(MODES.dk[2]) + '">' + ic('mdi:calendar-clock', 14) + 'Passage planifié</div>' + row('Serveur', e(x.srv)) + row('Erreur', e(x.err), x.gone ? AMB : RED) + (x.tries > 1 ? row('Échoue depuis', whenOf(x.first)) : '') + (x.ms ? row('Durée', dur(x.ms)) : '') + (x.last ? '' : row('Depuis', 'un passage a réussi ou changé d’erreur')) + row('Prochain essai', pn ? whenOf(pn) : '') + (cu ? '<div style="margin-top:6px">' + lk(cu, 'mdi:docker', 'Ouvrir Dockhand') + '</div>' : '') + '</div>';
      return '<div style="margin-bottom:6px;padding:6px 8px;border-radius:10px;background:color-mix(in srgb, ' + MODES.dk[2] + ' 10%, transparent)"><div style="display:flex;align-items:center;gap:5px;margin-bottom:3px;font-size:10px;font-weight:800;letter-spacing:.4px;text-transform:uppercase;color:' + mixC(MODES.dk[2]) + '">' + ic('mdi:docker', 14) + (x.dock ? 'Conteneur' : 'Aussi vue par Dockhand') + '</div>' + (intro ? '<div style="margin-bottom:3px;font-size:11.5px;color:var(--primary-text-color)">' + intro + '</div>' : '')
        + row('Serveur', e(o.srv)) + (x.dock ? '' : row('Conteneur', e(o.name)) + (String(o.to).replace(/^[vV]/, '') !== String(x.to).replace(/^[vV]/, '') ? row('Version vue', e(o.to)) : ''))
        + row('Image', e(img)) + (x.sha ? row('Empreinte', e(x.sha.slice(0, 19)) + '…') : '')
        + (dx.down === null || dx.down === undefined ? '' : row('Coupure', dur(dx.down)))
        + (dx.health === 'ok' ? row('Au démarrage', 'en bonne santé après ' + dur(dx.after), GRN) : dx.health === 'ko' ? row('Au démarrage', 'en mauvaise santé', RED) : '')
        + row('Maintenant', now, he && he.state === 'unhealthy' || st && /exited|dead/.test(st.state) ? RED : '') + (pend ? row('À venir', 'nouvelle image disponible', AMB) : '')
        + (x.dock && !x.ha ? row('Installée', x.by === 'aut' ? (x.viaTime ? 'automatiquement, créneau de ' + x.viaTime : 'automatiquement, passage de ' + new Date(x.run.t).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })) : x.by ? (x.run ? 'par un passage lancé à la main' : 'sans doute à la main, hors planification') : '') + (au && /^(on|off)$/.test(au.state) ? row('Màj auto', (au.state === 'on' ? 'activée' : 'désactivée') + (pn ? ', prochain passage ' + whenOf(pn) : '')) : '') : '')
        + (x.dock && (cu || page) ? '<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:6px">' + lk(cu, 'mdi:docker', 'Ouvrir Dockhand') + lk(page, 'mdi:open-in-new', 'Page de l’image') + '</div>' : '') + '</div>';
    };
    /* détails d'un élément installé : points d'attention, changelog, lien */
    const det = x => {
      const fl = this._flags(x).filter(f => f[0] !== 'Avis demandé');
      const fbT = x.fail || x.dock ? null : window.__majTasks.fbOf('upd:' + x.id, x.to);
      const who = x.who && x.auto ? '<div style="display:flex;align-items:center;gap:5px;margin-bottom:6px;font-size:11.5px;color:var(--secondary-text-color)"><span style="display:flex;color:' + mixC(MODES.aut[2]) + '">' + ic(MODES.aut[1], 15) + '</span><span>' + (x.who === 'self' ? 'Installée automatiquement par Home Assistant (mise à jour automatique activée sur cet élément)' : 'Installée automatiquement par ' + x.who) + '</span></div>' : '';
      return who + dockDet(x) + (fl.length ? '<div style="margin-bottom:6px;padding:6px 8px;border-radius:10px;background:color-mix(in srgb, ' + (fl.some(f => f[2]) ? RED : GRY) + ' 10%, transparent)"><div style="font-size:10px;font-weight:800;letter-spacing:.4px;text-transform:uppercase;color:var(--secondary-text-color);margin-bottom:2px">Points d’attention</div>' + fl.map(f => '<div style="font-size:11.5px;color:var(--primary-text-color);padding:1px 0"><b style="color:' + mixC(f[1]) + '">' + e(f[0]) + '</b> — ' + e(f[3]) + '</div>').join('') + '</div>' : '')
        + window.__majFbkHtml(this._fbk(x), (u, t) => '<span data-act="url" data-url="' + e(u) + '" style="cursor:pointer;display:inline-flex;align-items:center;gap:4px;padding:4px 10px;border-radius:14px;font-size:11.5px;font-weight:800;color:' + mixC(BLU) + ';background:color-mix(in srgb, ' + BLU + ' 14%, transparent);border:1px solid color-mix(in srgb, ' + BLU + ' 30%, transparent)">' + ic('mdi:github', 14) + e(t) + '</span>', { k: 'upd:' + x.id, ver: x.to, name: x.name })
        + (fbT ? '<div style="margin-bottom:6px">' + window.__majTaskHtml('upd:' + x.id, '', fbT.id) + '</div>' : '')
        + (x.fail ? '' : '<div style="padding:6px 8px;border-radius:10px;background:color-mix(in srgb, var(--primary-text-color) 5%, transparent)"><div style="font-size:10px;font-weight:800;letter-spacing:.4px;text-transform:uppercase;color:var(--secondary-text-color);margin-bottom:2px">Changelog' + (x.dock && !window.__majVn(x.to) ? '' : ' de la version ' + e(x.to)) + '</div><div data-notes="' + e(x.k) + '">' + (this._notes[x.k] ? this._notesHtml(this._notes[x.k]) : '') + '</div></div>')
        + (x.url ? '<div style="margin-top:6px"><span data-act="url" data-url="' + e(x.url) + '" style="cursor:pointer;display:inline-flex;align-items:center;gap:4px;padding:4px 10px;border-radius:14px;font-size:11.5px;font-weight:800;color:' + mixC(BLU) + ';background:color-mix(in srgb, ' + BLU + ' 14%, transparent);border:1px solid color-mix(in srgb, ' + BLU + ' 30%, transparent)">' + ic('mdi:open-in-new', 14) + 'Notes complètes</span></div>' : '');
    };
    const pOrd = g => { const st = g.map(x => this._hass.states[x.id]); return st[0] && st[1] && window.__majRole(this._hass, st[0]) !== 'app' && window.__majRole(this._hass, st[1]) === 'app' ? [g[1], g[0]] : g; };
    const roleX = x => { const st = this._hass.states[x.id]; return st ? window.__majRole(this._hass, st) : (x.app ? 'app' : 'int'); };
    /* heure d'un élément d'une paire, avec le jour s'il diffère de celui de la ligne */
    const hrOf = (y, ref) => { const d = new Date(y.t), h = d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }); return dayN(y.t) === dayN(ref) ? h : d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }) + ' ' + h; };
    const kBadge = c => '<span style="flex:none;padding:1px 7px;border-radius:8px;font-size:9.5px;font-weight:800;letter-spacing:.5px;color:' + mixC(c[1]) + ';background:color-mix(in srgb, ' + c[1] + ' 18%, transparent);border:1px solid color-mix(in srgb, ' + c[1] + ' 45%, transparent)">' + c[0] + '</span>';
    /* paire : un onglet par élément, deux colonnes dès que la place le permet */
    const pairDet = (g, gk) => {
      const two = pOrd(g), sel = this._tab[gk], cur = two.some(x => x.k === sel) ? sel : two[0].k;
      const tabs = two.map(x => { const R = window.__majRoles[roleX(x)], bad = this._flags(x).some(f => f[2]); return '<div class="majp-t" data-act="ptab" data-g="' + e(gk) + '" data-k="' + e(x.k) + '" data-on="' + (x.k === cur ? 1 : 0) + '" style="--rc:' + R[2] + '">' + ic(R[1], 17) + '<span>' + R[0] + '</span>' + (bad ? '<span style="display:flex;color:' + mixC(RED) + '">' + ic('mdi:alert-octagon-outline', 15) + '</span>' : '') + '</div>'; }).join('');
      const pans = two.map(x => { const R = window.__majRoles[roleX(x)]; return '<div class="majp-p" data-pan="' + e(x.k) + '" data-on="' + (x.k === cur ? 1 : 0) + '" style="--rc:' + R[2] + '"><div class="majp-ph">' + ic(R[1], 18) + '<span style="flex:1">' + R[0] + '</span>' + kBadge(KC[this._kind(x.from, x.to)]) + '</div><div style="font-size:12px;margin-bottom:6px;color:var(--secondary-text-color)">' + e(x.from) + ' → <b style="color:var(--primary-text-color)">' + e(x.to) + '</b></div>' + det(x) + '</div>'; }).join('');
      return '<div class="majp"><div class="majp-tabs">' + tabs + '</div><div class="majp-cols">' + pans + '</div></div>';
    };
    const LIMN = this._lim || 150; /* au plus 150 lignes affichées d'un coup : au-delà, le téléphone rame */
    vis.slice(0, LIMN).forEach((g, idx) => {
      const x = g[0], pair = g.length > 1, gk = pair ? 'g:' + pOrd(g).map(y => y.k).join('~') : x.k;
      /* dans une paire, chaque alerte dit de quel élément elle vient */
      const fl = pair ? pOrd(g).reduce((o, y) => o.concat(this._flags(y).map(f => [window.__majRoles[roleX(y)][0] + ' : ' + f[0], f[1], f[2], f[3]])), []) : this._flags(x);
      const d = new Date(x.t), dn = dayN(x.t);
      const lbl = dn === 0 ? 'Aujourd’hui' : (dn === 1 ? 'Hier' : d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }));
      const gapFrom = prevN === null ? 0 : prevN + 1;
      if (dn > gapFrom) {
        const g = dn - gapFrom;
        body += '<div style="position:relative;padding:6px 0 6px 26px;font-size:11px;font-style:italic;color:var(--secondary-text-color)">' + seg(idx, true) + g + ' jour' + (g > 1 ? 's' : '') + ' sans mise à jour</div>';
      }
      prevN = dn;
      if (lbl !== lastDay) { lastDay = lbl; body += '<div style="position:relative;padding:10px 0 2px 26px;' + small() + '">' + seg(idx, false) + ring('13px') + e(lbl) + '</div>'; }
      const DK = 'hsl(188, 70%, 42%)', AP = 'hsl(268, 60%, 62%)';
      const kd = x.sch ? ['ÉCHEC', x.gone ? AMB : RED] : x.dock ? ['DOCKHAND', DK] : (x.fail ? ['ÉCHEC', RED] : KC[pair ? ['maj', 'min', 'pat', 'unk'].filter(z => g.some(y => this._kind(y.from, y.to) === z))[0] : this._kind(x.from, x.to)]), kc = kd[1];
      const cur = this._hass && this._hass.states[x.id];
      const ep = cur && cur.attributes.entity_picture ? String(cur.attributes.entity_picture) : '';
      const src = ep ? (ep.indexOf('/api/brands/') === 0 ? (this._tok ? ep + '?token=' + this._tok : '') : ep) : '';
      const pic = '<span style="position:relative;flex:none;width:28px;height:28px;display:block">' + circ(x.dock ? DK : (x.app ? AP : GRN), x.dock ? 'mdi:docker' : (x.app ? 'mdi:puzzle' : 'mdi:package-down'), 28) + (src ? '<img alt="" src="' + e(src) + '" style="position:absolute;left:0;top:0;width:28px;height:28px;border-radius:8px;object-fit:contain" onerror="this.style.display=\'none\'">' : '') + '</span>';
      const autos = g.filter(y => y.auto).length;
      /* à la main ou automatique : icône posée sur la frise, à la place du point (une par élément si la paire est mixte) */
      const modes = x.fail || (x.dock && x.ha) ? [] : x.dock ? [x.by || 'dk'] : (autos && autos < g.length ? pOrd(g).map(y => y.auto ? 'aut' : 'man') : [autos ? 'aut' : 'man']);
      const open = !!this._open[gk];
      const time = d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
      const pinned = g.some(y => window.__majPinned(y.id, y.url)), notes = g.map(y => window.__majNoteFor(y.id, y.url)).filter((z, i, l) => z && l.indexOf(z) === i);
      body += '<div style="position:relative;padding-left:26px;border-bottom:1px solid var(--divider-color)' + (x.dock ? ';background:color-mix(in srgb, ' + DK + ' 8%, transparent);border-radius:0 8px 8px 0' : (x.app && !pair ? ';background:color-mix(in srgb, ' + AP + ' 7%, transparent);border-radius:0 8px 8px 0' : '')) + '">' + seg(idx, false) + (modes.length ? modes.map((m, z) => mBall(m, 'position:absolute;z-index:1;left:-1px;top:' + (9 + z * 26) + 'px;')).join('') : dot(kc, '19px', true))
        + '<div data-act="tog" data-k="' + e(gk) + '" style="cursor:pointer;display:flex;align-items:center;gap:10px;padding:8px 0;user-select:none;touch-action:manipulation">' + pic
        + '<div style="min-width:0;flex:1"><div style="font-size:13px;font-weight:700;color:var(--primary-text-color);' + (pair ? 'line-height:1.35' : 'overflow-wrap:anywhere') + '">' + (pinned ? '<span title="Élément épinglé" style="display:inline-flex;align-items:center;justify-content:center;vertical-align:middle;margin-right:5px;width:18px;height:18px;border-radius:9px;color:var(--text-primary-color, #fff);background:var(--primary-color)"><ha-icon icon="mdi:pin" style="display:flex;--mdc-icon-size:12px;width:12px;height:12px"></ha-icon></span>' : '') + (pair ? window.__majPairName(x.name) : e(x.name)) + '</div>' + (pair ? pOrd(g).map(y => window.__majRoleLine(roleX(y), e(y.from) + ' → <b style="color:' + mixC(KC[this._kind(y.from, y.to)][1]) + '">' + e(y.to) + '</b> <span style="white-space:nowrap;margin-right:4px">' + ic('mdi:clock-outline', 11).replace('display:inline-flex', 'display:inline-flex;vertical-align:-1px') + ' <b style="font-weight:700;color:var(--primary-text-color);font-variant-numeric:tabular-nums">' + hrOf(y, x.t) + '</b></span>')).join('') : '<div style="font-size:11px;color:var(--secondary-text-color);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + (x.sch ? '<b style="white-space:normal;overflow-wrap:anywhere;color:' + mixC(kc) + '">' + e(x.err) + '</b>' : x.fail ? 'tentative sans changement · <b style="color:' + mixC(kc) + '">' + e(x.to) + '</b>' : x.img ? e(x.to) + ' · <b style="color:' + mixC(kc) + '">nouvelle image</b>' : e(x.from) + ' → <b style="color:' + mixC(kc) + '">' + e(x.to) + '</b>') + '</div>') + (!pair && (x.dock || x.app) ? '<div style="font-size:10.5px;color:var(--secondary-text-color)">' + (x.dock ? (x.ha ? 'Conteneur de Home Assistant' : 'Conteneur Docker') + (x.srv ? ' · serveur ' + e(x.srv) : '') + (x.dx && x.dx.health === 'ko' ? ' · <b style="color:' + mixC(RED) + '">en mauvaise santé après</b>' : '') : 'App') + '</div>' : '') + (g.some(y => y.also) ? '<div style="display:flex;align-items:center;gap:4px;font-size:10.5px;color:var(--secondary-text-color)">' + ic('mdi:ghost', 12) + '<span>Aussi vue par ' + e(g.filter(y => y.also)[0].also) + '</span></div>' : '') + (g.some(y => y.seen) ? '<div style="display:flex;align-items:center;gap:4px;font-size:10.5px;color:var(--secondary-text-color)">' + ic('mdi:docker', 12) + '<span>Aussi vue par Dockhand</span></div>' : '') + notes.map(z => '<div style="margin-top:2px;padding:2px 6px;border-left:3px solid var(--primary-color);border-radius:4px;font-size:11px;white-space:pre-wrap;color:var(--primary-text-color);background:color-mix(in srgb, var(--primary-color) 8%, transparent)">' + e(z) + '</div>').join('') + (fl.length ? '<div style="display:flex;flex-wrap:wrap;gap:4px;margin-top:3px">' + fl.map(f => '<span style="padding:0 6px;border-radius:8px;font-size:9.5px;font-weight:800;line-height:15px;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:' + mixC(f[1]) + ';background:color-mix(in srgb, ' + f[1] + ' 16%, transparent)">' + e(f[0]) + '</span>').join('') + '</div>' : '') + '</div>'
        + '<div style="flex:none;display:flex;flex-direction:column;align-items:flex-end;gap:2px"><div style="font-size:15px;font-weight:800;line-height:1.1;color:var(--primary-text-color);font-variant-numeric:tabular-nums">' + time + '</div><div style="font-size:10px;color:var(--secondary-text-color);white-space:nowrap">' + ago(Date.now() - x.t) + '</div><span style="padding:1px 7px;border-radius:8px;font-size:9.5px;font-weight:800;letter-spacing:.5px;color:' + mixC(kc) + ';background:color-mix(in srgb, ' + kc + ' 18%, transparent);border:1px solid color-mix(in srgb, ' + kc + ' 45%, transparent)">' + kd[0] + '</span></div>'
        + '<span class="mh-chev" style="color:var(--secondary-text-color);display:flex;transform:' + (open ? 'rotate(180deg)' : 'none') + '">' + ic('mdi:chevron-down', 20) + '</span></div>'
        + '<div data-body="' + e(gk) + '"' + (open ? '' : ' data-lazy="1"') + ' style="display:' + (open ? 'block' : 'none') + ';padding:0 0 10px ' + (pair ? '0' : '38px') + '">'
        + (open ? (pair ? pairDet(g, gk) : det(x)) : '') + (sOn && !this._el && (ecnt[this._elKey(x)] || 0) > g.length ? '<div style="margin-top:6px"><span data-act="elt" data-top="1" data-k="' + e(this._elKey(x)) + '" data-n="' + e((elts[this._elKey(x)] || x).n) + '" role="button" style="cursor:pointer;touch-action:manipulation;display:inline-flex;align-items:center;gap:4px;padding:4px 10px;border-radius:14px;font-size:11.5px;font-weight:800;color:' + mixC(BLU) + ';background:color-mix(in srgb, ' + BLU + ' 14%, transparent)">' + ic('mdi:filter-outline', 14) + 'Voir seulement cet élément</span></div>' : '')
        + '</div></div>';
    });
    if (vis.length > LIMN) body += '<div style="padding:8px 0 2px 26px"><span data-act="more" role="button" style="cursor:pointer;touch-action:manipulation;display:inline-flex;align-items:center;gap:6px;padding:7px 14px;border-radius:16px;font-size:12px;font-weight:800;color:var(--primary-text-color);background:color-mix(in srgb, var(--primary-text-color) 8%, transparent);border:1px solid var(--divider-color)">Afficher ' + Math.min(150, vis.length - LIMN) + ' lignes de plus (' + (vis.length - LIMN) + ' restantes)</span></div>';
    if (evs !== null) {
      const lastN = prevN === null ? 0 : prevN;
      const rest = this._c.days - 1 - lastN;
      if (rest > 0 && tot) body += '<div style="position:relative;padding:6px 0 6px 26px;font-size:11px;font-style:italic;color:var(--secondary-text-color)">' + seg(tot, true) + rest + ' jour' + (rest > 1 ? 's' : '') + ' sans mise à jour</div>';
      body += '<div style="position:relative;padding:8px 0 2px 26px;min-height:18px">' + seg(tot, false, 'top') + ring('9px') + '<span style="' + small() + '">Il y a ' + this._c.days + ' jours</span></div>';
    }
    const nNs = Object.keys(this._nst || {}).length, kb = Math.round(JSON.stringify(this._nst || {}).length / 1024);
    const foot = '<div style="display:flex;align-items:center;gap:8px;margin-top:10px;padding-top:8px;border-top:1px solid var(--divider-color);font-size:11px;color:var(--secondary-text-color)"><span style="flex:1;min-width:0">Mémoire des changelogs : ' + nNs + ' note' + (nNs > 1 ? 's' : '') + ' · ' + kb + ' Ko</span><span data-act="purge" style="cursor:pointer;user-select:none;touch-action:manipulation;padding:4px 12px;border-radius:14px;font-weight:800;color:hsl(6, 85%, 56%);background:color-mix(in srgb, hsl(6, 85%, 56%) 14%, transparent);border:1px solid color-mix(in srgb, hsl(6, 85%, 56%) 30%, transparent)">Purger</span></div>';
    const leg = [vis.some(g => g.some(x => !x.fail && (!x.dock || x.by))) ? ['man', 'aut'] : [], vis.some(g => g.some(x => x.dock && !x.ha && !x.fail && !x.by)) ? ['dk'] : []].reduce((o, l) => o.concat(l), []);
    const legend = leg.length ? '<div style="display:flex;flex-wrap:wrap;gap:6px 16px;margin-top:10px;font-size:11.5px;color:var(--secondary-text-color)">' + leg.map(m => '<span style="display:inline-flex;align-items:center;gap:7px">' + mBall(m, 'flex:none;') + { man: 'À la main', aut: 'Automatique', dk: 'Conteneur, origine inconnue' }[m] + '</span>').join('') + '</div>' : '';
    if (!this._root.querySelector('[data-z="body"]')) this._root.innerHTML = '<style>' + window.__majPairCss + '.mh-q{flex:1;min-width:0;height:34px;border:0;outline:0;padding:0;background:transparent;color:var(--primary-text-color);font:inherit;font-size:16px}.mh-q::placeholder{color:var(--secondary-text-color);font-size:13px;opacity:1}.mh-q::-webkit-search-cancel-button{display:none}</style><div style="' + BOX + '"><div data-z="head"></div><div data-z="find" style="display:none;margin-top:8px"><div style="display:flex;align-items:center;gap:8px;padding:0 10px;border-radius:12px;border:1px solid var(--divider-color);background:var(--card-background-color);color:var(--secondary-text-color)">' + ic('mdi:magnify', 18) + '<input data-q class="mh-q" type="search" enterkeyhint="search" autocomplete="off" autocapitalize="none" spellcheck="false" aria-label="Chercher un élément" placeholder="Chercher un élément par son nom"><span data-act="qx" data-z="qx" role="button" aria-label="Effacer la recherche" style="display:none;cursor:pointer;padding:6px 0 6px 6px;touch-action:manipulation">' + ic('mdi:close', 18) + '</span></div><div data-z="sug"></div></div><div data-z="chips"></div><div data-z="body"></div></div>';
    const Z = k => this._root.querySelector('[data-z="' + k + '"]');
    Z('head').innerHTML = head; Z('chips').innerHTML = chipsF; Z('body').innerHTML = body + foot + legend;
    Z('find').style.display = sOn && nAll ? 'block' : 'none';
    Z('qx').style.display = this._q ? 'flex' : 'none';
    const sug = this._el ? '<span data-act="eltx" role="button" style="display:inline-flex;align-items:center;gap:6px;max-width:100%;box-sizing:border-box;cursor:pointer;touch-action:manipulation;padding:5px 8px 5px 12px;border-radius:14px;font-size:12px;font-weight:800;color:#fff;background:' + BLU + '"><span style="min-width:0;overflow-wrap:anywhere">Seulement ' + e(this._el.n) + '</span>' + ic('mdi:close', 15) + '</span>'
      : found && found.length > 1 ? found.slice(0, 8).map(o => '<span data-act="elt" data-k="' + e(o.k) + '" data-n="' + e(o.n) + '" role="button" style="max-width:100%;box-sizing:border-box;overflow-wrap:anywhere;cursor:pointer;touch-action:manipulation;padding:5px 11px;border-radius:14px;font-size:12px;font-weight:700;color:' + mixC(BLU) + ';background:color-mix(in srgb, ' + BLU + ' 14%, transparent)">' + e(o.n) + ' ' + o.c + '</span>').join('') + (found.length > 8 ? '<span style="font-size:11px;color:var(--secondary-text-color)">+ ' + (found.length - 8) + ' autres</span>' : '') : '';
    Z('sug').innerHTML = sug ? '<div style="display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-top:8px">' + sug + '</div>' : '';
    this._root.querySelectorAll('[data-body]').forEach(b => { if (b.style.display !== 'none') this._fillNotes(b); });
  }
}
/* diagnostic de blocage : la pile des fonctions en cours est écrite dans localStorage (écriture synchrone) ; si la vue se fige, la pile du blocage est relue et affichée au prochain chargement */
{
  const K = 'majtrace', S = [];
  try { const o = JSON.parse(localStorage.getItem(K) || '[]'); if (Array.isArray(o) && o.length) window.__majHang = o; } catch (e) { }
  /* écriture limitée : chaque écriture dans localStorage coûte cher sur téléphone, donc les fonctions appelées des centaines de fois par rendu (HOT) n'écrivent qu'au plus toutes les 150 ms */
  let lw = 0;
  const W = force => { const t = Date.now(); if (!force && t - lw < 150) return; lw = t; try { localStorage.setItem(K, JSON.stringify(S)); } catch (e) { } };
  const P = MajHistoCard.prototype, HOT = { _flags: 1, _stopped: 1, _notesHtml: 1, _dkNotes: 1 };
  ['_render', '_click', '_fillNotes', '_loadUp', '_dkResolve', '_loadNotes', '_notesHtml', '_dkNotes', '_fetch', '_dockMerge', '_bpMerge', '_dockSched', '_flags', '_stopped', '_analyse'].forEach(n => {
    const f = P[n];
    if (typeof f !== 'function') return;
    const hot = !!HOT[n];
    P[n] = function () {
      S.push(n + (!hot && arguments[0] && arguments[0].k ? ' ' + String(arguments[0].k).slice(0, 60) : '')); W(!hot);
      try { return f.apply(this, arguments); } finally { S.pop(); W(!hot); }
    };
  });
  const R = P._render;
  P._render = function () {
    const r = R.apply(this, arguments);
    if (window.__majHang && !this._bg && this.isConnected) {
      let d = this.querySelector('[data-hang]');
      if (!d) { d = document.createElement('div'); d.setAttribute('data-hang', '1'); this.appendChild(d); d.addEventListener('click', () => { window.__majHang = null; d.remove(); }); }
      d.style.cssText = 'margin:6px 0 0;padding:6px 10px;border-radius:10px;font-size:10.5px;line-height:1.4;cursor:pointer;color:var(--primary-text-color);background:color-mix(in srgb, hsl(6, 85%, 56%) 14%, transparent);overflow-wrap:anywhere';
      d.textContent = 'Blocage détecté à la dernière session, dans : ' + window.__majHang.join(' › ') + ' (touche pour effacer)';
    }
    return r;
  };
}
if (!customElements.get('maj-histo-card')) customElements.define('maj-histo-card', MajHistoCard);

(() => {
  const sch = [{"name": "title", "selector": {"text": {}}}, {"name": "days", "selector": {"number": {"min": 1, "max": 90, "mode": "box", "unit_of_measurement": "jours"}}, "default": 7}, {"name": "default_filter", "selector": {"select": {"mode": "dropdown", "options": [{"value": "all", "label": "Toutes"}, {"value": "sus", "label": "Suspectes"}, {"value": "rep", "label": "Répétées"}, {"value": "maj", "label": "Majeures"}, {"value": "man", "label": "Manuelles"}, {"value": "aut", "label": "Auto"}, {"value": "fbk", "label": "Avis demandé"}, {"value": "app", "label": "Apps"}]}}, "default": "all"}, {"name": "pair_hours", "selector": {"number": {"min": 0, "max": 48, "mode": "box", "unit_of_measurement": "h"}}, "default": 6}, {"name": "dock_time", "selector": {"time": {}}}, {"name": "dock_minutes", "selector": {"number": {"min": 0, "max": 240, "mode": "box", "unit_of_measurement": "min"}}, "default": 10}, {"name": "show_translate", "selector": {"boolean": {}}, "default": true}, {"name": "show_upstream", "selector": {"boolean": {}}, "default": true}, {"name": "show_search", "selector": {"boolean": {}}, "default": true}, {"name": "after_minutes", "selector": {"number": {"min": 0, "max": 240, "mode": "box", "unit_of_measurement": "min"}}, "default": 15}], lab = {"title": "Titre", "after_minutes": "Vérifier qu’un élément repart après sa mise à jour, au bout de", "show_search": "Afficher la recherche par nom", "pair_hours": "Regrouper une paire installée à moins de", "dock_time": "Heure des mises à jour automatiques (outil externe)", "dock_minutes": "Créneau des mises à jour automatiques Dockhand", "show_translate": "Proposer la traduction des changelogs (IA)", "show_upstream": "Afficher aussi le changelog du projet d’origine", "days": "Période affichée", "default_filter": "Filtre au chargement"}, hlp = {"dock_time": "Si un autre outil (Dockwatch…) installe à heure fixe et que Dockhand ne fait que détecter, mets ici son heure (ex. 02:00). Une mise à jour installée entre cette heure et le créneau ci-dessous est notée « Automatique ». Vide = se fier aux passages de Dockhand", "dock_minutes": "Une mise à jour Dockhand installée au plus tard ce nombre de minutes après la fin d’un passage planifié est notée « Automatique », sinon « À la main ». Augmente si tes mises à jour sont notées à la main alors que la planification a tourné", "pair_hours": "Application et intégration compagnon sur une seule ligne. 0 = ne pas regrouper", "days": "Nombre de jours d’historique", "default_filter": "Ignoré si aucune mise à jour ne correspond"};
  if (!customElements.get('maj-histo-card-editor')) customElements.define('maj-histo-card-editor', window.__majFltEditor(sch, lab, hlp, [{ value: 'all', label: 'Toutes' }, { value: 'pin', label: 'Épinglées' }, { value: 'sus', label: 'Suspectes' }, { value: 'rep', label: 'Répétées' }, { value: 'maj', label: 'Majeures' }, { value: 'man', label: 'Manuelles' }, { value: 'aut', label: 'Auto' }, { value: 'fxi', label: 'Corrige une installée' }, { value: 'fxu', label: 'Problème évité' }, { value: 'fbk', label: 'Avis demandé' }, { value: 'app', label: 'Apps' }, { value: 'oth', label: 'Autres' }, { value: 'dk', label: 'Dockhand' }, { value: 'err', label: 'Échecs' }], false));
  MajHistoCard.getConfigElement = () => document.createElement('maj-histo-card-editor');
})();

window.customCards = window.customCards || [];
window.customCards.push({ type: 'maj-histo-card', name: 'Historique des mises à jour', description: 'Mises à jour installées sur les derniers jours' });

}

/* ===== deprec ===== */
{
const MD_FR = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const MD_RED = 'hsl(6, 85%, 56%)', MD_AMB = 'hsl(38, 95%, 50%)', MD_BLU = 'hsl(205, 85%, 55%)', MD_GRN = 'hsl(135, 55%, 42%)', MD_GRY = 'hsl(220, 10%, 55%)';
const MD_FIX = { upd: ['Mettre à jour', MD_GRN, 'mdi:package-up', 'Une mise à jour est disponible : elle peut contenir le correctif.'], aut: ['Attendre l’auteur', MD_AMB, 'mdi:account-clock-outline', 'Déjà à jour : le correctif doit venir de l’auteur.'], sig: ['Signaler à l’auteur', MD_GRY, 'mdi:message-alert-outline', 'Aucune mise à jour suivie pour ce composant : à signaler à l’auteur.'], cfg: ['À modifier chez toi', MD_BLU, 'mdi:file-cog-outline', 'Le correctif est dans ta configuration (automatisation, script, carte…).'], gui: ['Réparation guidée', 'hsl(188, 70%, 42%)', 'mdi:auto-fix', 'Home Assistant propose un assistant de réparation.'], man: ['Réparation à faire', 'hsl(280, 60%, 58%)', 'mdi:wrench-outline', 'Réparation à traiter à la main (voir le détail).'] };
class MajDeprecCard extends HTMLElement {
  setConfig(c) { this._c = Object.assign({}, c || {}); this._open = this._open || {}; }
  getCardSize() { return 6; }
  getGridOptions() { return { columns: 'full', min_columns: 6 }; }
  static getStubConfig() { return {}; }
  set hass(h) {
    this._hass = h;
    if (!this._wired) { this._wired = true; this.addEventListener('click', ev => this._click(ev)); }
    if (!this._loading && (!this._data || Date.now() - (this._last || 0) > 300000)) this._load();
    const sig = Object.keys(h.states).filter(i => i.indexOf('update.') === 0 && h.states[i].state === 'on').join(',');
    if (sig !== this._sig) { this._sig = sig; this._render(); }
  }
  connectedCallback() { if (this._hass) this._render(); }
  _isDep(i) { return !!i.breaks_in_ha_version || /deprecat/i.test(String(i.issue_id) + ' ' + String(i.translation_key || '')); }
  async _load() {
    this._loading = true;
    const h = this._hass, d = { log: [], rep: [], loc: {}, err: [] };
    try { d.log = (await h.callWS({ type: 'system_log/list' })) || []; } catch (e) { d.err.push('journal : ' + window.__majErr(e)); }
    try { const r = await h.callWS({ type: 'repairs/list_issues' }); d.rep = (r && r.issues) || []; } catch (e) { d.err.push('réparations : ' + window.__majErr(e)); }
    const doms = d.rep.filter(i => this._isDep(i)).map(i => i.domain).filter((x, k, a) => a.indexOf(x) === k);
    for (let k = 0; k < doms.length; k++) { try { d.loc[doms[k]] = await h.loadBackendTranslation('issues', doms[k]); } catch (e) { } }
    this._data = d; this._last = Date.now(); this._loading = false;
    this._render();
  }
  _esc(x) { return String(x == null ? '' : x).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'); }
  _ic(i, s) { return '<span style="display:inline-flex;flex:none;align-items:center;justify-content:center;width:' + s + 'px;height:' + s + 'px;line-height:0"><ha-icon icon="' + i + '" style="display:flex;width:' + s + 'px;height:' + s + 'px;--mdc-icon-size:' + s + 'px"></ha-icon></span>'; }
  _mix(c) { return 'color-mix(in srgb, ' + c + ' 85%, var(--primary-text-color))'; }
  _norm(x) { return String(x || '').toLowerCase().replace(/[^a-z0-9]/g, ''); }
  _ym(v) { const m = String(v || '').match(/(\d{4})\.(\d{1,2})/); return m ? { y: Number(m[1]), m: Number(m[2]), v: m[1] + '.' + Number(m[2]) } : null; }
  _what(m) {
    let r;
    if ((r = m.match(/(sets|reads?) `DeviceInfo\['(\w+)'\]`/))) return ['Renseigne DeviceInfo[\'' + r[2] + '\'] comme un dictionnaire', 'L’auteur doit renseigner cet attribut sur l’objet DeviceInfo.'];
    if ((r = m.match(/calls `DeviceInfo[.]get\('(\w+)'\)`/))) return ['Lit DeviceInfo.get(\'' + r[1] + '\')', 'L’auteur doit lire l’attribut directement.'];
    if (/deprecated `via_device`/.test(m)) return ['Paramètre via_device obsolète', 'L’auteur doit utiliser via_device_id.'];
    if ((r = m.match(/deprecated alias (\w+) was used/))) { const u = m.match(/Use ([\w.]+) instead/); return ['Alias obsolète ' + r[1], u ? 'L’auteur doit utiliser ' + u[1] + '.' : 'À signaler à l’auteur.']; }
    if ((r = m.match(/deprecated constant (\w+)/))) return ['Constante obsolète ' + r[1], 'À signaler à l’auteur.'];
    if ((r = m.match(/provides the deprecated (\w+)/))) { const u = m.match(/use (\w+) instead/); return ['Propriété obsolète ' + r[1], u ? 'L’auteur doit utiliser ' + u[1] + '.' : 'À signaler à l’auteur.']; }
    if (/Reloading a config entry by target/.test(m)) return ['Rechargement d’une intégration par cible (entity_id)', 'Dans l’action homeassistant.reload_config_entry, remplace la cible par le paramètre entry_id.'];
    return [m.replace(/\s+/g, ' ').slice(0, 150), ''];
  }
  _items() {
    const h = this._hass, d = this._data || { log: [], rep: [], loc: {} }, out = {}, cur = this._ym(h.config && h.config.version) || { y: 2026, m: 12 };
    const mo = dl => dl ? (dl.y - cur.y) * 12 + (dl.m - cur.m) : null;
    d.log.forEach(en => {
      if (/marketplace/.test(String(en.name))) return;
      (en.message || []).forEach(m => {
        m = String(m);
        if (!/deprecat|will stop working|will be removed/i.test(m)) return;
        const vm = m.match(/(?:Home Assistant|HA Core)\s+(\d{4}\.\d{1,2}(?:\.\d+)?)/), dl = vm ? this._ym(vm[1]) : null;
        let who = '', kind = 'custom', r;
        if ((r = m.match(/custom integration '([^']+)'/))) who = r[1];
        else if ((r = m.match(/author of the '([^']+)'/))) who = r[1];
        else if ((r = m.match(/was used from ([\w_]+)/))) who = r[1];
        else if ((r = String(en.name).match(/^custom_components[.]([\w_]+)/))) who = r[1];
        else if ((r = m.match(/Called from ([\w.]+)/))) { who = r[1]; kind = 'config'; }
        else who = (en.integrations && en.integrations[0]) || String(en.name).split('.').pop();
        const key = kind + '|' + who + '|' + (dl ? dl.v : '?');
        const g = out[key] = out[key] || { key: key, kind: kind, who: who, dl: dl, whats: [], hints: [], url: '', count: 0, rep: null };
        const w = this._what(m);
        if (g.whats.indexOf(w[0]) < 0) { g.whats.push(w[0]); if (w[1] && g.hints.indexOf(w[1]) < 0) g.hints.push(w[1]); }
        const u = m.match(/(https:[/][/]github[.]com[/][^\s,]+[/]issues)/);
        if (u && !g.url) g.url = u[1];
        g.count += Number(en.count || 1);
      });
    });
    d.rep.filter(i => this._isDep(i)).forEach(i => {
      const L = d.loc[i.domain], ph = i.translation_placeholders || {}, k = i.translation_key || i.issue_id;
      let title = '', desc = '';
      try { if (L) { title = L('component.' + i.domain + '.issues.' + k + '.title', ph) || ''; desc = L('component.' + i.domain + '.issues.' + k + '.description', ph) || ''; } } catch (e) { }
      const dl = i.breaks_in_ha_version ? this._ym(i.breaks_in_ha_version) : null;
      const key = 'rep|' + i.domain + '|' + i.issue_id;
      const who = i.issue_domain || i.domain;
      out[key] = { key: key, kind: 'rep', who: who, dl: dl, whats: [title || String(i.issue_id).replace(/_/g, ' ')], hints: [desc.replace(/[*`_]/g, '').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/\s+/g, ' ').trim()], url: i.learn_more_url || '', count: 1, rep: i };
    });
    const ups = Object.keys(h.states).filter(i => i.indexOf('update.') === 0).map(i => h.states[i]);
    const arr = Object.keys(out).map(k => out[k]);
    arr.forEach(g => {
      g.mo = mo(g.dl);
      if (g.kind === 'custom') {
        const n = this._norm(g.who);
        g.upd = n.length >= 4 ? ups.filter(s => { const a = s.attributes || {}; return this._norm(s.entity_id.slice(7)).indexOf(n) >= 0 || this._norm(a.title).indexOf(n) >= 0 || this._norm(a.friendly_name).indexOf(n) >= 0 || this._norm(String(a.release_url || '').split('/').slice(3, 5).join('')).indexOf(n) >= 0; })[0] || null : null;
      }
    });
    arr.sort((a, b) => ((a.mo === null ? 9999 : a.mo) - (b.mo === null ? 9999 : b.mo)) || String(a.who).localeCompare(String(b.who)));
    return arr;
  }
  _fix(g) {
    if (g.kind === 'custom') return g.upd && g.upd.state === 'on' ? 'upd' : (g.upd ? 'aut' : 'sig');
    if (g.kind === 'config') return 'cfg';
    return g.rep && g.rep.is_fixable ? 'gui' : 'man';
  }
  _urg(g) {
    if (g.mo === null) return { c: MD_GRY, l: 'Sans échéance' };
    if (g.mo <= 3) return { c: MD_RED, l: 'Urgent' };
    if (g.mo <= 7) return { c: MD_AMB, l: 'À prévoir' };
    return { c: MD_BLU, l: 'Plus tard' };
  }
  _render() {
    if (!this._hass) return;
    window.__majRead.subs.add(this); window.__majRead.load();
    const e = this._esc.bind(this), mx = this._mix.bind(this), ic = this._ic.bind(this);
    const BOX = 'border-radius:14px;padding:10px 12px;background:color-mix(in srgb, var(--primary-text-color) 5%, var(--card-background-color));border:1px solid var(--divider-color)';
    const items = this._data ? this._items() : [];
    const ig = x => x.rep && x.rep.ignored;
    const cnt = { u: 0, p: 0, l: 0 }; items.forEach(g => { const u = this._urg(g); if (u.c === MD_RED) cnt.u++; else if (u.c === MD_AMB) cnt.p++; else cnt.l++; });
    const mine = items.filter(g => g.kind === 'config' || g.kind === 'rep').length, theirs = items.filter(g => g.kind === 'custom').length;
    const FT = this._ft || this._c.default_filter || '', ftc = {}; items.forEach(g => { const k = this._fix(g); ftc[k] = (ftc[k] || 0) + 1; });
    const fixed = FT && ftc[FT] ? items.filter(g => this._fix(g) === FT) : items;
    const rkD = g => 'dep:' + g.key + '@' + (g.dl ? g.dl.v : '');
    const nRd = fixed.filter(g => window.__majRead.has(rkD(g))).length, nUn = fixed.length - nRd;
    const RDF = this._rd === 'unread' || this._rd === 'read' ? this._rd : (this._c.default_read === 'unread' || this._c.default_read === 'read' ? this._c.default_read : '');
    const shown = RDF === 'unread' ? fixed.filter(g => !window.__majRead.has(rkD(g))) : (RDF === 'read' ? fixed.filter(g => window.__majRead.has(rkD(g))) : fixed);
    const chip = (t, c) => '<span style="display:inline-block;padding:1px 8px;border-radius:9px;font-size:11px;font-weight:800;white-space:nowrap;background:color-mix(in srgb, ' + c + ' 16%, transparent);color:' + mx(c) + '">' + e(t) + '</span>';
    const btn = (act, txt, icn, c, extra) => '<span data-act="' + act + '" ' + (extra || '') + ' style="cursor:pointer;user-select:none;touch-action:manipulation;display:inline-flex;align-items:center;gap:4px;padding:4px 10px;border-radius:14px;font-size:11.5px;font-weight:800;color:' + mx(c) + ';background:color-mix(in srgb, ' + c + ' 14%, transparent);border:1px solid color-mix(in srgb, ' + c + ' 30%, transparent)">' + ic(icn, 14) + e(txt) + '</span>';
    const c0 = !this._data ? MD_GRY : (cnt.u ? MD_RED : (cnt.p ? MD_AMB : (items.length ? MD_BLU : MD_GRN)));
    const sub = !this._data ? 'Lecture du journal et des réparations…' : (items.length ? items.length + ' dépréciation' + (items.length > 1 ? 's' : '') + ' · ' + mine + ' à corriger chez toi · ' + theirs + ' côté auteur' : 'Aucune dépréciation détectée');
    let body = '<div style="display:flex;align-items:center;gap:10px"><span style="width:34px;height:34px;border-radius:17px;flex:none;display:flex;align-items:center;justify-content:center;background:color-mix(in srgb, ' + c0 + ' 16%, transparent);color:' + mx(c0) + '">' + ic('spook:shape-clock', 20) + '</span><div style="min-width:0;flex:1"><div style="font-size:11px;font-weight:800;letter-spacing:.4px;text-transform:uppercase;color:var(--secondary-text-color)">' + window.__majE(this._c.title || 'Dépréciations') + '</div><div style="font-size:12px;color:var(--secondary-text-color);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + e(sub) + '</div></div>' + btn('rf', this._loading ? '…' : 'Actualiser', 'mdi:refresh', MD_BLU) + '</div>';
    if (items.length) body += '<div style="display:flex;flex-wrap:wrap;gap:5px;margin-top:8px">' + (cnt.u ? chip(cnt.u + ' urgente' + (cnt.u > 1 ? 's' : '') + ' (≤ 3 mois)', MD_RED) : '') + (cnt.p ? chip(cnt.p + ' à prévoir (≤ 7 mois)', MD_AMB) : '') + (cnt.l ? chip(cnt.l + ' plus tard', MD_BLU) : '') + '</div>';
    if (items.length && this._c.show_filters !== false) body += '<div style="display:flex;flex-wrap:wrap;gap:5px;margin-top:6px">' + ['upd', 'aut', 'sig', 'cfg', 'gui', 'man'].filter(k => ftc[k] && !window.__majHid(this._c, k)).map(k => { const f = MD_FIX[k], on = FT === k; return '<span data-act="ft" data-f="' + (on ? '' : k) + '" title="' + e(f[3]) + '" style="cursor:pointer;user-select:none;touch-action:manipulation;display:inline-flex;align-items:center;gap:3px;padding:2px 9px 2px 6px;border-radius:12px;font-size:11px;font-weight:800;color:' + (on ? '#fff' : mx(f[1])) + ';background:' + (on ? f[1] : 'color-mix(in srgb, ' + f[1] + ' 16%, transparent)') + '">' + ic(f[2], 13) + e(f[0]) + ' ' + ftc[k] + '</span>'; }).join('') + '</div>';
    if (items.length && this._c.show_filters !== false) {
      const rc = (k, t, n, col) => !window.__majHid(this._c, k) && (n || RDF === k) ? '<span data-act="rd" data-f="' + (RDF === k ? '' : k) + '" style="cursor:pointer;user-select:none;touch-action:manipulation;padding:3px 10px;border-radius:13px;font-size:11px;font-weight:800;white-space:nowrap;color:' + (RDF === k ? '#fff' : mx(col)) + ';background:' + (RDF === k ? col : 'color-mix(in srgb, ' + col + ' 12%, transparent)') + ';border:1px solid color-mix(in srgb, ' + col + ' 40%, transparent)">' + t + ' ' + n + '</span>' : '';
      const rh = rc('unread', 'Non lues', nUn, MD_BLU) + rc('read', 'Lues', nRd, MD_GRY);
      if (rh) body += '<div style="display:flex;flex-wrap:wrap;align-items:center;gap:5px;margin-top:6px"><span style="font-size:10px;font-weight:800;letter-spacing:.4px;text-transform:uppercase;color:var(--secondary-text-color)">Lecture</span>' + rh + '</div>';
    }
    if (shown.length) body += window.__majReadAllBar(null, 'dep', shown.map(g => 'dep:' + g.key + '@' + (g.dl ? g.dl.v : '')), this._c);
    if (this._data && this._data.err.length) body += '<div style="margin-top:6px;font-size:11px;color:var(--error-color)">Lecture partielle : ' + e(this._data.err.join(' · ')) + '</div>';
    const KL = { custom: ['Intégration personnalisée', 'mdi:puzzle-outline'], config: ['Ta configuration', 'mdi:file-cog-outline'], rep: ['Réparation Home Assistant', 'mdi:wrench-outline'] };
    shown.forEach((g, i) => {
      const u = this._urg(g), kl = KL[g.kind], op = !!this._open[g.key];
      const fk = MD_FIX[this._fix(g)];
      const rk0 = 'dep:' + g.key + '@' + (g.dl ? g.dl.v : '');
      const fxb = '<div style="display:flex;flex-wrap:wrap;gap:4px;margin-top:3px;align-items:center">' + '<span title="' + e(fk[3]) + '" style="display:inline-flex;align-items:center;gap:3px;padding:0 6px 0 4px;border-radius:8px;font-size:9.5px;font-weight:800;line-height:15px;color:' + mx(fk[1]) + ';background:color-mix(in srgb, ' + fk[1] + ' 16%, transparent)">' + ic(fk[2], 11) + e(fk[0]) + '</span>' + (ig(g) ? '<span style="padding:0 6px;border-radius:8px;font-size:9.5px;font-weight:800;line-height:15px;color:var(--secondary-text-color);background:color-mix(in srgb, var(--primary-text-color) 8%, transparent)">Ignorée</span>' : '') + window.__majActs({ read: rk0 }) + '</div>';
      const when = g.dl ? MD_FR[g.dl.m - 1] + ' ' + g.dl.y + (g.mo <= 0 ? ' · échéance atteinte' : ' · dans ' + g.mo + ' mois') : '';
      let st = '', stc = MD_GRY;
      if (g.kind === 'custom') {
        const a = g.upd && g.upd.attributes;
        if (g.upd && g.upd.state === 'on') { st = 'Une mise à jour est disponible (' + e(a.installed_version) + ' → ' + e(a.latest_version) + ') : elle peut contenir le correctif.'; stc = MD_GRN; }
        else if (g.upd) { st = 'Déjà à jour (' + e(a.installed_version) + ') : l’auteur n’a pas encore corrigé.'; stc = MD_AMB; }
        else { st = 'Aucune mise à jour suivie pour ce composant : à signaler à l’auteur.'; stc = MD_GRY; }
      } else if (g.kind === 'config') { st = 'À corriger dans ta configuration : ' + e(g.who) + '.'; stc = MD_AMB; }
      else { st = ig(g) ? 'Réparation ignorée : à traiter avant l’échéance.' : 'Réparation ouverte.'; stc = ig(g) ? MD_AMB : MD_RED; }
      const hint = g.hints.filter(x => x).map(x => '<div style="font-size:11.5px;color:var(--primary-text-color);padding:1px 0">' + e(x) + '</div>').join('');
      const acts = (g.url ? btn('open', g.kind === 'custom' ? 'Signaler à l’auteur' : 'En savoir plus', 'mdi:open-in-new', MD_BLU, 'data-url="' + e(g.url) + '"') : '') + (g.upd ? btn('info', 'Mise à jour', 'mdi:package-up', MD_GRN, 'data-id="' + e(g.upd.entity_id) + '"') : '') + (g.rep ? btn('ig', ig(g) ? 'Réactiver' : 'Ignorer', ig(g) ? 'mdi:wrench-outline' : 'spook:wrench-off', MD_GRY, 'data-dom="' + e(g.rep.domain) + '" data-iss="' + e(g.rep.issue_id) + '" data-on="' + (ig(g) ? 0 : 1) + '"') + btn('nav', 'Réparations', 'mdi:wrench-outline', MD_BLU, 'data-url="/config/repairs"') : '');
      body += '<div style="' + (i ? 'border-top:1px solid var(--divider-color);' : 'margin-top:8px;') + 'border-left:3px solid ' + u.c + ';padding-left:8px;' + window.__majReadRow(window.__majRead.has(rk0)) + 'margin-top:' + (i ? '1px' : '8px') + '">'
        + '<div data-act="tog" data-k="' + e(g.key) + '" style="cursor:pointer;display:flex;align-items:center;gap:10px;padding:8px 0;user-select:none;touch-action:manipulation">'
        + '<span style="width:28px;height:28px;border-radius:14px;flex:none;display:flex;align-items:center;justify-content:center;background:color-mix(in srgb, ' + u.c + ' 16%, transparent);color:' + mx(u.c) + '">' + ic(kl[1], 16) + '</span>'
        + '<div style="min-width:0;flex:1"><div style="font-size:13px;font-weight:700;color:var(--primary-text-color);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + e(g.kind === 'rep' ? g.whats[0] : g.who) + (ig(g) ? ' <span style="font-weight:600;color:var(--secondary-text-color)">(ignorée)</span>' : '') + '</div>'
        + '<div style="font-size:11px;color:var(--secondary-text-color);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + e(kl[0]) + (g.kind === 'rep' ? ' · ' + e(g.who) : ' · ' + g.whats.length + ' point' + (g.whats.length > 1 ? 's' : '')) + '</div>' + fxb + '</div>'
        + '<div style="flex:none;text-align:right"><div style="font-size:11.5px;font-weight:800;color:' + mx(u.c) + '">' + e(g.dl ? g.dl.v : '—') + '</div><div style="font-size:10px;color:var(--secondary-text-color)">' + e(when || u.l) + '</div></div>'
        + '<span class="mdp-chev" style="color:var(--secondary-text-color);display:flex;transform:' + (op ? 'rotate(180deg)' : 'none') + '">' + ic('mdi:chevron-down', 20) + '</span></div>'
        + '<div data-body="' + e(g.key) + '" style="display:' + (op ? 'block' : 'none') + ';padding:0 0 10px 38px">'
        + '<div style="margin-bottom:6px;padding:6px 8px;border-radius:10px;background:color-mix(in srgb, ' + stc + ' 12%, transparent);font-size:11.5px;font-weight:700;color:var(--primary-text-color)">' + ic('mdi:wrench-clock', 14) + ' ' + st + '</div>'
        + (g.kind === 'rep' ? '' : g.whats.map(w => '<div style="font-size:11.5px;color:var(--primary-text-color);display:flex;gap:5px;padding:1px 0"><span>•</span><span style="min-width:0;word-break:break-word">' + e(w) + '</span></div>').join(''))
        + (hint ? '<div style="margin-top:4px">' + hint + '</div>' : '')
        + (g.count > 1 && g.kind !== 'rep' ? '<div style="margin-top:3px;font-size:10.5px;color:var(--secondary-text-color)">' + g.count + ' occurrences depuis le dernier démarrage</div>' : '')
        + '<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px">' + acts + '</div></div></div>';
    });
    if (this._data && !items.length) body += '<div style="margin-top:8px;font-size:12px;color:var(--secondary-text-color)">Rien à signaler dans le journal ni dans les réparations.</div>';
    body += '<div style="margin-top:8px;padding-top:6px;border-top:1px solid var(--divider-color);font-size:10.5px;color:var(--secondary-text-color)">Sources : avertissements du journal depuis le dernier démarrage de Home Assistant, et réparations (y compris ignorées). Une dépréciation qui n’a pas encore été exécutée n’apparaît pas.</div>';
    this.innerHTML = '<div style="' + BOX + '">' + body + '</div>';
  }
  async _click(ev) {
    const t = ev.target && ev.target.closest ? ev.target.closest('[data-act]') : null;
    if (!t) return;
    const a = t.getAttribute('data-act');
    if (a === 'read') { window.__majRead.toggle(t.getAttribute('data-k')); return; }
    if (a === 'readall') { window.__majReadAllRun(t.getAttribute('data-k'), t.getAttribute('data-on') === '1', this._hass); return; }
    if (a === 'tog') {
      const k = t.getAttribute('data-k'), b = Array.prototype.filter.call(this.querySelectorAll('[data-body]'), x => x.getAttribute('data-body') === k)[0];
      if (!b) return;
      const op = b.style.display === 'none';
      b.style.display = op ? 'block' : 'none';
      this._open[k] = op;
      const ch = t.querySelector('.mdp-chev'); if (ch) ch.style.transform = op ? 'rotate(180deg)' : 'none';
    } else if (a === 'ft') { this._ft = t.getAttribute('data-f') || ''; this._render(); }
    else if (a === 'rd') { this._rd = t.getAttribute('data-f') || ''; this._render(); }
    else if (a === 'rf') { if (!this._loading) this._load(); }
    else if (a === 'open') window.open(t.getAttribute('data-url'), '_blank', 'noopener');
    else if (a === 'nav') { window.history.pushState(null, '', t.getAttribute('data-url')); window.dispatchEvent(new CustomEvent('location-changed', { detail: { replace: false } })); }
    else if (a === 'info') { const x = new Event('hass-more-info', { bubbles: true, composed: true }); x.detail = { entityId: t.getAttribute('data-id') }; t.dispatchEvent(x); }
    else if (a === 'ig') {
      try { await this._hass.callWS({ type: 'repairs/ignore_issue', domain: t.getAttribute('data-dom'), issue_id: t.getAttribute('data-iss'), ignore: t.getAttribute('data-on') === '1' }); } catch (e) { }
      this._load();
    }
  }
}
if (!customElements.get('maj-deprec-card')) customElements.define('maj-deprec-card', MajDeprecCard);

(() => {
  const sch = [{"name": "title", "selector": {"text": {}}}, {"name": "default_filter", "selector": {"select": {"mode": "dropdown", "options": [{"value": "", "label": "Tous"}, {"value": "upd", "label": "Mettre à jour"}, {"value": "aut", "label": "Attendre l’auteur"}, {"value": "sig", "label": "Signaler à l’auteur"}, {"value": "cfg", "label": "À modifier chez toi"}, {"value": "gui", "label": "Réparation guidée"}, {"value": "man", "label": "Réparation à faire"}]}}, "default": ""}], lab = {"title": "Titre", "default_filter": "Correctif affiché au chargement"}, hlp = {"default_filter": "Ignoré si aucun élément ne correspond"};
  if (!customElements.get('maj-deprec-card-editor')) customElements.define('maj-deprec-card-editor', window.__majFltEditor(sch, lab, hlp, [{ value: 'upd', label: 'Mettre à jour' }, { value: 'aut', label: 'Attendre l’auteur' }, { value: 'sig', label: 'Signaler à l’auteur' }, { value: 'cfg', label: 'À modifier chez toi' }, { value: 'gui', label: 'Réparation guidée' }, { value: 'man', label: 'Réparation à faire' }, { value: 'unread', label: 'Non lues' }, { value: 'read', label: 'Lues' }], false, true));
  MajDeprecCard.getConfigElement = () => document.createElement('maj-deprec-card-editor');
})();

window.customCards = window.customCards || [];
window.customCards.push({ type: 'maj-deprec-card', name: 'Dépréciations', description: 'Éléments dépréciés, échéance de suppression et correctif nécessaire' });

}

/* ===== trends ===== */
{
const MT = { BLU: 'hsl(205, 85%, 55%)', PUR: 'hsl(280, 60%, 58%)', AMB: 'hsl(38, 95%, 50%)', GRN: 'hsl(135, 55%, 42%)', RED: 'hsl(6, 85%, 56%)', GRY: 'hsl(220, 10%, 55%)', TEAL: 'hsl(188, 70%, 42%)' };
const mtMix = c => 'color-mix(in srgb, ' + c + ' 85%, var(--primary-text-color))';
class MajTrendsCard extends HTMLElement {
  setConfig(c) {
    this._c = Object.assign({}, c || {});
    if (!this._root) { this._root = document.createElement('div'); this.appendChild(this._root); this._root.addEventListener('click', ev => this._click(ev)); }
    this._d = this._d || null;
    this._t = 0;
    this._render();
  }
  getCardSize() { return 6; }
  getGridOptions() { return { columns: 'full', min_columns: 6 }; }
  static getStubConfig() { return {}; }
  set hass(h) {
    this._hass = h;
    if (Date.now() - (this._t || 0) > 600000) { this._t = Date.now(); this._load(); }
  }
  connectedCallback() { if (this._hass && Date.now() - (this._t || 0) > 600000) { this._t = Date.now(); this._load(); } }
  async _load() {
    const h = this._hass, G = window.__majGH;
    try {
      if (!G || !(await G.up())) { this._d = { off: true }; this._render(); return; }
      const m = Math.max(1, Math.min(60, Number(this._c.months) || 12));
      this._d = await h.callWS({ type: 'maj_watch/insights', months: m });
    } catch (e) { this._d = { err: window.__majErr(e) }; }
    this._render();
  }
  _flash(ok, text) {
    this._msg = { ok: ok, text: text };
    this._render();
    clearTimeout(this._mt);
    this._mt = setTimeout(() => { this._msg = null; this._render(); }, 12000);
  }
  _esc(x) { return window.__majE(x); }
  _ic(i, s, c) { return '<span style="display:inline-flex;flex:none;align-items:center;justify-content:center;width:' + s + 'px;height:' + s + 'px;line-height:0' + (c ? ';color:' + c : '') + '"><ha-icon icon="' + i + '" style="display:flex;--mdc-icon-size:' + s + 'px;width:' + s + 'px;height:' + s + 'px"></ha-icon></span>'; }
  _circ(c, i, s) { return '<span style="width:' + s + 'px;height:' + s + 'px;border-radius:' + s / 2 + 'px;flex:none;display:flex;align-items:center;justify-content:center;background:color-mix(in srgb, ' + c + ' 20%, transparent);color:' + mtMix(c) + '">' + this._ic(i, Math.round(s * 0.58)) + '</span>'; }
  _lab(t) { return '<div style="margin:12px 0 4px;font-size:10px;font-weight:800;letter-spacing:.4px;text-transform:uppercase;color:var(--secondary-text-color)">' + this._esc(t) + '</div>'; }
  _pill(t, c) { return '<span style="display:inline-flex;align-items:center;padding:0 6px;border-radius:8px;font-size:9.5px;font-weight:800;line-height:15px;white-space:nowrap;color:' + mtMix(c) + ';background:color-mix(in srgb, ' + c + ' 16%, transparent)">' + this._esc(t) + '</span>'; }
  _btn(act, t, icon, c, extra) { return '<span data-act="' + act + '" ' + (extra || '') + ' style="cursor:pointer;user-select:none;touch-action:manipulation;display:inline-flex;align-items:center;gap:5px;padding:5px 11px;border-radius:14px;font-size:11.5px;font-weight:800;color:#fff;background:' + c + '">' + this._ic(icon, 14) + this._esc(t) + '</span>'; }
  _dur(d) { return d < 1 ? 'aujourd’hui' : d < 60 ? d + ' j' : d < 730 ? Math.round(d / 30.5) + ' mois' : Math.round(d / 365) + ' ans'; }
  _history(d) {
    const ev = d.events || [], top = Math.max(3, Math.min(20, Number(this._c.top) || 5)), months = Math.max(1, Math.min(60, Number(this._c.months) || 12));
    const since = d.since ? new Date(d.since * 1000).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
    let h = this._lab('Mises à jour installées (' + months + ' mois)');
    if (!ev.length) return h + '<div style="font-size:12px;color:var(--secondary-text-color)">Aucune mise à jour enregistrée pour l’instant' + (since ? ' (relevé depuis le ' + since + ')' : '') + '.</div>';
    const now = new Date(d.now * 1000), by = {}, cnt = {};
    ev.forEach(e => { const t = new Date(e.t * 1000), k = t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0'); by[k] = (by[k] || 0) + 1; (cnt[e.id] = cnt[e.id] || { n: 0, name: e.n, last: 0, first: e.t }).n++; cnt[e.id].last = Math.max(cnt[e.id].last, e.t); cnt[e.id].first = Math.min(cnt[e.id].first, e.t); });
    const keys = []; for (let i = Math.min(months, 12) - 1; i >= 0; i--) { const t = new Date(now.getFullYear(), now.getMonth() - i, 1); keys.push(t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0')); }
    const mx = Math.max.apply(null, keys.map(k => by[k] || 0).concat([1]));
    h += '<div style="display:flex;align-items:flex-end;gap:3px;height:56px;margin:2px 0 2px">' + keys.map(k => '<div title="' + this._esc(k + ' : ' + (by[k] || 0)) + '" style="flex:1;min-width:0;height:' + Math.max(2, Math.round(((by[k] || 0) / mx) * 52)) + 'px;border-radius:3px 3px 0 0;background:' + (by[k] ? MT.BLU : 'color-mix(in srgb, var(--primary-text-color) 12%, transparent)') + '"></div>').join('') + '</div>';
    h += '<div style="display:flex;gap:3px">' + keys.map(k => '<div style="flex:1;min-width:0;text-align:center;font-size:9px;color:var(--secondary-text-color)">' + k.slice(5) + '</div>').join('') + '</div>';
    h += '<div style="margin-top:6px;font-size:12px;color:var(--secondary-text-color)"><b style="color:var(--primary-text-color)">' + ev.length + '</b> mise' + (ev.length > 1 ? 's' : '') + ' à jour sur <b style="color:var(--primary-text-color)">' + Object.keys(cnt).length + '</b> élément' + (Object.keys(cnt).length > 1 ? 's' : '') + (since ? ' · relevé depuis le ' + this._esc(since) : '') + '</div>';
    const rows = Object.keys(cnt).map(k => cnt[k]).sort((a, b) => b.n - a.n || b.last - a.last).slice(0, top);
    h += this._lab('Les plus mis à jour');
    h += rows.map(r => { const span = Math.max(1, (r.last - r.first) / 86400), every = r.n > 1 ? Math.round(span / (r.n - 1)) : 0; return '<div style="display:flex;align-items:center;gap:8px;padding:4px 0;border-bottom:1px solid var(--divider-color)"><div style="min-width:0;flex:1;font-size:12.5px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + this._esc(r.name) + '</div>' + this._pill(r.n + '×', MT.BLU) + (every ? this._pill('tous les ~' + every + ' j', MT.GRY) : '') + this._pill('dernière il y a ' + this._dur(Math.round((d.now - r.last) / 86400)), MT.GRY) + '</div>'; }).join('');
    return h;
  }
  _trend(d) {
    const T = d.trend || {}, nowD = Math.floor(d.now / 86400), top = Math.max(3, Math.min(20, Number(this._c.top) || 5)), slow = [], back = [];
    let ready = 0;
    Object.keys(T).forEach(repo => {
      const s = (T[repo] || []).slice().sort((a, b) => a[0] - b[0]);
      if (s.length < 2) return;
      const last = s[s.length - 1];
      let ref = null; s.forEach(x => { if (x[0] <= nowD - 56) ref = x; });
      if (!ref || !last[1] || !ref[1]) return;
      ready++;
      const ageNow = nowD - last[1], ageRef = ref[0] - ref[1];
      if (ageNow >= 90 && ageRef < 45) slow.push({ repo: repo, age: ageNow, was: ageRef });
      else if (ageRef >= 120 && last[1] > ref[1] + 14) back.push({ repo: repo, age: ageNow, was: ageRef });
    });
    let h = this._lab('Tendances des dépôts');
    const first = Object.keys(T).reduce((m, k) => Math.min(m, ((T[k] || [])[0] || [nowD])[0]), nowD);
    if (!ready) return h + '<div style="font-size:12px;color:var(--secondary-text-color)">Les tendances demandent au moins 8 semaines de relevés' + (Object.keys(T).length ? ' (premier relevé il y a ' + (nowD - first) + ' j)' : ' et un jeton GitHub (relevés GraphQL)') + '.</div>';
    const list = (arr, c, ic, t) => arr.length ? '<div style="margin-top:6px;display:flex;align-items:center;gap:6px;font-size:11.5px;font-weight:800;color:' + mtMix(c) + '">' + this._ic(ic, 15, mtMix(c)) + this._esc(t) + ' (' + arr.length + ')</div>' + arr.sort((a, b) => b.age - a.age).slice(0, top).map(r => '<div style="display:flex;align-items:center;gap:8px;padding:3px 0 3px 21px"><div style="min-width:0;flex:1;font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + this._esc(r.repo) + '</div>' + this._pill('dernier commit : ' + this._dur(r.age), c) + '</div>').join('') : '';
    h += list(slow, MT.AMB, 'mdi:trending-down', 'Ralentissent (actifs puis plus de commit depuis 3 mois)') + list(back, MT.GRN, 'mdi:trending-up', 'Reprennent (inactifs puis nouveaux commits)');
    if (!slow.length && !back.length) h += '<div style="font-size:12px;color:var(--secondary-text-color)">Aucun changement notable sur ' + ready + ' dépôt' + (ready > 1 ? 's' : '') + ' suivis.</div>';
    return h;
  }
  _quota(d) {
    const q = (d.quota || []).slice(-96);
    let h = this._lab('Consommation GitHub');
    if (q.length < 2) return h + '<div style="font-size:12px;color:var(--secondary-text-color)">Pas encore assez de relevés.</div>';
    const lim = Math.max.apply(null, q.map(x => x[2] || 0).concat([1])), w = 300, hh = 44;
    const pts = q.map((x, i) => (i / (q.length - 1) * w).toFixed(1) + ',' + (hh - (x[1] / lim) * hh).toFixed(1)).join(' ');
    const lo = Math.min.apply(null, q.map(x => x[1]));
    h += '<svg viewBox="0 0 ' + w + ' ' + hh + '" preserveAspectRatio="none" style="width:100%;height:44px;display:block"><polyline points="' + pts + '" fill="none" stroke="' + MT.TEAL + '" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>';
    h += '<div style="display:flex;justify-content:space-between;font-size:11px;color:var(--secondary-text-color)"><span>Minimum : ' + lo + '</span><span>Actuel : ' + q[q.length - 1][1] + ' / ' + lim + '</span></div>';
    return h;
  }
  _data() {
    const P = window.__majPins || { s: {} }, N = window.__majUN || { s: {} };
    return this._lab('Données') + '<div style="font-size:12px;color:var(--secondary-text-color);margin-bottom:6px">' + Object.keys(P.s).length + ' épingle' + (Object.keys(P.s).length > 1 ? 's' : '') + ' · ' + Object.keys(N.s).length + ' note' + (Object.keys(N.s).length > 1 ? 's' : '') + '. L’export contient aussi les « lu », les tâches, l’historique et les tendances.</div>'
      + '<div style="display:flex;flex-wrap:wrap;gap:6px">' + this._btn('exp', 'Exporter', 'mdi:file-export', MT.BLU) + this._btn('imp', 'Importer', 'mdi:file-import', MT.TEAL) + '</div>'
      + (this._imp ? '<div style="margin-top:8px;padding:8px;border-radius:10px;background:color-mix(in srgb, var(--primary-text-color) 5%, transparent)"><div style="font-size:11.5px;margin-bottom:6px">Choisis un fichier d’export ou colle son contenu :</div><input data-f="file" type="file" accept=".json,application/json" style="max-width:100%;font-size:11.5px"><textarea data-f="txt" rows="3" placeholder="Contenu JSON" style="width:100%;box-sizing:border-box;margin-top:6px;font-size:11px;border-radius:8px;border:1px solid var(--divider-color);background:var(--card-background-color);color:var(--primary-text-color)"></textarea><div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:6px">' + this._btn('impgo', 'Fusionner', 'mdi:file-import', MT.GRN, 'data-m="merge"') + this._btn('impgo', 'Remplacer', 'mdi:file-import', MT.RED, 'data-m="replace"') + '</div></div>' : '');
  }
  _render() {
    if (!this._root) return;
    const c = this._c || {}, d = this._d, e = this._esc.bind(this);
    window.__majPins && window.__majPins.subs.add(this);
    let body = '';
    if (!d) body = '<div style="margin-top:8px;font-size:12px;color:var(--secondary-text-color)">Chargement…</div>';
    else if (d.off) body = '<div style="margin-top:8px;font-size:12px;color:var(--secondary-text-color)">Cette carte demande l’intégration MAJ Watch chargée (historique, tendances et export sont stockés côté serveur).</div>';
    else if (d.err) body = '<div style="margin-top:8px;font-size:12px;color:' + MT.RED + '">Erreur : ' + e(d.err) + '</div>';
    else body = (c.show_history !== false ? this._history(d) : '') + (c.show_trends !== false ? this._trend(d) : '') + (c.show_quota !== false ? this._quota(d) : '');
    const sub = d && d.events ? d.events.length + ' mise' + (d.events.length > 1 ? 's' : '') + ' à jour enregistrée' + (d.events.length > 1 ? 's' : '') : '';
    this._root.innerHTML = '<div style="border-radius:14px;padding:10px 12px;background:color-mix(in srgb, var(--primary-text-color) 5%, var(--card-background-color));border:1px solid var(--divider-color)">'
      + '<div style="display:flex;align-items:center;gap:10px">' + this._circ(MT.TEAL, 'mdi:chart-line', 34) + '<div style="min-width:0;flex:1"><div style="font-size:11px;font-weight:800;letter-spacing:.4px;text-transform:uppercase;color:var(--secondary-text-color)">' + e(c.title || 'Tendances et données') + '</div><div style="font-size:12px;color:var(--secondary-text-color)">' + e(sub || 'Historique long, tendances, export') + '</div></div>' + this._btn('rl', '', 'mdi:refresh', MT.GRY) + '</div>'
      + body + (c.show_data !== false ? this._data() : '')
      + (this._msg ? '<div style="margin-top:8px;padding:6px 10px;border-radius:10px;font-size:11.5px;background:color-mix(in srgb, ' + (this._msg.ok ? MT.GRN : MT.RED) + ' 14%, transparent)">' + e(this._msg.text) + '</div>' : '') + '</div>';
  }
  async _export() {
    try {
      const r = await this._hass.callWS({ type: 'maj_watch/export' }), txt = JSON.stringify(r, null, 1);
      let how = '';
      try { await navigator.clipboard.writeText(txt); how = 'copié dans le presse-papiers'; } catch (er) { }
      try {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([txt], { type: 'application/json' }));
        a.download = 'maj-watch-export-' + new Date().toISOString().slice(0, 10) + '.json';
        document.body.appendChild(a); a.click(); a.remove();
        how = how ? how + ' et téléchargé' : 'téléchargé';
      } catch (er) { }
      this._flash(!!how, how ? 'Export ' + how + ' (' + Math.round(txt.length / 1024) + ' Ko).' : 'Export impossible depuis ce navigateur.');
    } catch (er) { this._flash(false, 'Échec de l’export : ' + window.__majErr(er)); }
  }
  async _import(mode) {
    const root = this._root, f = root.querySelector('[data-f="file"]'), ta = root.querySelector('[data-f="txt"]');
    let txt = ta && ta.value.trim();
    try {
      if (!txt && f && f.files && f.files[0]) txt = await f.files[0].text();
      if (!txt) { this._flash(false, 'Aucun fichier ni contenu à importer.'); return; }
      const data = JSON.parse(txt);
      if (mode === 'replace' && !window.confirm('Remplacer les épingles, notes, historique et tendances actuels par ceux du fichier ?')) return;
      const r = await this._hass.callWS({ type: 'maj_watch/import', data: data, mode: mode });
      this._imp = false; this._t = 0;
      if (window.__majPins) { window.__majPins.ld = false; window.__majPins.load(); }
      if (window.__majUN) { window.__majUN.ld = false; window.__majUN.load(); }
      this._flash(true, 'Import terminé (' + (mode === 'replace' ? 'remplacement' : 'fusion') + ') : ' + ((r && r.imported) || []).join(', ') + '.');
      this._load();
    } catch (er) { this._flash(false, 'Échec de l’import : ' + window.__majErr(er)); }
  }
  _click(ev) {
    const t = ev.target && ev.target.closest ? ev.target.closest('[data-act]') : null;
    if (!t) return;
    const a = t.getAttribute('data-act');
    if (a === 'exp') this._export();
    else if (a === 'imp') { this._imp = !this._imp; this._render(); }
    else if (a === 'impgo') this._import(t.getAttribute('data-m'));
    else if (a === 'rl') { this._t = Date.now(); this._load(); }
  }
}
if (!customElements.get('maj-trends-card')) customElements.define('maj-trends-card', MajTrendsCard);

(() => {
  const sch = [{"name": "title", "selector": {"text": {}}}, {"name": "months", "selector": {"number": {"min": 1, "max": 60, "mode": "box", "unit_of_measurement": "mois"}}, "default": 12}, {"name": "top", "selector": {"number": {"min": 3, "max": 20, "mode": "box", "unit_of_measurement": "éléments"}}, "default": 5}, {"name": "show_history", "selector": {"boolean": {}}, "default": true}, {"name": "show_trends", "selector": {"boolean": {}}, "default": true}, {"name": "show_quota", "selector": {"boolean": {}}, "default": true}, {"name": "show_data", "selector": {"boolean": {}}, "default": true}], lab = {"title": "Titre", "months": "Période de l’historique", "top": "Éléments par liste", "show_history": "Afficher l’historique long", "show_trends": "Afficher les tendances des dépôts", "show_quota": "Afficher la consommation GitHub", "show_data": "Afficher export / import"}, hlp = {"months": "Les mises à jour sont relevées depuis l’installation de la version 1.1.0", "show_data": "Boutons d’export et d’import des épingles, notes, historique et tendances"};
  if (!customElements.get('maj-trends-card-editor')) customElements.define('maj-trends-card-editor', window.__majEditor(sch, lab, hlp));
  MajTrendsCard.getConfigElement = () => document.createElement('maj-trends-card-editor');
})();

window.customCards = window.customCards || [];
window.customCards.push({ type: 'maj-trends-card', name: 'Tendances et données', description: 'Historique long des mises à jour, tendances des dépôts, quota GitHub, export et import des données' });

}


/* ===== tâches ===== */
{
const MK = { VIO: 'hsl(262, 60%, 58%)', GRN: 'hsl(135, 55%, 42%)', AMB: 'hsl(38, 95%, 50%)', BLU: 'hsl(205, 85%, 55%)', GRY: 'hsl(220, 10%, 55%)', RED: 'hsl(6, 85%, 56%)' };
class MajTasksCard extends HTMLElement {
  setConfig(c) {
    this._c = c || {};
    if (this._f === undefined) this._f = ['open', 'done', 'all'].indexOf(this._c.default_filter) >= 0 ? this._c.default_filter : 'open';
    if (!this._root) { this._root = document.createElement('div'); this.appendChild(this._root); this._root.addEventListener('click', ev => this._click(ev)); }
    this._render();
  }
  getCardSize() { return 3; }
  static getStubConfig() { return {}; }
  set hass(h) { const first = !this._hass; this._hass = h; if (first || Date.now() - (this._t || 0) > 10000) { this._t = Date.now(); this._render(); } }
  _esc(x) { return window.__majE(x); }
  _status(x) {
    const h = this._hass;
    if (!h || x.k.indexOf('upd:') !== 0) return x.k.indexOf('repo:') === 0 ? ['Pré-version', MK.VIO] : null;
    const st = h.states[x.k.slice(4)], a = (st && st.attributes) || {};
    const n = v => String(v == null ? '' : v).replace(/^[vV]/, '');
    if (!st) return ['Entité absente', MK.GRY];
    if (x.ver && n(a.installed_version) === n(x.ver)) return ['Version installée', MK.GRN];
    if (x.ver && n(a.latest_version) === n(x.ver)) return [st.state === 'on' ? 'À installer' : 'Disponible', MK.AMB];
    return ['Autre version installée : ' + (a.installed_version || '?'), MK.GRY];
  }
  _render() {
    if (!this._root) return;
    const T = window.__majTasks, P = window.__majPins;
    T.subs.add(this); P.subs.add(this); P.load(); T.load();
    const e = this._esc.bind(this), c = this._c || {};
    const mx = col => 'color-mix(in srgb, ' + col + ' 85%, var(--primary-text-color))';
    const ic = (i, z) => '<ha-icon icon="' + i + '" style="display:flex;--mdc-icon-size:' + z + 'px;width:' + z + 'px;height:' + z + 'px"></ha-icon>';
    const all = T.list(), open = all.filter(x => !x.done), done = all.filter(x => x.done);
    const F = this._f, shown = F === 'done' ? done : (F === 'all' ? all : open);
    const chip = (t, col) => '<span style="flex:none;padding:0 6px;border-radius:8px;font-size:9.5px;font-weight:800;line-height:15px;white-space:nowrap;color:' + mx(col) + ';background:color-mix(in srgb, ' + col + ' 16%, transparent)">' + e(t) + '</span>';
    const FL = [['open', 'En cours', open.length], ['done', 'Terminées', done.length], ['all', 'Toutes', all.length]].filter(f => !window.__majHid(c, f[0]));
    const flt = c.show_filters !== false && all.length ? '<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px">' + FL.map(f => '<span data-act="f" data-v="' + f[0] + '" style="cursor:pointer;user-select:none;touch-action:manipulation;padding:3px 10px;border-radius:14px;font-size:11.5px;font-weight:800;color:' + (F === f[0] ? '#fff' : 'var(--primary-text-color)') + ';background:' + (F === f[0] ? MK.VIO : 'color-mix(in srgb, var(--primary-text-color) 8%, transparent)') + '">' + f[1] + ' ' + f[2] + '</span>').join('') + '</div>' : '';
    const groups = {};
    /* les tâches des deux éléments d'une paire sont réunies */
    const h = this._hass, PR = h ? window.__majPairs(h) : { COMP: {}, PRIM: {} };
    const gKey = k => k.indexOf('upd:') === 0 && PR.PRIM[k.slice(4)] ? 'upd:' + PR.PRIM[k.slice(4)] : k;
    shown.forEach(x => { const k = gKey(x.k); (groups[k] = groups[k] || []).push(x); });
    const pinG = k => P.has(k) || groups[k].some(x => P.has(x.k));
    const keys = Object.keys(groups).sort((a, b) => (pinG(b) ? 1 : 0) - (pinG(a) ? 1 : 0) || String(groups[a][0].name || a).localeCompare(String(groups[b][0].name || b)));
    let body = '';
    keys.forEach((k, gi) => {
      const ts = groups[k].sort((a, b) => (a.done ? 1 : 0) - (b.done ? 1 : 0) || a.at - b.at);
      const nm = String(ts[0].name || k.replace(/^(upd|repo):/, '')).replace(/ (Mise à jour|Update)$/i, ''), pid = window.__majKeyEnt(h, k), two = pid && PR.COMP[pid];
      body += '<div style="' + (gi ? 'border-top:1px solid var(--divider-color);' : '') + 'padding:8px 0 6px">'
        + '<div style="display:flex;align-items:center;gap:6px;font-size:12.5px;font-weight:800;color:var(--primary-text-color)">' + '<span style="color:' + mx(k.indexOf('upd:') === 0 ? MK.AMB : MK.VIO) + ';display:flex">' + ic(k.indexOf('upd:') === 0 ? 'mdi:package-up' : 'mdi:flask-outline', 16) + '</span><span style="flex:1;min-width:0;' + (two ? 'line-height:1.35' : 'white-space:nowrap;overflow:hidden;text-overflow:ellipsis') + '">' + (two ? window.__majPairName(nm) : e(nm)) + '</span></div>' + (two ? '<div style="margin:2px 0 4px 22px">' + window.__majPairLines(h, PR, pid) + '</div>' : '')
        + ts.map(x => {
          const stE = x.fb && h ? h.states[window.__majKeyEnt(h, x.k)] : null, old = stE && window.__majFbkOld(x.ver, [stE.attributes.installed_version, stE.attributes.latest_version]);
          const st = old ? ['Version normale sortie : avis plus utile', MK.GRY] : this._status(x), V = x.done ? MK.GRY : MK.VIO;
          return '<div style="display:flex;align-items:flex-start;gap:8px;margin-top:4px;padding:4px 6px 4px 4px;border-radius:8px;border-left:3px solid ' + V + ';background:color-mix(in srgb, ' + V + ' 7%, transparent)' + (x.done ? ';opacity:.6' : '') + '">'
            + '<span data-act="done" data-k="' + e(x.id) + '" style="flex:none;cursor:pointer;touch-action:manipulation;margin-top:1px;width:18px;height:18px;border-radius:5px;box-sizing:border-box;display:flex;align-items:center;justify-content:center;color:#fff;border:2px solid ' + V + ';background:' + (x.done ? V : 'transparent') + '">' + (x.done ? ic('mdi:check', 13) : '') + '</span>'
            + '<div style="flex:1;min-width:0"><div style="font-size:12px;line-height:1.35;color:var(--primary-text-color);white-space:pre-wrap;word-break:break-word' + (x.done ? ';text-decoration:line-through' : '') + '">' + e(x.txt) + '</div>'
            + '<div style="display:flex;flex-wrap:wrap;gap:4px;margin-top:3px">' + (two && k.indexOf('upd:') === 0 && h.states[x.k.slice(4)] ? chip(window.__majRoles[window.__majRole(h, h.states[x.k.slice(4)])][0], window.__majRoles[window.__majRole(h, h.states[x.k.slice(4)])][2]) : '') + (x.ver ? chip(x.ver, MK.VIO) : '') + (st && !x.done ? chip(st[0], st[1]) : '') + chip(x.done && x.dt ? 'faite le ' + new Date(x.dt * 1000).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }) : 'ajoutée le ' + new Date(x.at * 1000).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }), MK.GRY) + '</div>' + T.fbBtns(x) + '</div>'
            + '<span data-act="del" data-k="' + e(x.id) + '" title="Supprimer" style="flex:none;cursor:pointer;touch-action:manipulation;color:var(--secondary-text-color);display:flex;padding:2px">' + ic('mdi:delete-outline', 17) + '</span></div>';
        }).join('') + '</div>';
    });
    if (!shown.length) body = '<div style="margin-top:8px;font-size:12px;color:var(--secondary-text-color)">' + (all.length ? 'Rien dans ce filtre.' : 'Aucune tâche. Ajoute-en une depuis une mise à jour ou une pré-version avec le bouton ' + '<span style="display:inline-flex;vertical-align:-3px">' + ic('mdi:clipboard-check-outline', 14) + '</span>.') + '</div>';
    const c0 = open.length ? MK.VIO : MK.GRN;
    const head = '<div style="display:flex;align-items:center;gap:10px"><span style="width:34px;height:34px;border-radius:17px;flex:none;display:flex;align-items:center;justify-content:center;background:color-mix(in srgb, ' + c0 + ' 16%, transparent);color:' + mx(c0) + '">' + ic('mdi:clipboard-check-multiple-outline', 20) + '</span><div style="min-width:0;flex:1"><div style="font-size:11px;font-weight:800;letter-spacing:.4px;text-transform:uppercase;color:var(--secondary-text-color)">' + e(c.title || 'Tâches des mises à jour') + '</div><div style="font-size:12px;color:var(--secondary-text-color)">' + (all.length ? open.length + ' en cours · ' + done.length + ' terminée' + (done.length > 1 ? 's' : '') : 'Aucune tâche') + '</div></div>' + (open.length ? '<span style="font-size:22px;font-weight:800;color:' + mx(c0) + '">' + open.length + '</span>' : '') + '</div>';
    const clr = done.length && c.show_clear !== false ? '<div style="display:flex;justify-content:flex-end;margin-top:4px"><span data-act="clr" style="cursor:pointer;user-select:none;touch-action:manipulation;font-size:11.5px;font-weight:800;padding:3px 8px;color:' + mx(MK.BLU) + '">Effacer les tâches terminées</span></div>' : '';
    this._root.innerHTML = '<div style="border-radius:14px;padding:10px 12px;background:color-mix(in srgb, var(--primary-text-color) 5%, var(--card-background-color));border:1px solid var(--divider-color)">' + head + flt + '<div style="margin-top:4px">' + body + '</div>' + clr + '</div>';
  }
  _click(ev) {
    const t = ev.target && ev.target.closest ? ev.target.closest('[data-act]') : null;
    if (!t) return;
    const a = t.getAttribute('data-act'), k = t.getAttribute('data-k'), T = window.__majTasks;
    if (a === 'f') { this._f = t.getAttribute('data-v'); this._render(); }
    else if (a === 'open') window.open(t.getAttribute('data-url'), '_blank', 'noopener');
    else if (a === 'fbdel') T.fbDel(k);
    else if (a === 'done') T.done(k);
    else if (a === 'del') { if (window.confirm('Supprimer cette tâche ?')) T.del(k); }
    else if (a === 'clr') { const d = T.list().filter(x => x.done); if (d.length && window.confirm('Effacer ' + d.length + ' tâche' + (d.length > 1 ? 's' : '') + ' terminée' + (d.length > 1 ? 's' : '') + ' ?')) { d.forEach(x => { delete T.s[x.id]; }); T.patch({}, d.map(x => x.id)); } }
  }
}
if (!customElements.get('maj-tasks-card')) customElements.define('maj-tasks-card', MajTasksCard);

(() => {
  const sch = [{ name: 'title', selector: { text: {} } }, { name: 'default_filter', selector: { select: { mode: 'dropdown', options: [{ value: 'open', label: 'En cours' }, { value: 'done', label: 'Terminées' }, { value: 'all', label: 'Toutes' }] } }, default: 'open' }, { name: 'show_clear', selector: { boolean: {} }, default: true }];
  const lab = { title: 'Titre', default_filter: 'Filtre au chargement', show_clear: 'Bouton « Effacer les tâches terminées »' }, hlp = { title: 'Laisser vide pour « Tâches des mises à jour »' };
  if (!customElements.get('maj-tasks-card-editor')) customElements.define('maj-tasks-card-editor', window.__majFltEditor(sch, lab, hlp, [{ value: 'open', label: 'En cours' }, { value: 'done', label: 'Terminées' }, { value: 'all', label: 'Toutes' }], false));
  MajTasksCard.getConfigElement = () => document.createElement('maj-tasks-card-editor');
})();

window.customCards = window.customCards || [];
window.customCards.push({ type: 'maj-tasks-card', name: 'Tâches des mises à jour', description: 'Résumé des tâches liées à une version de mise à jour ou de pré-version' });

}


/* ===== notes ===== */
{
const NK = { SLA: 'hsl(200, 18%, 46%)', VIO: 'hsl(262, 60%, 58%)', GRN: 'hsl(135, 55%, 42%)', AMB: 'hsl(38, 95%, 50%)', BLU: 'hsl(205, 85%, 55%)', GRY: 'hsl(220, 10%, 55%)', RED: 'hsl(6, 85%, 56%)' };
const nIc = (i, z) => '<ha-icon icon="' + i + '" style="display:flex;--mdc-icon-size:' + z + 'px;width:' + z + 'px;height:' + z + 'px"></ha-icon>';

/* Transformer une note en tâche : on choisit la version visée, la note peut être supprimée ensuite */
window.__majN2T = (k, name, vers, txt) => {
  const old = document.getElementById('maj-note-dlg'); if (old) old.remove();
  const E = window.__majE, w = document.createElement('div'); w.id = 'maj-note-dlg';
  w.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center;padding:16px';
  const b = document.createElement('div');
  b.style.cssText = 'width:100%;max-width:420px;max-height:90vh;overflow:auto;box-sizing:border-box;padding:14px;border-radius:14px;background:var(--card-background-color,#fff);color:var(--primary-text-color,#000);box-shadow:0 8px 30px rgba(0,0,0,.4)';
  const bt = 'cursor:pointer;touch-action:manipulation;padding:8px 14px;border-radius:14px;font-size:12.5px;font-weight:800;border:0;';
  const inp = 'width:100%;box-sizing:border-box;font-size:13px;border-radius:8px;border:1px solid var(--divider-color);padding:8px;background:var(--card-background-color);color:var(--primary-text-color)';
  const chipS = 'cursor:pointer;touch-action:manipulation;padding:4px 10px;border-radius:12px;font-size:11.5px;font-weight:800;border:1px solid color-mix(in srgb, ' + NK.VIO + ' 40%, transparent);color:' + NK.VIO + ';background:color-mix(in srgb, ' + NK.VIO + ' 10%, transparent)';
  const cut = String(txt || '').length > 300;
  b.innerHTML = '<div style="font-size:13px;font-weight:800;margin-bottom:8px">Note → tâche · ' + E(name) + '</div>'
    + '<label style="font-size:11px;font-weight:800;color:var(--secondary-text-color)">Version visée par la tâche</label>'
    + '<input data-f="ver" maxlength="60" placeholder="ex. 4.3.0 (vide = aucune)" style="' + inp + ';margin:3px 0 6px">'
    + (vers.length ? '<div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px">' + vers.map(x => '<button data-v="' + E(x[1]) + '" style="' + chipS + '">' + E(x[0]) + ' ' + E(x[1]) + '</button>').join('') + '</div>' : '')
    + '<label style="font-size:11px;font-weight:800;color:var(--secondary-text-color)">À faire</label>'
    + '<textarea data-f="txt" rows="4" maxlength="300" style="' + inp + ';margin-top:3px"></textarea>'
    + (cut ? '<div style="font-size:10.5px;color:var(--secondary-text-color);margin-top:3px">La note fait plus de 300 caractères : le texte de la tâche est coupé à 300.</div>' : '')
    + '<label style="display:flex;align-items:center;gap:8px;margin-top:10px;font-size:12.5px;cursor:pointer"><input type="checkbox" data-f="del" checked style="width:18px;height:18px">Supprimer la note après</label>'
    + '<div style="display:flex;gap:8px;justify-content:flex-end;margin-top:12px"><button data-n="x" style="' + bt + 'background:transparent;color:var(--secondary-text-color)">Annuler</button><button data-n="s" style="' + bt + 'background:' + NK.VIO + ';color:#fff">Créer la tâche</button></div>';
  const fv = b.querySelector('[data-f="ver"]'), ft = b.querySelector('[data-f="txt"]'), fd = b.querySelector('[data-f="del"]');
  fv.value = vers.length ? vers[0][1] : ''; ft.value = String(txt || '').slice(0, 300);
  b.addEventListener('click', ev => {
    const c = ev.target.closest && ev.target.closest('[data-v]'); if (c) { fv.value = c.getAttribute('data-v'); return; }
    const t = ev.target.closest && ev.target.closest('[data-n]'); if (!t) return;
    if (t.getAttribute('data-n') === 's') {
      if (!ft.value.trim()) { ft.focus(); return; }
      window.__majTasks.add(k, fv.value, name, ft.value);
      if (fd.checked) window.__majUN.save(k, '');
      window.__majToast('Tâche créée' + (fd.checked ? ', note supprimée' : ''));
    }
    w.remove();
  });
  w.addEventListener('click', ev => { if (ev.target === w) w.remove(); });
  w.appendChild(b); document.body.appendChild(w);
  setTimeout(() => { try { fv.focus(); } catch (e) { } }, 50);
};

class MajNotesCard extends HTMLElement {
  setConfig(c) {
    this._c = c || {};
    if (this._f === undefined) this._f = this._c.default_filter || 'all';
    if (this._s === undefined) this._s = this._c.default_sort || 'rec';
    if (!this._open) this._open = {};
    if (!this._root) { this._root = document.createElement('div'); this.appendChild(this._root); this._root.addEventListener('click', ev => this._click(ev)); }
    this._render();
  }
  getCardSize() { return 4; }
  static getStubConfig() { return {}; }
  set hass(h) { const first = !this._hass; this._hass = h; if (first || Date.now() - (this._t || 0) > 10000) { this._t = Date.now(); this._render(); } }
  /* une note -> toutes les infos de l'élément */
  _info(k, n) {
    const h = this._hass || { states: {} }, o = { k: k, t: n.t, at: n.at || 0, kind: k.indexOf('upd:') === 0 ? 'upd' : 'repo', name: k.replace(/^(upd|repo):/, ''), pin: window.__majPins.has(k), tasks: window.__majTasks.of(k) };
    let st = null;
    if (o.kind === 'upd') st = h.states[k.slice(4)] || null;
    else {
      const full = k.slice(5).toLowerCase();
      st = Object.keys(h.states).filter(id => id.indexOf('update.') === 0).map(id => h.states[id]).filter(s => String((s.attributes || {}).release_url || '').toLowerCase().indexOf('github.com/' + full) >= 0)[0] || null;
      o.url = 'https://github.com/' + k.slice(5);
    }
    if (st) {
      const a = st.attributes || {};
      o.eid = st.entity_id; o.inst = a.installed_version; o.lat = a.latest_version; o.on = st.state === 'on'; o.prog = !!a.in_progress; o.url = o.url || a.release_url || '';
      if (o.kind === 'upd') o.name = String(a.title && a.friendly_name && a.title !== a.friendly_name ? a.friendly_name : (a.friendly_name || o.name)).replace(/ (Mise à jour|Update)$/i, '');
      o.read = window.__majRead.has('upd:' + st.entity_id + '@' + a.latest_version);
    } else o.gone = o.kind === 'upd';
    return o;
  }
  _render() {
    if (!this._root) return;
    const N = window.__majUN, T = window.__majTasks, P = window.__majPins, Rd = window.__majRead;
    [N, T, P, Rd].forEach(x => { if (x.subs) x.subs.add(this); });
    P.load(); N.load(); T.load(); Rd.load();
    const e = window.__majE, c = this._c || {}, mx = col => 'color-mix(in srgb, ' + col + ' 85%, var(--primary-text-color))';
    const all = Object.keys(N.s).filter(k => N.s[k] && N.s[k].t).map(k => this._info(k, N.s[k]));
    const PR = {
      all: () => true, upd: x => x.kind === 'upd', repo: x => x.kind === 'repo', pin: x => x.pin, unread: x => x.kind === 'upd' && !x.gone && !x.read, read: x => !!x.read,
      pend: x => !!x.on, task: x => x.tasks.some(t => !t.done), notask: x => !x.tasks.length, gone: x => !!x.gone
    };
    const FL = [['all', 'Toutes'], ['pend', 'À installer'], ['upd', 'Mises à jour'], ['repo', 'Dépôts'], ['pin', 'Épinglées'], ['unread', 'Non lues'], ['read', 'Lues'], ['task', 'Avec tâche'], ['notask', 'Sans tâche'], ['gone', 'Élément absent']];
    const F = PR[this._f] ? this._f : 'all', S = this._s;
    const cnt = {}; FL.forEach(f => { cnt[f[0]] = all.filter(PR[f[0]]).length; });
    let shown = all.filter(PR[F]);
    const nm = (a, b) => String(a.name).localeCompare(String(b.name));
    if (S === 'az') shown.sort(nm); else if (S === 'old') shown.sort((a, b) => a.at - b.at); else shown.sort((a, b) => b.at - a.at);
    shown = shown.filter(x => x.pin).concat(shown.filter(x => !x.pin));
    const chip = (t, col) => '<span style="flex:none;padding:0 6px;border-radius:8px;font-size:9.5px;font-weight:800;line-height:15px;white-space:nowrap;color:' + mx(col) + ';background:color-mix(in srgb, ' + col + ' 16%, transparent)">' + e(t) + '</span>';
    const fchip = (act, v, t, on, n) => '<span data-act="' + act + '" data-v="' + v + '" style="cursor:pointer;user-select:none;touch-action:manipulation;padding:3px 10px;border-radius:14px;font-size:11.5px;font-weight:800;color:' + (on ? '#fff' : 'var(--primary-text-color)') + ';background:' + (on ? NK.SLA : 'color-mix(in srgb, var(--primary-text-color) 8%, transparent)') + '">' + e(t) + (n === undefined ? '' : ' ' + n) + '</span>';
    const flt = c.show_filters !== false && all.length ? '<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px">' + FL.filter(f => !window.__majHid(c, f[0]) && (f[0] === 'all' || cnt[f[0]] || f[0] === F)).map(f => fchip('f', f[0], f[1], F === f[0], cnt[f[0]])).join('') + '</div>' : '';
    const srt = window.__majShowSort(c) && all.length > 1 ? '<div style="display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-top:6px"><span style="font-size:10px;font-weight:800;letter-spacing:.4px;text-transform:uppercase;color:var(--secondary-text-color)">Tri</span>' + [['rec', 'Récentes'], ['old', 'Anciennes'], ['az', 'A → Z']].map(f => fchip('s', f[0], f[1], S === f[0])).join('') + '</div>' : '';
    const dt = x => new Date(x * 1000).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
    const kv = (a, b) => b ? '<div style="display:flex;gap:8px;font-size:11.5px;padding:1px 0"><span style="color:var(--secondary-text-color);min-width:92px">' + e(a) + '</span><span style="color:var(--primary-text-color);font-weight:600;min-width:0;word-break:break-word">' + e(b) + '</span></div>' : '';
    const AB = (act, k, ico, lab, col, extra) => window.__majActBtn('data-act="' + act + '" data-k="' + e(k) + '"' + (extra || ''), ico, lab, col, false);
    let body = '';
    const hs = this._hass, PR2 = hs ? window.__majPairs(hs) : { COMP: {}, PRIM: {} };
    shown.forEach((x, i) => {
      const two = x.eid && PR2.COMP[x.eid], ro = two ? window.__majRoles[window.__majRole(hs, hs.states[x.eid])] : null;
      const col = x.kind === 'upd' ? NK.AMB : NK.VIO, op = !!this._open[x.k], opn = x.tasks.filter(t => !t.done).length;
      const vers = [].concat(x.lat ? [['Disponible', String(x.lat)]] : []).concat(x.inst && String(x.inst) !== String(x.lat) ? [['Installée', String(x.inst)]] : []);
      const stc = x.gone ? ['Élément absent', NK.GRY] : (x.prog ? ['Installation en cours', NK.BLU] : (x.on ? ['À installer', NK.AMB] : (x.eid ? ['À jour', NK.GRN] : null)));
      body += '<div style="' + (i ? 'border-top:1px solid var(--divider-color);' : 'margin-top:8px;') + 'border-left:3px solid ' + col + ';padding-left:8px;' + window.__majPinRow(x.pin) + 'padding-bottom:8px">'
        + '<div data-act="tog" data-k="' + e(x.k) + '" style="cursor:pointer;display:flex;align-items:center;gap:10px;padding:8px 0 4px;user-select:none;touch-action:manipulation">'
        + '<span style="width:28px;height:28px;border-radius:14px;flex:none;display:flex;align-items:center;justify-content:center;background:color-mix(in srgb, ' + col + ' 16%, transparent);color:' + mx(col) + '">' + nIc(x.kind === 'upd' ? 'mdi:package-up' : 'mdi:flask-outline', 16) + '</span>'
        + '<div style="min-width:0;flex:1"><div style="font-size:13px;font-weight:700;color:var(--primary-text-color);' + (two ? 'line-height:1.35' : 'white-space:nowrap;overflow:hidden;text-overflow:ellipsis') + '">' + (two ? window.__majPairName(x.name) : e(x.name)) + '</div>'
        + '<div style="font-size:11px;color:var(--secondary-text-color);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + (!two && (x.inst || x.lat) ? e(x.inst || '?') + ' → ' + e(x.lat || '?') + ' · ' : '') + 'note du ' + dt(x.at) + '</div>' + (two ? '<div style="margin-top:2px">' + window.__majPairLines(hs, PR2, x.eid) + '</div>' : '') + '</div>'
        + '<span class="mn-chev" style="color:var(--secondary-text-color);display:flex;transform:' + (op ? 'rotate(180deg)' : 'none') + '">' + nIc('mdi:chevron-down', 20) + '</span></div>'
        + '<div style="padding:4px 8px;border-left:3px solid var(--primary-color);border-radius:4px;font-size:12px;line-height:1.4;white-space:pre-wrap;word-break:break-word;color:var(--primary-text-color);background:color-mix(in srgb, var(--primary-color) 8%, transparent)">' + e(x.t) + '</div>'
        + '<div style="display:flex;flex-wrap:wrap;gap:4px;margin-top:5px">' + chip(x.kind === 'upd' ? 'Mise à jour' : 'Dépôt', col) + (two ? chip('Note sur ' + ro[3], ro[2]) : '') + (stc ? chip(stc[0], stc[1]) : '') + (x.pin ? chip('Épinglé', NK.BLU) : '') + (opn ? chip(opn + ' tâche' + (opn > 1 ? 's' : '') + ' en cours', NK.VIO) : '') + (x.read ? chip('Lu', NK.GRY) : '') + '</div>'
        + '<div style="display:flex;gap:6px;margin-top:8px">' + AB('nedit', x.k, 'mdi:pencil-outline', 'Modifier', NK.SLA) + AB('n2t', x.k, 'mdi:clipboard-plus-outline', 'En tâche', NK.VIO) + AB('ndel', x.k, 'mdi:delete-outline', 'Supprimer', NK.RED) + '</div>'
        + '<div data-body="' + e(x.k) + '" style="display:' + (op ? 'block' : 'none') + ';margin-top:8px">'
        + kv('Dépôt', x.kind === 'repo' ? x.k.slice(5) : '') + kv('Entité', x.eid) + kv('Installée', x.inst) + kv('Disponible', x.lat) + kv('Note écrite', dt(x.at)) + kv('Épingle', x.pin ? 'Oui' : '') + kv('Lecture', x.eid ? (x.read ? 'Lu pour la version ' + x.lat : 'Non lu') : '')
        + (x.tasks.length ? '<div style="margin-top:6px;font-size:10px;font-weight:800;letter-spacing:.4px;text-transform:uppercase;color:var(--secondary-text-color)">Tâches liées</div>' + x.tasks.map(t => '<div style="display:flex;align-items:center;gap:6px;padding:2px 0;font-size:11.5px;color:var(--primary-text-color)' + (t.done ? ';opacity:.55;text-decoration:line-through' : '') + '"><span style="flex:none;display:flex;color:' + mx(t.done ? NK.GRY : NK.VIO) + '">' + nIc(t.done ? 'mdi:checkbox-marked-outline' : 'mdi:checkbox-blank-outline', 15) + '</span><span style="flex:1;min-width:0;word-break:break-word">' + e(t.txt) + '</span>' + (t.ver ? chip(t.ver, NK.VIO) : '') + '</div>').join('') : '')
        + (x.url ? '<div style="margin-top:8px">' + AB('nopen', x.k, 'mdi:open-in-new', x.kind === 'upd' ? 'Notes de version' : 'Ouvrir sur GitHub', NK.BLU, ' data-url="' + e(x.url) + '"') + '</div>' : '')
        + '</div></div>';
    });
    if (!shown.length) body = '<div style="margin-top:8px;font-size:12px;color:var(--secondary-text-color)">' + (all.length ? 'Aucune note dans ce filtre.' : 'Aucune note. Ajoute-en une avec le bouton « Note » d\u2019une mise à jour, d\u2019une pré-version ou d\u2019un projet abandonné.') + '</div>';
    const sub = all.length ? all.length + ' note' + (all.length > 1 ? 's' : '') + (all.filter(x => x.tasks.some(t => !t.done)).length ? ' · ' + all.filter(x => x.tasks.some(t => !t.done)).length + ' avec tâche en cours' : '') : 'Aucune note';
    const head = '<div style="display:flex;align-items:center;gap:10px"><span style="width:34px;height:34px;border-radius:17px;flex:none;display:flex;align-items:center;justify-content:center;background:color-mix(in srgb, ' + NK.SLA + ' 16%, transparent);color:' + mx(NK.SLA) + '">' + nIc('mdi:note-multiple-outline', 20) + '</span><div style="min-width:0;flex:1"><div style="font-size:11px;font-weight:800;letter-spacing:.4px;text-transform:uppercase;color:var(--secondary-text-color)">' + e(c.title || 'Notes') + '</div><div style="font-size:12px;color:var(--secondary-text-color)">' + e(sub) + '</div></div>' + (all.length ? '<span style="font-size:22px;font-weight:800;color:' + mx(NK.SLA) + '">' + all.length + '</span>' : '') + '</div>';
    this._root.innerHTML = '<div style="border-radius:14px;padding:10px 12px;background:color-mix(in srgb, var(--primary-text-color) 5%, var(--card-background-color));border:1px solid var(--divider-color)">' + head + flt + srt + '<div style="margin-top:4px">' + body + '</div></div>';
    this._shown = shown;
  }
  _click(ev) {
    const t = ev.target && ev.target.closest ? ev.target.closest('[data-act]') : null;
    if (!t) return;
    const a = t.getAttribute('data-act'), k = t.getAttribute('data-k'), N = window.__majUN;
    if (a === 'f') { this._f = t.getAttribute('data-v'); this._render(); }
    else if (a === 's') { this._s = t.getAttribute('data-v'); this._render(); }
    else if (a === 'tog') {
      const b = this._root.querySelector('[data-body="' + k.replace(/"/g, '\\"') + '"]'), op = b && b.style.display === 'none';
      if (b) { b.style.display = op ? 'block' : 'none'; this._open[k] = !!op; const ch = t.querySelector('.mn-chev'); if (ch) ch.style.transform = op ? 'rotate(180deg)' : 'none'; }
    }
    else if (a === 'nedit') N.edit(k);
    else if (a === 'ndel') { if (window.confirm('Supprimer cette note ?')) N.save(k, ''); }
    else if (a === 'n2t') {
      const x = (this._shown || []).filter(y => y.k === k)[0]; if (!x) return;
      window.__majN2T(k, x.name, [].concat(x.lat ? [['Disponible', String(x.lat)]] : []).concat(x.inst && String(x.inst) !== String(x.lat) ? [['Installée', String(x.inst)]] : []), x.t);
    }
    else if (a === 'nopen') window.open(t.getAttribute('data-url'), '_blank', 'noopener');
  }
}
if (!customElements.get('maj-notes-card')) customElements.define('maj-notes-card', MajNotesCard);

(() => {
  const OPT = [{ value: 'all', label: 'Toutes' }, { value: 'pend', label: 'À installer' }, { value: 'upd', label: 'Mises à jour' }, { value: 'repo', label: 'Dépôts' }, { value: 'pin', label: 'Épinglées' }, { value: 'unread', label: 'Non lues' }, { value: 'read', label: 'Lues' }, { value: 'task', label: 'Avec tâche' }, { value: 'notask', label: 'Sans tâche' }, { value: 'gone', label: 'Élément absent' }];
  const sch = [{ name: 'title', selector: { text: {} } }, { name: 'default_filter', selector: { select: { mode: 'dropdown', options: OPT } }, default: 'all' }, { name: 'default_sort', selector: { select: { mode: 'dropdown', options: [{ value: 'rec', label: 'Récentes' }, { value: 'old', label: 'Anciennes' }, { value: 'az', label: 'A → Z' }] } }, default: 'rec' }];
  const lab = { title: 'Titre', default_filter: 'Filtre au chargement', default_sort: 'Tri au chargement' }, hlp = { title: 'Laisser vide pour « Notes »' };
  if (!customElements.get('maj-notes-card-editor')) customElements.define('maj-notes-card-editor', window.__majFltEditor(sch, lab, hlp, OPT, true));
  MajNotesCard.getConfigElement = () => document.createElement('maj-notes-card-editor');
})();

window.customCards = window.customCards || [];
window.customCards.push({ type: 'maj-notes-card', name: 'Notes', description: 'Toutes les notes écrites sur les mises à jour, pré-versions et projets : voir, modifier, supprimer, transformer en tâche' });

}

})();
