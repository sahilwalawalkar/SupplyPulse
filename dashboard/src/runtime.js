/* SupplyPulse web dashboard: tiny template runtime (no dependencies).
 * Templates use the same syntax as the design preview: {{path}} holes, <sc-for list="{{x}}" as="i">, <sc-if value="{{x}}">,
 * and onClick="{{fn}}" handlers. Each page is a class with renderVals(); setState() re-renders that page. */
(function () {
  'use strict';
  const esc = v => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

  function parse(src) {
    const re = /<sc-(for|if)\b([^>]*)>|<\/sc-(for|if)>/g, root = { kids: [] }, stack = [root];
    let last = 0, m;
    while ((m = re.exec(src))) {
      if (m.index > last) stack[stack.length - 1].kids.push({ text: src.slice(last, m.index) });
      last = re.lastIndex;
      if (m[1]) {
        const attr = n => { const a = new RegExp(n + '="\\{\\{\\s*([^}]+?)\\s*\\}\\}"').exec(m[2]); return a && a[1]; };
        const asm = /\bas="(\w+)"/.exec(m[2]);
        const node = m[1] === 'for' ? { type: 'for', list: attr('list'), as: asm && asm[1], kids: [] } : { type: 'if', value: attr('value'), kids: [] };
        stack[stack.length - 1].kids.push(node); stack.push(node);
      } else stack.pop();
    }
    if (last < src.length) root.kids.push({ text: src.slice(last) });
    return root.kids;
  }

  function lookup(path, scopes) {
    path = path.trim();
    if (path === 'true') return true; if (path === 'false') return false;
    const parts = path.split('.');
    for (let i = scopes.length - 1; i >= 0; i--) {
      if (scopes[i] && Object.prototype.hasOwnProperty.call(scopes[i], parts[0])) {
        let v = scopes[i][parts[0]];
        for (let j = 1; j < parts.length; j++) v = v == null ? undefined : v[parts[j]];
        return v;
      }
    }
    return undefined;
  }

  function renderNodes(nodes, scopes, acts) {
    let out = '';
    for (const n of nodes) {
      if (n.text !== undefined) {
        out += n.text
          .replace(/onClick="\{\{\s*([^}]+?)\s*\}\}"/g, (_, p) => { const fn = lookup(p, scopes); acts.push(fn); return 'data-act="' + (acts.length - 1) + '"'; })
          .replace(/\{\{\s*([^}]+?)\s*\}\}/g, (_, p) => { const v = lookup(p, scopes); return v === undefined || v === null ? '' : esc(v); });
      } else if (n.type === 'if') {
        if (lookup(n.value, scopes)) out += renderNodes(n.kids, scopes, acts);
      } else {
        const list = lookup(n.list, scopes) || [];
        list.forEach((item, i) => { out += renderNodes(n.kids, scopes.concat([{ [n.as]: item, $index: i }]), acts); });
      }
    }
    return out;
  }

  class DCLogic {
    constructor(onChange) { this.state = {}; this._onChange = onChange; }
    setState(s) { this.state = Object.assign({}, this.state, s); if (this._onChange) this._onChange(); }
  }

  function mount(el, tplSrc, Page) {
    const tree = parse(tplSrc);
    const inst = new Page(() => draw());
    function draw() {
      const acts = [];
      el.innerHTML = renderNodes(tree, [inst.renderVals()], acts);
      el.querySelectorAll('[data-act]').forEach(b => {
        const fn = acts[+b.getAttribute('data-act')];
        if (typeof fn === 'function') b.addEventListener('click', e => { e.stopPropagation(); fn(); });
      });
    }
    draw();
    return inst;
  }

  window.SPRuntime = { DCLogic: DCLogic, mount: mount, parse: parse, renderNodes: renderNodes };
})();
