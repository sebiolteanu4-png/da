import { useState, useMemo, useEffect } from "react";

// ─── TOKENS ──────────────────────────────────────────────────────
const C = {
  bg: "#0d0d0d", surface: "#141414", card: "#181818",
  border: "#2a2020", faint: "#1e1818", text: "#f0ece8", muted: "#7a6a6a",
  red: "#c0392b", redLight: "#e05545", redBg: "rgba(192,57,43,0.12)", redBorder: "rgba(192,57,43,0.3)",
  green: "#27ae60", greenBg: "rgba(39,174,96,0.1)", greenBorder: "rgba(39,174,96,0.25)",
  amber: "#d4a017", amberBg: "rgba(212,160,23,0.1)",
};

const ron = (n) => `${(+n || 0).toLocaleString("ro-RO", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} RON`;
const CATS = ["Sneakers", "Îmbrăcăminte", "Electronice", "Accesorii", "Altele"];
const STATUSES = ["În stoc", "Vândut", "Rezervat"];
const PERIODS = [
  { label: "Toate", value: "all" }, { label: "Azi", value: "today" },
  { label: "7 zile", value: "7d" }, { label: "30 zile", value: "30d" },
  { label: "An", value: "year" },
];

const ppu = (p) => p.sellPrice - p.buyPrice - (p.extraCosts || 0);
const tprofit = (p) => ppu(p) * p.sold;
const marg = (p) => p.buyPrice > 0 ? ((ppu(p) / p.buyPrice) * 100).toFixed(1) : "0.0";
const stock = (p) => p.quantity - p.sold;

function byPeriod(list, period) {
  if (period === "all") return list;
  const now = new Date();
  return list.filter(p => {
    const d = new Date(p.date);
    if (period === "today") return d.toDateString() === now.toDateString();
    if (period === "7d") return (now - d) <= 7 * 86400000;
    if (period === "30d") return (now - d) <= 30 * 86400000;
    if (period === "year") return d.getFullYear() === now.getFullYear();
    return true;
  });
}

// ─── STORAGE ─────────────────────────────────────────────────────
const getUsers = () => { try { return JSON.parse(localStorage.getItem("rt_users") || "{}"); } catch { return {}; } };
const saveUsers = (u) => { try { localStorage.setItem("rt_users", JSON.stringify(u)); } catch {} };
const loadProducts = (email) => getUsers()[email]?.products || [];
const persistProducts = (email, products) => {
  const u = getUsers();
  if (u[email]) { u[email].products = products; saveUsers(u); }
};

// ─── ATOMS ───────────────────────────────────────────────────────
const Badge = ({ children, color = "default" }) => {
  const s = { green: { bg: C.greenBg, col: C.green, bd: C.greenBorder }, red: { bg: C.redBg, col: C.redLight, bd: C.redBorder }, amber: { bg: C.amberBg, col: C.amber, bd: "rgba(212,160,23,.25)" }, default: { bg: C.faint, col: C.muted, bd: C.border } }[color] || { bg: C.faint, col: C.muted, bd: C.border };
  return <span style={{ background: s.bg, color: s.col, border: `1px solid ${s.bd}`, fontSize: 11, fontWeight: 600, padding: "2px 9px", borderRadius: 20 }}>{children}</span>;
};

const Pill = ({ label, active, onClick }) => (
  <button onClick={onClick} style={{ padding: "6px 13px", borderRadius: 20, border: `1px solid ${active ? C.red : C.border}`, background: active ? C.redBg : "transparent", color: active ? C.redLight : C.muted, fontSize: 12, fontWeight: active ? 600 : 400, cursor: "pointer", fontFamily: "inherit", WebkitTapHighlightColor: "transparent" }}>
    {label}
  </button>
);

const StatCard = ({ label, value, sub, positive }) => (
  <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 12, padding: "16px 18px" }}>
    <div style={{ fontSize: 10, color: C.muted, marginBottom: 8, textTransform: "uppercase", letterSpacing: "0.5px" }}>{label}</div>
    <div style={{ fontSize: 20, fontWeight: 700, color: positive === true ? C.green : positive === false ? C.redLight : C.text, letterSpacing: "-0.5px", marginBottom: 3 }}>{value}</div>
    {sub && <div style={{ fontSize: 11, color: C.muted }}>{sub}</div>}
  </div>
);

const Inp = ({ label, value, onChange, type = "text", placeholder, required, hint }) => (
  <div>
    {label && <label style={{ display: "block", fontSize: 11, color: C.muted, fontWeight: 500, marginBottom: 5, textTransform: "uppercase", letterSpacing: "0.4px" }}>{label}{required && <span style={{ color: C.redLight }}> *</span>}</label>}
    <input type={type} value={value} placeholder={placeholder} onChange={e => onChange(e.target.value)}
      style={{ width: "100%", border: `1px solid ${C.border}`, borderRadius: 8, padding: "10px 12px", fontSize: 16, fontFamily: "inherit", color: C.text, background: C.surface, outline: "none", boxSizing: "border-box", WebkitAppearance: "none" }} />
    {hint && <div style={{ fontSize: 11, color: C.muted, marginTop: 4 }}>{hint}</div>}
  </div>
);

const Sel = ({ label, value, onChange, options }) => (
  <div>
    {label && <label style={{ display: "block", fontSize: 11, color: C.muted, fontWeight: 500, marginBottom: 5, textTransform: "uppercase", letterSpacing: "0.4px" }}>{label}</label>}
    <select value={value} onChange={e => onChange(e.target.value)} style={{ width: "100%", border: `1px solid ${C.border}`, borderRadius: 8, padding: "10px 12px", fontSize: 16, fontFamily: "inherit", color: C.text, background: C.surface, outline: "none", WebkitAppearance: "none" }}>
      {options.map(o => <option key={o.value ?? o} value={o.value ?? o}>{o.label ?? o}</option>)}
    </select>
  </div>
);

// ─── AUTH ─────────────────────────────────────────────────────────
function AuthPage({ onLogin }) {
  const [tab, setTab] = useState("login");
  const [email, setEmail] = useState(""), [pw, setPw] = useState(""), [name, setName] = useState(""), [err, setErr] = useState("");

  const handle = () => {
    setErr("");
    if (!email || !pw || (tab === "register" && !name)) { setErr("Completează toate câmpurile."); return; }
    if (!email.includes("@")) { setErr("Email invalid."); return; }
    const users = getUsers();
    if (tab === "login") {
      if (!users[email]) { setErr("Contul nu există."); return; }
      if (users[email].password !== pw) { setErr("Parolă incorectă."); return; }
      onLogin({ email, name: users[email].name });
    } else {
      if (pw.length < 6) { setErr("Parola trebuie să aibă minim 6 caractere."); return; }
      if (users[email]) { setErr("Contul există deja."); return; }
      users[email] = { name, password: pw, products: [] };
      saveUsers(users);
      onLogin({ email, name });
    }
  };

  return (
    <div style={{ minHeight: "100vh", background: C.bg, display: "flex", alignItems: "center", justifyContent: "center", padding: 20, fontFamily: "Georgia, serif" }}>
      <div style={{ position: "fixed", top: -150, left: -150, width: 400, height: 400, borderRadius: "50%", background: "radial-gradient(circle, rgba(192,57,43,0.1) 0%, transparent 70%)", pointerEvents: "none" }} />
      <div style={{ width: "100%", maxWidth: 380 }}>
        <div style={{ textAlign: "center", marginBottom: 36 }}>
          <div style={{ display: "inline-flex", alignItems: "center", gap: 10, marginBottom: 10 }}>
            <div style={{ width: 34, height: 34, background: C.red, borderRadius: 9, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 17 }}>◈</div>
            <span style={{ fontSize: 21, fontWeight: 700, color: C.text }}>Resell<span style={{ color: C.redLight }}>Track</span></span>
          </div>
          <p style={{ color: C.muted, fontSize: 13, margin: 0 }}>Gestionează-ți afacerea de reselling</p>
        </div>
        <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 16, padding: 24 }}>
          <div style={{ display: "flex", background: C.surface, borderRadius: 9, padding: 3, marginBottom: 22 }}>
            {[["login", "Autentificare"], ["register", "Cont nou"]].map(([t, l]) => (
              <button key={t} onClick={() => { setTab(t); setErr(""); }} style={{ flex: 1, padding: "8px", borderRadius: 7, border: "none", background: tab === t ? C.card : "transparent", color: tab === t ? C.text : C.muted, fontSize: 13, fontWeight: tab === t ? 600 : 400, cursor: "pointer", fontFamily: "inherit" }}>{l}</button>
            ))}
          </div>
          <div style={{ display: "grid", gap: 13 }}>
            {tab === "register" && <Inp label="Nume" value={name} onChange={setName} placeholder="Andrei Pop" required />}
            <Inp label="Email" value={email} onChange={setEmail} type="email" placeholder="andrei@mail.com" required />
            <Inp label="Parolă" value={pw} onChange={setPw} type="password" placeholder="minim 6 caractere" required />
            {err && <div style={{ background: C.redBg, border: `1px solid ${C.redBorder}`, borderRadius: 8, padding: "10px 13px", fontSize: 13, color: C.redLight }}>{err}</div>}
            <button onClick={handle} style={{ padding: "12px", background: C.red, color: "#fff", border: "none", borderRadius: 9, cursor: "pointer", fontSize: 15, fontWeight: 600, fontFamily: "inherit", marginTop: 2 }}>
              {tab === "login" ? "Intră în cont" : "Creează cont"}
            </button>
          </div>
          <div style={{ textAlign: "center", marginTop: 16, fontSize: 12, color: C.muted }}>
            {tab === "login" ? "Nu ai cont? " : "Ai cont? "}
            <button onClick={() => { setTab(tab === "login" ? "register" : "login"); setErr(""); }} style={{ background: "none", border: "none", color: C.redLight, cursor: "pointer", fontSize: 12, fontFamily: "inherit", fontWeight: 600 }}>
              {tab === "login" ? "Înregistrează-te" : "Autentifică-te"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── MODAL ───────────────────────────────────────────────────────
const EMPTY = { name: "", category: "Sneakers", buyPrice: "", sellPrice: "", extraCosts: "", quantity: "1", sold: "0", status: "În stoc", date: new Date().toISOString().split("T")[0], notes: "" };

function Modal({ product, onSave, onClose }) {
  const [f, setF] = useState(product ? { ...product, buyPrice: String(product.buyPrice), sellPrice: String(product.sellPrice), extraCosts: String(product.extraCosts || 0), quantity: String(product.quantity), sold: String(product.sold) } : EMPTY);
  const set = k => v => setF(p => ({ ...p, [k]: v }));
  const preview = f.buyPrice && f.sellPrice ? +f.sellPrice - +f.buyPrice - (+f.extraCosts || 0) : null;

  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 1000, background: "rgba(0,0,0,0.8)", display: "flex", alignItems: "flex-end" }} onClick={e => e.target === e.currentTarget && onClose()}>
      <div style={{ background: C.card, borderTop: `2px solid ${C.red}`, borderRadius: "18px 18px 0 0", width: "100%", maxHeight: "92vh", overflowY: "auto", padding: "24px 20px 40px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
          <h2 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: C.text }}>{product ? "Editează produs" : "Produs nou"}</h2>
          <button onClick={onClose} style={{ background: C.faint, border: "none", borderRadius: 7, width: 28, height: 28, cursor: "pointer", fontSize: 17, color: C.muted, display: "flex", alignItems: "center", justifyContent: "center" }}>×</button>
        </div>
        <div style={{ display: "grid", gap: 13 }}>
          <Inp label="Nume produs" value={f.name} onChange={set("name")} placeholder="Nike Air Jordan 1" required />
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            <Inp label="Preț cumpărare" value={f.buyPrice} onChange={set("buyPrice")} type="number" placeholder="850" required />
            <Inp label="Preț vânzare" value={f.sellPrice} onChange={set("sellPrice")} type="number" placeholder="1400" required />
          </div>
          <Inp label="Costuri extra (transport, taxe)" value={f.extraCosts} onChange={set("extraCosts")} type="number" placeholder="0" />
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            <Inp label="Cantitate" value={f.quantity} onChange={set("quantity")} type="number" placeholder="1" />
            <Inp label="Vândute" value={f.sold} onChange={set("sold")} type="number" placeholder="0" />
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            <Sel label="Categorie" value={f.category} onChange={set("category")} options={CATS} />
            <Sel label="Status" value={f.status} onChange={set("status")} options={STATUSES} />
          </div>
          <Inp label="Data" value={f.date} onChange={set("date")} type="date" />
          <Inp label="Note" value={f.notes} onChange={set("notes")} placeholder="Mărime, culoare…" />
          {preview !== null && (
            <div style={{ background: preview >= 0 ? C.greenBg : C.redBg, border: `1px solid ${preview >= 0 ? C.greenBorder : C.redBorder}`, borderRadius: 10, padding: "13px 15px", display: "flex", gap: 24 }}>
              <div><div style={{ fontSize: 10, color: C.muted, marginBottom: 2, textTransform: "uppercase" }}>Profit / buc</div><div style={{ fontSize: 19, fontWeight: 700, color: preview >= 0 ? C.green : C.redLight }}>{ron(preview)}</div></div>
              <div><div style={{ fontSize: 10, color: C.muted, marginBottom: 2, textTransform: "uppercase" }}>Marjă</div><div style={{ fontSize: 19, fontWeight: 700, color: preview >= 0 ? C.green : C.redLight }}>{f.buyPrice > 0 ? ((preview / +f.buyPrice) * 100).toFixed(1) : 0}%</div></div>
            </div>
          )}
          <button onClick={() => { if (!f.name || !f.buyPrice || !f.sellPrice) return; onSave({ ...f, buyPrice: +f.buyPrice, sellPrice: +f.sellPrice, extraCosts: +(f.extraCosts || 0), quantity: +f.quantity, sold: Math.min(+f.sold, +f.quantity) }); }} style={{ padding: "13px", background: C.red, color: "#fff", border: "none", borderRadius: 9, cursor: "pointer", fontSize: 15, fontWeight: 600, fontFamily: "inherit" }}>
            {product ? "Salvează" : "Adaugă produs"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── DASHBOARD ───────────────────────────────────────────────────
function Dashboard({ products, period, setPeriod, onAdd }) {
  const f = byPeriod(products, period);
  const s = useMemo(() => f.reduce((a, p) => ({ invested: a.invested + (p.buyPrice + (p.extraCosts || 0)) * p.quantity, profit: a.profit + tprofit(p), revenue: a.revenue + p.sellPrice * p.sold, stockVal: a.stockVal + p.buyPrice * stock(p), sold: a.sold + p.sold }), { invested: 0, profit: 0, revenue: 0, stockVal: 0, sold: 0 }), [f]);
  const top = [...f].sort((a, b) => tprofit(b) - tprofit(a)).slice(0, 5);
  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18 }}>
        <div><h1 style={{ fontSize: 21, fontWeight: 700, margin: "0 0 2px", color: C.text, letterSpacing: "-0.5px" }}>Sumar</h1><div style={{ fontSize: 12, color: C.muted }}>{f.length} produse</div></div>
        <button onClick={onAdd} style={{ padding: "9px 16px", background: C.red, color: "#fff", border: "none", borderRadius: 9, cursor: "pointer", fontSize: 13, fontWeight: 600, fontFamily: "inherit" }}>+ Adaugă</button>
      </div>
      <div style={{ display: "flex", gap: 7, marginBottom: 18, flexWrap: "wrap" }}>
        {PERIODS.map(o => <Pill key={o.value} label={o.label} active={period === o.value} onClick={() => setPeriod(o.value)} />)}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 22 }}>
        <StatCard label="Profit net" value={ron(s.profit)} sub={`${s.sold} vânzări`} positive={s.profit >= 0} />
        <StatCard label="Investit" value={ron(s.invested)} sub="incl. extra" />
        <StatCard label="Venituri" value={ron(s.revenue)} />
        <StatCard label="Stoc" value={ron(s.stockVal)} sub="la cost" />
      </div>
      {top.length > 0 && (
        <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 12, overflow: "hidden" }}>
          <div style={{ padding: "13px 16px", borderBottom: `1px solid ${C.border}` }}><span style={{ fontSize: 11, fontWeight: 600, color: C.muted, textTransform: "uppercase", letterSpacing: "0.5px" }}>Top produse</span></div>
          {top.map((p, i) => (
            <div key={p.id} style={{ display: "flex", alignItems: "center", gap: 11, padding: "12px 16px", borderBottom: i < top.length - 1 ? `1px solid ${C.border}` : "none" }}>
              <div style={{ width: 22, height: 22, borderRadius: 6, background: i === 0 ? C.red : C.faint, color: i === 0 ? "#fff" : C.muted, fontSize: 11, fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>{i + 1}</div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 600, fontSize: 13, color: C.text, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{p.name}</div>
                <div style={{ fontSize: 11, color: C.muted }}>{p.sold}/{p.quantity} vândut</div>
              </div>
              <div style={{ textAlign: "right", flexShrink: 0 }}>
                <div style={{ fontSize: 14, fontWeight: 700, color: tprofit(p) >= 0 ? C.green : C.redLight }}>{ron(tprofit(p))}</div>
                <div style={{ fontSize: 11, color: C.muted }}>{marg(p)}%</div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── STOCK ───────────────────────────────────────────────────────
function Stock({ products, onAdd, onEdit, onDelete, onSell }) {
  const [status, setStatus] = useState("Toate"), [cat, setCat] = useState("Toate"), [period, setPeriod] = useState("all"), [search, setSearch] = useState("");
  const filtered = useMemo(() => {
    let r = byPeriod(products, period);
    if (status !== "Toate") r = r.filter(p => p.status === status);
    if (cat !== "Toate") r = r.filter(p => p.category === cat);
    if (search.trim()) r = r.filter(p => p.name.toLowerCase().includes(search.toLowerCase()));
    return r;
  }, [products, status, cat, period, search]);
  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
        <div><h1 style={{ fontSize: 21, fontWeight: 700, margin: "0 0 2px", color: C.text, letterSpacing: "-0.5px" }}>Stoc</h1><div style={{ fontSize: 12, color: C.muted }}>{filtered.length} produse</div></div>
        <button onClick={onAdd} style={{ padding: "9px 16px", background: C.red, color: "#fff", border: "none", borderRadius: 9, cursor: "pointer", fontSize: 13, fontWeight: 600, fontFamily: "inherit" }}>+ Adaugă</button>
      </div>
      <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Caută produs…" style={{ width: "100%", border: `1px solid ${C.border}`, borderRadius: 9, padding: "10px 13px", fontSize: 16, fontFamily: "inherit", color: C.text, background: C.surface, outline: "none", boxSizing: "border-box", marginBottom: 13, WebkitAppearance: "none" }} />
      <div style={{ display: "flex", gap: 7, flexWrap: "wrap", marginBottom: 7 }}>{["Toate", ...STATUSES].map(s => <Pill key={s} label={s} active={status === s} onClick={() => setStatus(s)} />)}</div>
      <div style={{ display: "flex", gap: 7, flexWrap: "wrap", marginBottom: 7 }}>{PERIODS.map(o => <Pill key={o.value} label={o.label} active={period === o.value} onClick={() => setPeriod(o.value)} />)}</div>
      <div style={{ display: "flex", gap: 7, flexWrap: "wrap", marginBottom: 16 }}>{["Toate", ...CATS].map(c => <Pill key={c} label={c} active={cat === c} onClick={() => setCat(c)} />)}</div>
      <div style={{ display: "grid", gap: 10 }}>
        {filtered.length === 0 && <div style={{ textAlign: "center", padding: 44, color: C.muted, fontSize: 14, background: C.card, borderRadius: 12, border: `1px solid ${C.border}` }}>Niciun produs. Apasă "+ Adaugă".</div>}
        {filtered.map(p => {
          const s = stock(p), pp = ppu(p), tp = tprofit(p);
          const sc = p.status === "Vândut" ? "green" : p.status === "Rezervat" ? "amber" : "default";
          return (
            <div key={p.id} style={{ background: C.card, border: `1px solid ${C.border}`, borderLeft: `3px solid ${p.status === "Vândut" ? C.green : p.status === "Rezervat" ? C.amber : C.border}`, borderRadius: 12, padding: "15px 16px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 11 }}>
                <div style={{ flex: 1, minWidth: 0, marginRight: 10 }}>
                  <div style={{ fontWeight: 600, fontSize: 14, color: C.text, marginBottom: 5, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{p.name}</div>
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}><Badge>{p.category}</Badge><Badge color={sc}>{p.status}</Badge>{p.notes && <Badge>{p.notes}</Badge>}</div>
                </div>
                <div style={{ textAlign: "right", flexShrink: 0 }}><div style={{ fontSize: 15, fontWeight: 700, color: tp >= 0 ? C.green : C.redLight }}>{ron(tp)}</div><div style={{ fontSize: 11, color: C.muted }}>profit total</div></div>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 8, padding: "10px 0", borderTop: `1px solid ${C.border}`, borderBottom: `1px solid ${C.border}`, marginBottom: 11 }}>
                {[["Cumpărat", ron(p.buyPrice)], ["Vânzare", ron(p.sellPrice)], ["Extra", ron(p.extraCosts || 0)], ["Profit/buc", ron(pp), true, pp >= 0]].map(([l, v, colored, pos]) => (
                  <div key={l}><div style={{ fontSize: 9, color: C.muted, marginBottom: 2, textTransform: "uppercase", letterSpacing: "0.3px" }}>{l}</div><div style={{ fontSize: 12, fontWeight: 600, color: colored ? (pos ? C.green : C.redLight) : C.text }}>{v}</div></div>
                ))}
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
                <div style={{ fontSize: 11, color: C.muted }}>Stoc: <strong style={{ color: s === 0 ? C.muted : C.text }}>{s}</strong> · Vândut: <strong style={{ color: C.text }}>{p.sold}/{p.quantity}</strong>{p.date && ` · ${new Date(p.date).toLocaleDateString("ro-RO")}`}</div>
                <div style={{ display: "flex", gap: 7 }}>
                  <button onClick={() => onSell(p.id)} disabled={s === 0} style={{ padding: "7px 12px", borderRadius: 7, border: `1px solid ${s > 0 ? C.greenBorder : C.border}`, background: s > 0 ? C.greenBg : C.faint, color: s > 0 ? C.green : C.muted, fontSize: 12, fontWeight: 600, cursor: s > 0 ? "pointer" : "not-allowed", fontFamily: "inherit" }}>Vinde</button>
                  <button onClick={() => onEdit(p)} style={{ padding: "7px 12px", borderRadius: 7, border: `1px solid ${C.border}`, background: "transparent", color: C.muted, fontSize: 12, fontWeight: 600, cursor: "pointer", fontFamily: "inherit" }}>Edit</button>
                  <button onClick={() => onDelete(p.id)} style={{ padding: "7px 12px", borderRadius: 7, border: `1px solid ${C.redBorder}`, background: "transparent", color: C.redLight, fontSize: 12, fontWeight: 600, cursor: "pointer", fontFamily: "inherit" }}>Șterge</button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ─── REPORTS ─────────────────────────────────────────────────────
function Reports({ products }) {
  const [period, setPeriod] = useState("30d");
  const f = byPeriod(products, period);
  const bycat = useMemo(() => {
    const m = {};
    f.forEach(p => { if (!m[p.category]) m[p.category] = { profit: 0, sold: 0, invested: 0 }; m[p.category].profit += tprofit(p); m[p.category].sold += p.sold; m[p.category].invested += (p.buyPrice + (p.extraCosts || 0)) * p.quantity; });
    return Object.entries(m).sort((a, b) => b[1].profit - a[1].profit);
  }, [f]);
  const totP = f.reduce((a, p) => a + tprofit(p), 0);
  const totI = f.reduce((a, p) => a + (p.buyPrice + (p.extraCosts || 0)) * p.quantity, 0);
  const totS = f.reduce((a, p) => a + p.sold, 0);
  const avgM = f.length > 0 ? (f.reduce((a, p) => a + +marg(p), 0) / f.length).toFixed(1) : "0.0";
  const maxP = bycat.length > 0 ? Math.max(...bycat.map(([, d]) => Math.abs(d.profit))) : 1;
  return (
    <div>
      <div style={{ marginBottom: 18 }}><h1 style={{ fontSize: 21, fontWeight: 700, margin: "0 0 2px", color: C.text, letterSpacing: "-0.5px" }}>Rapoarte</h1><div style={{ fontSize: 12, color: C.muted }}>Analiză performanță</div></div>
      <div style={{ display: "flex", gap: 7, marginBottom: 18, flexWrap: "wrap" }}>{PERIODS.map(o => <Pill key={o.value} label={o.label} active={period === o.value} onClick={() => setPeriod(o.value)} />)}</div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 20 }}>
        <StatCard label="Profit net" value={ron(totP)} positive={totP >= 0} />
        <StatCard label="Investit" value={ron(totI)} />
        <StatCard label="Buc. vândute" value={`${totS} buc`} />
        <StatCard label="Marjă medie" value={`${avgM}%`} positive={+avgM >= 0} />
      </div>
      {bycat.length > 0 && (
        <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 12, overflow: "hidden", marginBottom: 14 }}>
          <div style={{ padding: "13px 16px", borderBottom: `1px solid ${C.border}` }}><span style={{ fontSize: 11, fontWeight: 600, color: C.muted, textTransform: "uppercase", letterSpacing: "0.5px" }}>Pe categorie</span></div>
          {bycat.map(([c, d], i) => (
            <div key={c} style={{ padding: "13px 16px", borderBottom: i < bycat.length - 1 ? `1px solid ${C.border}` : "none" }}>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}><span style={{ fontSize: 13, fontWeight: 500, color: C.text }}>{c}</span><span style={{ fontSize: 13, fontWeight: 700, color: d.profit >= 0 ? C.green : C.redLight }}>{ron(d.profit)}</span></div>
              <div style={{ fontSize: 11, color: C.muted, marginBottom: 7 }}>{d.sold} vânzări · {ron(d.invested)} investit</div>
              <div style={{ height: 3, background: C.faint, borderRadius: 3 }}><div style={{ width: `${maxP > 0 ? (Math.abs(d.profit) / maxP) * 100 : 0}%`, height: "100%", background: d.profit >= 0 ? C.green : C.red, borderRadius: 3 }} /></div>
            </div>
          ))}
        </div>
      )}
      <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 12, overflow: "hidden" }}>
        <div style={{ padding: "13px 16px", borderBottom: `1px solid ${C.border}` }}><span style={{ fontSize: 11, fontWeight: 600, color: C.muted, textTransform: "uppercase", letterSpacing: "0.5px" }}>Tranzacții</span></div>
        {f.length === 0 && <div style={{ padding: 28, textAlign: "center", color: C.muted, fontSize: 13 }}>Nicio tranzacție.</div>}
        {[...f].sort((a, b) => new Date(b.date) - new Date(a.date)).map((p, i) => (
          <div key={p.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "12px 16px", borderBottom: i < f.length - 1 ? `1px solid ${C.border}` : "none" }}>
            <div style={{ flex: 1, minWidth: 0, marginRight: 10 }}><div style={{ fontSize: 13, fontWeight: 500, color: C.text, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{p.name}</div><div style={{ fontSize: 11, color: C.muted }}>{new Date(p.date).toLocaleDateString("ro-RO")} · {p.sold}/{p.quantity} vândut · extra {ron(p.extraCosts || 0)}</div></div>
            <div style={{ textAlign: "right", flexShrink: 0 }}><div style={{ fontSize: 13, fontWeight: 700, color: tprofit(p) >= 0 ? C.green : C.redLight }}>{ron(tprofit(p))}</div><div style={{ fontSize: 11, color: C.muted }}>{marg(p)}%</div></div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── APP ─────────────────────────────────────────────────────────
const NAV = [{ id: "dashboard", label: "Sumar", icon: "◈" }, { id: "stock", label: "Stoc", icon: "⊞" }, { id: "reports", label: "Rapoarte", icon: "◷" }];

export default function App() {
  const [user, setUser] = useState(null);
  const [page, setPage] = useState("dashboard");
  const [products, setProducts] = useState([]);
  const [modal, setModal] = useState(null);
  const [period, setPeriod] = useState("all");
  const [nextId, setNextId] = useState(Date.now());
  const [toast, setToast] = useState(null);
  const [profile, setProfile] = useState(false);

  useEffect(() => { if (user) setProducts(loadProducts(user.email)); }, [user]);
  useEffect(() => { if (user) persistProducts(user.email, products); }, [products, user]);

  const toast$ = (msg) => { setToast(msg); setTimeout(() => setToast(null), 2000); };

  const handleSave = (data) => {
    if (data.id) { setProducts(ps => ps.map(p => p.id === data.id ? data : p)); toast$("Actualizat ✓"); }
    else { setProducts(ps => [...ps, { ...data, id: nextId }]); setNextId(Date.now()); toast$("Adăugat ✓"); }
    setModal(null);
  };
  const handleDelete = (id) => { setProducts(ps => ps.filter(p => p.id !== id)); toast$("Șters"); };
  const handleSell = (id) => { setProducts(ps => ps.map(p => { if (p.id !== id) return p; const sold = Math.min(p.sold + 1, p.quantity); return { ...p, sold, status: sold >= p.quantity ? "Vândut" : p.status }; })); toast$("Vânzare înregistrată ✓"); };

  if (!user) return <AuthPage onLogin={setUser} />;

  return (
    <div style={{ minHeight: "100vh", background: C.bg, fontFamily: "Georgia, serif", color: C.text }}>
      <div style={{ position: "fixed", top: -100, right: -100, width: 350, height: 350, borderRadius: "50%", background: "radial-gradient(circle, rgba(192,57,43,0.07) 0%, transparent 70%)", pointerEvents: "none", zIndex: 0 }} />

      {/* Toast */}
      {toast && <div style={{ position: "fixed", bottom: 82, left: "50%", transform: "translateX(-50%)", background: C.surface, border: `1px solid ${C.border}`, color: C.text, padding: "9px 20px", borderRadius: 30, fontSize: 13, fontWeight: 500, zIndex: 9999, boxShadow: "0 4px 20px rgba(0,0,0,0.5)", whiteSpace: "nowrap" }}>{toast}</div>}

      {/* Modal */}
      {modal !== null && <Modal product={modal === "add" ? null : modal} onSave={handleSave} onClose={() => setModal(null)} />}

      {/* Profile dropdown */}
      {profile && <>
        <div style={{ position: "fixed", inset: 0, zIndex: 499 }} onClick={() => setProfile(false)} />
        <div style={{ position: "fixed", top: 56, right: 14, zIndex: 500, background: C.card, border: `1px solid ${C.border}`, borderRadius: 12, padding: 16, minWidth: 190, boxShadow: "0 8px 30px rgba(0,0,0,0.6)" }}>
          <div style={{ fontSize: 14, fontWeight: 600, color: C.text, marginBottom: 2 }}>{user.name}</div>
          <div style={{ fontSize: 12, color: C.muted, marginBottom: 14 }}>{user.email}</div>
          <button onClick={() => { setUser(null); setProducts([]); setProfile(false); }} style={{ width: "100%", padding: "9px", background: C.redBg, border: `1px solid ${C.redBorder}`, color: C.redLight, borderRadius: 8, cursor: "pointer", fontSize: 13, fontWeight: 600, fontFamily: "inherit" }}>Deconectare</button>
        </div>
      </>}

      {/* Topbar */}
      <div style={{ position: "sticky", top: 0, zIndex: 100, background: "rgba(13,13,13,0.96)", backdropFilter: "blur(10px)", borderBottom: `1px solid ${C.border}`, padding: "0 16px", height: 50, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <div style={{ width: 24, height: 24, background: C.red, borderRadius: 6, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12 }}>◈</div>
          <span style={{ fontSize: 15, fontWeight: 700, color: C.text }}>Resell<span style={{ color: C.redLight }}>Track</span></span>
        </div>
        <button onClick={() => setProfile(v => !v)} style={{ display: "flex", alignItems: "center", gap: 7, background: C.faint, border: `1px solid ${C.border}`, borderRadius: 20, padding: "4px 10px 4px 4px", cursor: "pointer", WebkitTapHighlightColor: "transparent" }}>
          <div style={{ width: 22, height: 22, borderRadius: "50%", background: C.red, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, fontWeight: 700, color: "#fff" }}>{user.name[0].toUpperCase()}</div>
          <span style={{ fontSize: 12, color: C.text, fontFamily: "inherit" }}>{user.name.split(" ")[0]}</span>
        </button>
      </div>

      {/* Content */}
      <div style={{ position: "relative", zIndex: 1, maxWidth: 640, margin: "0 auto", padding: "22px 14px 90px" }}>
        {page === "dashboard" && <Dashboard products={products} period={period} setPeriod={setPeriod} onAdd={() => setModal("add")} />}
        {page === "stock" && <Stock products={products} onAdd={() => setModal("add")} onEdit={p => setModal(p)} onDelete={handleDelete} onSell={handleSell} />}
        {page === "reports" && <Reports products={products} />}
      </div>

      {/* Bottom nav */}
      <nav style={{ position: "fixed", bottom: 0, left: 0, right: 0, background: "rgba(20,20,20,0.97)", backdropFilter: "blur(10px)", borderTop: `1px solid ${C.border}`, display: "flex", justifyContent: "center", paddingBottom: "env(safe-area-inset-bottom)" }}>
        {NAV.map(n => (
          <button key={n.id} onClick={() => setPage(n.id)} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 2, padding: "10px 32px 12px", background: "none", border: "none", cursor: "pointer", color: page === n.id ? C.redLight : C.muted, fontFamily: "inherit", WebkitTapHighlightColor: "transparent" }}>
            <span style={{ fontSize: 16, lineHeight: 1 }}>{n.icon}</span>
            <span style={{ fontSize: 10, fontWeight: page === n.id ? 600 : 400, textTransform: "uppercase", letterSpacing: "0.5px" }}>{n.label}</span>
            {page === n.id && <div style={{ width: 14, height: 2, background: C.red, borderRadius: 2, marginTop: 2 }} />}
          </button>
        ))}
      </nav>

      <style>{`* { box-sizing: border-box; } input::placeholder { color: #4a3a3a; } select option { background: #141414; color: #f0ece8; } ::-webkit-scrollbar { display: none; } body { overflow-x: hidden; }`}</style>
    </div>
  );
}
