(() => {
  // ../metodos-numericos/js/expr.js
  var FN = {
    sin: "sin",
    cos: "cos",
    tan: "tan",
    cot: "cot",
    sec: "sec",
    csc: "csc",
    arcsin: "asin",
    arccos: "acos",
    arctan: "atan",
    sinh: "sinh",
    cosh: "cosh",
    tanh: "tanh",
    ln: "log",
    log: "log10",
    lg: "log10",
    exp: "exp",
    abs: "abs"
  };
  var SKIP = /* @__PURE__ */ new Set(["\\,", "\\;", "\\!", "\\ ", "\\:", "\\quad", "\\qquad", "\\displaystyle", "\\left", "\\right", "\\mathrm", "\\operatorname"]);
  function tokenize(s) {
    const t = [];
    const re = /\\[a-zA-Z]+|\\.|\d+\.?\d*|\.\d+|[a-zA-Z]|\S/g;
    let m;
    while (m = re.exec(s)) t.push(m[0] === "\u2212" ? "-" : m[0]);
    return t;
  }
  function latexToExpr(src) {
    const t = tokenize(src || "");
    let i = 0;
    function skipNoise() {
      while (i < t.length && (t[i] === "\\left" || t[i] === "\\right" || SKIP.has(t[i]) && t[i] !== "\\mathrm" && t[i] !== "\\operatorname")) i++;
    }
    function group() {
      skipNoise();
      if (t[i] === "{") {
        i++;
        const r2 = seq("}");
        i++;
        return "(" + r2 + ")";
      }
      return atom(true);
    }
    function name() {
      if (t[i] === "{") {
        i++;
        let n = "";
        while (i < t.length && t[i] !== "}") n += t[i++];
        i++;
        return n;
      }
      return t[i++];
    }
    function atom(noPost) {
      skipNoise();
      const tk = t[i++];
      let out;
      if (tk === void 0) throw new Error("Expresi\xF3n incompleta");
      if (/^(\d|\.)/.test(tk)) out = tk;
      else if (tk === "(") {
        out = "(" + seq(")") + ")";
        i++;
      } else if (tk === "[") {
        out = "(" + seq("]") + ")";
        i++;
      } else if (tk === "{") {
        out = "(" + seq("}") + ")";
        i++;
      } else if (tk === "|") {
        out = "abs(" + seq("|") + ")";
        i++;
      } else if (tk === "\\frac" || tk === "\\dfrac" || tk === "\\tfrac") {
        const a = group(), b = group();
        out = "(" + a + "/" + b + ")";
      } else if (tk === "\\sqrt") {
        let n = null;
        if (t[i] === "[") {
          i++;
          n = seq("]");
          i++;
        }
        const a = group();
        out = n ? `nthRoot(${a},${n})` : `sqrt(${a})`;
      } else if (tk === "\\pi") out = "pi";
      else if (tk === "\\exponentialE") out = "e";
      else if (tk === "\\mathrm" || tk === "\\operatorname") {
        const n = name();
        out = fn(n);
      } else if (tk.startsWith("\\") && FN[tk.slice(1)]) out = fn(tk.slice(1));
      else if (tk === "a" && t[i] === "b" && t[i + 1] === "s" && (t[i + 2] === "(" || t[i + 2] === "\\left")) {
        i += 2;
        out = "abs" + atom(true);
      } else if (/^[a-zA-Z]$/.test(tk)) {
        out = tk;
        if (tk === "y" && /^[1-4]$/.test(t[i] || "")) out += t[i++];
        else if (t[i] === "_") {
          i++;
          out += name();
        }
      } else throw new Error("No reconozco \xAB" + tk + "\xBB");
      if (!noPost) {
        while (t[i] === "^") {
          i++;
          out = out + "^" + group();
        }
      }
      return out;
    }
    function fn(n) {
      if (n === "e") return "e";
      if (!FN[n]) return n;
      let pw = null;
      if (t[i] === "^") {
        i++;
        pw = group();
      }
      const abierto = t[i] === "(" || t[i] === "\\left" && t[i + 1] === "(";
      const arg = atom(abierto);
      const call = FN[n] + "(" + arg.replace(/^\((.*)\)$/s, (m, g) => balanced(g) ? g : m) + ")";
      return pw ? `(${call})^${pw}` : call;
    }
    function balanced(g) {
      let d = 0;
      for (const c of g) {
        if (c === "(") d++;
        else if (c === ")") {
          d--;
          if (d < 0) return false;
        }
      }
      return d === 0;
    }
    function seq(end) {
      let out = "", prevOperand = false;
      while (i < t.length) {
        skipNoise();
        const tk = t[i];
        if (tk === end) break;
        if (tk === void 0) break;
        if (tk === "+" || tk === "-" || tk === "*" || tk === "/") {
          out += tk;
          i++;
          prevOperand = false;
          continue;
        }
        if (tk === "\\cdot" || tk === "\\times") {
          out += "*";
          i++;
          prevOperand = false;
          continue;
        }
        if (tk === "\\div") {
          out += "/";
          i++;
          prevOperand = false;
          continue;
        }
        if (tk === "=" || tk === ")" || tk === "}" || tk === "]") throw new Error("Par\xE9ntesis o signo inesperado");
        if (prevOperand) out += "*";
        out += atom(false);
        prevOperand = true;
      }
      return out;
    }
    const r = seq(null);
    if (i < t.length) throw new Error("Expresi\xF3n no v\xE1lida");
    if (!r.trim()) throw new Error("Escribe una expresi\xF3n");
    return r;
  }
  var mathReal = false;
  function compileFx(latexOrExpr, vars = ["x"], isLatex = true) {
    if (!mathReal) {
      try {
        math.config({ predictable: true });
      } catch (e) {
      }
      mathReal = true;
    }
    const expr = isLatex ? latexToExpr(latexOrExpr) : latexOrExpr;
    const node = math.parse(expr);
    const code = node.compile();
    const f = (...a) => {
      const scope = {};
      vars.forEach((v, k) => scope[v] = a[k]);
      const r = code.evaluate(scope);
      return typeof r === "number" ? r : r && typeof r.re === "number" && r.im === 0 ? r.re : NaN;
    };
    f.expr = expr;
    f.node = node;
    return f;
  }
  function derivativeOf(f) {
    try {
      const d = math.derivative(f.node, "x");
      const code = d.compile();
      const g = (x) => {
        const r = code.evaluate({ x });
        return typeof r === "number" ? r : NaN;
      };
      g.expr = d.toString();
      return g;
    } catch (e) {
      const g = (x) => {
        const h = 1e-6 * Math.max(1, Math.abs(x));
        return (f(x + h) - f(x - h)) / (2 * h);
      };
      g.expr = "(derivada num\xE9rica)";
      return g;
    }
  }

  // ../metodos-numericos/js/ui.js
  var state = { dec: 6 };
  var el = (tag, attrs = {}, ...kids) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === "class") e.className = v;
      else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
      else if (v !== void 0 && v !== null && v !== false) e.setAttribute(k, v === true ? "" : v);
    }
    kids.flat().forEach((c) => c != null && e.append(c.nodeType ? c : document.createTextNode(c)));
    return e;
  };
  function fmt(v) {
    if (v === null || v === void 0 || v === "") return "\u2014";
    if (typeof v === "object" && "pct" in v) return fmt(v.pct) + " %";
    if (typeof v === "string") return v;
    if (typeof v === "boolean") return v ? "S\xED" : "No";
    if (!Number.isFinite(v)) return String(v);
    if (Number.isInteger(v) && Math.abs(v) < 1e12) return String(v);
    const a = Math.abs(v);
    if (a !== 0 && (a >= 1e9 || a < Math.pow(10, -state.dec))) return v.toExponential(Math.max(state.dec - 2, 3));
    return v.toFixed(state.dec);
  }
  var parseNum = (s) => {
    const t = String(s).trim().replace(",", ".");
    if (t === "") return NaN;
    const n = Number(t);
    return n;
  };
  function labelOf(inp, ctrl) {
    return el("div", { class: "field" + (inp.type === "fx" ? " wide" : "") }, el("label", {}, inp.label), ctrl, inp.hint ? el("small", {}, inp.hint) : null);
  }
  function mathField(inp) {
    const mf = document.createElement("math-field");
    mf.className = "mf";
    mf.setAttribute("math-virtual-keyboard-policy", "auto");
    mf.setAttribute("aria-label", inp.label);
    const set = () => {
      try {
        mf.value = inp.def || "";
      } catch (e) {
      }
    };
    set();
    customElements.whenDefined("math-field").then(set);
    const scroller = el("div", { class: "mfscroll" }, mf);
    const host = el("div", { class: "kbhost" });
    const colocar = () => {
      const v = window.mathVirtualKeyboard;
      if (!v || v.container === host) return;
      if (v.visible) v.hide();
      v.container = host;
    };
    mf.addEventListener("focusin", colocar);
    const kb = el("button", { type: "button", class: "ghost kbbtn", onclick: () => {
      const v = window.mathVirtualKeyboard;
      if (!v) return;
      if (v.visible && v.container === host) v.hide();
      else {
        colocar();
        mf.focus();
        v.show();
        setTimeout(() => host.scrollIntoView({ block: "nearest", behavior: "smooth" }), 50);
      }
    } }, "\u2328 Teclado matem\xE1tico");
    return {
      node: labelOf(inp, el("div", {}, scroller, kb, host)),
      snap: () => typeof mf.value === "string" ? mf.value : inp.def || "",
      read() {
        const t = (mf.value || "").trim();
        if (!t) {
          if (inp.optional) return "";
          throw new Error("Falta escribir " + inp.label + ".");
        }
        try {
          compileFx(t);
        } catch (e) {
          throw new Error(inp.label + ": " + e.message);
        }
        return t;
      }
    };
  }
  function numField(inp) {
    const i = el("input", { type: "text", inputmode: "decimal", value: inp.def ?? "", autocomplete: "off" });
    return {
      node: labelOf(inp, i),
      snap: () => i.value,
      read() {
        const s = i.value.trim();
        if (s === "" && inp.optional) return null;
        const n = parseNum(s);
        if (!Number.isFinite(n)) throw new Error("Escribe un n\xFAmero v\xE1lido en \xAB" + inp.label + "\xBB.");
        if (inp.int && !Number.isInteger(n)) throw new Error("\xAB" + inp.label + "\xBB debe ser un entero.");
        if (inp.min != null && n < inp.min) throw new Error("\xAB" + inp.label + "\xBB debe ser \u2265 " + inp.min + ".");
        if (inp.max != null && n > inp.max) throw new Error("\xAB" + inp.label + "\xBB debe ser \u2264 " + inp.max + ".");
        return n;
      }
    };
  }
  function cell(val = "", extra = {}) {
    return el("input", { type: "text", inputmode: "decimal", value: val, autocomplete: "off", class: "cell", ...extra });
  }
  function pasteGrid(grid, tbody, getCells, onNeedRows) {
    tbody.addEventListener("paste", (ev) => {
      const t = (ev.clipboardData || window.clipboardData).getData("text");
      if (!t) return;
      const target = ev.target.closest("input");
      if (!target) return;
      const rows = t.replace(/\r/g, "").split("\n").filter((r) => r.length).map((r) => r.split(/\t|;/));
      if (rows.length === 1 && rows[0].length === 1) return;
      ev.preventDefault();
      const all = getCells();
      const pos = all.findIndex((r) => r.includes(target));
      const col = all[pos].indexOf(target);
      if (onNeedRows) onNeedRows(pos + rows.length);
      const now = getCells();
      rows.forEach((r, i) => r.forEach((v, j) => {
        const c = now[pos + i] && now[pos + i][col + j];
        if (c) c.value = v.trim();
      }));
    });
  }
  function sistemaField(inp) {
    const box = el("div", { class: "field wide" });
    let n = inp.def.b.length;
    const wrap = el("div", { class: "gridwrap" });
    const sel = el("select", {}, ...Array.from({ length: inp.nMax - inp.nMin + 1 }, (_, k) => el("option", { value: inp.nMin + k }, `${inp.nMin + k} \xD7 ${inp.nMin + k}`)));
    sel.value = n;
    if (inp.nMin === inp.nMax) sel.disabled = true;
    let cells = [];
    const build = () => {
      const A = cells.length ? cells.map((r) => r.map((c) => c.value)) : null;
      wrap.innerHTML = "";
      const table = el("table", { class: "grid" });
      const head = el("tr", {}, el("th", {}), ...Array.from({ length: n }, (_, j) => el("th", {}, "A" + (j + 1))), el("th", { class: "sep" }, "B"), inp.x0 ? el("th", { class: "sep" }, "X\u2080") : null);
      table.append(el("thead", {}, head));
      const tb = el("tbody");
      cells = [];
      for (let i = 0; i < n; i++) {
        const row = [];
        const tr = el("tr", {}, el("th", {}, "F" + (i + 1)));
        for (let j = 0; j < n; j++) {
          const c = cell(A && A[i] && A[i][j] !== void 0 ? A[i][j] : inp.def.A[i] && inp.def.A[i][j] !== void 0 ? inp.def.A[i][j] : i === j ? 1 : 0);
          row.push(c);
          tr.append(el("td", {}, c));
        }
        const cb = cell(A && A[i] && A[i][n] !== void 0 ? A[i][n] : inp.def.b[i] ?? 0);
        row.push(cb);
        tr.append(el("td", { class: "sep" }, cb));
        if (inp.x0) {
          const cx = cell(A && A[i] && A[i][n + 1] !== void 0 ? A[i][n + 1] : inp.def.x0 && inp.def.x0[i] !== void 0 ? inp.def.x0[i] : 0);
          row.push(cx);
          tr.append(el("td", { class: "sep" }, cx));
        }
        cells.push(row);
        tb.append(tr);
      }
      table.append(tb);
      pasteGrid(table, tb, () => cells);
      wrap.append(table);
    };
    sel.addEventListener("change", () => {
      n = +sel.value;
      build();
    });
    build();
    box.append(el("label", {}, inp.label), el("div", { class: "row" }, el("span", { class: "chip" }, "Tama\xF1o"), sel, el("small", {}, "Puedes pegar un rango copiado de Excel.")), wrap);
    return {
      node: box,
      snap: () => ({ A: cells.map((r) => r.slice(0, n).map((c) => c.value)), b: cells.map((r) => r[n].value), x0: inp.x0 ? cells.map((r) => r[n + 1].value) : void 0 }),
      read() {
        const A = [], b = [], x0 = [];
        cells.forEach((row, i) => {
          const vals = row.map((c, j) => {
            const v = parseNum(c.value);
            if (!Number.isFinite(v)) throw new Error("Dato no v\xE1lido en la fila " + (i + 1) + ", columna " + (j + 1) + ".");
            return v;
          });
          A.push(vals.slice(0, n));
          b.push(vals[n]);
          if (inp.x0) x0.push(vals[n + 1]);
        });
        return { A, b, x0 };
      }
    };
  }
  function datosField(inp) {
    const box = el("div", { class: "field wide" });
    const cols = inp.cols;
    let rowsN = inp.def.length;
    const rowsSel = el("input", { type: "number", min: inp.nMin || 2, max: inp.nMax || 40, value: rowsN, class: "small" });
    const wrap = el("div", { class: "gridwrap" });
    let cells = [];
    const build = (n) => {
      const old = cells.map((r) => r.map((c) => c.value));
      wrap.innerHTML = "";
      const table = el("table", { class: "grid" });
      table.append(el("thead", {}, el("tr", {}, el("th", {}, "n"), ...cols.map((c) => el("th", {}, c)))));
      const tb = el("tbody");
      cells = [];
      for (let i = 0; i < n; i++) {
        const row = cols.map((_, j) => cell(old[i] ? old[i][j] : inp.def[i] ? inp.def[i][j] : ""));
        cells.push(row);
        tb.append(el("tr", {}, el("th", {}, i + 1), ...row.map((c) => el("td", {}, c))));
      }
      table.append(tb);
      pasteGrid(table, tb, () => cells, (need) => {
        if (!inp.fixedRows) {
          const nn = Math.min(Math.max(need, rowsN), inp.nMax || 40);
          rowsSel.value = nn;
          rowsN = nn;
          build(nn);
        }
      });
      wrap.append(table);
    };
    rowsSel.addEventListener("change", () => {
      rowsN = Math.max(inp.nMin || 2, Math.min(inp.nMax || 40, +rowsSel.value || 2));
      rowsSel.value = rowsN;
      build(rowsN);
    });
    build(rowsN);
    box.append(el("label", {}, inp.label), inp.fixedRows ? el("small", {}, `${rowsN} puntos fijos. Puedes pegar un rango copiado de Excel.`) : el("div", { class: "row" }, el("span", { class: "chip" }, "Filas"), rowsSel, el("small", {}, "Puedes pegar columnas copiadas de Excel.")), wrap);
    return {
      node: box,
      snap: () => cells.map((row) => row.map((c) => c.value)),
      read() {
        return cells.map((row, i) => row.map((c, j) => {
          const v = parseNum(c.value);
          if (!Number.isFinite(v) && !(inp.vivo && j === 1 && c.value.trim() === "")) throw new Error(`Dato no v\xE1lido en la fila ${i + 1}, columna \xAB${cols[j]}\xBB.`);
          return v;
        }));
      },
      fill(col, vals) {
        vals.forEach((v, i) => {
          if (cells[i] && Number.isFinite(v)) cells[i][col].value = String(+v.toPrecision(12));
        });
      },
      count: () => cells.length
    };
  }
  function datosMultiField(inp) {
    const box = el("div", { class: "field wide" });
    let k = inp.kDef, n = inp.def.length;
    const wrap = el("div", { class: "gridwrap" });
    const kSel = el("select", {}, ...Array.from({ length: inp.kMax - inp.kMin + 1 }, (_, q) => el("option", { value: inp.kMin + q }, `${inp.kMin + q} variable${inp.kMin + q > 1 ? "s" : ""} independiente${inp.kMin + q > 1 ? "s" : ""}`)));
    kSel.value = k;
    const rowsSel = el("input", { type: "number", min: 3, max: 40, value: n, class: "small" });
    let cells = [];
    const build = () => {
      const old = cells.map((r) => r.map((c) => c.value));
      wrap.innerHTML = "";
      const table = el("table", { class: "grid" });
      table.append(el("thead", {}, el("tr", {}, el("th", {}, "n"), el("th", {}, "Y"), ...Array.from({ length: k }, (_, j) => el("th", {}, "X" + (j + 1))))));
      const tb = el("tbody");
      cells = [];
      for (let i = 0; i < n; i++) {
        const row = Array.from({ length: k + 1 }, (_, j) => cell(old[i] && old[i][j] !== void 0 ? old[i][j] : inp.def[i] && inp.def[i][j] !== void 0 ? inp.def[i][j] : ""));
        cells.push(row);
        tb.append(el("tr", {}, el("th", {}, i + 1), ...row.map((c) => el("td", {}, c))));
      }
      table.append(tb);
      pasteGrid(table, tb, () => cells, (need) => {
        if (need > n) {
          n = Math.min(need, 40);
          rowsSel.value = n;
          build();
        }
      });
      wrap.append(table);
    };
    kSel.addEventListener("change", () => {
      k = +kSel.value;
      build();
    });
    rowsSel.addEventListener("change", () => {
      n = Math.max(3, Math.min(40, +rowsSel.value || 3));
      rowsSel.value = n;
      build();
    });
    build();
    box.append(el("label", {}, inp.label), el("div", { class: "row" }, kSel, el("span", { class: "chip" }, "Filas"), rowsSel), el("small", {}, "Columnas: Y primero, luego X1, X2\u2026 Puedes pegar desde Excel."), wrap);
    return {
      node: box,
      snap: () => ({ k, rows: cells.map((row) => row.map((c) => c.value)) }),
      read() {
        const y = [], X = [];
        cells.forEach((row, i) => {
          const vals = row.map((c, j) => {
            const v = parseNum(c.value);
            if (!Number.isFinite(v)) throw new Error(`Dato no v\xE1lido en la fila ${i + 1}, columna ${j === 0 ? "Y" : "X" + j}.`);
            return v;
          });
          y.push(vals[0]);
          X.push(vals.slice(1));
        });
        return { y, X };
      }
    };
  }
  function coefsField(inp) {
    const box = el("div", { class: "field wide" });
    let g = inp.def.length - 1;
    const gSel = el("input", { type: "number", min: 2, max: 12, value: g, class: "small" });
    const wrap = el("div", { class: "coefs" });
    let cells = [];
    const sup = (k) => String(k).split("").map((c) => "\u2070\xB9\xB2\xB3\u2074\u2075\u2076\u2077\u2078\u2079"[+c]).join("");
    const build = () => {
      const old = cells.map((c) => c.value);
      wrap.innerHTML = "";
      cells = [];
      for (let k = 0; k <= g; k++) {
        const p = g - k;
        const c = cell(old[k] !== void 0 && old.length === g + 1 ? old[k] : inp.def.length === g + 1 ? inp.def[k] : 0);
        cells.push(c);
        wrap.append(el("div", { class: "coef" }, el("span", {}, "x" + (p === 0 ? "\u2070" : p === 1 ? "" : sup(p))), c));
      }
    };
    gSel.addEventListener("change", () => {
      g = Math.max(2, Math.min(12, +gSel.value || 2));
      gSel.value = g;
      build();
    });
    build();
    box.append(el("label", {}, inp.label), el("div", { class: "row" }, el("span", { class: "chip" }, "Grado"), gSel), wrap);
    return { node: box, snap: () => cells.map((c) => c.value), read() {
      return cells.map((c, k) => {
        const v = parseNum(c.value);
        if (!Number.isFinite(v)) throw new Error("Coeficiente no v\xE1lido en x^" + (g - k) + ".");
        return v;
      });
    } };
  }
  function selectField(inp) {
    const sel = el("select", {}, ...inp.options.map((o) => el("option", { value: String(o.v) }, o.l)));
    sel.value = String(inp.def);
    return { node: labelOf(inp, sel), snap: () => sel.value, read() {
      return +sel.value;
    } };
  }
  function conGuardado(inp, s) {
    const esTexto = (t) => typeof t === "string";
    const esLista = (t) => Array.isArray(t) && t.length > 0;
    if (inp.type === "fx" || inp.type === "num" || inp.type === "int" || inp.type === "select") return esTexto(s) ? { ...inp, def: s } : inp;
    if (inp.type === "sistema") return s && esLista(s.A) && esLista(s.b) ? { ...inp, def: s } : inp;
    if (inp.type === "datos" || inp.type === "coefs") return esLista(s) ? { ...inp, def: s } : inp;
    if (inp.type === "datosMulti") return s && esLista(s.rows) && +s.k >= inp.kMin && +s.k <= inp.kMax ? { ...inp, kDef: +s.k, def: s.rows } : inp;
    return inp;
  }
  function buildForm(method, saved) {
    const form = el("form", { class: "form", novalidate: true });
    const fields = {};
    method.inputs.forEach((orig) => {
      const inp = saved && saved[orig.k] !== void 0 ? conGuardado(orig, saved[orig.k]) : orig;
      let f;
      if (inp.type === "select") f = selectField(inp);
      else if (inp.type === "fx") f = mathField(inp);
      else if (inp.type === "num" || inp.type === "int") f = numField({ ...inp, int: inp.type === "int" });
      else if (inp.type === "sistema") f = sistemaField(inp);
      else if (inp.type === "datos") f = datosField(inp);
      else if (inp.type === "datosMulti") f = datosMultiField(inp);
      else if (inp.type === "coefs") f = coefsField(inp);
      fields[inp.k] = f;
      form.append(f.node);
    });
    const read = () => {
      const v = {};
      for (const [k, f] of Object.entries(fields)) v[k] = f.read();
      method.inputs.forEach((inp) => {
        if (inp.gen && v[inp.gen]) {
          const g = compileFx(v[inp.gen]);
          const xs = v[inp.k].map((r) => r[0]);
          const ys = xs.map(g);
          if (!ys.every(Number.isFinite)) throw new Error("f(x) no est\xE1 definida en alguno de los Xi.");
          fields[inp.k].fill(1, ys);
          v[inp.k] = xs.map((x, i) => [x, ys[i]]);
          if (v.xp != null) v.real = g(v.xp);
        } else if (inp.vivo) {
          const q = v[inp.k].findIndex((r) => !Number.isFinite(r[1]));
          if (q >= 0) throw new Error("Falta F(Xi) en la fila " + (q + 1) + " (o escriba f(x)).");
        }
      });
      return v;
    };
    method.inputs.filter((inp) => inp.vivo).forEach((inp) => {
      const llenar = () => {
        try {
          const t = fields[inp.gen].snap();
          if (!t.trim()) return;
          const g = compileFx(t);
          fields[inp.k].fill(1, fields[inp.k].snap().map((r) => g(parseNum(r[0]))));
        } catch (e) {
        }
      };
      ["input", "change"].forEach((ev) => form.addEventListener(ev, llenar));
    });
    const snap = () => {
      const s = {};
      for (const [k, f] of Object.entries(fields)) s[k] = f.snap();
      return s;
    };
    return { form, read, snap, fields };
  }
  var charts = [];
  function destroyCharts() {
    charts.forEach((c) => c.destroy());
    charts = [];
  }
  var PALETTE = ["#0369a1", "#7c3aed", "#059669", "#db2777", "#ea580c"];
  function drawChart(spec, host, lista = charts) {
    const canvas = el("canvas");
    host.append(el("div", { class: "chartbox" }, el("h3", {}, spec.title), el("div", { class: "chartwrap" }, canvas)));
    let ci = 0;
    const datasets = spec.series.map((s) => {
      let color = s.muted ? "#64748b" : s.accent ? "#d97706" : s.label === "Ra\xEDz" ? "#16a34a" : PALETTE[ci++ % PALETTE.length];
      return {
        label: s.label,
        data: s.points,
        showLine: !!s.line,
        borderColor: color,
        backgroundColor: color,
        borderWidth: s.thin ? 1.4 : 2,
        borderDash: s.dash ? [6, 5] : [],
        pointRadius: s.line ? s.thin ? 0 : 0 : s.big ? 6 : 4,
        pointHoverRadius: 6,
        tension: 0,
        spanGaps: false
      };
    });
    const c = new Chart(canvas, {
      type: "scatter",
      data: { datasets },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: false,
        parsing: false,
        normalized: true,
        scales: {
          x: { type: "linear", min: spec.xmin, max: spec.xmax, title: { display: !!spec.xlabel, text: spec.xlabel || "", color: "#1f2937" }, grid: { color: "#e2e8f0" }, border: { color: "#94a3b8" }, ticks: { color: "#334155" } },
          y: { type: "linear", min: spec.ymin, max: spec.ymax, title: { display: !!spec.ylabel, text: spec.ylabel || "", color: "#1f2937" }, grid: { color: "#e2e8f0" }, border: { color: "#94a3b8" }, ticks: { color: "#334155" } }
        },
        plugins: { legend: { labels: { usePointStyle: true, boxWidth: 8, color: "#1f2937" } } }
      },
      plugins: [{
        id: "guiaInterp",
        afterDatasetsDraw(chart) {
          const g = spec.guia;
          if (!g) return;
          const { ctx, chartArea: a, scales: { x: sx, y: sy } } = chart;
          const px = sx.getPixelForValue(g.x), py = sy.getPixelForValue(g.y);
          if (px < a.left || px > a.right || py < a.top || py > a.bottom) return;
          ctx.save();
          ctx.strokeStyle = "#d97706";
          ctx.lineWidth = 1.6;
          ctx.setLineDash([6, 5]);
          ctx.beginPath();
          ctx.moveTo(px, a.bottom);
          ctx.lineTo(px, py);
          ctx.lineTo(a.left, py);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.font = "bold 12px sans-serif";
          ctx.fillStyle = "#b45309";
          const tx = "x = " + g.tx, ty = "y = " + g.ty;
          const wx = ctx.measureText(tx).width, wy = ctx.measureText(ty).width;
          ctx.textBaseline = "bottom";
          const der = px + 5 + wx <= a.right;
          ctx.textAlign = der ? "left" : "right";
          ctx.fillText(tx, der ? px + 5 : px - 5, a.bottom - 4);
          ctx.textAlign = "left";
          ctx.textBaseline = py - 16 < a.top ? "top" : "bottom";
          ctx.fillText(ty, a.left + 4, py + (py - 16 < a.top ? 3 : -3));
          ctx.restore();
        }
      }, {
        id: "fondoBlanco",
        beforeDraw(chart) {
          const { ctx, width, height } = chart;
          ctx.save();
          ctx.globalCompositeOperation = "destination-over";
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, width, height);
          ctx.restore();
        }
      }]
    });
    lista.push(c);
  }
  function tsv(t) {
    return [t.cols.join("	"), ...t.rows.map((r) => r.map((c) => c == null ? "" : typeof c === "number" ? String(c) : typeof c === "object" && "pct" in c ? String(c.pct) : c).join("	"))].join("\n");
  }
  function drawTable(t) {
    const table = el("table", { class: "res" + (t.compact ? " compact" : "") });
    table.append(el("thead", {}, el("tr", {}, ...t.cols.map((c) => el("th", {}, c)))));
    const tb = el("tbody");
    t.rows.forEach((r, i) => tb.append(el("tr", { class: i === t.last ? "last" : "" }, ...r.map((c, j) => el("td", { class: typeof c === "string" && c === "fin" ? "fin" : j === 0 && t.compact ? "idx" : "" }, fmt(c))))));
    if (t.total) tb.append(el("tr", { class: "total" }, ...t.total.map((c) => el("td", {}, c == null ? "" : fmt(c)))));
    table.append(tb);
    const copy = el("button", { type: "button", class: "ghost", onclick: async (e) => {
      try {
        await navigator.clipboard.writeText(tsv(t));
        e.target.textContent = "Copiado \u2713";
      } catch (_) {
        e.target.textContent = "No se pudo copiar";
      }
      setTimeout(() => e.target.textContent = "Copiar para Excel", 1600);
    } }, "Copiar para Excel");
    const relleno = el("div", { class: "relleno" });
    const box = el("div", { class: "scroll" }, table, relleno);
    const fijable = t.rows.length > 5;
    let fijo = false;
    try {
      fijo = localStorage.getItem("mn-fijar") === "1";
    } catch (_) {
    }
    const pin = el("button", { type: "button", class: "ghost pin", "aria-pressed": "false" }, "");
    // con los títulos fijos, la tabla muestra una ventana de FILAS_VISIBLES filas
    const FILAS_VISIBLES = 5;
    const medir = () => {
      if (!fijo || !box.offsetHeight) return;
      const th = table.querySelector("thead th");
      if (th) box.style.setProperty("--w1", th.getBoundingClientRect().width + "px");
      const filas = table.querySelectorAll("tbody tr");
      if (filas.length <= FILAS_VISIBLES) return;
      const alto = filas[FILAS_VISIBLES - 1].getBoundingClientRect().bottom - table.getBoundingClientRect().top;
      const bordes = box.offsetHeight - box.clientHeight; // bordes y barra horizontal
      box.style.height = Math.ceil(alto + bordes) + "px";
    };
    const aplicar = () => {
      box.classList.toggle("fijo", fijo);
      table.classList.toggle("cols2", fijo && t.cols.length >= 5);
      pin.classList.toggle("on", fijo);
      pin.setAttribute("aria-pressed", fijo ? "true" : "false");
      pin.textContent = fijo ? "\u{1F4CC} Fijado" : "\u{1F4CC} Fijar t\xEDtulos";
      relleno.style.display = "none";
      box.style.height = "";
      medir();
    };
    pin.onclick = () => {
      fijo = !fijo;
      try {
        localStorage.setItem("mn-fijar", fijo ? "1" : "0");
      } catch (_) {
      }
      aplicar();
    };
    aplicar();
    if (window.ResizeObserver) new ResizeObserver(medir).observe(box);
    return el("section", { class: "tablebox" }, el("div", { class: "thead" }, el("h3", {}, t.title), el("div", { class: "tbtns" }, ...fijable ? [pin] : [], copy)), box);
  }
  function renderResult(res, host) {
    destroyCharts();
    host.innerHTML = "";
    const status = res.converged === false ? el("div", { class: "banner warn" }, "Atenci\xF3n: el m\xE9todo no termin\xF3 con el error pedido. Revisa las notas.") : null;
    if (status) host.append(status);
    const cards = el("div", { class: "summary" });
    res.summary.forEach(([k, v]) => cards.append(el("div", { class: "card" + (k === "Ra\xEDz aproximada" ? " key" : "") }, el("span", {}, k), el("b", {}, fmt(v)))));
    host.append(el("h2", {}, "Resultado"), cards);
    if (res.notes && res.notes.length) host.append(el("ul", { class: "notes" }, ...res.notes.map((n) => el("li", {}, n))));
    res.tables.forEach((t) => host.append(drawTable(t)));
    const chartHost = el("div", { class: "charts" });
    host.append(chartHost);
    res.charts.forEach((c) => drawChart(c, chartHost));
  }

  // ../metodos-numericos/js/numerics/raices.js
  var MAXIT_DEFAULT = 100;
  function curva(f, a, b, n = 240) {
    const pts = [];
    for (let k = 0; k <= n; k++) {
      const x = a + (b - a) * k / n;
      const y = f(x);
      pts.push({ x, y: Number.isFinite(y) ? y : null });
    }
    return pts;
  }
  function rango(xs, margen = 0.15) {
    const lo = Math.min(...xs), hi = Math.max(...xs);
    const d = hi - lo || Math.abs(hi) || 1;
    return [lo - d * margen, hi + d * margen];
  }
  function informe(res, iters, raiz, ea, es2) {
    return [
      ["N\xB0 de iteraciones", iters],
      ["Error aproximado", ea == null ? "\u2014" : fmtPct(ea)],
      ["Error soportado", fmtPct(es2)],
      ["Ra\xEDz aproximada", raiz]
    ];
  }
  var fmtPct = (v) => ({ pct: v });
  function bracket(v, formula) {
    const f = compileFx(v.f);
    let xl = v.xl, xu = v.xu;
    const es2 = v.es, maxIt = v.maxit || MAXIT_DEFAULT;
    if (!(xl < xu)) throw new Error("Se necesita XL < XU.");
    if (!(f(xl) * f(xu) < 0)) throw new Error("f(XL) y f(XU) deben tener signo opuesto: no hay cambio de signo en el intervalo.");
    const rows = [];
    let xrPrev = null, ea = null, fin = false, xr = null;
    for (let k = 1; k <= maxIt; k++) {
      const fl = f(xl), fu = f(xu);
      xr = formula(xl, xu, fl, fu);
      const fr = f(xr);
      ea = xrPrev == null ? null : Math.abs((xr - xrPrev) / xr) * 100;
      fin = ea != null && (formula.estricto ? ea < es2 : ea <= es2);
      rows.push([k, xl, xu, fl, fu, xr, fr, ea, fin ? "fin" : ""]);
      if (fin || fr === 0) {
        fin = true;
        break;
      }
      const p = fl * fr;
      const nxl = p > 0 ? xr : xl, nxu = p < 0 ? xr : xu;
      xl = nxl;
      xu = nxu;
      xrPrev = xr;
    }
    const a0 = v.xl, b0 = v.xu;
    const [lo, hi] = [a0 - (b0 - a0) * 0.1, b0 + (b0 - a0) * 0.1];
    return {
      summary: informe(null, rows.length, xr, ea, es2),
      converged: fin,
      tables: [{
        title: "Tabla de iteraciones",
        cols: ["No. Iteraci\xF3n", "XL", "XU", "f(XL)", "f(XU)", "XR", "f(XR)", "Ea (%)", "Es (%)"],
        rows,
        last: rows.length - 1
      }],
      charts: [{
        title: "f(x) y aproximaciones de la ra\xEDz",
        series: [
          { label: "f(x)", points: curva(f, lo, hi), line: true },
          { label: "Eje x", points: [{ x: lo, y: 0 }, { x: hi, y: 0 }], line: true, dash: true, muted: true },
          { label: "XR por iteraci\xF3n", points: rows.map((r) => ({ x: r[5], y: 0 })), line: false },
          { label: "Ra\xEDz", points: [{ x: xr, y: 0 }], line: false, big: true }
        ]
      }],
      notes: fin ? [] : ["No alcanz\xF3 el error soportado en el m\xE1ximo de iteraciones."]
    };
  }
  function biseccion(v) {
    return bracket(v, (xl, xu) => (xl + xu) / 2);
  }
  function falsaPosicion(v) {
    const fp = (xl, xu, fl, fu) => xu - fu * (xl - xu) / (fl - fu);
    fp.estricto = true;
    return bracket(v, fp);
  }
  function puntoFijo(v) {
    const g = compileFx(v.g);
    const f = v.f && v.f.trim() ? compileFx(v.f) : null;
    const es2 = v.es, maxIt = v.maxit || MAXIT_DEFAULT;
    const rows = [];
    let x = v.x0, ea = null, fin = false, xn = x, diverge = false;
    for (let k = 0; k <= maxIt; k++) {
      const gx = g(x);
      xn = gx;
      if (!Number.isFinite(gx)) {
        diverge = true;
        rows.push([k, x, xn, gx, null, "diverge"]);
        break;
      }
      ea = k === 0 ? null : Math.abs((xn - x) / xn) * 100;
      fin = ea != null && ea <= es2;
      rows.push([k, x, xn, gx, ea, fin ? "fin" : ""]);
      if (fin) break;
      x = xn;
    }
    const xs = rows.map((r) => r[1]).filter(Number.isFinite);
    const [lo, hi] = rango([...xs, xn].filter(Number.isFinite));
    const web = [{ x: rows[0][1], y: rows[0][1] }];
    rows.forEach((r) => {
      if (Number.isFinite(r[3])) {
        web.push({ x: r[1], y: r[3] });
        web.push({ x: r[3], y: r[3] });
      }
    });
    const series = [
      { label: "g(x)", points: curva(g, lo, hi), line: true },
      { label: "y = x", points: [{ x: lo, y: lo }, { x: hi, y: hi }], line: true, dash: true, muted: true },
      { label: "Iteraciones", points: web, line: true, thin: true, accent: true }
    ];
    if (f) series.unshift({ label: "f(x)", points: curva(f, lo, hi), line: true });
    const lastRow = rows[rows.length - 1];
    return {
      summary: informe(null, lastRow[0], lastRow[2], ea, es2),
      converged: fin,
      tables: [{
        title: "Tabla de iteraciones",
        cols: ["No. Iteraci\xF3n", "Xi", "Xi+1", "g(xi)", "Ea (%)", "Es (%)"],
        rows,
        last: rows.length - 1
      }],
      charts: [{ title: "Punto fijo: g(x) contra y = x", series }],
      notes: diverge ? ["El m\xE9todo diverge o sale del dominio de g(x). Prueba otro despeje g(x) o cambia x\u2080."] : fin ? [] : ["No alcanz\xF3 el error soportado: el m\xE9todo puede no converger con este g(x)."]
    };
  }
  function newtonRaphson(v) {
    const f = compileFx(v.f);
    const df = v.df && v.df.trim() ? compileFx(v.df) : derivativeOf(f);
    const es2 = v.es, maxIt = v.maxit || MAXIT_DEFAULT;
    const rows = [];
    let x = v.x0, ea = null, fin = false, xn = x, prev = null, err = null;
    for (let k = 0; k < maxIt; k++) {
      const fx2 = f(x), dfx = df(x);
      if (dfx === 0 || !Number.isFinite(dfx)) {
        err = "f'(x) = 0 o no definida en x = " + x + ".";
        break;
      }
      xn = x - fx2 / dfx;
      ea = k === 0 ? null : Math.abs((xn - prev) / xn) * 100;
      fin = ea != null && ea < es2;
      rows.push([k, x, fx2, dfx, xn, ea, fin ? "fin" : ""]);
      if (fin) break;
      prev = xn;
      x = xn;
    }
    if (!rows.length) throw new Error(err || "No se pudo iterar.");
    const xs = rows.map((r) => r[1]).concat([xn]);
    const [lo, hi] = rango(xs.filter(Number.isFinite));
    return {
      summary: informe(null, rows[rows.length - 1][0], xn, ea, es2),
      converged: fin,
      tables: [{ title: "Tabla de iteraciones", cols: ["No. Iteraci\xF3n", "Xi", "f(x)", "f'(x)", "Xi+1", "Ea (%)", "Es (%)"], rows, last: rows.length - 1 }],
      charts: [{
        title: "f(x) y puntos de Newton-Raphson",
        series: [
          { label: "f(x)", points: curva(f, lo, hi), line: true },
          { label: "Eje x", points: [{ x: lo, y: 0 }, { x: hi, y: 0 }], line: true, dash: true, muted: true },
          { label: "Xi", points: rows.map((r) => ({ x: r[1], y: r[2] })), line: false },
          { label: "Ra\xEDz", points: [{ x: xn, y: 0 }], line: false, big: true }
        ]
      }],
      notes: [...v.df && v.df.trim() ? [] : ["f'(x) calculada autom\xE1ticamente: " + df.expr], ...err ? [err] : [], ...fin || err ? [] : ["No alcanz\xF3 el error soportado en el m\xE1ximo de iteraciones."]]
    };
  }
  function secante(v) {
    const f = compileFx(v.f);
    const es2 = v.es, maxIt = v.maxit || MAXIT_DEFAULT;
    const rows = [];
    let a = v.x0, b = v.x1, ea = null, fin = false, xn = b, prev = null, err = null;
    for (let k = 1; k <= maxIt; k++) {
      const fa = f(a), fb = f(b);
      if (fa === fb) {
        err = "f(xi-1) = f(xi): divisi\xF3n entre cero.";
        break;
      }
      xn = b - fb * (a - b) / (fa - fb);
      ea = prev == null ? null : Math.abs((xn - prev) / xn) * 100;
      fin = ea != null && ea < es2;
      rows.push([k, a, b, fa, fb, xn, ea, fin ? "fin" : ""]);
      if (fin) break;
      prev = xn;
      a = b;
      b = xn;
    }
    if (!rows.length) throw new Error(err || "No se pudo iterar.");
    const xs = rows.flatMap((r) => [r[1], r[2]]).concat([xn]).filter(Number.isFinite);
    const [lo, hi] = rango(xs);
    return {
      summary: informe(null, rows.length, xn, ea, es2),
      converged: fin,
      tables: [{ title: "Tabla de iteraciones", cols: ["No. Iteraci\xF3n", "Xi-1", "Xi", "f(xi-1)", "f(xi)", "Xi+1", "Ea (%)", "Es (%)"], rows, last: rows.length - 1 }],
      charts: [{
        title: "f(x) y aproximaciones de la secante",
        series: [
          { label: "f(x)", points: curva(f, lo, hi), line: true },
          { label: "Eje x", points: [{ x: lo, y: 0 }, { x: hi, y: 0 }], line: true, dash: true, muted: true },
          { label: "Xi+1", points: rows.map((r) => ({ x: r[5], y: 0 })), line: false },
          { label: "Ra\xEDz", points: [{ x: xn, y: 0 }], line: false, big: true }
        ]
      }],
      notes: [...err ? [err] : [], ...fin || err ? [] : ["No alcanz\xF3 el error soportado en el m\xE1ximo de iteraciones."]]
    };
  }
  function muller(v) {
    const f = compileFx(v.f);
    const es2 = v.es, maxIt = v.maxit || MAXIT_DEFAULT;
    const rows = [];
    let x0 = v.x0, x1 = v.x1, x2 = v.x2, ea = null, fin = false, x3 = x2, err = null;
    for (let k = 1; k <= maxIt; k++) {
      const f0 = f(x0), f1 = f(x1), f2 = f(x2);
      const h0 = x1 - x0, h1 = x2 - x1;
      const d0 = (f1 - f0) / h0, d1 = (f2 - f1) / h1;
      const a = (d1 - d0) / (h1 + h0), b = a * h1 + d1, c = f2;
      const disc = b * b - 4 * a * c;
      if (disc < 0) {
        rows.push([k, x0, x1, x2, f0, f1, f2, h0, h1, d0, d1, a, b, c, "Ra\xEDz Im.", null, ""]);
        err = "Ra\xEDz imaginaria: el discriminante es negativo en la iteraci\xF3n " + k + ". Esta versi\xF3n trabaja solo con ra\xEDces reales (como la hoja de Excel).";
        break;
      }
      const rad = Math.sqrt(disc);
      x3 = b > 0 ? x2 + -2 * c / (b + rad) : x2 + -2 * c / (b - rad);
      ea = Math.abs((x3 - x2) / x3) * 100;
      fin = k > 1 && ea < es2;
      rows.push([k, x0, x1, x2, f0, f1, f2, h0, h1, d0, d1, a, b, c, rad, x3, ea, fin ? "fin" : ""]);
      if (fin) break;
      x0 = x1;
      x1 = x2;
      x2 = x3;
    }
    const cols = ["No. Ite.", "X0", "X1", "X2", "f(X0)", "f(X1)", "f(X2)", "h0", "h1", "\u03B40", "\u03B41", "a", "b", "c", "\u221A(b\xB2\u22124ac)", "X3", "Ea (%)", "Es (%)"];
    rows.forEach((r) => {
      while (r.length < cols.length - 1) r.push(null);
    });
    const xs = rows.flatMap((r) => [r[1], r[2], r[3]]).filter(Number.isFinite);
    const [lo, hi] = rango(xs.concat([x3]).filter(Number.isFinite));
    return {
      summary: informe(null, rows.length, x3, ea, es2),
      converged: fin,
      tables: [{ title: "Tabla de iteraciones", cols, rows: rows.map((r) => r.length === cols.length ? r : [...r, ""]), last: rows.length - 1 }],
      charts: [{
        title: "f(x) y ra\xEDz de M\xFCller",
        series: [
          { label: "f(x)", points: curva(f, lo, hi), line: true },
          { label: "Eje x", points: [{ x: lo, y: 0 }, { x: hi, y: 0 }], line: true, dash: true, muted: true },
          { label: "X3 por iteraci\xF3n", points: rows.filter((r) => Number.isFinite(r[15])).map((r) => ({ x: r[15], y: 0 })), line: false },
          { label: "Ra\xEDz", points: [{ x: x3, y: 0 }], line: false, big: true }
        ]
      }],
      notes: [...err ? [err] : [], ...fin || err ? [] : ["No alcanz\xF3 el error soportado en el m\xE1ximo de iteraciones."]]
    };
  }
  function bairstow(v) {
    let a = v.coef.slice();
    const es2 = v.es, maxIt = v.maxit || MAXIT_DEFAULT;
    if (a.length < 3) throw new Error("El polinomio debe ser al menos de grado 2.");
    if (a[0] === 0) throw new Error("El coeficiente principal no puede ser 0.");
    const tables = [], notes = [], raices = [];
    const original = a.slice();
    let pasada = 0;
    const cuad = (r, s) => {
      const d = r * r + 4 * s;
      return d >= 0 ? [[(r + Math.sqrt(d)) / 2, 0], [(r - Math.sqrt(d)) / 2, 0]] : [[r / 2, Math.sqrt(-d) / 2], [r / 2, -Math.sqrt(-d) / 2]];
    };
    let converged = true;
    while (a.length - 1 > 2) {
      pasada++;
      const n = a.length - 1;
      const A = a.slice().reverse();
      let r = v.r0, s = v.s0;
      const rows = [];
      let fin = false, B, C;
      for (let k = 1; k <= maxIt; k++) {
        B = new Array(n + 1).fill(0);
        C = new Array(n + 1).fill(0);
        B[n] = A[n];
        B[n - 1] = A[n - 1] + r * B[n];
        for (let i = n - 2; i >= 0; i--) B[i] = A[i] + r * B[i + 1] + s * B[i + 2];
        C[n] = B[n];
        C[n - 1] = B[n - 1] + r * C[n];
        for (let i = n - 2; i >= 1; i--) C[i] = B[i] + r * C[i + 1] + s * C[i + 2];
        const det = C[2] * C[2] - C[3] * C[1];
        if (det === 0) {
          notes.push("Determinante cero en la pasada " + pasada + ": cambia r\u2080 y s\u2080.");
          converged = false;
          break;
        }
        const dr = (-B[1] * C[2] + B[0] * C[3]) / det;
        const ds = (-B[0] * C[2] + B[1] * C[1]) / det;
        const rn = r + dr, sn = s + ds;
        const ear = Math.abs(dr / rn) * 100, eas = Math.abs(ds / sn) * 100;
        fin = ear < es2 && eas < es2;
        rows.push([k, r, s, B[1], B[0], C[1], C[2], C[3], dr, ds, ear, eas, fin ? "fin" : ""]);
        r = rn;
        s = sn;
        if (fin) break;
      }
      if (!rows.length) break;
      if (!fin) {
        converged = false;
        notes.push("La pasada " + pasada + " no alcanz\xF3 el error soportado.");
      }
      const q = B.slice(2).reverse();
      tables.push({
        title: `Pasada ${pasada} \u2014 factor x\xB2 \u2212 (${fmtN(r)})x \u2212 (${fmtN(s)}) \xB7 grado ${n}`,
        cols: ["No. Ite.", "r", "s", "b1", "b0", "c1", "c2", "c3", "\u0394r", "\u0394s", "Ea,r (%)", "Ea,s (%)", "Es (%)"],
        rows,
        last: rows.length - 1
      });
      cuad(r, s).forEach((z) => raices.push(z));
      a = q;
    }
    if (a.length === 3) {
      const [c2, c1, c0] = a;
      const d = c1 * c1 - 4 * c2 * c0;
      if (d >= 0) {
        raices.push([(-c1 + Math.sqrt(d)) / (2 * c2), 0], [(-c1 - Math.sqrt(d)) / (2 * c2), 0]);
      } else raices.push([-c1 / (2 * c2), Math.sqrt(-d) / (2 * c2)], [-c1 / (2 * c2), -Math.sqrt(-d) / (2 * c2)]);
    } else if (a.length === 2) raices.push([-a[1] / a[0], 0]);
    const rootRows = raices.map((z, k) => [k + 1, z[0], z[1], z[1] === 0 ? "real" : "compleja"]);
    const poly = (x) => original.reduce((acc, c) => acc * x + c, 0);
    const reales = raices.filter((z) => z[1] === 0).map((z) => z[0]);
    const [lo, hi] = rango(reales.length ? reales : [-1, 1], 0.4);
    return {
      summary: [["Grado", original.length - 1], ["Ra\xEDces halladas", raices.length], ["Error soportado", fmtPct(es2)]],
      converged,
      tables: [
        ...tables,
        { title: "Ra\xEDces del polinomio", cols: ["#", "Parte real", "Parte imaginaria", "Tipo"], rows: rootRows, last: -1 }
      ],
      charts: [{
        title: "Polinomio y ra\xEDces reales",
        series: [
          { label: "P(x)", points: curva(poly, lo, hi), line: true },
          { label: "Eje x", points: [{ x: lo, y: 0 }, { x: hi, y: 0 }], line: true, dash: true, muted: true },
          { label: "Ra\xEDces reales", points: reales.map((x) => ({ x, y: 0 })), line: false, big: true }
        ]
      }],
      notes
    };
  }
  var fmtN = (x) => (Math.round(x * 1e6) / 1e6).toString();

  // ../metodos-numericos/js/numerics/sistemas.js
  var sub = (n) => "X" + String(n).split("").map((c) => "\u2080\u2081\u2082\u2083\u2084\u2085\u2086\u2087\u2088\u2089"[+c]).join("");
  function matTable(title, M, colLabels, rowLabel = "i") {
    const n = M[0].length;
    const cols = [rowLabel, ...colLabels || Array.from({ length: n }, (_, j) => String(j + 1))];
    return { title, cols, rows: M.map((r, i) => [i + 1, ...r]), last: -1, compact: true };
  }
  function matVec(A, x) {
    return A.map((r) => r.reduce((s, a, j) => s + a * x[j], 0));
  }
  function resolverGauss(A, b) {
    const n = b.length;
    const M = A.map((r, i) => [...r, b[i]]);
    for (let k = 0; k < n; k++) {
      let p = k;
      for (let i = k + 1; i < n; i++) if (Math.abs(M[i][k]) > Math.abs(M[p][k])) p = i;
      if (Math.abs(M[p][k]) < 1e-14) throw new Error("El sistema es singular.");
      [M[k], M[p]] = [M[p], M[k]];
      for (let i = k + 1; i < n; i++) {
        const f = M[i][k] / M[k][k];
        for (let j = k; j <= n; j++) M[i][j] -= f * M[k][j];
      }
    }
    const x = new Array(n).fill(0);
    for (let i = n - 1; i >= 0; i--) {
      let s = M[i][n];
      for (let j = i + 1; j < n; j++) s -= M[i][j] * x[j];
      x[i] = s / M[i][i];
    }
    return x;
  }
  function resultados(x, extra = []) {
    return [...x.map((v, i) => [sub(i + 1), v]), ...extra];
  }
  function verificacion(A, x, b) {
    const ax = matVec(A, x);
    const rows = ax.map((v, i) => [i + 1, v, b[i], Math.abs(v - b[i])]);
    return { title: "Comprobaci\xF3n: A\xB7X contra B", cols: ["Fila", "A\xB7X", "B", "|A\xB7X \u2212 B|"], rows, last: -1, compact: true };
  }
  function gaussSeidel(v) {
    const { A, b, x0, es: es2 } = v;
    const n = b.length, maxIt = v.maxit || 100;
    for (let i = 0; i < n; i++) if (A[i][i] === 0) throw new Error("Hay un cero en la diagonal principal (fila " + (i + 1) + "). Reordena las ecuaciones.");
    const dominante = A.every((r, i) => Math.abs(r[i]) >= r.reduce((s, a, j) => j === i ? s : s + Math.abs(a), 0));
    let x = x0.slice();
    const rows = [{ k: 0, x: x.slice(), ea: null }];
    let fin = false;
    for (let k = 1; k <= maxIt; k++) {
      const old = x.slice(), ea = [];
      for (let i = 0; i < n; i++) {
        let s = b[i];
        for (let j = 0; j < n; j++) if (j !== i) s -= A[i][j] * x[j];
        const nv = s / A[i][i];
        ea.push(nv === 0 ? old[i] === 0 ? 0 : 100 : Math.abs((nv - old[i]) / nv) * 100);
        x[i] = nv;
      }
      fin = ea.every((e) => e <= es2);
      rows.push({ k, x: x.slice(), ea, fin });
      if (fin || !x.every(Number.isFinite)) break;
    }
    const cols = ["No. Ite.", ...x.map((_, i) => sub(i + 1)), ...x.map((_, i) => `Ea${i + 1} (%)`), "Es (%)"];
    const trows = rows.map((r) => [r.k, ...r.x, ...r.ea || x.map(() => null), r.fin ? "fin" : ""]);
    const last = rows.length - 1;
    const ult = rows[last];
    const series = x.map((_, i) => ({ label: sub(i + 1), points: rows.map((r) => ({ x: r.k, y: r.x[i] })), line: true }));
    return {
      summary: [["N\xB0 de iteraciones", last], ["Error soportado", { pct: es2 }], ...resultados(ult.x)],
      converged: fin,
      tables: [{ title: "Tabla de iteraciones", cols, rows: trows, last }, verificacion(A, ult.x, b)],
      charts: [{ title: "Convergencia de las inc\xF3gnitas", series, xlabel: "Iteraci\xF3n" }],
      notes: [...dominante ? [] : ["La matriz no es diagonalmente dominante: la convergencia no est\xE1 garantizada."], ...fin ? [] : ["No alcanz\xF3 el error soportado en el m\xE1ximo de iteraciones."]]
    };
  }
  function descomposicionLU(v) {
    const { A, b } = v;
    const n = b.length;
    const L = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_2, j) => i === j ? 1 : 0));
    const U = Array.from({ length: n }, () => new Array(n).fill(0));
    for (let k = 0; k < n; k++) {
      for (let j = k; j < n; j++) {
        let s = A[k][j];
        for (let p = 0; p < k; p++) s -= L[k][p] * U[p][j];
        U[k][j] = s;
      }
      if (Math.abs(U[k][k]) < 1e-14) throw new Error("Pivote cero en la fila " + (k + 1) + ": esta descomposici\xF3n sin pivoteo no se puede hacer. Reordena las ecuaciones.");
      for (let i = k + 1; i < n; i++) {
        let s = A[i][k];
        for (let p = 0; p < k; p++) s -= L[i][p] * U[p][k];
        L[i][k] = s / U[k][k];
      }
    }
    const d = new Array(n).fill(0);
    for (let i = 0; i < n; i++) {
      let s = b[i];
      for (let j = 0; j < i; j++) s -= L[i][j] * d[j];
      d[i] = s;
    }
    const x = new Array(n).fill(0);
    for (let i = n - 1; i >= 0; i--) {
      let s = d[i];
      for (let j = i + 1; j < n; j++) s -= U[i][j] * x[j];
      x[i] = s / U[i][i];
    }
    const labels = Array.from({ length: n }, (_, j) => String(j + 1));
    return {
      summary: resultados(x),
      converged: true,
      tables: [
        matTable("L (triangular inferior, diagonal = 1)", L, labels),
        matTable("U (triangular superior)", U, labels),
        { title: "Sustituci\xF3n hacia adelante: L\xB7D = B", cols: ["i", "B", "D"], rows: d.map((v2, i) => [i + 1, b[i], v2]), last: -1, compact: true },
        { title: "Sustituci\xF3n hacia atr\xE1s: U\xB7X = D", cols: ["i", "D", "X"], rows: x.map((v2, i) => [i + 1, d[i], v2]), last: -1, compact: true },
        verificacion(A, x, b)
      ],
      charts: [],
      notes: []
    };
  }
  function cholesky(v) {
    const { A, b } = v;
    const n = b.length;
    for (let i = 0; i < n; i++) for (let j = 0; j < i; j++) if (Math.abs(A[i][j] - A[j][i]) > 1e-9 * (1 + Math.abs(A[i][j]))) throw new Error("La matriz A debe ser sim\xE9trica (falla A[" + (i + 1) + "][" + (j + 1) + "] \u2260 A[" + (j + 1) + "][" + (i + 1) + "]).");
    const L = Array.from({ length: n }, () => new Array(n).fill(0));
    for (let k = 0; k < n; k++) {
      for (let i = 0; i < k; i++) {
        let s2 = A[k][i];
        for (let j = 0; j < i; j++) s2 -= L[i][j] * L[k][j];
        L[k][i] = s2 / L[i][i];
      }
      let s = A[k][k];
      for (let j = 0; j < k; j++) s -= L[k][j] * L[k][j];
      if (s <= 0) throw new Error("La matriz no es definida positiva (ra\xEDz de un n\xFAmero \u2264 0 en la fila " + (k + 1) + ").");
      L[k][k] = Math.sqrt(s);
    }
    const LT = L[0].map((_, j) => L.map((r) => r[j]));
    const d = new Array(n).fill(0);
    for (let i = 0; i < n; i++) {
      let s = b[i];
      for (let j = 0; j < i; j++) s -= L[i][j] * d[j];
      d[i] = s / L[i][i];
    }
    const x = new Array(n).fill(0);
    for (let i = n - 1; i >= 0; i--) {
      let s = d[i];
      for (let j = i + 1; j < n; j++) s -= LT[i][j] * x[j];
      x[i] = s / LT[i][i];
    }
    const labels = Array.from({ length: n }, (_, j) => String(j + 1));
    return {
      summary: resultados(x),
      converged: true,
      tables: [
        matTable("L", L, labels),
        matTable("L\u1D40", LT, labels),
        { title: "Sustituci\xF3n hacia adelante: L\xB7D = B", cols: ["i", "B", "D"], rows: d.map((v2, i) => [i + 1, b[i], v2]), last: -1, compact: true },
        { title: "Sustituci\xF3n hacia atr\xE1s: L\u1D40\xB7X = D", cols: ["i", "D", "X"], rows: x.map((v2, i) => [i + 1, d[i], v2]), last: -1, compact: true },
        verificacion(A, x, b)
      ],
      charts: [],
      notes: []
    };
  }
  function thomas(v) {
    const { A, b } = v;
    const n = b.length;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (Math.abs(i - j) > 1 && A[i][j] !== 0) throw new Error("La matriz no es tridiagonal: A[" + (i + 1) + "][" + (j + 1) + "] debe ser 0.");
    const e = new Array(n).fill(0), f = new Array(n).fill(0), g = new Array(n).fill(0), r = b.slice();
    for (let i = 0; i < n; i++) {
      f[i] = A[i][i];
      if (i > 0) e[i] = A[i][i - 1];
      if (i < n - 1) g[i] = A[i][i + 1];
    }
    const e0 = e.slice(), f0 = f.slice();
    for (let k = 1; k < n; k++) {
      if (f[k - 1] === 0) throw new Error("Pivote cero en la fila " + k + ".");
      e[k] = e[k] / f[k - 1];
      f[k] = f[k] - e[k] * g[k - 1];
    }
    const d = r.slice();
    for (let k = 1; k < n; k++) d[k] = d[k] - e[k] * d[k - 1];
    const x = new Array(n).fill(0);
    x[n - 1] = d[n - 1] / f[n - 1];
    for (let k = n - 2; k >= 0; k--) x[k] = (d[k] - g[k] * x[k + 1]) / f[k];
    const L = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_2, j) => i === j ? 1 : j === i - 1 ? e[i] : 0));
    const U = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_2, j) => i === j ? f[i] : j === i + 1 ? g[i] : 0));
    const labels = Array.from({ length: n }, (_, j) => String(j + 1));
    return {
      summary: resultados(x),
      converged: true,
      tables: [
        { title: "Vectores de la matriz tridiagonal", cols: ["i", "e (subdiagonal)", "f (diagonal)", "g (superdiagonal)", "B"], rows: e0.map((_, i) => [i + 1, i ? e0[i] : null, f0[i], i < n - 1 ? g[i] : null, b[i]]), last: -1, compact: true },
        matTable("L", L, labels),
        matTable("U", U, labels),
        { title: "Sustituci\xF3n hacia adelante: L\xB7D = B", cols: ["i", "B", "D"], rows: d.map((v2, i) => [i + 1, b[i], v2]), last: -1, compact: true },
        { title: "Sustituci\xF3n hacia atr\xE1s: U\xB7X = D", cols: ["i", "D", "X"], rows: x.map((v2, i) => [i + 1, d[i], v2]), last: -1, compact: true },
        verificacion(A, x, b)
      ],
      charts: [],
      notes: []
    };
  }

  // ../metodos-numericos/js/numerics/ajuste.js
  var sum = (a) => a.reduce((s, v) => s + v, 0);
  var sub2 = (n) => String(n).split("").map((c) => "\u2080\u2081\u2082\u2083\u2084\u2085\u2086\u2087\u2088\u2089"[+c]).join("");
  function estadistica(y, yhat, parametros) {
    const n = y.length, ym = sum(y) / n;
    const St = sum(y.map((v) => (v - ym) ** 2));
    const Sr = sum(y.map((v, i) => (v - yhat[i]) ** 2));
    const gl = n - parametros;
    const Sy = n > 1 ? Math.sqrt(St / (n - 1)) : NaN;
    const Syx = gl > 0 ? Math.sqrt(Sr / gl) : NaN;
    const r2 = St === 0 ? NaN : (St - Sr) / St;
    return { n, ym, St, Sr, Sy, Syx, r2, r: Math.sqrt(Math.max(r2, 0)) };
  }
  function resumenEstadistica(e) {
    return [
      ["n", e.n],
      ["\u0232", e.ym],
      ["St = \u03A3(yi \u2212 \u0232)\xB2", e.St],
      ["Sr", e.Sr],
      ["Sy", e.Sy],
      ["Sy/x", e.Syx],
      ["Criterio", e.Syx < e.Sy ? "Es adecuado (Sy/x < Sy)" : "No es adecuado (Sy/x \u2265 Sy)"],
      ["r\xB2", e.r2],
      ["r", e.r]
    ];
  }
  function regresionLineal(v) {
    const { x, y } = v;
    const n = x.length;
    if (n < 2) throw new Error("Se necesitan al menos 2 puntos.");
    const sx = sum(x), sy = sum(y), sxx = sum(x.map((a) => a * a)), sxy = sum(x.map((a, i) => a * y[i]));
    const den = n * sxx - sx * sx;
    if (den === 0) throw new Error("Todos los valores de x son iguales.");
    const a1 = (n * sxy - sx * sy) / den, a0 = sy / n - a1 * sx / n;
    const yhat = x.map((a) => a0 + a1 * a);
    const e = estadistica(y, yhat, 2);
    const rows = x.map((a, i) => [i + 1, a, y[i], (y[i] - e.ym) ** 2, (y[i] - a0 - a1 * a) ** 2]);
    const lo = Math.min(...x), hi = Math.max(...x), d = (hi - lo) * 0.05;
    return {
      summary: [["a0", a0], ["a1", a1], ["Ecuaci\xF3n", `y = ${r6(a0)} ${a1 < 0 ? "\u2212" : "+"} ${r6(Math.abs(a1))}\xB7x`], ["x\u0304", sx / n], ["\u03A3xi", sx], ["\u03A3yi", sy], ["\u03A3xi\xB2", sxx], ["\u03A3xi\xB7yi", sxy], ...resumenEstadistica(e)],
      converged: true,
      tables: [{ title: "Datos y sumas", cols: ["n", "Xi", "Yi", "(Yi \u2212 \u0232)\xB2", "(yi \u2212 a0 \u2212 a1\xB7xi)\xB2"], rows, last: -1, compact: true, total: ["\u03A3", sx, sy, e.St, e.Sr] }],
      charts: [{
        title: "Datos y recta de regresi\xF3n",
        series: [
          { label: "Datos", points: x.map((a, i) => ({ x: a, y: y[i] })), line: false, big: true },
          { label: "Recta", points: [{ x: lo - d, y: a0 + a1 * (lo - d) }, { x: hi + d, y: a0 + a1 * (hi + d) }], line: true }
        ]
      }],
      notes: ["Sy se calcula como \u221A(St/(n\u22121))."]
    };
  }
  function regresionPolinomial(v) {
    const { x, y, m } = v;
    const n = x.length;
    if (n < m + 1) throw new Error(`Para grado ${m} se necesitan al menos ${m + 1} puntos.`);
    const N = m + 1;
    const A = Array.from({ length: N }, (_, i) => Array.from({ length: N }, (_2, j) => sum(x.map((a2) => a2 ** (i + j)))));
    const B = Array.from({ length: N }, (_, i) => sum(x.map((a2, k) => a2 ** i * y[k])));
    const a = resolverGauss(A, B);
    const p = (t) => a.reduce((s, c, i) => s + c * t ** i, 0);
    const yhat = x.map(p);
    const e = estadistica(y, yhat, N);
    const rows = x.map((t, i) => [i + 1, t, y[i], yhat[i], (y[i] - e.ym) ** 2, (y[i] - yhat[i]) ** 2]);
    const lo = Math.min(...x), hi = Math.max(...x), d = (hi - lo) * 0.05;
    const pts = [];
    for (let k = 0; k <= 200; k++) {
      const t = lo - d + (hi - lo + 2 * d) * k / 200;
      pts.push({ x: t, y: p(t) });
    }
    return {
      summary: [...a.map((c, i) => ["a" + sub2(i), c]), ...resumenEstadistica(e)],
      converged: true,
      tables: [
        matTable("Sistema de ecuaciones normales: [A]\xB7{a} = {B}", A.map((r, i) => [...r, B[i]]), [...a.map((_, i) => "a" + sub2(i)), "B"]),
        { title: "Datos y sumas", cols: ["n", "Xi", "Yi", "\u0177i", "(Yi \u2212 \u0232)\xB2", "(yi \u2212 \u0177i)\xB2"], rows, last: -1, compact: true }
      ],
      charts: [{ title: `Datos y polinomio de grado ${m}`, series: [{ label: "Datos", points: x.map((t, i) => ({ x: t, y: y[i] })), line: false, big: true }, { label: "Polinomio", points: pts, line: true }] }],
      notes: []
    };
  }
  function regresionMultiple(v) {
    const { X, y } = v;
    const n = y.length, k = X[0].length;
    if (n < k + 1) throw new Error(`Se necesitan al menos ${k + 1} puntos.`);
    const Z = X.map((r) => [1, ...r]);
    const N = k + 1;
    const A = Array.from({ length: N }, (_, i) => Array.from({ length: N }, (_2, j) => sum(Z.map((r) => r[i] * r[j]))));
    const B = Array.from({ length: N }, (_, i) => sum(Z.map((r, q) => r[i] * y[q])));
    const a = resolverGauss(A, B);
    const yhat = Z.map((r) => sum(r.map((c, i) => c * a[i])));
    const e = estadistica(y, yhat, N);
    const rows = X.map((r, i) => [i + 1, y[i], ...r, yhat[i], (y[i] - e.ym) ** 2, (y[i] - yhat[i]) ** 2]);
    const cols = ["n", "Y", ...X[0].map((_, i) => "X" + (i + 1)), "\u0177", "(Y \u2212 \u0232)\xB2", "(Y \u2212 \u0177)\xB2"];
    const eq = "y = " + r6(a[0]) + a.slice(1).map((c, i) => (c < 0 ? " \u2212 " : " + ") + r6(Math.abs(c)) + `\xB7x${i + 1}`).join("");
    return {
      summary: [...a.map((c, i) => ["a" + sub2(i), c]), ["Ecuaci\xF3n", eq], ...resumenEstadistica(e)],
      converged: true,
      tables: [
        matTable("Sistema de ecuaciones normales: [A]\xB7{a} = {B}", A.map((r, i) => [...r, B[i]]), [...a.map((_, i) => "a" + sub2(i)), "B"]),
        { title: "Datos y sumas", cols, rows, last: -1, compact: true }
      ],
      charts: [{
        title: "Valores reales contra valores ajustados",
        xlabel: "y real",
        ylabel: "\u0177 ajustado",
        series: [
          { label: "Puntos", points: y.map((t, i) => ({ x: t, y: yhat[i] })), line: false, big: true },
          { label: "Ajuste perfecto", points: [{ x: Math.min(...y), y: Math.min(...y) }, { x: Math.max(...y), y: Math.max(...y) }], line: true, dash: true, muted: true }
        ]
      }],
      notes: []
    };
  }
  function diferenciasDivididas(xs, ys) {
    const n = xs.length;
    const T = [ys.slice()];
    for (let o = 1; o < n; o++) {
      const prev = T[o - 1], cur = [];
      for (let i = 0; i < n - o; i++) cur.push((prev[i + 1] - prev[i]) / (xs[i + o] - xs[i]));
      T.push(cur);
    }
    return T;
  }
  function newtonInterpolacion(v) {
    const { x, y, xp, real: real2 } = v;
    const n = x.length;
    if (new Set(x).size !== n) throw new Error("Los valores de x no deben repetirse.");
    const T = diferenciasDivididas(x, y);
    const nombres = ["f(xi)", "primero", "segundo", "tercero", "cuarto", "quinto", "sexto", "s\xE9ptimo", "octavo", "noveno"];
    const rows = x.map((xi, i) => [i, xi, ...T.map((col) => i < col.length ? col[i] : null)]);
    const b = T.map((c) => c[0]);
    const pasos = [];
    let res = b[0], prod = 1;
    pasos.push([0, b[0], 1, res]);
    for (let k = 1; k < n; k++) {
      prod *= xp - x[k - 1];
      res += b[k] * prod;
      pasos.push([k, b[k], prod, res]);
    }
    const sumary = [["Resultado f" + (n - 1) + "(x)", res]];
    if (real2 != null && Number.isFinite(real2)) {
      sumary.push(["Valor real", real2]);
      sumary.push(["Error (%)", { pct: Math.abs(1 - res / real2) * 100 }]);
    }
    const poly = (t) => {
      let r = b[0], p = 1;
      for (let k = 1; k < n; k++) {
        p *= t - x[k - 1];
        r += b[k] * p;
      }
      return r;
    };
    const lo = Math.min(...x, xp), hi = Math.max(...x, xp), d = (hi - lo) * 0.08;
    const pts = [];
    for (let k = 0; k <= 200; k++) {
      const t = lo - d + (hi - lo + 2 * d) * k / 200;
      pts.push({ x: t, y: poly(t) });
    }
    return {
      summary: sumary,
      converged: true,
      tables: [
        { title: "Diferencias divididas", cols: ["i", "Xi", ...nombres.slice(0, n)], rows, last: -1, compact: true },
        { title: "Construcci\xF3n del polinomio de Newton", cols: ["k", "bk", "\u03A0(x \u2212 xj)", "Acumulado"], rows: pasos, last: pasos.length - 1, compact: true }
      ],
      charts: [{
        title: "Polinomio interpolante",
        series: [
          { label: "Polinomio", points: pts, line: true },
          { label: "Puntos", points: x.map((t, i) => ({ x: t, y: y[i] })), line: false, big: true },
          { label: "x buscado", points: [{ x: xp, y: res }], line: false, accent: true, big: true }
        ],
        guia: { x: xp, y: res, tx: fmt(xp), ty: fmt(res) }
      }],
      notes: []
    };
  }
  function lagrangeInterpolacion(v) {
    const { x, y, xp, real: real2 } = v;
    const n = x.length;
    if (new Set(x).size !== n) throw new Error("Los valores de x no deben repetirse.");
    const L = x.map((xi, i) => x.reduce((p, xj, j) => j === i ? p : p * (xp - xj) / (xi - xj), 1));
    const rows = x.map((xi, i) => [i, xi, y[i], L[i], L[i] * y[i]]);
    const res = sum(rows.map((r) => r[4]));
    const sumary = [["P(x)", res]];
    if (real2 != null && Number.isFinite(real2)) {
      sumary.push(["Valor real", real2]);
      sumary.push(["Error (%)", { pct: Math.abs(1 - res / real2) * 100 }]);
    }
    const poly = (t) => x.reduce((s, xi, i) => s + y[i] * x.reduce((p, xj, j) => j === i ? p : p * (t - xj) / (xi - xj), 1), 0);
    const lo = Math.min(...x, xp), hi = Math.max(...x, xp), d = (hi - lo) * 0.08;
    const pts = [];
    for (let k = 0; k <= 200; k++) {
      const t = lo - d + (hi - lo + 2 * d) * k / 200;
      pts.push({ x: t, y: poly(t) });
    }
    return {
      summary: sumary,
      converged: true,
      tables: [{ title: "Polinomios de Lagrange", cols: ["i", "Xi", "F(xi)", "Li(x)", "Li(x)\xB7F(xi)"], rows, last: -1, compact: true, total: ["\u03A3", null, null, null, res] }],
      charts: [{
        title: "Polinomio interpolante",
        series: [
          { label: "Polinomio", points: pts, line: true },
          { label: "Puntos", points: x.map((t, i) => ({ x: t, y: y[i] })), line: false, big: true },
          { label: "x buscado", points: [{ x: xp, y: res }], line: false, accent: true, big: true }
        ],
        guia: { x: xp, y: res, tx: fmt(xp), ty: fmt(res) }
      }],
      notes: []
    };
  }
  var r6 = (c) => (Math.round(c * 1e6) / 1e6).toString();

  // ../metodos-numericos/js/numerics/integracion.js
  var GL = {
    2: { t: [-0.5773502691896257, 0.5773502691896257], w: [1, 1] },
    3: { t: [-0.7745966692414834, 0, 0.7745966692414834], w: [0.5555555555555556, 0.8888888888888888, 0.5555555555555556] },
    4: { t: [-0.8611363115940526, -0.3399810435848563, 0.3399810435848563, 0.8611363115940526], w: [0.3478548451374538, 0.6521451548625461, 0.6521451548625461, 0.3478548451374538] },
    5: { t: [-0.906179845938664, -0.5384693101056831, 0, 0.5384693101056831, 0.906179845938664], w: [0.2369268850561891, 0.4786286704993665, 0.5688888888888889, 0.4786286704993665, 0.2369268850561891] }
  };
  function referencia(f, a, b) {
    const g = GL[5], P = 400;
    let s = 0;
    for (let p = 0; p < P; p++) {
      const lo = a + (b - a) * p / P, hi = a + (b - a) * (p + 1) / P;
      const c = (hi + lo) / 2, h = (hi - lo) / 2;
      for (let i = 0; i < 5; i++) s += g.w[i] * f(c + h * g.t[i]) * h;
    }
    return s;
  }
  function real(v, f) {
    if (v.real != null && Number.isFinite(v.real)) return { val: v.real, texto: "Valor real" };
    return { val: referencia(f, v.a, v.b), texto: "Valor de referencia" };
  }
  function resumen(I, v, f, extra = []) {
    const r = real(v, f);
    const et = r.val - I;
    return [
      ...extra,
      ["Integral aproximada I", I],
      [r.texto, r.val],
      ["Et = real \u2212 I", et],
      ["\u03B5t (%)", r.val === 0 ? "\u2014" : { pct: Math.abs(et / r.val) * 100 }]
    ];
  }
  function grafica(f, a, b, xs) {
    const d = (b - a) * 0.05;
    return [{
      title: "f(x) y puntos usados",
      series: [
        { label: "f(x)", points: curva(f, a - d, b + d), line: true },
        { label: "Puntos xi", points: xs.map((x) => ({ x, y: f(x) })), line: false, big: true },
        { label: "Eje x", points: [{ x: a - d, y: 0 }, { x: b + d, y: 0 }], line: true, dash: true, muted: true }
      ]
    }];
  }
  function puntos(f, a, b, n) {
    const h = (b - a) / n;
    return Array.from({ length: n + 1 }, (_, i) => {
      const x = a + i * h;
      return [i, x, f(x)];
    });
  }
  function valida(v) {
    if (!(v.b > v.a)) throw new Error("Se necesita a < b.");
  }
  function trapecioMultiple(v) {
    valida(v);
    const f = compileFx(v.f), n = v.n;
    if (!(n >= 1) || !Number.isInteger(n)) throw new Error("n debe ser un entero \u2265 1.");
    const P = puntos(f, v.a, v.b, n), h = (v.b - v.a) / n;
    const f0 = P[0][2], fn = P[n][2], s = P.slice(1, n).reduce((t, r) => t + r[2], 0);
    const I = h / 2 * (f0 + 2 * s + fn);
    return {
      summary: resumen(I, v, f, [["h", h], ["F(x0)", f0], ["\u03A3 F(xi), i = 1\u2026n\u22121", s], ["F(xn)", fn]]),
      converged: true,
      tables: [{ title: "Puntos de la integral", cols: ["i", "Xi", "F(xi)"], rows: P, last: -1, compact: true }],
      charts: grafica(f, v.a, v.b, P.map((r) => r[1])),
      notes: ["I = (h/2)\xB7[F(x0) + 2\xB7\u03A3F(xi) + F(xn)]"]
    };
  }
  function simpson13Simple(v) {
    valida(v);
    const f = compileFx(v.f), P = puntos(f, v.a, v.b, 2), h = (v.b - v.a) / 2;
    const I = h / 3 * (P[0][2] + 4 * P[1][2] + P[2][2]);
    return {
      summary: resumen(I, v, f, [["h", h]]),
      converged: true,
      tables: [{ title: "Puntos de la integral", cols: ["i", "Xi", "F(xi)"], rows: P, last: -1, compact: true }],
      charts: grafica(f, v.a, v.b, P.map((r) => r[1])),
      notes: ["I = (h/3)\xB7[F(x0) + 4\xB7F(x1) + F(x2)]"]
    };
  }
  function simpson13Multiple(v) {
    valida(v);
    const n = v.n;
    if (!Number.isInteger(n) || n < 2 || n % 2) throw new Error("n debe ser un entero par \u2265 2.");
    const f = compileFx(v.f), P = puntos(f, v.a, v.b, n), h = (v.b - v.a) / n;
    const impares = P.filter((r, i) => i % 2 === 1 && i < n).reduce((t, r) => t + r[2], 0);
    const pares = P.filter((r, i) => i % 2 === 0 && i > 0 && i < n).reduce((t, r) => t + r[2], 0);
    const I = (v.b - v.a) * (P[0][2] + 4 * impares + 2 * pares + P[n][2]) / (3 * n);
    return {
      summary: resumen(I, v, f, [["h", h], ["\u03A3 F(xi) impares", impares], ["\u03A3 F(xi) pares", pares], ["F(x0)", P[0][2]], ["F(xn)", P[n][2]]]),
      converged: true,
      tables: [{ title: "Puntos de la integral", cols: ["i", "Xi", "F(xi)"], rows: P, last: -1, compact: true }],
      charts: grafica(f, v.a, v.b, P.map((r) => r[1])),
      notes: ["I = (b\u2212a)\xB7[F(x0) + 4\xB7\u03A3F(impares) + 2\xB7\u03A3F(pares) + F(xn)] / (3n)"]
    };
  }
  function simpson38(v) {
    valida(v);
    const f = compileFx(v.f), P = puntos(f, v.a, v.b, 3), h = (v.b - v.a) / 3;
    const I = 3 * h / 8 * (P[0][2] + 3 * P[1][2] + 3 * P[2][2] + P[3][2]);
    return {
      summary: resumen(I, v, f, [["h", h]]),
      converged: true,
      tables: [{ title: "Puntos de la integral", cols: ["i", "Xi", "F(xi)"], rows: P, last: -1, compact: true }],
      charts: grafica(f, v.a, v.b, P.map((r) => r[1])),
      notes: ["I = (3h/8)\xB7[F(x0) + 3\xB7F(x1) + 3\xB7F(x2) + F(x3)]"]
    };
  }
  function romberg(v) {
    valida(v);
    const f = compileFx(v.f), K = v.niveles;
    if (!Number.isInteger(K) || K < 2 || K > 8) throw new Error("Los niveles deben estar entre 2 y 8.");
    const { a, b } = v;
    const R = Array.from({ length: K }, () => new Array(K).fill(null));
    const filas = [];
    for (let j = 0; j < K; j++) {
      const n = 2 ** j, h = (b - a) / n;
      let s = f(a) + f(b);
      for (let i = 1; i < n; i++) s += 2 * f(a + i * h);
      R[j][0] = h / 2 * s;
    }
    for (let k = 1; k < K; k++) for (let j = 0; j < K - k; j++) R[j][k] = (4 ** k * R[j + 1][k - 1] - R[j][k - 1]) / (4 ** k - 1);
    for (let j = 0; j < K; j++) filas.push([j + 1, 2 ** j, (b - a) / 2 ** j, ...R[j].slice(0, K - j), ...new Array(j).fill(null)]);
    const I = R[0][K - 1];
    return {
      summary: resumen(I, v, f, [["Integral \u2248 I(1," + K + ")", I]]).filter((r, i) => i !== 1),
      converged: true,
      tables: [{ title: "Tabla de Romberg", cols: ["j", "n (tramos)", "h", ...Array.from({ length: K }, (_, k) => `k=${k + 1}  O(h^${2 * (k + 1)})`)], rows: filas, last: -1, compact: true }],
      charts: grafica(f, a, b, Array.from({ length: 2 ** (K - 1) + 1 }, (_, i) => a + (b - a) * i / 2 ** (K - 1))),
      notes: ["I(j,k) = [4^(k\u22121)\xB7I(j+1,k\u22121) \u2212 I(j,k\u22121)] / (4^(k\u22121) \u2212 1)"]
    };
  }
  function gaussLegendre(v) {
    valida(v);
    const f = compileFx(v.f), { a, b } = v;
    const c1 = (b - a) / 2, c2 = (b + a) / 2;
    const tablas = [], res = [];
    let usados = [];
    for (const n of [2, 3, 4, 5]) {
      const g = GL[n];
      const rows = g.t.map((t, i) => {
        const x = c2 + c1 * t;
        const fx2 = f(x);
        return [i + 1, t, g.w[i], x, fx2, g.w[i] * fx2];
      });
      const I = c1 * rows.reduce((s, r2) => s + r2[5], 0);
      res.push([n, I]);
      tablas.push({ title: `n = ${n} puntos:  I \u2248 (b \u2212 a)/2 \xB7 \u03A3 wi\xB7f(xi) = ${I}`, cols: ["i", "ti", "wi", "xi", "f(xi)", "wi\xB7f(xi)"], rows, last: -1, compact: true });
      if (n === 5) usados = rows.map((r2) => r2[3]);
    }
    const r = real(v, f);
    const resRows = res.map(([n, I]) => [n, I, Math.abs(I - r.val)]);
    return {
      summary: [...res.map(([n, I]) => [`Integral con n = ${n}`, I]), [r.texto, r.val]],
      converged: true,
      tables: [{ title: "Resumen por n\xFAmero de puntos", cols: ["n (puntos)", "Integral \u2248", "Error absoluto"], rows: resRows, last: -1, compact: true }, ...tablas],
      charts: grafica(f, a, b, usados),
      notes: ["Cambio de variable: x = ((b\u2212a)/2)\xB7t + (b+a)/2"]
    };
  }
  var NC = { 2: { c: [1], d: 1 }, 3: { c: [1, 1], d: 2 }, 4: { c: [2, -1, 2], d: 3 }, 5: { c: [11, 1, 1, 11], d: 24 }, 6: { c: [11, -14, 26, -14, 11], d: 20 } };
  function newtonCotesAbiertas(v) {
    valida(v);
    const f = compileFx(v.f), { a, b } = v;
    const r = real(v, f);
    const rows = [];
    for (const n of [2, 3, 4, 5, 6]) {
      const { c, d } = NC[n], h = (b - a) / n;
      const xs = c.map((_, i) => a + (i + 1) * h);
      const fs = xs.map(f);
      const I = (b - a) * c.reduce((s, ci, i) => s + ci * fs[i], 0) / d;
      const et = r.val - I;
      rows.push([n, c.length, h, I, et, r.val === 0 ? null : Math.abs(et / r.val) * 100, c.join(" , ") + " / " + d]);
    }
    const best = rows.reduce((m, x) => Math.abs(x[4]) < Math.abs(m[4]) ? x : m);
    return {
      summary: [[r.texto, r.val], ["Mejor resultado (n segmentos)", best[0]], ["I del mejor", best[3]]],
      converged: true,
      tables: [{ title: "F\xF3rmulas de Newton-Cotes abiertas", cols: ["n (segmentos)", "Puntos", "h", "I", "Et = real \u2212 I", "\u03B5t (%)", "Coeficientes / divisor"], rows, last: -1, compact: true }],
      charts: grafica(f, a, b, []),
      notes: ["I = (b\u2212a)\xB7\u03A3 ci\xB7f(xi) / divisor, con xi = a + i\xB7h, i = 1\u2026n\u22121"]
    };
  }

  // ../metodos-numericos/js/numerics/edo.js
  var RKS = {
    1: { nombre: "Euler (1.er orden)", w: [1], d: 1, f: "yi+1 = yi + k1 · h", st: [] },
    2: { nombre: "Heun (2.º orden)", w: [1, 1], d: 2, f: "yi+1 = yi + (k1 + k2)/2 · h", st: [{ c: [1, 1], a: [[0, [1, 1]]] }] },
    3: { nombre: "Runge-Kutta de 3.er orden", w: [1, 4, 1], d: 6, f: "yi+1 = yi + (k1 + 4k2 + k3)/6 · h", st: [{ c: [1, 2], a: [[0, [1, 2]]] }, { c: [1, 1], a: [[0, [-1, 1]], [1, [2, 1]]] }] },
    4: { nombre: "Runge-Kutta de 4.º orden", w: [1, 2, 2, 1], d: 6, f: "yi+1 = yi + (k1 + 2k2 + 2k3 + k4)/6 · h", st: [{ c: [1, 2], a: [[0, [1, 2]]] }, { c: [1, 2], a: [[1, [1, 2]]] }, { c: [1, 1], a: [[2, [1, 1]]] }] },
    5: { nombre: "Runge-Kutta de 5.º orden (Butcher)", w: [7, 0, 32, 12, 32, 7], d: 90, f: "yi+1 = yi + (7k1 + 32k3 + 12k4 + 32k5 + 7k6)/90 · h", st: [
      { c: [1, 4], a: [[0, [1, 4]]] },
      { c: [1, 4], a: [[0, [1, 8]], [1, [1, 8]]] },
      { c: [1, 2], a: [[1, [-1, 2]], [2, [1, 1]]] },
      { c: [3, 4], a: [[0, [3, 16]], [3, [9, 16]]] },
      { c: [1, 1], a: [[0, [-3, 7]], [1, [2, 7]], [2, [12, 7]], [3, [-12, 7]], [4, [8, 7]]] }
    ] },
    6: { nombre: "Runge-Kutta de 6.\xBA orden (Butcher)", w: [11, 0, 81, 81, -32, -32, 11], d: 120, f: "yi+1 = yi + (11k1 + 81k3 + 81k4 − 32k5 − 32k6 + 11k7)/120 · h", st: [
      { c: [1, 3], a: [[0, [1, 3]]] },
      { c: [2, 3], a: [[1, [2, 3]]] },
      { c: [1, 3], a: [[0, [1, 12]], [1, [1, 3]], [2, [-1, 12]]] },
      { c: [1, 2], a: [[0, [-1, 16]], [1, [9, 8]], [2, [-3, 16]], [3, [-3, 8]]] },
      { c: [1, 2], a: [[1, [9, 8]], [2, [-3, 8]], [3, [-3, 4]], [4, [1, 2]]] },
      { c: [1, 1], a: [[0, [9, 44]], [1, [-9, 11]], [2, [63, 44]], [3, [18, 11]], [5, [-16, 11]]] }
    ] }
  };
  var FRAC = { "1/2": "½", "1/4": "¼", "3/4": "¾", "1/8": "⅛" };
  var frS = (n, d) => d === 1 ? String(n) : FRAC[n + "/" + d] || n + "/" + d;
  var lblX = (c) => c[0] === c[1] ? "xi+h" : "xi+" + frS(c[0], c[1]) + "h";
  var lblY = (a) => "yi" + a.map(([j, [n, d]]) => (n < 0 ? "−" : "+") + (Math.abs(n) === d ? "" : frS(Math.abs(n), d) + "·") + "k" + (j + 1) + "·h").join("");
  function rungeKutta(v) {
    const cfg = RKS[v.orden];
    if (!cfg) throw new Error("Elige el orden del método.");
    const f = compileFx(v.f, ["x", "y"]);
    const { h, x0, y0, xf } = v;
    if (!(h > 0)) throw new Error("h debe ser mayor que 0.");
    if (!(xf > x0)) throw new Error("x final debe ser mayor que x inicial.");
    const N = Math.floor((xf - x0) / h + 1e-9);
    if (N < 1) throw new Error("h es mayor que el intervalo: no alcanza ni un paso.");
    if (N > 2e3) throw new Error("Son " + N + " pasos: demasiados. Aumenta h.");
    const rows = [], xs = [], ys = [];
    let y = y0, rompe = false;
    for (let i = 0; i <= N; i++) {
      const x = x0 + i * h;
      const ks = [f(x, y)];
      const row = [i, x, y, ks[0], ks[0]];
      cfg.st.forEach((st) => {
        const xe = x + h * st.c[0] / st.c[1];
        let acc = 0;
        st.a.forEach(([j, [n, d]]) => acc += n / d * ks[j]);
        const ye = y + h * acc;
        const k = f(xe, ye);
        ks.push(k);
        row.push(xe, ye, k, k);
      });
      rows.push(row);
      xs.push(x);
      ys.push(y);
      if (!Number.isFinite(y)) {
        rompe = true;
        break;
      }
      y = y + h * cfg.w.reduce((t, wj, j) => t + wj * ks[j], 0) / cfg.d;
    }
    const cols = ["i", "xi", "yi", "f(xi,yi)", "k1"];
    cfg.st.forEach((st, s2) => {
      const lx = lblX(st.c), ly = lblY(st.a);
      cols.push(lx, ly, "f(" + lx + ", " + ly + ")", "k" + (s2 + 2));
    });
    const tablas = [{ title: "Tabla de Runge-Kutta", cols, rows, last: rows.length - 1 }];
    const series = [
      { label: "y aproximada", points: xs.map((x, i) => ({ x, y: Number.isFinite(ys[i]) ? ys[i] : null })), line: true },
      { label: "Puntos xi", points: xs.map((x, i) => ({ x, y: Number.isFinite(ys[i]) ? ys[i] : null })), line: false }
    ];
    const notes = [cfg.f];
    if (rompe) notes.push("La solución se salió de rango (valor no finito). Prueba con un h más pequeño.");
    const xl = xs[xs.length - 1];
    if (Math.abs(xl - xf) > 1e-9 * Math.max(1, Math.abs(xf))) notes.push("h no divide exacto el intervalo: el último paso llega a x = " + fmt(xl) + " y no a " + fmt(xf) + ".");
    if (v.exacta && v.exacta.trim()) {
      const ex = compileFx(v.exacta);
      const ye = xs.map(ex);
      const cr = [];
      xs.forEach((x, i) => {
        const err = ye[i] - ys[i];
        cr.push([i, x, ys[i], ye[i], Math.abs(err), ye[i] === 0 ? null : { pct: Math.abs(err / ye[i]) * 100 }]);
      });
      tablas.push({ title: "Comparación con la solución exacta", cols: ["i", "xi", "y aproximada", "y exacta", "|Error|", "Error relativo"], rows: cr, last: -1, compact: true });
      const fino = [];
      for (let q = 0; q <= 200; q++) {
        const x = x0 + (xl - x0) * q / 200;
        const yy = ex(x);
        fino.push({ x, y: Number.isFinite(yy) ? yy : null });
      }
      series.unshift({ label: "Solución exacta", points: fino, line: true, muted: true, dash: true });
    }
    const yN = ys[ys.length - 1];
    return {
      summary: [["Método", cfg.nombre], ["h", h], ["Número de pasos", rows.length - 1], ["x final alcanzado", xl], ["y(x final)", yN]],
      converged: !rompe,
      tables: tablas,
      charts: [{ title: "Solución de la ecuación diferencial", series, xlabel: "x", ylabel: "y" }],
      notes
    };
  }

  // ---- v2.4: sistemas lineales (eliminación) ----
  function cloneM(M) { return M.map((r) => r.slice()); }
  function eliminar(v, jordan) {
    const { A, b } = v;
    const n = b.length;
    const M = A.map((r, i) => [...r, b[i]]);
    const lab = [...Array.from({ length: n }, (_, j) => String(j + 1)), "B"];
    const tablas = [matTable("Matriz aumentada inicial [A | B]", cloneM(M), lab)];
    let det = 1;
    const notas = [];
    for (let k = 0; k < n; k++) {
      let p = k;
      for (let i = k + 1; i < n; i++) if (Math.abs(M[i][k]) > Math.abs(M[p][k])) p = i;
      if (Math.abs(M[p][k]) < 1e-12) throw new Error("La matriz es singular (pivote cero en la columna " + (k + 1) + "): no hay soluci\xF3n \xFAnica.");
      let tit = "Paso " + (k + 1) + ": ";
      if (p !== k) {
        [M[p], M[k]] = [M[k], M[p]];
        det = -det;
        tit += "se intercambian las filas " + (k + 1) + " y " + (p + 1) + " (pivoteo). ";
      }
      const piv = M[k][k];
      det *= piv;
      if (jordan) {
        for (let j = 0; j <= n; j++) M[k][j] /= piv;
        for (let i = 0; i < n; i++) if (i !== k) {
          const f = M[i][k];
          for (let j = 0; j <= n; j++) M[i][j] -= f * M[k][j];
        }
        tit += "pivote " + fmt(piv) + ", se normaliza la fila y se anula toda la columna";
      } else {
        for (let i = k + 1; i < n; i++) {
          const f = M[i][k] / M[k][k];
          for (let j = k; j <= n; j++) M[i][j] -= f * M[k][j];
        }
        tit += "pivote " + fmt(piv) + ", se anula debajo";
      }
      tablas.push(matTable(tit, cloneM(M), lab));
    }
    const x = new Array(n).fill(0);
    if (jordan) for (let i = 0; i < n; i++) x[i] = M[i][n];
    else for (let i = n - 1; i >= 0; i--) {
      let s = M[i][n];
      for (let j = i + 1; j < n; j++) s -= M[i][j] * x[j];
      x[i] = s / M[i][i];
    }
    tablas.push(verificacion(A, x, b));
    return { summary: resultados(x, [["Determinante", det]]), converged: true, tables: tablas, charts: [], notes: ["Pivoteo parcial: en cada columna se usa como pivote el mayor valor absoluto."] };
  }
  var gaussPivote = (v) => eliminar(v, false);
  var gaussJordan = (v) => eliminar(v, true);
  function jacobi(v) {
    const { A, b, x0, es: es2 } = v;
    const n = b.length, maxIt = v.maxit || 100;
    for (let i = 0; i < n; i++) if (A[i][i] === 0) throw new Error("Hay un cero en la diagonal principal (fila " + (i + 1) + "). Reordena las ecuaciones.");
    const dominante = A.every((r, i) => Math.abs(r[i]) >= r.reduce((s, a, j) => j === i ? s : s + Math.abs(a), 0));
    let x = x0.slice();
    const rows = [{ k: 0, x: x.slice(), ea: null }];
    let fin = false;
    for (let k = 1; k <= maxIt; k++) {
      const old = x.slice(), ea = [], nx = [];
      for (let i = 0; i < n; i++) {
        let s = b[i];
        for (let j = 0; j < n; j++) if (j !== i) s -= A[i][j] * old[j];
        const nv = s / A[i][i];
        ea.push(nv === 0 ? old[i] === 0 ? 0 : 100 : Math.abs((nv - old[i]) / nv) * 100);
        nx.push(nv);
      }
      x = nx;
      fin = ea.every((e) => e <= es2);
      rows.push({ k, x: x.slice(), ea, fin });
      if (fin || !x.every(Number.isFinite)) break;
    }
    const cols = ["No. Ite.", ...x.map((_, i) => sub(i + 1)), ...x.map((_, i) => `Ea${i + 1} (%)`), "Es (%)"];
    const trows = rows.map((r) => [r.k, ...r.x, ...r.ea || x.map(() => null), r.fin ? "fin" : ""]);
    const last = rows.length - 1, ult = rows[last];
    return {
      summary: [["N\xB0 de iteraciones", last], ["Error soportado", { pct: es2 }], ...resultados(ult.x)],
      converged: fin,
      tables: [{ title: "Tabla de iteraciones", cols, rows: trows, last }, verificacion(A, ult.x, b)],
      charts: [{ title: "Convergencia de las inc\xF3gnitas", series: x.map((_, i) => ({ label: sub(i + 1), points: rows.map((r) => ({ x: r.k, y: r.x[i] })), line: true })), xlabel: "Iteraci\xF3n" }],
      notes: [...dominante ? [] : ["La matriz no es diagonalmente dominante: la convergencia no est\xE1 garantizada."], ...fin ? [] : ["No alcanz\xF3 el error soportado en el m\xE1ximo de iteraciones."], "Jacobi usa en toda la iteraci\xF3n los valores de la iteraci\xF3n anterior (Gauss-Seidel usa los nuevos de inmediato)."]
    };
  }
  function inversa(v) {
    const { A, b } = v;
    const n = b.length;
    const M = A.map((r, i) => [...r, ...Array.from({ length: n }, (_, j) => i === j ? 1 : 0)]);
    const lab = [...Array.from({ length: n }, (_, j) => "A" + (j + 1)), ...Array.from({ length: n }, (_, j) => "I" + (j + 1))];
    const tablas = [matTable("Matriz aumentada inicial [A | I]", cloneM(M), lab)];
    let det = 1;
    for (let k = 0; k < n; k++) {
      let p = k;
      for (let i = k + 1; i < n; i++) if (Math.abs(M[i][k]) > Math.abs(M[p][k])) p = i;
      if (Math.abs(M[p][k]) < 1e-12) throw new Error("La matriz es singular: no tiene inversa.");
      let tit = "Paso " + (k + 1) + ": ";
      if (p !== k) {
        [M[p], M[k]] = [M[k], M[p]];
        det = -det;
        tit += "intercambio de filas " + (k + 1) + " y " + (p + 1) + ". ";
      }
      const piv = M[k][k];
      det *= piv;
      for (let j = 0; j < 2 * n; j++) M[k][j] /= piv;
      for (let i = 0; i < n; i++) if (i !== k) {
        const f = M[i][k];
        for (let j = 0; j < 2 * n; j++) M[i][j] -= f * M[k][j];
      }
      tablas.push(matTable(tit + "pivote " + fmt(piv), cloneM(M), lab));
    }
    const inv = M.map((r) => r.slice(n));
    const lab2 = Array.from({ length: n }, (_, j) => String(j + 1));
    const prod = A.map((r) => lab2.map((_, j) => r.reduce((s, a, k) => s + a * inv[k][j], 0)));
    const x = inv.map((r) => r.reduce((s, a, j) => s + a * b[j], 0));
    tablas.push(matTable("Matriz inversa A⁻\xB9", inv, lab2), matTable("Comprobaci\xF3n: A\xB7A⁻\xB9 (debe ser la identidad)", prod, lab2));
    tablas.push(verificacion(A, x, b));
    return { summary: [["Determinante", det], ...resultados(x)], converged: true, tables: tablas, charts: [], notes: ["X = A⁻\xB9\xB7B"] };
  }

  // ---- v2.4: optimización de una variable ----
  function optimCurva(f, pts, extra) {
    const xs = pts.filter(Number.isFinite);
    const [lo, hi] = rango(xs, 0.25);
    return [{ title: "f(x) y el \xF3ptimo", series: [{ label: "f(x)", points: curva(f, lo, hi), line: true }, ...extra] }];
  }
  var signo = (t) => t === "min" ? -1 : 1;
  function seccionAurea(v) {
    const f = compileFx(v.f), s = signo(v.tipo), es2 = v.es, maxIt = v.maxit || 100;
    let xl = v.xl, xu = v.xu;
    if (!(xu > xl)) throw new Error("XU debe ser mayor que XL.");
    const R = (Math.sqrt(5) - 1) / 2;
    const rows = [];
    let xopt = NaN, fin = false;
    for (let i = 1; i <= maxIt; i++) {
      const d = R * (xu - xl), x1 = xl + d, x2 = xu - d;
      const f1 = f(x1), f2 = f(x2);
      const a = s * f1 > s * f2;
      xopt = a ? x1 : x2;
      const ea = xopt === 0 ? null : (1 - R) * Math.abs((xu - xl) / xopt) * 100;
      fin = ea != null && ea < es2;
      rows.push([i, xl, xu, d, x1, f1, x2, f2, xopt, ea, fin ? "fin" : ""]);
      if (fin) break;
      if (a) xl = x2; else xu = x1;
    }
    const fo = f(xopt);
    return {
      summary: [["Tipo", v.tipo === "min" ? "M\xEDnimo" : "M\xE1ximo"], ["x \xF3ptimo", xopt], ["f(x \xF3ptimo)", fo], ["N\xB0 de iteraciones", rows.length]],
      converged: fin,
      tables: [{ title: "Tabla de iteraciones (secci\xF3n \xE1urea)", cols: ["i", "XL", "XU", "d", "X1", "f(X1)", "X2", "f(X2)", "X \xF3pt.", "Ea (%)", "Es (%)"], rows, last: rows.length - 1 }],
      charts: optimCurva(f, [v.xl, v.xu, xopt], [{ label: "\xD3ptimo", points: [{ x: xopt, y: fo }], line: false, big: true, accent: true }, { label: "X1, X2", points: rows.flatMap((r) => [{ x: r[4], y: r[5] }, { x: r[6], y: r[7] }]), line: false }]),
      notes: ["d = 0.618\xB7(XU − XL);  X1 = XL + d;  X2 = XU − d.", ...fin ? [] : ["No alcanz\xF3 el error soportado en el m\xE1ximo de iteraciones."]]
    };
  }
  function parabolica(v) {
    const f = compileFx(v.f), s = signo(v.tipo), es2 = v.es, maxIt = v.maxit || 100;
    let [x0, x1, x2] = [v.x0, v.x1, v.x2];
    if (!(x0 < x1 && x1 < x2)) throw new Error("Debe cumplirse X0 < X1 < X2.");
    const rows = [];
    let prev = null, fin = false, x3 = NaN;
    for (let i = 1; i <= maxIt; i++) {
      const f0 = f(x0), f1 = f(x1), f2 = f(x2);
      const num2 = f0 * (x1 * x1 - x2 * x2) + f1 * (x2 * x2 - x0 * x0) + f2 * (x0 * x0 - x1 * x1);
      const den = 2 * f0 * (x1 - x2) + 2 * f1 * (x2 - x0) + 2 * f2 * (x0 - x1);
      if (den === 0) throw new Error("Los tres puntos est\xE1n alineados (denominador 0). Cambia X0, X1, X2.");
      x3 = num2 / den;
      const f3 = f(x3);
      const ea = prev == null || x3 === 0 ? null : Math.abs((x3 - prev) / x3) * 100;
      fin = ea != null && ea < es2;
      rows.push([i, x0, f0, x1, f1, x2, f2, x3, f3, ea, fin ? "fin" : ""]);
      if (fin) break;
      prev = x3;
      if (x3 > x1) {
        if (s * f3 > s * f1) { x0 = x1; x1 = x3; } else x2 = x3;
      } else if (s * f3 > s * f1) { x2 = x1; x1 = x3; } else x0 = x3;
    }
    const fo = f(x3);
    return {
      summary: [["Tipo", v.tipo === "min" ? "M\xEDnimo" : "M\xE1ximo"], ["x \xF3ptimo", x3], ["f(x \xF3ptimo)", fo], ["N\xB0 de iteraciones", rows.length]],
      converged: fin,
      tables: [{ title: "Tabla de iteraciones (interpolaci\xF3n parab\xF3lica)", cols: ["i", "X0", "f(X0)", "X1", "f(X1)", "X2", "f(X2)", "X3", "f(X3)", "Ea (%)", "Es (%)"], rows, last: rows.length - 1 }],
      charts: optimCurva(f, [v.x0, v.x2, x3], [{ label: "\xD3ptimo", points: [{ x: x3, y: fo }], line: false, big: true, accent: true }, { label: "X3", points: rows.map((r) => ({ x: r[7], y: r[8] })), line: false }]),
      notes: ["X3 = [f0(X1\xB2−X2\xB2) + f1(X2\xB2−X0\xB2) + f2(X0\xB2−X1\xB2)] / [2f0(X1−X2) + 2f1(X2−X0) + 2f2(X0−X1)]", ...fin ? [] : ["No alcanz\xF3 el error soportado en el m\xE1ximo de iteraciones."]]
    };
  }
  function newtonOpt(v) {
    const f = compileFx(v.f), es2 = v.es, maxIt = v.maxit || 100;
    let d1, d2;
    try {
      const n1 = math.derivative(f.node, "x"), n2 = math.derivative(n1, "x");
      const c1 = n1.compile(), c2 = n2.compile();
      d1 = (x) => c1.evaluate({ x });
      d2 = (x) => c2.evaluate({ x });
    } catch (e) {
      d1 = (x) => (f(x + 1e-5) - f(x - 1e-5)) / 2e-5;
      d2 = (x) => (f(x + 1e-4) - 2 * f(x) + f(x - 1e-4)) / 1e-8;
    }
    const rows = [];
    let x = v.x0, fin = false, err = null;
    for (let i = 1; i <= maxIt; i++) {
      const g1 = d1(x), g2 = d2(x);
      if (!Number.isFinite(g2) || g2 === 0) { err = "f″(x) = 0 o no definida en x = " + fmt(x) + "."; break; }
      const xn = x - g1 / g2;
      const ea = xn === 0 ? null : Math.abs((xn - x) / xn) * 100;
      fin = ea != null && ea < es2;
      rows.push([i, x, f(x), g1, g2, xn, ea, fin ? "fin" : ""]);
      x = xn;
      if (fin) break;
    }
    if (!rows.length) throw new Error(err || "No se pudo iterar.");
    const g2f = d2(x), fo = f(x);
    return {
      summary: [["x \xF3ptimo", x], ["f(x \xF3ptimo)", fo], ["Tipo (por f″)", g2f < 0 ? "M\xE1ximo" : g2f > 0 ? "M\xEDnimo" : "Punto de inflexi\xF3n"], ["N\xB0 de iteraciones", rows.length]],
      converged: fin,
      tables: [{ title: "Tabla de iteraciones (Newton)", cols: ["i", "Xi", "f(Xi)", "f′(Xi)", "f″(Xi)", "Xi+1", "Ea (%)", "Es (%)"], rows, last: rows.length - 1 }],
      charts: optimCurva(f, [v.x0, x], [{ label: "\xD3ptimo", points: [{ x, y: fo }], line: false, big: true, accent: true }, { label: "Xi", points: rows.map((r) => ({ x: r[1], y: r[2] })), line: false }]),
      notes: ["Xi+1 = Xi − f′(Xi) / f″(Xi)", ...err ? [err] : [], ...fin || err ? [] : ["No alcanz\xF3 el error soportado en el m\xE1ximo de iteraciones."]]
    };
  }

  // ---- v2.6: diferenciación numérica ----
  function diferenciacion(v) {
    const xs = v.datos.map((r) => r[0]), ys = v.datos.map((r) => r[1]), n = xs.length;
    const h = xs[1] - xs[0];
    if (!(h > 0)) throw new Error("Los Xi deben ir en orden creciente.");
    xs.forEach((x, i) => {
      if (i && Math.abs(x - xs[i - 1] - h) > 1e-6 * h) throw new Error("Los Xi deben estar igualmente espaciados (revise la fila " + (i + 1) + ").");
    });
    const p = xs.findIndex((x) => Math.abs(x - v.xp) <= 1e-6 * h);
    if (p < 0) throw new Error("El valor a derivar debe ser uno de los Xi de la tabla.");
    const F = (k) => ys[p + k];
    // [esquema, orden, puntos atrás, puntos adelante, fórmula f′, cálculo f′, fórmula f″, puntos atrás f″, puntos adelante f″, cálculo f″]
    const T = [
      [3, "O(h⁴)", 2, 2, "(−f(i+2) + 8f(i+1) − 8f(i−1) + f(i−2)) / 12h", () => (-F(2) + 8 * F(1) - 8 * F(-1) + F(-2)) / (12 * h), "(−f(i+2) + 16f(i+1) − 30f(i) + 16f(i−1) − f(i−2)) / 12h²", 2, 2, () => (-F(2) + 16 * F(1) - 30 * F(0) + 16 * F(-1) - F(-2)) / (12 * h * h)],
      [3, "O(h²)", 1, 1, "(f(i+1) − f(i−1)) / 2h", () => (F(1) - F(-1)) / (2 * h), "(f(i+1) − 2f(i) + f(i−1)) / h²", 1, 1, () => (F(1) - 2 * F(0) + F(-1)) / (h * h)],
      [1, "O(h²)", 0, 2, "(−f(i+2) + 4f(i+1) − 3f(i)) / 2h", () => (-F(2) + 4 * F(1) - 3 * F(0)) / (2 * h), "(−f(i+3) + 4f(i+2) − 5f(i+1) + 2f(i)) / h²", 0, 3, () => (-F(3) + 4 * F(2) - 5 * F(1) + 2 * F(0)) / (h * h)],
      [2, "O(h²)", 2, 0, "(3f(i) − 4f(i−1) + f(i−2)) / 2h", () => (3 * F(0) - 4 * F(-1) + F(-2)) / (2 * h), "(2f(i) − 5f(i−1) + 4f(i−2) − f(i−3)) / h²", 3, 0, () => (2 * F(0) - 5 * F(-1) + 4 * F(-2) - F(-3)) / (h * h)],
      [1, "O(h)", 0, 1, "(f(i+1) − f(i)) / h", () => (F(1) - F(0)) / h, "(f(i+2) − 2f(i+1) + f(i)) / h²", 0, 2, () => (F(2) - 2 * F(1) + F(0)) / (h * h)],
      [2, "O(h)", 1, 0, "(f(i) − f(i−1)) / h", () => (F(0) - F(-1)) / h, "(f(i) − 2f(i−1) + f(i−2)) / h²", 2, 0, () => (F(0) - 2 * F(-1) + F(-2)) / (h * h)]
    ];
    const hay = (a, d) => p >= a && p + d <= n - 1;
    const NOM = { 1: "Hacia adelante", 2: "Hacia atrás", 3: "Centrada" };
    const pide = v.esquema;
    const sirve = (t) => !pide || t[0] === pide;
    const u1 = T.find((t) => sirve(t) && hay(t[2], t[3]));
    if (!u1) throw new Error("La diferencia " + NOM[pide].toLowerCase() + " no se puede aplicar en x = " + v.xp + ": faltan puntos. Elija Automático u otro esquema.");
    const esq = u1[0];
    const u2 = T.find((t) => t[0] === esq && hay(t[7], t[8]));
    const d1 = u1[5](), d2 = u2 ? u2[9]() : null;
    let r1 = null, r2 = null;
    if (v.fgen) {
      const f = compileFx(v.fgen);
      r1 = derivativeOf(f)(v.xp);
      try {
        r2 = math.derivative(math.derivative(f.node, "x"), "x").compile().evaluate({ x: v.xp });
      } catch (e) {
      }
    }
    const err = (real, val) => Number.isFinite(real) && real !== 0 && val != null ? { pct: Math.abs((real - val) / real) * 100 } : null;
    const filas = [];
    T.filter((t) => t[0] === esq).forEach((t) => {
      if (hay(t[2], t[3])) filas.push(["f′(x)", t[1], t[4], t[5](), err(r1, t[5]()), t === u1 ? "✔" : ""]);
      if (hay(t[7], t[8])) filas.push(["f″(x)", t[1], t[6], t[9](), err(r2, t[9]()), t === u2 ? "✔" : ""]);
    });
    // tabla de diferencias según el esquema
    const g = (i) => i >= 0 && i < n ? ys[i] : null;
    const comb = (i, c) => c.some(([k]) => g(i + k) === null) ? null : c.reduce((s, [k, w]) => s + w * g(i + k), 0);
    let heads, vals;
    if (esq === 3) {
      heads = ["f(i+1) − f(i−1)", "f(i+1) − 2f(i) + f(i−1)", "f(i+2) − 2f(i+1) + 2f(i−1) − f(i−2)", "f(i+2) − 4f(i+1) + 6f(i) − 4f(i−1) + f(i−2)"];
      const C = [[[1, 1], [-1, -1]], [[1, 1], [0, -2], [-1, 1]], [[2, 1], [1, -2], [-1, 2], [-2, -1]], [[2, 1], [1, -4], [0, 6], [-1, -4], [-2, 1]]];
      vals = xs.map((_, i) => C.map((c) => comb(i, c)));
    } else {
      const D = [ys];
      for (let k = 1; k <= Math.min(4, n - 1); k++) D.push(D[k - 1].slice(1).map((y, i) => y - D[k - 1][i]));
      const s = esq === 1 ? "Δ" : "∇";
      const P = ["", "", "²", "³", "⁴"];
      heads = D.slice(1).map((_, q) => {
        const k = q + 1, a = k === 1 ? "f" : s + P[k - 1] + "f";
        return s + P[k] + "f = " + (esq === 1 ? a + "(i+1) − " + a + "(i)" : a + "(i) − " + a + "(i−1)");
      });
      vals = xs.map((_, i) => heads.map((_, q) => {
        const j = esq === 1 ? i : i - q - 1;
        return j >= 0 && j < D[q + 1].length ? D[q + 1][j] : null;
      }));
    }
    const curvaPts = v.fgen ? curva(compileFx(v.fgen), xs[0], xs[n - 1]) : xs.map((x, i) => ({ x, y: ys[i] }));
    const summary = [["Esquema usado", NOM[esq] + (pide ? "" : " (automático)")], ["x", v.xp], ["h", h], ["f(x)", F(0)], ["f′(x) aprox.  " + u1[1], d1]];
    if (r1 !== null) summary.push(["f′(x) real", r1], ["Error f′", err(r1, d1)]);
    if (u2) summary.push(["f″(x) aprox.  " + u2[1], d2]);
    if (u2 && r2 !== null) summary.push(["f″(x) real", r2], ["Error f″", err(r2, d2)]);
    return {
      summary,
      converged: true,
      tables: [
        { title: "Diferencias " + { 1: "progresivas (adelante)", 2: "regresivas (atrás)", 3: "centrales" }[esq], cols: ["i", "Xi", "F(Xi)", ...heads], rows: xs.map((x, i) => [i, x, ys[i], ...vals[i]]), last: p, compact: true },
        { title: "Fórmulas aplicadas en x = " + v.xp, cols: ["Derivada", "Orden", "Fórmula", "Valor", "εt", "Usada"], rows: filas, last: -1 }
      ],
      charts: [{
        title: "f(x) y su recta tangente en x",
        series: [
          { label: v.fgen ? "f(x)" : "Datos unidos", points: curvaPts, line: true },
          { label: "Puntos", points: xs.map((x, i) => ({ x, y: ys[i] })), line: false, big: true },
          { label: "Tangente", points: [{ x: v.xp - 1.5 * h, y: F(0) - 1.5 * h * d1 }, { x: v.xp + 1.5 * h, y: F(0) + 1.5 * h * d1 }], line: true, dash: true, accent: true }
        ]
      }],
      notes: ["f′(x) ≈ " + u1[4], ...u2 ? ["f″(x) ≈ " + u2[6]] : ["No hay puntos suficientes para f″(x) en este x."], "i es la fila resaltada (x = xi); h = X(i+1) − X(i)."]
    };
  }

  // ---- v2.4: sistemas de EDO ----
  function edoSistema(v) {
    const cfg = RKS[v.orden];
    if (!cfg) throw new Error("Elige el orden del m\xE9todo.");
    const NOM = ["x", "y", "z", "w"], KL = ["k", "l", "m", "n"];
    const fs = [], y0 = [];
    const nombres = ["t", "x", "y", "z", "w", "y1", "y2", "y3", "y4"];
    for (let j = 1; j <= 4; j++) {
      const t = v["f" + j];
      if (t && String(t).trim()) {
        const yv = v["y" + j];
        if (yv == null || !Number.isFinite(yv)) throw new Error("Falta el valor inicial de " + NOM[j - 1] + "(t₀).");
        fs.push(compileFx(t, nombres));
        y0.push(yv);
      } else if (v["y" + j] != null && Number.isFinite(v["y" + j])) throw new Error("Escribiste el valor inicial de " + NOM[j - 1] + " pero no su ecuaci\xF3n " + j + ".");
    }
    const n = fs.length;
    if (!n) throw new Error("Escribe al menos la ecuaci\xF3n 1.");
    for (let j = 1; j <= n; j++) if (!String(v["f" + j] || "").trim()) throw new Error("Escribe las ecuaciones en orden, sin dejar huecos (falta la " + j + ").");
    const { h, x0: t0, xf: tf } = v;
    if (!(h > 0)) throw new Error("h debe ser mayor que 0.");
    if (!(tf > t0)) throw new Error("t final debe ser mayor que t inicial.");
    const N = Math.floor((tf - t0) / h + 1e-9);
    if (N < 1) throw new Error("h es mayor que el intervalo: no alcanza ni un paso.");
    if (N > 2e3) throw new Error("Son " + N + " pasos: demasiados. Aumenta h.");
    const F = (t, y) => {
      const a = [t, ...y, 0, 0, 0, 0].slice(0, 5);
      a.push(a[1], a[2], a[3], a[4]);
      return fs.map((g, q) => {
        try {
          return g(...a);
        } catch (e) {
          const m = /Undefined symbol (\w+)/.exec(e.message || "");
          if (m) throw new Error("Variable no reconocida \xAB" + m[1] + "\xBB en la ecuaci\xF3n " + (q + 1) + ". Usa t (variable independiente) y x, y, z, w (las inc\xF3gnitas 1 a 4).");
          throw e;
        }
      });
    };
    const rows = [], ts = [], Y = [];
    let y = y0.slice(), rompe = false;
    for (let i = 0; i <= N; i++) {
      const t = t0 + i * h;
      const ks = [F(t, y)];
      const row = [i, t, ...y, ...ks[0]];
      cfg.st.forEach((st) => {
        const te = t + h * st.c[0] / st.c[1];
        const ye = y.map((yy, q) => {
          let acc = 0;
          st.a.forEach(([j, [nn, d]]) => acc += nn / d * ks[j][q]);
          return yy + h * acc;
        });
        const k = F(te, ye);
        ks.push(k);
        row.push(te, ...ye, ...k);
      });
      const yn = y.map((yy, q) => yy + h * cfg.w.reduce((s, wj, j) => s + wj * ks[j][q], 0) / cfg.d);
      row.push(...yn);
      rows.push(row);
      ts.push(t);
      Y.push(y.slice());
      if (!yn.every(Number.isFinite)) { rompe = true; break; }
      y = yn;
    }
    const cols = ["i", "ti", ...NOM.slice(0, n).map((c) => c + "i"), ...KL.slice(0, n).map((c) => c + "1")];
    cfg.st.forEach((st, s2) => {
      cols.push(lblX(st.c).replace(/^xi/, "ti"));
      NOM.slice(0, n).forEach((c, q) => cols.push(lblY(st.a).replace(/^yi/, c + "i").replace(/k(\d)/g, (_, d) => KL[q] === "k" ? "k" + d : KL[q] + d)));
      KL.slice(0, n).forEach((c) => cols.push(c + (s2 + 2)));
    });
    NOM.slice(0, n).forEach((c) => cols.push(c + "i+1"));
    const tl = ts[ts.length - 1];
    const Ysh = rows.map((r) => r.slice(r.length - n));
    const serie = (q) => ts.map((t, i) => ({ x: t, y: Number.isFinite(Ysh[i][q]) ? Ysh[i][q] : null }));
    const charts = [{ title: "Soluci\xF3n del sistema", series: NOM.slice(0, n).flatMap((c, q) => [{ label: c, points: [...ts.map((t, i) => ({ x: t, y: Number.isFinite(Y[i][q]) ? Y[i][q] : null }))], line: true }, { label: c + " (puntos)", points: ts.map((t, i) => ({ x: t, y: Number.isFinite(Y[i][q]) ? Y[i][q] : null })), line: false }]), xlabel: "t" }];
    if (n === 2) charts.push({ title: "Plano de fase (y contra x)", series: [{ label: "Trayectoria", points: Y.map((p) => ({ x: p[0], y: p[1] })), line: true }, { label: "Inicio", points: [{ x: Y[0][0], y: Y[0][1] }], line: false, big: true, accent: true }], xlabel: "x", ylabel: "y" });
    const notes = ["Variable independiente: t. Inc\xF3gnitas: x, y, z, w (tambi\xE9n valen y1, y2, y3, y4).", cfg.f.replace(/\bk(\d)/g, "k$1"), "Las \xFAltimas columnas (xi+1, yi+1, ...) son los valores de la siguiente fila."];
    if (rompe) notes.push("La soluci\xF3n se sali\xF3 de rango. Prueba con un h m\xE1s peque\xF1o.");
    if (Math.abs(tl - tf) > 1e-9 * Math.max(1, Math.abs(tf))) notes.push("h no divide exacto el intervalo: el \xFAltimo paso parte de t = " + fmt(tl) + ".");
    const yf = Y[Y.length - 1];
    return {
      summary: [["M\xE9todo", cfg.nombre], ["N\xFAmero de ecuaciones", n], ["Pasos", rows.length - 1], ...yf.map((val, q) => [NOM[q] + "(t = " + fmt(tl) + ")", val])],
      converged: !rompe,
      tables: [{ title: "Tabla de Runge-Kutta para sistemas", cols, rows, last: rows.length - 1 }],
      charts,
      notes
    };
  }

  // ../metodos-numericos/js/methods.js
  var fx = (k, label, def, extra = {}) => ({ type: "fx", k, label, def, ...extra });
  var num = (k, label, def, extra = {}) => ({ type: "num", k, label, def, ...extra });
  var int = (k, label, def, extra = {}) => ({ type: "int", k, label, def, ...extra });
  var es = (def) => num("es", "Error soportado Es (%)", def, { min: 0 });
  var TIPO = () => ({ type: "select", k: "tipo", label: "Buscar", def: "max", options: [{ v: "max", l: "M\xE1ximo" }, { v: "min", l: "M\xEDnimo" }] });
  var maxit = () => int("maxit", "M\xE1ximo de iteraciones", 100, { min: 1, max: 1e3 });
  var POLI = "0.2+25x-900x^{4}+400x^{5}-200x^{2}+675x^{3}";
  var integ = (extra = []) => [fx("f", "f(x)", POLI), num("a", "L\xEDmite inferior a", 0), num("b", "L\xEDmite superior b", 0.8), ...extra, num("real", "Valor real (opcional)", "", { optional: true, hint: "Si lo dejas vac\xEDo se usa un valor de referencia calculado con alta precisi\xF3n." })];
  var lnPts = [[1, 0], [4, 1.386294361119891], [6, 1.791759469228055], [5, 1.6094379124341003], [8, 2.0794415416798357]];
  var GRUPOS = [
    { id: "raices", num: 1, nombre: "Ra\xEDces de ecuaciones" },
    { id: "sistemas", num: 2, nombre: "Sistemas de ecuaciones lineales" },
    { id: "optim", num: 3, nombre: "Optimizaci\xF3n" },
    { id: "ajuste", num: 4, nombre: "Ajuste de curvas" },
    { id: "integracion", num: 5, nombre: "Integraci\xF3n y diferenciaci\xF3n" },
    { id: "edo", num: 6, nombre: "Ecuaciones diferenciales" }
  ];
  // REGLA: si cambia el cálculo, las casillas o el ejemplo de un método,
  // revise y actualice también su "ayuda". Un método nuevo necesita su "ayuda".
  // La lista de datos y el ejemplo se arman solos desde "inputs".
  var METODOS = [
    /* ---- raíces ---- */
    {
      id: "biseccion",
      // ¿Cambió este método? Actualice su "ayuda" y la función biseccion().
      ayuda: { para: 'Halla una raíz partiendo el intervalo por la mitad. Lento pero seguro.', formula: 'XR = (XL + XU) / 2', ojo: 'f(XL) y f(XU) deben tener signo opuesto y XL < XU.' },
      grupo: "raices",
      nombre: "Bisecci\xF3n",
      desc: "intervalo [XL, XU]",
      inputs: [fx("f", "f(x)", "\\sqrt{\\frac{9.81\\cdot 80}{x}}\\cdot\\tanh\\left(\\sqrt{\\frac{9.81\\cdot x}{80}}\\cdot 4\\right)-36"), num("xl", "XL", 0.1), num("xu", "XU", 0.2), es(1.12), maxit()],
      run: biseccion
    },
    {
      id: "falsa",
      // ¿Cambió este método? Actualice su "ayuda" y la función falsaPosicion().
      ayuda: { para: 'Halla una raíz uniendo con una recta los extremos del intervalo.', formula: 'XR = XU − f(XU)·(XL − XU) / (f(XL) − f(XU))', ojo: 'f(XL) y f(XU) deben tener signo opuesto.' },
      grupo: "raices",
      nombre: "Falsa posici\xF3n",
      desc: "intervalo [XL, XU]",
      inputs: [fx("f", "f(x)", "x^{3}-1.9x-2.4"), num("xl", "XL", 1), num("xu", "XU", 2), es(1e-3), maxit()],
      run: falsaPosicion
    },
    {
      id: "puntofijo",
      // ¿Cambió este método? Actualice su "ayuda" y la función puntoFijo().
      ayuda: { para: 'Halla una raíz despejando x = g(x) e iterando.', formula: 'X(i+1) = g(Xi)', ojo: 'Si diverge, pruebe otro despeje de g(x) u otro x₀. f(x) solo sirve para la gráfica.' },
      grupo: "raices",
      nombre: "Punto fijo",
      desc: "g(x) y x\u2080",
      inputs: [fx("g", "g(x)  (despeje x = g(x))", "e^{-x}"), fx("f", "f(x)  (opcional, solo para la gr\xE1fica)", "e^{-x}-x", { optional: true }), num("x0", "x\u2080 inicial", 0), es(0.1), maxit()],
      run: puntoFijo
    },
    {
      id: "newton",
      // ¿Cambió este método? Actualice su "ayuda" y la función newtonRaphson().
      ayuda: { para: 'Halla una raíz con la tangente. Rápido, pero puede no converger.', formula: 'X(i+1) = Xi − f(Xi) / f′(Xi)', ojo: 'Falla si f′(x) = 0. Si deja f′(x) vacía, se deriva sola.' },
      grupo: "raices",
      nombre: "Newton-Raphson",
      desc: "f(x), f\u2032(x), x\u2080",
      inputs: [fx("f", "f(x)", "e^{-x}-x"), fx("df", "f\u2032(x)  (opcional: vac\xEDo = se deriva sola)", "-e^{-x}-1", { optional: true }), num("x0", "x\u2080 inicial", 0), es(0.1), maxit()],
      run: newtonRaphson
    },
    {
      id: "secante",
      // ¿Cambió este método? Actualice su "ayuda" y la función secante().
      ayuda: { para: 'Como Newton, pero sin derivada: usa dos puntos.', formula: 'X(i+1) = Xi − f(Xi)·(X(i−1) − Xi) / (f(X(i−1)) − f(Xi))', ojo: 'Falla si f tiene el mismo valor en los dos puntos.' },
      grupo: "raices",
      nombre: "Secante",
      desc: "x\u208B\u2081 y x\u2080",
      inputs: [fx("f", "f(x)", "e^{-x}-x"), num("x0", "Xi-1 (primer valor)", 0), num("x1", "Xi (segundo valor)", 1), es(0.1), maxit()],
      run: secante
    },
    {
      id: "muller",
      // ¿Cambió este método? Actualice su "ayuda" y la función muller().
      ayuda: { para: 'Halla una raíz con una parábola por tres puntos.', formula: 'parábola a·h² + b·h + c por X0, X1, X2', ojo: 'Use tres valores distintos. Solo calcula raíces reales.' },
      grupo: "raices",
      nombre: "M\xFCller",
      desc: "3 valores iniciales",
      inputs: [fx("f", "f(x)", "x^{3}-13x-12"), num("x0", "X0", 4.5), num("x1", "X1", 5.5), num("x2", "X2", 5), es(0.1), maxit()],
      run: muller
    },
    {
      id: "bairstow",
      // ¿Cambió este método? Actualice su "ayuda" y la función bairstow().
      ayuda: { para: 'Halla todas las raíces de un polinomio, reales y complejas.', formula: 'factor cuadrático x² − r·x − s', ojo: 'Si el determinante es cero, cambie r₀ y s₀.' },
      grupo: "raices",
      nombre: "Bairstow",
      desc: "coeficientes del polinomio",
      inputs: [{ type: "coefs", k: "coef", label: "Coeficientes del polinomio (de mayor a menor grado)", def: [1, -3.5, 2.75, 2.125, -3.875, 1.25] }, num("r0", "r\u2080 inicial", -1), num("s0", "s\u2080 inicial", -1), es(0.1), maxit()],
      run: bairstow
    },
    /* ---- sistemas ---- */
    {
      id: "lu",
      // ¿Cambió este método? Actualice su "ayuda" y la función descomposicionLU().
      ayuda: { para: 'Resuelve A·X = B factorizando A.', formula: 'A = L·U;  L·D = B;  U·X = D', ojo: 'No usa pivoteo: con pivote cero, reordene las ecuaciones.' },
      grupo: "sistemas",
      nombre: "Descomposici\xF3n LU",
      desc: "de 3\xD73 hasta 10\xD710",
      inputs: [{ type: "sistema", k: "sis", label: "Sistema A\xB7X = B (elige el tama\xF1o)", nMin: 3, nMax: 10, def: { A: [[5, 1, 0], [2, 6, 1], [0, 1, 7]], b: [6, 8, 12] } }],
      run: (v) => descomposicionLU(v.sis)
    },
    {
      id: "cholesky",
      // ¿Cambió este método? Actualice su "ayuda" y la función cholesky().
      ayuda: { para: 'Resuelve sistemas con matriz simétrica.', formula: 'A = L·Lᵀ', ojo: 'A debe ser simétrica y definida positiva.' },
      grupo: "sistemas",
      nombre: "Cholesky",
      desc: "matriz sim\xE9trica",
      inputs: [{ type: "sistema", k: "sis", label: "Sistema A\xB7X = B (A sim\xE9trica y definida positiva)", nMin: 2, nMax: 10, def: { A: [[6, 15, 55], [15, 55, 225], [55, 225, 979]], b: [1, 1, 1] } }],
      run: (v) => cholesky(v.sis)
    },
    {
      id: "thomas",
      // ¿Cambió este método? Actualice su "ayuda" y la función thomas().
      ayuda: { para: 'Resuelve sistemas tridiagonales.', formula: 'factorización L·U sobre las tres diagonales', ojo: 'Fuera de las tres diagonales todo debe ser 0.' },
      grupo: "sistemas",
      nombre: "Thomas (tridiagonal)",
      desc: "matriz tridiagonal",
      inputs: [{ type: "sistema", k: "sis", label: "Sistema A\xB7X = B (A tridiagonal)", nMin: 2, nMax: 10, def: { A: [[2.04, -1, 0, 0], [-1, 2.04, -1, 0], [0, -1, 2.04, -1], [0, 0, -1, 2.04]], b: [40.8, 0.8, 0.8, 200.8] } }],
      run: (v) => thomas(v.sis)
    },
    {
      id: "gseidel",
      // ¿Cambió este método? Actualice su "ayuda" y la función gaussSeidel().
      ayuda: { para: 'Resuelve el sistema iterando y usando de inmediato cada valor nuevo.', formula: 'xi = (bi − Σ aij·xj) / aii', ojo: 'La diagonal no puede tener ceros. Converge mejor si es dominante.' },
      grupo: "sistemas",
      nombre: "Gauss-Seidel",
      desc: "m\xE9todo iterativo",
      inputs: [{ type: "sistema", k: "sis", label: "Sistema A\xB7X = B (con valores iniciales X\u2080)", nMin: 2, nMax: 10, x0: true, def: { A: [[3, -0.1, -0.2], [0.1, 7, -0.3], [0.3, -0.2, 10]], b: [7.85, -19.3, 71.4] } }, es(0.1), maxit()],
      run: (v) => gaussSeidel({ A: v.sis.A, b: v.sis.b, x0: v.sis.x0, es: v.es, maxit: v.maxit })
    },
    {
      id: "gausspiv",
      // ¿Cambió este método? Actualice su "ayuda" y la función eliminar().
      ayuda: { para: 'Resuelve por eliminación, con pivoteo parcial.', formula: 'eliminación y sustitución hacia atrás', ojo: 'Si la matriz es singular no hay solución única.' },
      grupo: "sistemas",
      nombre: "Gauss con pivoteo",
      desc: "eliminaci\xF3n gaussiana",
      inputs: [{ type: "sistema", k: "sis", label: "Sistema A\xB7X = B", nMin: 2, nMax: 10, def: { A: [[2, 1, -1], [-3, -1, 2], [-2, 1, 2]], b: [8, -11, -3] } }],
      run: (v) => gaussPivote(v.sis)
    },
    {
      id: "gaussjordan",
      // ¿Cambió este método? Actualice su "ayuda" y la función eliminar().
      ayuda: { para: 'Resuelve anulando arriba y abajo de la diagonal.', formula: '[A | B] → [I | X]', ojo: 'Si la matriz es singular no hay solución única.' },
      grupo: "sistemas",
      nombre: "Gauss-Jordan",
      desc: "elimina arriba y abajo",
      inputs: [{ type: "sistema", k: "sis", label: "Sistema A\xB7X = B", nMin: 2, nMax: 10, def: { A: [[2, 1, -1], [-3, -1, 2], [-2, 1, 2]], b: [8, -11, -3] } }],
      run: (v) => gaussJordan(v.sis)
    },
    {
      id: "inversa",
      // ¿Cambió este método? Actualice su "ayuda" y la función inversa().
      ayuda: { para: 'Calcula la inversa, el determinante y la solución.', formula: '[A | I] → [I | A⁻¹];  X = A⁻¹·B', ojo: 'Una matriz singular no tiene inversa.' },
      grupo: "sistemas",
      nombre: "Matriz inversa",
      desc: "A\u207B\xB9 y determinante",
      inputs: [{ type: "sistema", k: "sis", label: "Sistema A\xB7X = B", nMin: 2, nMax: 10, def: { A: [[2, 1, -1], [-3, -1, 2], [-2, 1, 2]], b: [8, -11, -3] } }],
      run: (v) => inversa(v.sis)
    },
    {
      id: "jacobi",
      // ¿Cambió este método? Actualice su "ayuda" y la función jacobi().
      ayuda: { para: 'Resuelve iterando con los valores de la iteración anterior.', formula: 'xi = (bi − Σ aij·xj anterior) / aii', ojo: 'La diagonal no puede tener ceros. Converge mejor si es dominante.' },
      grupo: "sistemas",
      nombre: "Jacobi",
      desc: "m\xE9todo iterativo",
      inputs: [{ type: "sistema", k: "sis", label: "Sistema A\xB7X = B (con valores iniciales X\u2080)", nMin: 2, nMax: 10, x0: true, def: { A: [[3, -0.1, -0.2], [0.1, 7, -0.3], [0.3, -0.2, 10]], b: [7.85, -19.3, 71.4] } }, es(0.1), maxit()],
      run: (v) => jacobi({ A: v.sis.A, b: v.sis.b, x0: v.sis.x0, es: v.es, maxit: v.maxit })
    },
    /* ---- optimización ---- */
    {
      id: "aurea",
      // ¿Cambió este método? Actualice su "ayuda" y la función seccionAurea().
      ayuda: { para: 'Busca un máximo o mínimo en un intervalo.', formula: 'd = 0.618·(XU − XL);  X1 = XL + d;  X2 = XU − d', ojo: 'El intervalo debe contener un solo óptimo.' },
      grupo: "optim",
      nombre: "Secci\xF3n \xE1urea",
      desc: "intervalo [XL, XU]",
      inputs: [fx("f", "f(x)", "2\\sin\\left(x\\right)-\\frac{x^{2}}{10}"), TIPO(), num("xl", "XL", 0), num("xu", "XU", 4), es(1), maxit()],
      run: seccionAurea
    },
    {
      id: "parabolica",
      // ¿Cambió este método? Actualice su "ayuda" y la función parabolica().
      ayuda: { para: 'Busca un óptimo ajustando parábolas.', formula: 'X3 = vértice de la parábola por X0, X1, X2', ojo: 'Debe cumplirse X0 < X1 < X2.' },
      grupo: "optim",
      nombre: "Interpolaci\xF3n parab\xF3lica",
      desc: "tres puntos X0, X1, X2",
      inputs: [fx("f", "f(x)", "2\\sin\\left(x\\right)-\\frac{x^{2}}{10}"), TIPO(), num("x0", "X0", 0), num("x1", "X1", 1), num("x2", "X2", 4), es(1e-3), maxit()],
      run: parabolica
    },
    {
      id: "newtonopt",
      // ¿Cambió este método? Actualice su "ayuda" y la función newtonOpt().
      ayuda: { para: 'Busca un óptimo donde f′(x) = 0.', formula: 'X(i+1) = Xi − f′(Xi) / f″(Xi)', ojo: 'Falla si f″(x) = 0. El signo de f″ indica máximo o mínimo.' },
      grupo: "optim",
      nombre: "Newton (optimizaci\xF3n)",
      desc: "f\u2032(x)=0 con f\u2033(x)",
      inputs: [fx("f", "f(x)", "2\\sin\\left(x\\right)-\\frac{x^{2}}{10}"), num("x0", "x\u2080 inicial", 2.5), es(1e-3), maxit()],
      run: newtonOpt
    },
    /* ---- ajuste de curvas ---- */
    {
      id: "reglineal",
      // ¿Cambió este método? Actualice su "ayuda" y la función regresionLineal().
      ayuda: { para: 'Ajusta una recta a los datos.', formula: 'y = a0 + a1·x', ojo: 'No todos los Xi pueden ser iguales.' },
      grupo: "ajuste",
      nombre: "Regresi\xF3n lineal",
      desc: "puntos (x, y)",
      inputs: [{ type: "datos", k: "datos", label: "Datos", cols: ["Xi", "Yi"], nMin: 2, nMax: 40, def: [[1, 0.5], [2, 2.5], [3, 2], [4, 4], [5, 3.5], [6, 6], [7, 5.5]] }],
      run: (v) => regresionLineal({ x: v.datos.map((r) => r[0]), y: v.datos.map((r) => r[1]) })
    },
    {
      id: "regmultiple",
      // ¿Cambió este método? Actualice su "ayuda" y la función regresionMultiple().
      ayuda: { para: 'Ajusta Y en función de varias variables.', formula: 'y = a0 + a1·x1 + a2·x2 + …', ojo: 'Necesita más puntos que variables. Columnas: primero Y, luego X.' },
      grupo: "ajuste",
      nombre: "Regresi\xF3n lineal m\xFAltiple",
      desc: "Y(x\u2081, x\u2082, \u2026)",
      inputs: [{ type: "datosMulti", k: "datos", label: "Datos", kMin: 2, kMax: 5, kDef: 2, def: [[5, 0, 0], [10, 2, 1], [9, 2.5, 2], [0, 1, 3], [3, 4, 6], [27, 7, 2]] }],
      run: (v) => regresionMultiple(v.datos)
    },
    {
      id: "regpoli",
      // ¿Cambió este método? Actualice su "ayuda" y la función regresionPolinomial().
      ayuda: { para: 'Ajusta un polinomio de grado m.', formula: 'y = a0 + a1·x + … + am·x^m', ojo: 'Necesita al menos m + 1 puntos.' },
      grupo: "ajuste",
      nombre: "Regresi\xF3n polinomial",
      desc: "grado m",
      inputs: [{ type: "datos", k: "datos", label: "Datos", cols: ["Xi", "Yi"], nMin: 3, nMax: 40, def: [[0, 2.1], [1, 7.7], [2, 13.6], [3, 27.2], [4, 40.9], [5, 61.1]] }, int("m", "Grado del polinomio m", 2, { min: 1, max: 8 })],
      run: (v) => regresionPolinomial({ x: v.datos.map((r) => r[0]), y: v.datos.map((r) => r[1]), m: v.m })
    },
    {
      id: "newton3",
      // ¿Cambió este método? Actualice su "ayuda" y la función newtonInterpolacion().
      ayuda: { para: 'Interpola con 4 puntos por diferencias divididas.', formula: 'f(x) ≈ b0 + b1(x−x0) + b2(x−x0)(x−x1) + …', ojo: 'Los Xi no se repiten. Si escribe f(x), reemplaza los F(xi) al calcular.' },
      grupo: "ajuste",
      nombre: "Interpolaci\xF3n de Newton (3.er grado)",
      desc: "4 puntos",
      inputs: [{ type: "datos", k: "datos", label: "Puntos", cols: ["Xi", "F(xi)"], fixedRows: true, def: lnPts.slice(0, 4), gen: "fgen" }, fx("fgen", "f(x) real (opcional): llena F(xi) y da el valor real", "\\ln\\left(x\\right)", { optional: true }), num("xp", "Valor de x a interpolar", 2)],
      run: (v) => newtonInterpolacion({ x: v.datos.map((r) => r[0]), y: v.datos.map((r) => r[1]), xp: v.xp, real: v.real })
    },
    {
      id: "newton4",
      // ¿Cambió este método? Actualice su "ayuda" y la función newtonInterpolacion().
      ayuda: { para: 'Interpola con 5 puntos por diferencias divididas.', formula: 'f(x) ≈ b0 + b1(x−x0) + b2(x−x0)(x−x1) + …', ojo: 'Los Xi no se repiten. Si escribe f(x), reemplaza los F(xi) al calcular.' },
      grupo: "ajuste",
      nombre: "Interpolaci\xF3n de Newton (4.\xBA grado)",
      desc: "5 puntos",
      inputs: [{ type: "datos", k: "datos", label: "Puntos", cols: ["Xi", "F(xi)"], fixedRows: true, def: lnPts, gen: "fgen" }, fx("fgen", "f(x) real (opcional): llena F(xi) y da el valor real", "\\ln\\left(x\\right)", { optional: true }), num("xp", "Valor de x a interpolar", 2)],
      run: (v) => newtonInterpolacion({ x: v.datos.map((r) => r[0]), y: v.datos.map((r) => r[1]), xp: v.xp, real: v.real })
    },
    {
      id: "lagrange",
      // ¿Cambió este método? Actualice su "ayuda" y la función lagrangeInterpolacion().
      ayuda: { para: 'Interpola sin armar tabla de diferencias.', formula: 'P(x) = Σ Li(x)·F(xi)', ojo: 'Los Xi no se repiten y ninguna casilla puede quedar vacía.' },
      grupo: "ajuste",
      nombre: "Interpolaci\xF3n de Lagrange",
      desc: "puntos (x, y)",
      inputs: [{ type: "datos", k: "datos", label: "Puntos", cols: ["Xi", "F(xi)"], nMin: 2, nMax: 12, def: lnPts.slice(0, 4), gen: "fgen" }, fx("fgen", "f(x) real (opcional): llena F(xi) y da el valor real", "\\ln\\left(x\\right)", { optional: true }), num("xp", "Valor de x a interpolar", 2)],
      run: (v) => lagrangeInterpolacion({ x: v.datos.map((r) => r[0]), y: v.datos.map((r) => r[1]), xp: v.xp, real: v.real })
    },
    /* ---- integración ---- */
    {
      id: "trapecio",
      // ¿Cambió este método? Actualice su "ayuda" y la función trapecioMultiple().
      ayuda: { para: 'Integra con trapecios.', formula: 'I = h/2·[f0 + 2·Σfi + fn]', ojo: 'Debe cumplirse a < b.' },
      grupo: "integracion",
      nombre: "Trapecio m\xFAltiple",
      desc: "f(x), a, b, n",
      inputs: integ([int("n", "N\xFAmero de segmentos n", 10, { min: 1, max: 5e3 })]),
      run: trapecioMultiple
    },
    {
      id: "simpson13s",
      // ¿Cambió este método? Actualice su "ayuda" y la función simpson13Simple().
      ayuda: { para: 'Integra con una parábola.', formula: 'I = h/3·[f0 + 4f1 + f2]', ojo: 'Debe cumplirse a < b.' },
      grupo: "integracion",
      nombre: "Simpson 1/3 simple",
      desc: "f(x), a, b",
      inputs: integ(),
      run: simpson13Simple
    },
    {
      id: "simpson13m",
      // ¿Cambió este método? Actualice su "ayuda" y la función simpson13Multiple().
      ayuda: { para: 'Integra con varias parábolas.', formula: 'I = h/3·[f0 + 4·Σimpares + 2·Σpares + fn]', ojo: 'n debe ser par.' },
      grupo: "integracion",
      nombre: "Simpson 1/3 m\xFAltiple",
      desc: "f(x), a, b, n par",
      inputs: integ([int("n", "N\xFAmero de segmentos n (par)", 4, { min: 2, max: 5e3 })]),
      run: simpson13Multiple
    },
    {
      id: "simpson38",
      // ¿Cambió este método? Actualice su "ayuda" y la función simpson38().
      ayuda: { para: 'Integra con una cúbica.', formula: 'I = 3h/8·[f0 + 3f1 + 3f2 + f3]', ojo: 'Debe cumplirse a < b.' },
      grupo: "integracion",
      nombre: "Simpson 3/8",
      desc: "f(x), a, b",
      inputs: integ(),
      run: simpson38
    },
    {
      id: "romberg",
      // ¿Cambió este método? Actualice su "ayuda" y la función romberg().
      ayuda: { para: 'Mejora el trapecio por extrapolación.', formula: 'I(j,k) = [4^(k−1)·I(j+1,k−1) − I(j,k−1)] / (4^(k−1) − 1)', ojo: 'Niveles entre 2 y 8.' },
      grupo: "integracion",
      nombre: "Romberg",
      desc: "tabla de extrapolaci\xF3n",
      inputs: integ([int("niveles", "Niveles k", 4, { min: 2, max: 8 })]),
      run: romberg
    },
    {
      id: "gauss",
      // ¿Cambió este método? Actualice su "ayuda" y la función gaussLegendre().
      ayuda: { para: 'Integra eligiendo los puntos de mayor precisión (2 a 5).', formula: 'I ≈ (b−a)/2·Σ wi·f(xi)', ojo: 'Debe cumplirse a < b.' },
      grupo: "integracion",
      nombre: "Gauss-Legendre",
      desc: "2 a 5 puntos",
      inputs: integ(),
      run: gaussLegendre
    },
    {
      id: "abiertas",
      // ¿Cambió este método? Actualice su "ayuda" y la función newtonCotesAbiertas().
      ayuda: { para: 'Integra sin evaluar en los extremos a y b.', formula: 'fórmulas de Newton-Cotes abiertas', ojo: 'Debe cumplirse a < b.' },
      grupo: "integracion",
      nombre: "Newton-Cotes abiertas",
      desc: "2 a 6 segmentos",
      inputs: integ(),
      run: newtonCotesAbiertas
    },
    {
      id: "diferenciacion",
      // ¿Cambió este método? Actualice su "ayuda" y la función diferenciacion().
      ayuda: { para: 'Calcula f′ y f″ a partir de una tabla de puntos.', formula: 'diferencias adelante, atrás o centradas', ojo: 'Xi igualmente espaciados; el x a derivar debe estar en la tabla. F(Xi) puede quedar vacío si escribe f(x).' },
      grupo: "integracion",
      nombre: "Diferenciación numérica",
      desc: "tabla de puntos, f′ y f″",
      inputs: [
        { type: "datos", k: "datos", label: "Puntos (Xi igualmente espaciados)", cols: ["Xi", "F(Xi)"], nMin: 2, nMax: 40, gen: "fgen", vivo: true, def: [0, 0.5, 1, 1.5, 2, 2.5].map((x) => [x, +(x * x + Math.sin(x)).toFixed(10)]) },
        fx("fgen", "f(x) (opcional): llena F(Xi) automáticamente y da el valor real", "x^{2}+\\sin\\left(x\\right)", { optional: true }),
        num("xp", "Valor de x donde derivar", 1),
        { type: "select", k: "esquema", label: "Esquema", def: 0, options: [{ v: 0, l: "Automático (el más preciso)" }, { v: 1, l: "Hacia adelante" }, { v: 2, l: "Hacia atrás" }, { v: 3, l: "Centrada" }] }
      ],
      run: diferenciacion
    },
    {
      id: "rk",
      // ¿Cambió este método? Actualice su "ayuda" y la función rungeKutta().
      ayuda: { para: 'Resuelve y′ = f(x, y) paso a paso.', formula: 'y(i+1) = yi + promedio de pendientes k · h', ojo: 'h > 0, x final mayor que el inicial y máximo 2000 pasos.' },
      grupo: "edo",
      nombre: "Runge-Kutta",
      desc: "1.er a 6.\xBA orden",
      inputs: [
        { type: "select", k: "orden", label: "Orden del m\xE9todo", def: 4, options: [{ v: 1, l: "1.er orden (Euler)" }, { v: 2, l: "2.\xBA orden (Heun)" }, { v: 3, l: "3.er orden" }, { v: 4, l: "4.\xBA orden" }, { v: 5, l: "5.\xBA orden (Butcher)" }, { v: 6, l: "6.\xBA orden (Butcher)" }] },
        fx("f", "f(x, y)   donde y\u2032 = f(x, y)", "y-x^{2}+1"),
        num("h", "Tama\xF1o de paso h", 0.2, { min: 0 }),
        num("x0", "x inicial", 0),
        num("y0", "y inicial  y(x\u2080)", 0.5),
        num("xf", "x final", 2),
        fx("exacta", "Soluci\xF3n exacta y(x)  (opcional, para comparar)", "", { optional: true })
      ],
      run: rungeKutta
    },
    {
      id: "edosis",
      // ¿Cambió este método? Actualice su "ayuda" y la función edoSistema().
      ayuda: { para: 'Resuelve hasta 4 ecuaciones diferenciales juntas.', formula: 'Runge-Kutta aplicado a cada incógnita', ojo: 'Escriba las ecuaciones en orden y el valor inicial de cada una. Variables: t, x, y, z, w.' },
      grupo: "edo",
      nombre: "Sistemas de EDO",
      desc: "hasta 4 ecuaciones, 1.er a 6.\xBA orden",
      inputs: [
        { type: "select", k: "orden", label: "Orden del m\xE9todo", def: 4, options: [{ v: 1, l: "1.er orden (Euler)" }, { v: 2, l: "2.\xBA orden (Heun)" }, { v: 3, l: "3.er orden" }, { v: 4, l: "4.\xBA orden" }, { v: 5, l: "5.\xBA orden (Butcher)" }, { v: 6, l: "6.\xBA orden (Butcher)" }] },
        fx("f1", "dx/dt = f(t, x, y, z, w)", "-0.01x"),
        fx("f2", "dy/dt = f(t, x, y, z, w)  (opcional)", "0.01x-0.005y", { optional: true }),
        fx("f3", "dz/dt = f(t, x, y, z, w)  (opcional)", "0.005y", { optional: true }),
        fx("f4", "dw/dt = f(t, x, y, z, w)  (opcional)", "", { optional: true }),
        num("y1", "x inicial  x(t\u2080)", 100),
        num("y2", "y inicial  y(t\u2080)", 0, { optional: true }),
        num("y3", "z inicial  z(t\u2080)", 0, { optional: true }),
        num("y4", "w inicial  w(t\u2080)", "", { optional: true }),
        num("h", "Tama\xF1o de paso h", 10, { min: 0 }),
        num("x0", "t inicial", 0),
        num("xf", "t final", 500)
      ],
      run: edoSistema
    }
  ];

  // ../metodos-numericos/js/app.js
  var VERSION = "3.7";
  var $ = (s) => document.querySelector(s);
  var main = $("#main");
  var nav = $("#nav");
  try {
    const ML = window.MathLive || {};
    if (ML.MathfieldElement) {
      ML.MathfieldElement.fontsDirectory = null;
      ML.MathfieldElement.soundsDirectory = null;
      ML.MathfieldElement.plonkSound = null;
      ML.MathfieldElement.keypressSound = null;
    }
  } catch (e) {
  }
  try {
    const vk = window.mathVirtualKeyboard;
    if (vk) vk.addEventListener("geometrychange", () => {
      document.body.style.paddingBottom = vk.visible && vk.container === document.body ? vk.boundingRect.height + "px" : "";
    });
  } catch (e) {
  }
  // Teclado 123 propio: tres bloques con poca separación, teclas t, x, y, z, w, 10^□, ln, ( )
  try {
    const vk = window.mathVirtualKeyboard;
    const conParentesis = (fn) => ({ latex: "\\" + fn, insert: "\\" + fn + "\\left(#?\\right)" });
    const gap = { class: "separator mn-gap" };
    const teclado123 = {
      label: "123",
      rows: [
        ["t", "x", gap, "[7]", "[8]", "[9]", "[/]", gap, { latex: "\\exponentialE^{#?}", insert: "\\exponentialE^{#?}" }, conParentesis("ln"), { latex: "\\pi", width: 1.5, shift: conParentesis("sin"), variants: ["sin", "cos", "tan"].map(conParentesis) }],
        ["y", "z", gap, "[4]", "[5]", "[6]", "[*]", gap, { latex: "#@^{2}" }, { latex: "#@^{#?}" }, { latex: "\\sqrt{#?}", width: 1.5, shift: { latex: "\\sqrt[3]{#?}", insert: "\\sqrt[3]{#?}" } }],
        ["w", { latex: "10^{#?}" }, gap, "[1]", "[2]", "[3]", "[-]", gap, "(", ")", "[backspace]"],
        [{ label: "[shift]", width: 2 }, gap, "[0]", "[.]", "[=]", "[+]", gap, "[left]", "[right]", "[return]"]
      ]
    };
    // Pestaña f(x): reemplaza a la de símbolos; solo lo que la app sabe calcular
    const F = (n) => conParentesis(n);
    const ancha = (k) => ({ ...k, width: 1.5 });
    const absoluto = { latex: "|x|", insert: "\\operatorname{abs}\\left(#?\\right)" };
    const teclaFx = {
      label: "f(x)",
      rows: [
        [F("sin"), F("cos"), F("tan"), gap, F("sinh"), F("cosh"), ancha(F("tanh"))],
        [F("arcsin"), F("arccos"), F("arctan"), gap, F("ln"), F("log"), ancha(F("exp"))],
        [F("cot"), F("sec"), F("csc"), gap, absoluto, { latex: "\\sqrt[3]{#?}" }, ancha({ latex: "\\sqrt[#?]{#?}" })],
        ["x", "(", ")", gap, "[left]", "[right]", "[backspace]"]
      ]
    };
    if (vk) vk.layouts = [teclado123, teclaFx, "alphabetic", "greek"];
  } catch (e) {
  }
  function buildNav() {
    nav.innerHTML = "";
    nav.append(el("a", { href: "#/", class: "navhome" }, "\u{1F3E0} Inicio"));
    GRUPOS.forEach((g) => {
      nav.append(el("div", { class: "navgroup g-" + g.id }, `${g.num}. ${g.nombre}`));
      METODOS.filter((m) => m.grupo === g.id).forEach((m) => nav.append(el("a", { class: "g-" + m.grupo, href: "#/" + m.id, "data-id": m.id }, m.nombre)));
    });
  }
  var ICONOS = { raices: "\u221A", sistemas: "\u25A6", ajuste: "\u223F", integracion: "\u222B", optim: "\u2191", edo: "y\u2032" };
  function home() {
    destroyCharts();
    destroyPreview();
    main.innerHTML = "";
    main.className = "main";
    main.append(el("div", { class: "hero" }, el("h1", {}, "M\xE9todos Num\xE9ricos"), el("p", { class: "sub" }, "Calcula \xB7 Grafica \xB7 Aprende"), el("p", { class: "lead" }, "Programa elaborado por Willian Rioja Lopez", el("br"), "Basado en el libro de M\xE9todos Num\xE9ricos de Chapra", el("br"), "\xA9 2026")));
    GRUPOS.forEach((g) => {
      main.append(el("h2", { class: "grp g-" + g.id }, el("span", { class: "num" }, g.num), g.nombre));
      const grid = el("div", { class: "cards" });
      METODOS.filter((m) => m.grupo === g.id).forEach((m) => grid.append(el("a", { class: "mcard g-" + m.grupo, href: "#/" + m.id }, el("i", { class: "ico" }, ICONOS[m.grupo]), el("div", {}, el("b", {}, m.nombre), el("span", {}, m.desc)), el("em", { class: "chev" }, "\u203A"))));
      main.append(grid);
    });
  }

  // ---- vista previa de la función (dos gráficas) ----
  var PREVIEW = {
    biseccion: { f: "f", pts: ["xl", "xu"], lineas: true },
    falsa: { f: "f", pts: ["xl", "xu"], lineas: true },
    newton: { f: "f", pts: ["x0"] },
    secante: { f: "f", pts: ["x0", "x1"] },
    muller: { f: "f", pts: ["x0", "x1", "x2"] },
    puntofijo: { g: "g", pts: ["x0"] },
    bairstow: { poly: "coef", pts: [] }
  };
  var previewCharts = [];
  function destroyPreview() {
    previewCharts.forEach((c) => c.destroy());
    previewCharts = [];
  }
  function percentil(arr, p) {
    const s2 = arr.slice().sort((u, v) => u - v);
    return s2[Math.min(s2.length - 1, Math.max(0, Math.floor(p * (s2.length - 1))))];
  }
  function ventanaGeneral(h, pts) {
    let a = -10, b = 10;
    for (const r of [10, 100, 1e3, 1e4]) {
      a = -r;
      b = r;
      let neg = 0, pos = 0;
      for (let i = 0; i <= 400; i++) {
        const x = a + (b - a) * i / 400;
        if (Number.isFinite(h(x))) {
          if (x < 0) neg++;
          else pos++;
        }
      }
      if (neg + pos >= 20) {
        if (neg === 0) a = 0;
        else if (pos === 0) b = 0;
        break;
      }
    }
    if (pts.length) {
      const mn = Math.min(...pts), mx = Math.max(...pts);
      if (mn < a) a = mn - 0.1 * (b - a);
      if (mx > b) b = mx + 0.1 * (b - a);
    }
    return [a, b];
  }
  function yRango(fns, a, b) {
    const ys = [];
    for (const F of fns) for (let i = 0; i <= 800; i++) {
      const y = F(a + (b - a) * i / 800);
      if (Number.isFinite(y) && Math.abs(y) < 1e100) ys.push(y);
    }
    if (!ys.length) return [-1, 1];
    let lo = Math.min(percentil(ys, 0.05), 0), hi = Math.max(percentil(ys, 0.95), 0);
    if (hi - lo < 1e-12) {
      lo -= 1;
      hi += 1;
    }
    const pad = 0.08 * (hi - lo);
    return [lo - pad, hi + pad];
  }
  function raicesEn(h, a, b) {
    const N = 3e3, out = [];
    let x0 = a, y0 = h(x0);
    for (let i = 1; i <= N; i++) {
      const x1 = a + (b - a) * i / N, y1 = h(x1);
      if (Number.isFinite(y0) && Number.isFinite(y1)) {
        if (y0 === 0) out.push(x0);
        else if (y0 * y1 < 0) {
          let lo = x0, hi = x1, flo = y0;
          for (let k = 0; k < 60; k++) {
            const m = (lo + hi) / 2, fm = h(m);
            if (!Number.isFinite(fm)) break;
            if (flo * fm <= 0) hi = m;
            else {
              lo = m;
              flo = fm;
            }
          }
          const r = (lo + hi) / 2, fr = h(r);
          if (Number.isFinite(fr) && Math.abs(fr) <= 1e-6 * Math.max(1, Math.abs(y0), Math.abs(y1))) out.push(r);
        }
      }
      x0 = x1;
      y0 = y1;
    }
    return out.filter((r, i) => i === 0 || Math.abs(r - out[i - 1]) > (b - a) * 1e-6).slice(0, 12);
  }
  function curvaF(F, a, b, ymin, ymax, n = 500) {
    const pts = [];
    let prev = null;
    for (let i = 0; i <= n; i++) {
      const x = a + (b - a) * i / n;
      let y = F(x);
      if (!Number.isFinite(y)) y = null;
      if (y !== null && prev !== null && Math.abs(y - prev) > 3 * (ymax - ymin)) pts.push({ x, y: null });
      pts.push({ x, y });
      prev = y;
    }
    return pts;
  }
  function especPreview(titulo, d, a, b, y0, y1) {
    const series = d.curvas.map((c) => ({ label: c.label, points: curvaF(c.F, a, b, y0, y1), line: true, muted: !!c.muted, dash: !!c.dash }));
    if (!d.sinEje) series.push({ label: "Eje x", points: [{ x: a, y: 0 }, { x: b, y: 0 }], line: true, dash: true, muted: true });
    const dentro = (x) => Number.isFinite(x) && x >= a && x <= b;
    if (d.lineas) {
      ["XL", "XU"].forEach((n, i) => {
        const x = d.pts[i];
        if (dentro(x)) series.push({ label: n, points: [{ x, y: y0 }, { x, y: y1 }], line: true, dash: true, accent: true });
      });
    } else {
      const pp = d.pts.filter(dentro).map((x) => ({ x, y: d.hf(x) })).filter((q) => Number.isFinite(q.y));
      if (pp.length) series.push({ label: "Valores iniciales", points: pp, line: false, accent: true });
    }
    const rr = d.raices.filter(dentro).map((r) => ({ x: r, y: d.ry(r) }));
    if (rr.length) series.push({ label: "Raíz", points: rr, line: false, big: true });
    return { title: titulo, series, xmin: a, xmax: b, ymin: y0, ymax: y1 };
  }
  function actualizarPreview(cfg, fields, host) {
    destroyPreview();
    host.innerHTML = "";
    const leer = (k) => {
      try {
        return fields[k].read();
      } catch (e) {
        return null;
      }
    };
    const num2 = (k) => {
      const v = leer(k);
      return typeof v === "number" ? v : NaN;
    };
    const aviso = (t) => host.append(el("h2", {}, "Gráfica de la función"), el("p", { class: "pvhint" }, t));
    let d;
    try {
      if (cfg.f) {
        const lx = leer(cfg.f);
        if (!lx) return aviso("Escribe f(x) para ver su gráfica y saber dónde están las raíces.");
        const f = compileFx(lx);
        d = { h: f, fns: [f], curvas: [{ label: "f(x)", F: f }], hf: f, ry: () => 0 };
      } else if (cfg.g) {
        const lg = leer(cfg.g);
        if (!lg) return aviso("Escribe g(x) para ver su gráfica.");
        const g = compileFx(lg), id = (x) => x;
        d = { h: (x) => g(x) - x, fns: [g, id], curvas: [{ label: "g(x)", F: g }, { label: "y = x", F: id, muted: true, dash: true }], sinEje: true, hf: id, ry: g };
      } else {
        const co = leer(cfg.poly);
        if (!co) return aviso("Escribe los coeficientes para ver la gráfica.");
        const P = (x) => co.reduce((acc, c) => acc * x + c, 0);
        d = { h: P, fns: [P], curvas: [{ label: "P(x)", F: P }], hf: P, ry: () => 0 };
      }
    } catch (e) {
      return aviso("No se puede dibujar todavía: " + (e.message || e));
    }
    d.pts = cfg.pts.map(num2);
    d.lineas = !!cfg.lineas;
    const [a, b] = ventanaGeneral(d.h, d.pts.filter(Number.isFinite));
    const [y0, y1] = yRango(d.fns, a, b);
    d.raices = raicesEn(d.h, a, b);
    host.append(el("h2", {}, "Gráfica de la función"));
    host.append(el("p", { class: "pvhint" }, d.raices.length ? "Raíces detectadas: " + d.raices.map((r) => "x ≈ " + fmt(r)).join(" · ") + ". Usa la gráfica de zoom para elegir tu intervalo o valor inicial." : "No se detectaron cruces por cero entre " + fmt(a) + " y " + fmt(b) + ". Revisa la función."));
    const box = el("div", { class: "charts" });
    host.append(box);
    drawChart(especPreview("Vista general", d, a, b, y0, y1), box, previewCharts);
    if (d.raices.length) {
      let zr = d.raices;
      if (zr.length > 1 && zr[zr.length - 1] - zr[0] > 0.5 * (b - a)) zr = [zr[0]];
      const lo = Math.min(...zr), hi = Math.max(...zr);
      let pad = hi - lo > 0 ? (hi - lo) * 0.25 : Math.max(Math.abs(lo) * 0.5, 0.5);
      pad = Math.max(pad, 0.25);
      const za = lo - pad, zb = hi + pad;
      const [z0, z1] = yRango(d.fns, za, zb);
      drawChart(especPreview(zr.length > 1 ? "Zoom: por donde pasan las raíces" : "Zoom: por donde pasa la raíz", d, za, zb, z0, z1), box, previewCharts);
    }
  }
  var estadoMN = (() => {
    try {
      return JSON.parse(localStorage.getItem("mn-estado") || "{}") || {};
    } catch (e) {
      return {};
    }
  })();
  // ---- hoja de ayuda ----
  function textoEjemplo(inp) {
    const d = inp.def;
    if (inp.type === "fx") {
      if (!d) return "vacío";
      try {
        return compileFx(d).node.toString({ parenthesis: "auto" });
      } catch (e) {
        return d;
      }
    }
    if (inp.type === "select") return (inp.options.find((o) => o.v === d) || {}).l;
    if (inp.type === "sistema") return "sistema " + d.b.length + " × " + d.b.length + " ya cargado";
    if (inp.type === "datos" || inp.type === "datosMulti") return d.length + " puntos ya cargados";
    if (inp.type === "coefs") return d.join(", ");
    return d === "" || d == null ? "vacío" : String(d);
  }
  function abrirAyuda(m) {
    document.querySelector("#ayuda")?.remove();
    const dlg = el("dialog", { id: "ayuda", class: "hoja" });
    const cerrar = () => {
      dlg.close();
      dlg.remove();
    };
    const probar = () => {
      cerrar();
      delete estadoMN[m.id];
      metodo(m);
      document.querySelector("form.form").requestSubmit();
    };
    const imprimir = () => {
      dlg.close();
      dlg.show();
      document.body.classList.add("imprimir-ayuda");
      window.addEventListener("afterprint", () => {
        document.body.classList.remove("imprimir-ayuda");
        if (dlg.isConnected) {
          dlg.close();
          dlg.showModal();
        }
      }, { once: true });
      window.print();
    };
    const boton = (t, f, c = "ghost") => el("button", { type: "button", class: c, onclick: f }, t);
    dlg.append(
      el("div", { class: "hcab" }, el("h2", {}, "Cómo usar: " + m.nombre), boton("✕", cerrar)),
      el("h3", {}, "Para qué sirve"), el("p", {}, m.ayuda.para),
      el("h3", {}, "Fórmula"), el("p", { class: "hformula" }, m.ayuda.formula),
      el("h3", {}, "Qué datos colocar (con su ejemplo)"),
      el("table", {}, ...m.inputs.map((i) => el("tr", {}, el("th", {}, i.label), el("td", {}, el("b", {}, i.optional ? "Opcional. " : "Obligatorio. "), "Ejemplo: " + textoEjemplo(i), i.hint ? el("small", {}, i.hint) : null)))),
      el("h3", {}, "Tenga en cuenta"), el("p", {}, m.ayuda.ojo),
      el("div", { class: "hbotones" }, boton("Cargar ejemplo y calcular", probar, "primary"), boton("Guardar como PDF", imprimir), boton("Cerrar", cerrar)),
      el("small", {}, "“Cargar ejemplo” reemplaza los datos que usted escribió en este método.")
    );
    dlg.addEventListener("cancel", () => dlg.remove());
    document.body.append(dlg);
    dlg.showModal();
    dlg.scrollTop = 0;
  }
  function metodo(m) {
    destroyCharts();
    destroyPreview();
    main.innerHTML = "";
    main.className = "main g-" + m.grupo;
    let built;
    try {
      built = buildForm(m, estadoMN[m.id]);
    } catch (e) {
      built = buildForm(m, null);
    }
    const { form, read, snap, fields } = built;
    const guardar = () => {
      try {
        estadoMN[m.id] = snap();
        localStorage.setItem("mn-estado", JSON.stringify(estadoMN));
      } catch (e) {
      }
    };
    ["input", "change", "focusout"].forEach((t) => form.addEventListener(t, guardar));
    const out = el("div", { class: "out", "aria-live": "polite" });
    const err = el("div", { class: "banner err", hidden: true });
    const run = el("button", { type: "submit", class: "primary" }, "Calcular");
    const reset = el("button", { type: "button", class: "ghost", onclick: () => {
      delete estadoMN[m.id];
      try {
        localStorage.setItem("mn-estado", JSON.stringify(estadoMN));
      } catch (e) {
      }
      metodo(m);
    } }, "Restablecer ejemplo");
    form.append(el("div", { class: "actions" }, run, reset));
    form.addEventListener("submit", (ev) => {
      ev.preventDefault();
      err.hidden = true;
      guardar();
      try {
        const v = read();
        const res = m.run(v);
        renderResult(res, out);
        out.scrollIntoView({ behavior: "smooth", block: "start" });
      } catch (e) {
        out.innerHTML = "";
        destroyCharts();
        err.textContent = e.message || String(e);
        err.hidden = false;
        err.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }
    });
    const g = GRUPOS.find((x) => x.id === m.grupo);
    const cfgPv = PREVIEW[m.id];
    let pvHost = null;
    if (cfgPv) {
      pvHost = el("section", { class: "preview" });
      let tpv = null;
      const prog = () => {
        clearTimeout(tpv);
        tpv = setTimeout(() => {
          if (pvHost.isConnected) actualizarPreview(cfgPv, fields, pvHost);
        }, 350);
      };
      ["input", "change"].forEach((t) => form.addEventListener(t, prog));
      setTimeout(() => {
        if (pvHost.isConnected) actualizarPreview(cfgPv, fields, pvHost);
      }, 700);
    }
    main.append(el("div", { class: "crumb" }, el("a", { href: "#/" }, "Inicio"), " \u203A ", g.nombre), el("div", { class: "titulo" }, el("h1", {}, m.nombre), m.ayuda ? el("button", { type: "button", class: "ghost ayudabtn", onclick: () => abrirAyuda(m) }, "❔ Ayuda") : null), form, err, ...pvHost ? [pvHost] : [], out);
  }
  function route() {
    document.querySelector("#ayuda")?.remove();
    const id = (location.hash || "#/").slice(2);
    const m = METODOS.find((x) => x.id === id);
    nav.querySelectorAll("a").forEach((a) => a.classList.toggle("on", a.dataset.id === id));
    document.body.classList.remove("menu-open");
    if (m) {
      document.title = m.nombre + " \xB7 M\xE9todos Num\xE9ricos";
      metodo(m);
    } else {
      document.title = "M\xE9todos Num\xE9ricos";
      home();
    }
    window.scrollTo(0, 0);
  }
  var dec = $("#dec");
  try {
    const s = localStorage.getItem("mn-dec");
    if (s) {
      dec.value = s;
      state.dec = +s;
    }
  } catch (e) {
  }
  dec.addEventListener("change", () => {
    state.dec = +dec.value;
    try {
      localStorage.setItem("mn-dec", dec.value);
    } catch (e) {
    }
    const f = document.querySelector("form.form");
    if (f && document.querySelector(".out .summary")) f.requestSubmit();
  });
  var temaBtn = $("#tema");
  function pintarTema() {
    const t = document.documentElement.getAttribute("data-theme") === "light" ? "light" : "dark";
    temaBtn.textContent = t === "light" ? "\u{1F319}" : "\u2600\uFE0F";
    temaBtn.title = t === "light" ? "Cambiar a modo oscuro" : "Cambiar a modo claro";
    const mt = document.querySelector('meta[name="theme-color"]');
    if (mt) mt.setAttribute("content", t === "light" ? "#10244a" : "#0b1222");
  }
  temaBtn.addEventListener("click", () => {
    const t = document.documentElement.getAttribute("data-theme") === "light" ? "dark" : "light";
    document.documentElement.setAttribute("data-theme", t);
    try {
      localStorage.setItem("mn-tema", t);
    } catch (e) {
    }
    pintarTema();
  });
  pintarTema();
  $("#burger").addEventListener("click", () => document.body.classList.toggle("menu-open"));
  $("#scrim").addEventListener("click", () => document.body.classList.remove("menu-open"));
  (function acceso() {
    const HASH = "662a32c800a95e3f59e9a01de6fc8d4eab168d3725f8216948f6c1fb01fa4721";
    try {
      if (sessionStorage.getItem("mn-acceso") === HASH) return;
    } catch (e) {
    }
    const g = el("div", { id: "gate", style: "position:fixed;inset:0;z-index:100000;background:#eef2fb;display:flex;align-items:center;justify-content:center;padding:20px;font-family:inherit" });
    g.innerHTML = '<form id="gate-form" autocomplete="off" style="width:100%;max-width:340px;background:#fff;color:#111827;border-top:4px solid #2563eb;border-radius:14px;padding:26px 22px;text-align:center;display:flex;flex-direction:column;gap:12px;box-shadow:0 8px 30px rgba(0,0,0,.18)"><svg width="52" height="52" viewBox="0 0 24 24" fill="none" stroke="#2563eb" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" style="margin:0 auto"><rect x="4" y="10" width="16" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/><circle cx="12" cy="15.5" r="1.2"/></svg><h2 style="margin:0;font-size:20px">M\xE9todos Num\xE9ricos</h2><p style="margin:0;font-size:13px;color:#64748b">Escribe la contrase\xF1a para continuar</p><div style="position:relative"><input id="gate-pass" type="password" placeholder="Contrase\xF1a" autocomplete="off" autocapitalize="none" required style="width:100%;box-sizing:border-box;text-align:left;font-size:17px;padding:12px 44px 12px 14px;border-radius:10px;border:1px solid #cbd5e1;background:#fff;color:#111827"><button type="button" id="gate-eye" aria-label="Mostrar contrase\xF1a" style="position:absolute;right:6px;top:50%;transform:translateY(-50%);background:none;border:0;padding:8px;line-height:0;color:#475569;cursor:pointer"><svg id="eye-on" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z"/><circle cx="12" cy="12" r="3"/></svg><svg id="eye-off" style="display:none" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M17.9 17.9A10.9 10.9 0 0 1 12 19C5 19 1 12 1 12a18.5 18.5 0 0 1 5.1-5.9M9.9 4.2A10.7 10.7 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.2 3.2M1 1l22 22"/></svg></button></div><button type="submit" style="background:#2563eb;color:#fff;border:0;border-radius:8px;padding:12px;font-size:16px;font-weight:600">Entrar</button><div id="gate-msg" role="alert" style="min-height:18px;color:#dc2626;font-size:13px"></div></form>';
    document.body.appendChild(g);
    const inp = g.querySelector("#gate-pass"), msg = g.querySelector("#gate-msg");
    g.querySelector("#gate-form").addEventListener("submit", async (ev) => {
      ev.preventDefault();
      msg.textContent = "";
      try {
        const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("mn:" + inp.value.trim()));
        const hex = [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
        if (hex === HASH) {
          try {
            sessionStorage.setItem("mn-acceso", HASH);
          } catch (e) {
          }
          g.remove();
        } else {
          msg.textContent = "Contrase\xF1a incorrecta";
          inp.select();
        }
      } catch (e) {
        msg.textContent = "No se pudo verificar. Abre la app con https.";
      }
    });
    g.querySelector("#gate-eye").addEventListener("click", () => {
      const ver = inp.type === "password";
      inp.type = ver ? "text" : "password";
      g.querySelector("#eye-on").style.display = ver ? "none" : "";
      g.querySelector("#eye-off").style.display = ver ? "" : "none";
      inp.focus();
    });
    setTimeout(() => inp.focus(), 100);
  })();
  $("#ver").textContent = "Versi\xF3n " + VERSION;
  buildNav();
  window.addEventListener("hashchange", route);
  route();
  var deferred = window.__bip || null;
  var standalone = () => window.matchMedia("(display-mode: standalone)").matches || navigator.standalone;
  var isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;
  var bar = $("#install");
  async function diagnostico() {
    const L = [];
    const ok = (c, t) => L.push((c ? "\u2714 " : "\u2718 ") + t);
    ok(location.protocol === "https:", "P\xE1gina segura (https)");
    ok(!!deferred, "Chrome permiti\xF3 instalar (aviso recibido)");
    ok(!!standalone(), "Abierta como app instalada");
    try {
      const link = document.querySelector("link[rel=manifest]");
      const r = await fetch(link.href, { cache: "no-store" });
      ok(r.ok, "Manifiesto encontrado (" + r.status + ")");
      if (r.ok) {
        const m = await r.json();
        ok(!!m.name && !!m.start_url && m.display === "standalone", "Manifiesto completo");
        for (const ic of m.icons || []) {
          const ri = await fetch(new URL(ic.src, link.href), { cache: "no-store" });
          ok(ri.ok, "Icono " + ic.sizes + " (" + ri.status + ")");
        }
      }
    } catch (e) {
      ok(false, "Manifiesto: " + e.message);
    }
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      ok(!!(reg && reg.active), "Modo sin internet activo" + (reg && reg.active ? " (" + reg.active.scriptURL.split("/").pop() + ")" : ""));
    } catch (e) {
      ok(false, "Modo sin internet: " + e.message);
    }
    return L.join("\n");
  }
  async function showSteps() {
    const dlg = $("#steps");
    dlg.showModal();
    $("#diag").textContent = "Revisando\u2026";
    $("#diag").textContent = await diagnostico();
  }
  function setupInstall() {
    let hidden = false;
    try {
      hidden = localStorage.getItem("mn-install-hidden") === VERSION;
    } catch (e) {
    }
    if (standalone() || hidden) return;
    bar.hidden = false;
    $("#install-yes").textContent = "Instalar";
  }
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferred = e;
    setupInstall();
  });
  window.addEventListener("bip-ready", () => {
    deferred = window.__bip;
    setupInstall();
  });
  window.addEventListener("appinstalled", () => {
    bar.hidden = true;
  });
  $("#install-yes").addEventListener("click", async () => {
    if (deferred) {
      deferred.prompt();
      await deferred.userChoice;
      deferred = null;
      bar.hidden = true;
    } else showSteps();
  });
  $("#install-no").addEventListener("click", () => {
    bar.hidden = true;
    try {
      localStorage.setItem("mn-install-hidden", VERSION);
    } catch (e) {
    }
  });
  $("#steps-close").addEventListener("click", () => $("#steps").close());
  if (isIOS) $("#steps").classList.add("ios");
  setupInstall();
  if ("serviceWorker" in navigator && location.protocol !== "file:") {
    const habiaSW = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (habiaSW) location.reload();
    });
    navigator.serviceWorker.register("sw-metodos.js").then((reg) => {
      reg.update().catch(() => {
      });
      reg.addEventListener("updatefound", () => {
        const w = reg.installing;
        w && w.addEventListener("statechange", () => {
          if (w.state === "installed" && navigator.serviceWorker.controller) $("#update").hidden = false;
        });
      });
    }).catch(() => {
    });
  }
  $("#update").addEventListener("click", () => location.reload());
})();
