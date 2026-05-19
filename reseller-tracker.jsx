import { useState, useMemo, useEffect } from "react";

// ─── DESIGN TOKENS ───────────────────────────────────────────────
const C = {
  bg: "#0d0d0d",
  surface: "#141414",
  surfaceHover: "#1a1a1a",
  card: "#181818",
  border: "#2a2020",
  borderStrong: "#3a2828",
  text: "#f0ece8",
  muted: "#7a6a6a",
  faint: "#1e1818",
  red: "#c0392b",
  redLight: "#e05545",
  redBg: "rgba(192,57,43,0.12)",
  redBorder: "rgba(192,57,43,0.3)",
  green: "#27ae60",
  greenBg: "rgba(39,174,96,0.1)",
  greenBorder: "rgba(39,174,96,0.25)",
  amber: "#d4a017",
  amberBg: "rgba(212,160,23,0.1)",
};

const ron = (n) => `${(+n || 0).toLocaleString("ro-RO", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} RON`;
const CATEGORIES = ["Sneakers", "Îmbrăcăminte", "Electronice", "Accesorii", "Altele"];
const STATUS_OPTS = ["În stoc", "Vândut", "Rezervat"];
const PERIOD_OPTS = [
  { label: "Toate", value: "all" },
  { label: "Azi", value: "today" },
  { label: "7 zile", value: "7d" },
  { label: "30 zile", value: "30d" },
  { label: "An curent", value: "year" },
];

const profitPerUnit = (p) => p.sellPrice - p.buyPrice - (p.extraCosts || 0);
const totalProfit = (p) => profitPerUnit(p) * p.sold;
const margin = (p) => p.buyPrice > 0 ? ((profitPerUnit(p) / p.buyPrice) * 100).toFixed(1) : "0.0";
const inStock = (p) => p.quantity - p.sold;

function filterByPeriod(products, period) {
  if (period === "all") return products;
  const now = new Date();
  return products.filter(p => {
    const d = new Date(p.date);
    if (period === "today") return d.toDateString() === now.toDateString();
    if (period === "7d") return (now - d) <= 7 * 86400000;
    if (period === "30d") return (now - d) <= 30 * 86400000;
    if (period === "year") return d.getFullYear() === now.getFullYear();
    return true;
  });
}

// ─── STORAGE (simulated per-user in memory + localStorage key) ───
function getUsers() {
  try { return JSON.parse(localStorage.getItem("rt_users") || "{}"); } catch { return {}; }
}
function saveUsers(u) {
  try { localStorage.setItem("rt_users", JSON.stringify(u)); } catch {}
}
function getUserData(email) {
  const u = getUsers();
  return u[email]?.products || [];
}
function saveUserData(email, products) {
  const u = getUsers();
  if (u[email]) { u[email].products = products; saveUsers(u); }
}

// ─── SMALL COMPONENTS ────────────────────────────────────────────
function Badge({ children, color = "default" }) {
  const map = {
    green: { bg: C.greenBg, color: C.green, border: C.greenBorder },
    red: { bg: C.redBg, color: C.redLight, border: C.redBorder },
    amber: { bg: C.amberBg, color: C.amber, border: "rgba(212,160,23,0.25)" },
    default: { bg: C.faint, color: C.muted, border: C.border },
  };
  const s = map[color] || map.default;
  return (
    <span style={{ background: s.bg, color: s.color, border: `1px solid ${s.border}`, fontSize: 11, fontWeight: 600, padding: "2px 9px", borderRadius: 20 }}>
      {children}
    </span>
  );
}

function StatCard({ label, value, sub, positive }) {
  return (
    <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 12, padding: "18px 20px" }}>
      <div style={{ fontSize: 11, color: C.muted, marginBottom: 10, fontWeight: 500, textTransform: "uppercase", letterSpacing: "0.5px" }}>{label}</div>
      <div style={{ fontSize: 22, fontWeight: 700, color: positive === true ? C.green : positive === false ? C.redLight : C.text, letterSpacing: "-0.5px", marginBottom: 4 }}>{value}</div>
      {sub && <div style={{ fontSize: 12, color: C.muted }}>{sub}</div>}
    </div>
  );
}

function Input({ label, value, onChange, type = "text", placeholder, required, hint }) {
  return (
    <div>
      {label && <label style={{ display: "block", fontSize: 12, color: C.muted, fontWeight: 500, marginBottom: 6, textTransform: "uppercase", letterSpacing: "0.4px" }}>{label}{required && <span style={{ color: C.redLight }}> *</span>}</label>}
      <input
        type={type}
        value={value}
        placeholder={placeholder}
        onChange={e => onChange(e.target.value)}
        style={{ width: "100%", border: `1px solid ${C.border}`, borderRadius: 8, padding: "10px 13px", fontSize: 14, fontFamily: "inherit", color: C.text, background: C.surface, outline: "none", boxSizing: "border-box", transition: "border-color 0.15s" }}
        onFocus={e => e.target.style.borderColor = C.red}
        onBlur={e => e.target.style.borderColor = C.border}
      />
      {hint && <div style={{ fontSize: 11, color: C.muted, marginTop: 4 }}>{hint}</div>}
    </div>
  );
}

function Select({ label, value, onChange, options }) {
  return (
    <div>
      {label && <label style={{ display: "block", fontSize: 12, color: C.muted, fontWeight: 500, marginBottom: 6, textTransform: "uppercase", letterSpacing: "0.4px" }}>{label}</label>}
      <select value={value} onChange={e => onChange(e.target.value)} style={{ width: "100%", border: `1px solid ${C.border}`, borderRadius: 8, padding: "10px 13px", fontSize: 14, fontFamily: "inherit", color: C.text, background: C.surface, outline: "none" }}>
        {options.map(o => <option key={o.value ?? o} value={o.value ?? o}>{o.label ?? o}</option>)}
      </select>
    </div>
  );
}

function Pill({ label, active, onClick }) {
  return (
    <button onClick={onClick} style={{ padding: "6px 14px", borderRadius: 20, border: `1px solid ${active ? C.red : C.border}`, background: active ? C.redBg : "transparent", color: active ? C.redLight : C.muted, fontSize: 12, fontWeight: active ? 600 : 400, cursor: "pointer", fontFamily: "inherit", transition: "all 0.15s" }}>
      {label}
    </button>
  );
}

function Btn({ children, onClick, variant = "primary", disabled, full }) {
  const styles = {
    primary: { background: C.red, color: "#fff", border: "none" },
    ghost: { background: "transparent", color: C.muted, border: `1px solid ${C.border}` },
    danger: { background: "transparent", color: C.redLight, border: `1px solid ${C.redBorder}` },
    success: { background: C.greenBg, color: C.green, border: `1px solid ${C.greenBorder}` },
  };
  const s = styles[variant] || styles.primary;
  return (
    <button onClick={onClick} disabled={disabled} style={{ padding: "8px 16px", borderRadius: 8, cursor: disabled ? "not-allowed" : "pointer", fontSize: 13, fontWeight: 600, fontFamily: "inherit", opacity: disabled ? 0.4 : 1, width: full ? "100%" : "auto", transition: "opacity 0.15s", ...s }}>
      {children}
    </button>
  );
}

// ─── AUTH PAGES ──────────────────────────────────────────────────
function AuthPage({ onLogin }) {
  const [tab, setTab] = useState("login"); // "login" | "register"
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState("");

  const handleLogin = () => {
    setError("");
    if (!email || !password) { setError("Completează toate câmpurile."); return; }
    const users = getUsers();
    if (!users[email]) { setError("Contul nu există. Înregistrează-te mai întâi."); return; }
    if (users[email].password !== password) { setError("Parolă incorectă."); return; }
    onLogin({ email, name: users[email].name });
  };

  const handleRegister = () => {
    setError("");
    if (!name || !email || !password) { setError("Completează toate câmpurile."); return; }
    if (!email.includes("@")) { setError("Email invalid."); return; }
    if (password.length < 6) { setError("Parola trebuie să aibă minim 6 caractere."); return; }
    const users = getUsers();
    if (users[email]) { setError("Există deja un cont cu acest email."); return; }
    users[email] = { name, password, products: [] };
    saveUsers(users);
    onLogin({ email, name });
  };

  return (
    <div style={{ minHeight: "100vh", background: C.bg, display: "flex", alignItems: "center", justifyContent: "center", padding: 24, fontFamily: "'Georgia', serif" }}>
      {/* subtle red glow top-left */}
      <div style={{ position: "fixed", top: -200, left: -200, width: 500, height: 500, borderRadius: "50%", background: "radial-gradient(circle, rgba(192,57,43,0.12) 0%, transparent 70%)", pointerEvents: "none" }} />

      <div style={{ width: "100%", maxWidth: 400 }}>
        {/* Logo */}
        <div style={{ textAlign: "center", marginBottom: 40 }}>
          <div style={{ display: "inline-flex", alignItems: "center", gap: 10, marginBottom: 12 }}>
            <div style={{ width: 36, height: 36, background: C.red, borderRadius: 10, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18 }}>◈</div>
            <span style={{ fontSize: 22, fontWeight: 700, color: C.text, letterSpacing: "-0.5px" }}>Resell<span style={{ color: C.redLight }}>Track</span></span>
          </div>
          <p style={{ color: C.muted, fontSize: 14, margin: 0 }}>Gestionează-ți afacerea de reselling</p>
        </div>

        {/* Card */}
        <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 16, padding: 28 }}>
          {/* Tabs */}
          <div style={{ display: "flex", background: C.surface, borderRadius: 10, padding: 3, marginBottom: 24 }}>
            {[["login", "Autentificare"], ["register", "Cont nou"]].map(([t, l]) => (
              <button key={t} onClick={() => { setTab(t); setError(""); }} style={{ flex: 1, padding: "8px", borderRadius: 8, border: "none", background: tab === t ? C.card : "transparent", color: tab === t ? C.text : C.muted, fontSize: 13, fontWeight: tab === t ? 600 : 400, cursor: "pointer", fontFamily: "inherit", transition: "all 0.15s" }}>{l}</button>
            ))}
          </div>

          <div style={{ display: "grid", gap: 14 }}>
            {tab === "register" && (
              <Input label="Nume" value={name} onChange={setName} placeholder="ex: Andrei Pop" required />
            )}
            <Input label="Email" value={email} onChange={setEmail} type="email" placeholder="ex: andrei@mail.com" required />
            <Input label="Parolă" value={password} onChange={setPassword} type="password" placeholder="minim 6 caractere" required hint={tab === "register" ? "Minim 6 caractere" : ""} />

            {error && (
              <div style={{ background: C.redBg, border: `1px solid ${C.redBorder}`, borderRadius: 8, padding: "10px 14px", fontSize: 13, color: C.redLight }}>{error}</div>
            )}

            <button onClick={tab === "login" ? handleLogin : handleRegister} style={{ padding: "12px", background: C.red, color: "#fff", border: "none", borderRadius: 10, cursor: "pointer", fontSize: 14, fontWeight: 600, fontFamily: "inherit", marginTop: 4, transition: "opacity 0.15s" }}
              onMouseEnter={e => e.target.style.opacity = "0.85"}
              onMouseLeave={e => e.target.style.opacity = "1"}>
              {tab === "login" ? "Intră în cont" : "Creează cont"}
            </button>
          </div>

          <div style={{ textAlign: "center", marginTop: 18, fontSize: 12, color: C.muted }}>
            {tab === "login" ? "Nu ai cont? " : "Ai deja cont? "}
            <button onClick={() => { setTab(tab === "login" ? "register" : "login"); setError(""); }} style={{ background: "none", border: "none", color: C.redLight, cursor: "pointer", fontSize: 12, fontFamily: "inherit", fontWeight: 600 }}>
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

function ProductModal({ product, onSave, onClose }) {
  const [f, setF] = useState(product ? { ...product, buyPrice: String(product.buyPrice), sellPrice: String(product.sellPrice), extraCosts: String(product.extraCosts || 0), quantity: String(product.quantity), sold: String(product.sold) } : EMPTY);
  const set = (k) => (v) => setF(prev => ({ ...prev, [k]: v }));
  const preview = f.buyPrice && f.sellPrice ? +f.sellPrice - +f.buyPrice - (+f.extraCosts || 0) : null;

  const handleSave = () => {
    if (!f.name.trim() || !f.buyPrice || !f.sellPrice) return;
    onSave({ ...f, buyPrice: +f.buyPrice, sellPrice: +f.sellPrice, extraCosts: +(f.extraCosts || 0), quantity: +f.quantity, sold: Math.min(+f.sold, +f.quantity) });
  };

  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 1000, background: "rgba(0,0,0,0.75)", display: "flex", alignItems: "flex-end", justifyContent: "center" }} onClick={e => e.target === e.currentTarget && onClose()}>
      <div style={{ background: C.card, border: `1px solid ${C.border}`, borderTop: `2px solid ${C.red}`, borderRadius: "20px 20px 0 0", width: "100%", maxWidth: 560, maxHeight: "90vh", overflowY: "auto", padding: "28px 24px 32px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
          <h2 style={{ margin: 0, fontSize: 17, fontWeight: 700, color: C.text }}>{product ? "Editează produs" : "Produs nou"}</h2>
          <button onClick={onClose} style={{ background: C.faint, border: "none", borderRadius: 8, width: 30, height: 30, cursor: "pointer", fontSize: 18, color: C.muted, display: "flex", alignItems: "center", justifyContent: "center" }}>×</button>
        </div>

        <div style={{ display: "grid", gap: 14 }}>
          <Input label="Nume produs" value={f.name} onChange={set("name")} placeholder="ex: Nike Air Jordan 1" required />
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <Input label="Preț cumpărare (RON)" value={f.buyPrice} onChange={set("buyPrice")} type="number" placeholder="850" required />
            <Input label="Preț vânzare (RON)" value={f.sellPrice} onChange={set("sellPrice")} type="number" placeholder="1400" required />
          </div>
          <Input label="Costuri extra (transport, taxe)" value={f.extraCosts} onChange={set("extraCosts")} type="number" placeholder="0" />
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <Input label="Cantitate totală" value={f.quantity} onChange={set("quantity")} type="number" placeholder="1" />
            <Input label="Bucăți vândute" value={f.sold} onChange={set("sold")} type="number" placeholder="0" />
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <Select label="Categorie" value={f.category} onChange={set("category")} options={CATEGORIES} />
            <Select label="Status" value={f.status} onChange={set("status")} options={STATUS_OPTS} />
          </div>
          <Input label="Data achiziției" value={f.date} onChange={set("date")} type="date" />
          <Input label="Note" value={f.notes} onChange={set("notes")} placeholder="Mărime, culoare, observații…" />

          {preview !== null && (
            <div style={{ background: preview >= 0 ? C.greenBg : C.redBg, border: `1px solid ${preview >= 0 ? C.greenBorder : C.redBorder}`, borderRadius: 10, padding: "14px 16px", display: "flex", gap: 28 }}>
              <div>
                <div style={{ fontSize: 11, color: C.muted, marginBottom: 3, textTransform: "uppercase", letterSpacing: "0.4px" }}>Profit / bucată</div>
                <div style={{ fontSize: 20, fontWeight: 700, color: preview >= 0 ? C.green : C.redLight }}>{ron(preview)}</div>
              </div>
              <div>
                <div style={{ fontSize: 11, color: C.muted, marginBottom: 3, textTransform: "uppercase", letterSpacing: "0.4px" }}>Marjă</div>
                <div style={{ fontSize: 20, fontWeight: 700, color: preview >= 0 ? C.green : C.redLight }}>{f.buyPrice > 0 ? ((preview / +f.buyPrice) * 100).toFixed(1) : 0}%</div>
              </div>
            </div>
          )}

          <button onClick={handleSave} style={{ padding: "12px", background: C.red, color: "#fff", border: "none", borderRadius: 10, cursor: "pointer", fontSize: 14, fontWeight: 600, fontFamily: "inherit", marginTop: 4 }}>
            {product ? "Salvează" : "Adaugă produs"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── DASHBOARD ───────────────────────────────────────────────────
function DashboardPage({ products, period, setPeriod, onAdd }) {
  const filtered = filterByPeriod(products, period);
  const stats = useMemo(() => {
    let invested = 0, profit = 0, revenue = 0, stockVal = 0, soldCount = 0;
    filtered.forEach(p => {
      invested += (p.buyPrice + (p.extraCosts || 0)) * p.quantity;
      profit += totalProfit(p);
      revenue += p.sellPrice * p.sold;
      stockVal += p.buyPrice * inStock(p);
      soldCount += p.sold;
    });
    return { invested, profit, revenue, stockVal, soldCount };
  }, [filtered]);

  const top = [...filtered].sort((a, b) => totalProfit(b) - totalProfit(a)).slice(0, 5);

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 20 }}>
        <div>
          <h1 style={{ fontSize: 22, fontWeight: 700, margin: "0 0 3px", color: C.text, letterSpacing: "-0.5px" }}>Sumar</h1>
          <div style={{ fontSize: 13, color: C.muted }}>{filtered.length} produse</div>
        </div>
        <button onClick={onAdd} style={{ padding: "9px 18px", background: C.red, color: "#fff", border: "none", borderRadius: 9, cursor: "pointer", fontSize: 13, fontWeight: 600, fontFamily: "inherit" }}>+ Adaugă</button>
      </div>
      <div style={{ display: "flex", gap: 8, marginBottom: 20, flexWrap: "wrap" }}>
        {PERIOD_OPTS.map(o => <Pill key={o.value} label={o.label} active={period === o.value} onClick={() => setPeriod(o.value)} />)}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 24 }}>
        <StatCard label="Profit net" value={ron(stats.profit)} sub={`${stats.soldCount} vânzări`} positive={stats.profit >= 0} />
        <StatCard label="Total investit" value={ron(stats.invested)} sub="incl. costuri extra" />
        <StatCard label="Venituri brute" value={ron(stats.revenue)} />
        <StatCard label="Valoare stoc" value={ron(stats.stockVal)} sub="la preț de cost" />
      </div>

      {top.length > 0 && (
        <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 12, overflow: "hidden" }}>
          <div style={{ padding: "14px 18px", borderBottom: `1px solid ${C.border}` }}>
            <span style={{ fontSize: 12, fontWeight: 600, color: C.muted, textTransform: "uppercase", letterSpacing: "0.5px" }}>Top produse</span>
          </div>
          {top.map((p, i) => (
            <div key={p.id} style={{ display: "flex", alignItems: "center", gap: 12, padding: "13px 18px", borderBottom: i < top.length - 1 ? `1px solid ${C.border}` : "none" }}>
              <div style={{ width: 22, height: 22, borderRadius: 6, background: i === 0 ? C.red : C.faint, color: i === 0 ? "#fff" : C.muted, fontSize: 11, fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>{i + 1}</div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 600, fontSize: 14, color: C.text, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{p.name}</div>
                <div style={{ fontSize: 12, color: C.muted }}>{p.sold}/{p.quantity} vândut</div>
              </div>
              <div style={{ textAlign: "right", flexShrink: 0 }}>
                <div style={{ fontSize: 14, fontWeight: 700, color: totalProfit(p) >= 0 ? C.green : C.redLight }}>{ron(totalProfit(p))}</div>
                <div style={{ fontSize: 11, color: C.muted }}>{margin(p)}%</div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── STOCK ───────────────────────────────────────────────────────
function StockPage({ products, onAdd, onEdit, onDelete, onSell }) {
  const [status, setStatus] = useState("Toate");
  const [cat, setCat] = useState("Toate");
  const [period, setPeriod] = useState("all");
  const [search, setSearch] = useState("");

  const filtered = useMemo(() => {
    let r = filterByPeriod(products, period);
    if (status !== "Toate") r = r.filter(p => p.status === status);
    if (cat !== "Toate") r = r.filter(p => p.category === cat);
    if (search.trim()) r = r.filter(p => p.name.toLowerCase().includes(search.toLowerCase()));
    return r;
  }, [products, status, cat, period, search]);

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 16 }}>
        <div>
          <h1 style={{ fontSize: 22, fontWeight: 700, margin: "0 0 3px", color: C.text, letterSpacing: "-0.5px" }}>Stoc</h1>
          <div style={{ fontSize: 13, color: C.muted }}>{filtered.length} produse</div>
        </div>
        <button onClick={onAdd} style={{ padding: "9px 18px", background: C.red, color: "#fff", border: "none", borderRadius: 9, cursor: "pointer", fontSize: 13, fontWeight: 600, fontFamily: "inherit" }}>+ Adaugă</button>
      </div>

      <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Caută produs…" style={{ width: "100%", border: `1px solid ${C.border}`, borderRadius: 9, padding: "9px 13px", fontSize: 14, fontFamily: "inherit", color: C.text, background: C.surface, outline: "none", boxSizing: "border-box", marginBottom: 14 }}
        onFocus={e => e.target.style.borderColor = C.red} onBlur={e => e.target.style.borderColor = C.border} />

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 8 }}>
        {["Toate", ...STATUS_OPTS].map(s => <Pill key={s} label={s} active={status === s} onClick={() => setStatus(s)} />)}
      </div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 8 }}>
        {PERIOD_OPTS.map(o => <Pill key={o.value} label={o.label} active={period === o.value} onClick={() => setPeriod(o.value)} />)}
      </div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 18 }}>
        {["Toate", ...CATEGORIES].map(c => <Pill key={c} label={c} active={cat === c} onClick={() => setCat(c)} />)}
      </div>

      <div style={{ display: "grid", gap: 10 }}>
        {filtered.length === 0 && (
          <div style={{ textAlign: "center", padding: 48, color: C.muted, fontSize: 14, background: C.card, borderRadius: 12, border: `1px solid ${C.border}` }}>
            Niciun produs găsit. Apasă "+ Adaugă" pentru a începe.
          </div>
        )}
        {filtered.map(p => {
          const stock = inStock(p);
          const ppu = profitPerUnit(p);
          const tp = totalProfit(p);
          const statusColor = p.status === "Vândut" ? "green" : p.status === "Rezervat" ? "amber" : "default";
          return (
            <div key={p.id} style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 12, padding: "16px 18px", borderLeft: `3px solid ${p.status === "Vândut" ? C.green : p.status === "Rezervat" ? C.amber : C.border}` }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 12 }}>
                <div style={{ flex: 1, minWidth: 0, marginRight: 12 }}>
                  <div style={{ fontWeight: 600, fontSize: 15, color: C.text, marginBottom: 5, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{p.name}</div>
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                    <Badge>{p.category}</Badge>
                    <Badge color={statusColor}>{p.status}</Badge>
                    {p.notes && <Badge>{p.notes}</Badge>}
                  </div>
                </div>
                <div style={{ textAlign: "right", flexShrink: 0 }}>
                  <div style={{ fontSize: 16, fontWeight: 700, color: tp >= 0 ? C.green : C.redLight }}>{ron(tp)}</div>
                  <div style={{ fontSize: 11, color: C.muted }}>profit total</div>
                </div>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 10, padding: "11px 0", borderTop: `1px solid ${C.border}`, borderBottom: `1px solid ${C.border}`, marginBottom: 12 }}>
                {[
                  { label: "Cumpărat", val: ron(p.buyPrice) },
                  { label: "Vânzare", val: ron(p.sellPrice) },
                  { label: "Extra", val: ron(p.extraCosts || 0) },
                  { label: "Profit/buc", val: ron(ppu), colored: true, pos: ppu >= 0 },
                ].map(col => (
                  <div key={col.label}>
                    <div style={{ fontSize: 10, color: C.muted, marginBottom: 3, textTransform: "uppercase", letterSpacing: "0.3px" }}>{col.label}</div>
                    <div style={{ fontSize: 13, fontWeight: 600, color: col.colored ? (col.pos ? C.green : C.redLight) : C.text }}>{col.val}</div>
                  </div>
                ))}
              </div>

              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
                <div style={{ fontSize: 12, color: C.muted }}>
                  Stoc: <strong style={{ color: stock === 0 ? C.muted : C.text }}>{stock}</strong> · Vândut: <strong style={{ color: C.text }}>{p.sold}/{p.quantity}</strong>
                  {p.date && <span> · {new Date(p.date).toLocaleDateString("ro-RO")}</span>}
                </div>
                <div style={{ display: "flex", gap: 8 }}>
                  <Btn variant="success" onClick={() => onSell(p.id)} disabled={stock === 0}>Vinde</Btn>
                  <Btn variant="ghost" onClick={() => onEdit(p)}>Editează</Btn>
                  <Btn variant="danger" onClick={() => onDelete(p.id)}>Șterge</Btn>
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
function ReportPage({ products }) {
  const [period, setPeriod] = useState("30d");
  const filtered = filterByPeriod(products, period);

  const byCategory = useMemo(() => {
    const map = {};
    filtered.forEach(p => {
      if (!map[p.category]) map[p.category] = { profit: 0, sold: 0, invested: 0 };
      map[p.category].profit += totalProfit(p);
      map[p.category].sold += p.sold;
      map[p.category].invested += (p.buyPrice + (p.extraCosts || 0)) * p.quantity;
    });
    return Object.entries(map).sort((a, b) => b[1].profit - a[1].profit);
  }, [filtered]);

  const totProfit = filtered.reduce((a, p) => a + totalProfit(p), 0);
  const totInvested = filtered.reduce((a, p) => a + (p.buyPrice + (p.extraCosts || 0)) * p.quantity, 0);
  const totSold = filtered.reduce((a, p) => a + p.sold, 0);
  const avgMargin = filtered.length > 0 ? (filtered.reduce((a, p) => a + +margin(p), 0) / filtered.length).toFixed(1) : "0.0";
  const maxProfit = byCategory.length > 0 ? Math.max(...byCategory.map(([, d]) => Math.abs(d.profit))) : 1;

  return (
    <div>
      <div style={{ marginBottom: 20 }}>
        <h1 style={{ fontSize: 22, fontWeight: 700, margin: "0 0 3px", color: C.text, letterSpacing: "-0.5px" }}>Rapoarte</h1>
        <div style={{ fontSize: 13, color: C.muted }}>Analiză performanță</div>
      </div>
      <div style={{ display: "flex", gap: 8, marginBottom: 20, flexWrap: "wrap" }}>
        {PERIOD_OPTS.map(o => <Pill key={o.value} label={o.label} active={period === o.value} onClick={() => setPeriod(o.value)} />)}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 24 }}>
        <StatCard label="Profit net" value={ron(totProfit)} positive={totProfit >= 0} />
        <StatCard label="Total investit" value={ron(totInvested)} />
        <StatCard label="Bucăți vândute" value={`${totSold} buc`} />
        <StatCard label="Marjă medie" value={`${avgMargin}%`} positive={+avgMargin >= 0} />
      </div>

      {byCategory.length > 0 && (
        <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 12, overflow: "hidden", marginBottom: 16 }}>
          <div style={{ padding: "14px 18px", borderBottom: `1px solid ${C.border}` }}>
            <span style={{ fontSize: 12, fontWeight: 600, color: C.muted, textTransform: "uppercase", letterSpacing: "0.5px" }}>Profit pe categorie</span>
          </div>
          {byCategory.map(([cat, d], i) => {
            const pct = maxProfit > 0 ? (Math.abs(d.profit) / maxProfit) * 100 : 0;
            return (
              <div key={cat} style={{ padding: "14px 18px", borderBottom: i < byCategory.length - 1 ? `1px solid ${C.border}` : "none" }}>
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 5 }}>
                  <span style={{ fontSize: 14, fontWeight: 500, color: C.text }}>{cat}</span>
                  <span style={{ fontSize: 14, fontWeight: 700, color: d.profit >= 0 ? C.green : C.redLight }}>{ron(d.profit)}</span>
                </div>
                <div style={{ fontSize: 12, color: C.muted, marginBottom: 8 }}>{d.sold} vânzări · investit {ron(d.invested)}</div>
                <div style={{ height: 3, background: C.faint, borderRadius: 3, overflow: "hidden" }}>
                  <div style={{ width: `${pct}%`, height: "100%", background: d.profit >= 0 ? C.green : C.red, borderRadius: 3 }} />
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 12, overflow: "hidden" }}>
        <div style={{ padding: "14px 18px", borderBottom: `1px solid ${C.border}` }}>
          <span style={{ fontSize: 12, fontWeight: 600, color: C.muted, textTransform: "uppercase", letterSpacing: "0.5px" }}>Toate tranzacțiile</span>
        </div>
        {filtered.length === 0 && <div style={{ padding: 32, textAlign: "center", color: C.muted, fontSize: 14 }}>Nicio tranzacție în perioada selectată.</div>}
        {[...filtered].sort((a, b) => new Date(b.date) - new Date(a.date)).map((p, i) => (
          <div key={p.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "13px 18px", borderBottom: i < filtered.length - 1 ? `1px solid ${C.border}` : "none" }}>
            <div style={{ flex: 1, minWidth: 0, marginRight: 12 }}>
              <div style={{ fontSize: 14, fontWeight: 500, color: C.text, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{p.name}</div>
              <div style={{ fontSize: 12, color: C.muted }}>{new Date(p.date).toLocaleDateString("ro-RO")} · {p.sold}/{p.quantity} vândut · extra {ron(p.extraCosts || 0)}</div>
            </div>
            <div style={{ textAlign: "right", flexShrink: 0 }}>
              <div style={{ fontSize: 14, fontWeight: 700, color: totalProfit(p) >= 0 ? C.green : C.redLight }}>{ron(totalProfit(p))}</div>
              <div style={{ fontSize: 11, color: C.muted }}>{margin(p)}% marjă</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── NAV ─────────────────────────────────────────────────────────
const NAV = [
  { id: "dashboard", label: "Sumar", icon: "◈" },
  { id: "stock", label: "Stoc", icon: "⊞" },
  { id: "reports", label: "Rapoarte", icon: "◷" },
];

// ─── APP ROOT ────────────────────────────────────────────────────
export default function App() {
  const [user, setUser] = useState(null); // { email, name }
  const [page, setPage] = useState("dashboard");
  const [products, setProducts] = useState([]);
  const [modal, setModal] = useState(null);
  const [period, setPeriod] = useState("all");
  const [nextId, setNextId] = useState(1000);
  const [toast, setToast] = useState(null);
  const [showProfile, setShowProfile] = useState(false);

  // Load user products on login
  useEffect(() => {
    if (user) {
      const saved = getUserData(user.email);
      setProducts(saved);
    }
  }, [user]);

  // Persist products on change
  useEffect(() => {
    if (user) saveUserData(user.email, products);
  }, [products, user]);

  const showToast = (msg) => { setToast(msg); setTimeout(() => setToast(null), 2200); };

  const handleSave = (data) => {
    if (data.id) {
      setProducts(ps => ps.map(p => p.id === data.id ? data : p));
      showToast("Produs actualizat");
    } else {
      setProducts(ps => [...ps, { ...data, id: nextId }]);
      setNextId(n => n + 1);
      showToast("Produs adăugat");
    }
    setModal(null);
  };

  const handleDelete = (id) => { setProducts(ps => ps.filter(p => p.id !== id)); showToast("Produs șters"); };
  const handleSell = (id) => {
    setProducts(ps => ps.map(p => {
      if (p.id !== id) return p;
      const sold = Math.min(p.sold + 1, p.quantity);
      return { ...p, sold, status: sold >= p.quantity ? "Vândut" : p.status };
    }));
    showToast("Vânzare înregistrată ✓");
  };

  const handleLogout = () => { setUser(null); setProducts([]); setPage("dashboard"); setShowProfile(false); };

  if (!user) return <AuthPage onLogin={setUser} />;

  return (
    <div style={{ minHeight: "100vh", background: C.bg, fontFamily: "'Georgia', serif", color: C.text }}>
      {/* subtle red glow */}
      <div style={{ position: "fixed", top: -150, right: -150, width: 400, height: 400, borderRadius: "50%", background: "radial-gradient(circle, rgba(192,57,43,0.08) 0%, transparent 70%)", pointerEvents: "none", zIndex: 0 }} />

      {/* TOAST */}
      {toast && (
        <div style={{ position: "fixed", bottom: 88, left: "50%", transform: "translateX(-50%)", background: C.surface, border: `1px solid ${C.border}`, color: C.text, padding: "10px 22px", borderRadius: 30, fontSize: 13, fontWeight: 500, zIndex: 9999, boxShadow: "0 4px 24px rgba(0,0,0,0.4)", whiteSpace: "nowrap" }}>
          {toast}
        </div>
      )}

      {/* MODAL */}
      {modal !== null && (
        <ProductModal product={modal === "add" ? null : modal} onSave={handleSave} onClose={() => setModal(null)} />
      )}

      {/* PROFILE DROPDOWN */}
      {showProfile && (
        <div style={{ position: "fixed", top: 60, right: 16, zIndex: 500, background: C.card, border: `1px solid ${C.border}`, borderRadius: 12, padding: 16, minWidth: 200, boxShadow: "0 8px 32px rgba(0,0,0,0.5)" }}>
          <div style={{ fontSize: 14, fontWeight: 600, color: C.text, marginBottom: 2 }}>{user.name}</div>
          <div style={{ fontSize: 12, color: C.muted, marginBottom: 14 }}>{user.email}</div>
          <div style={{ borderTop: `1px solid ${C.border}`, paddingTop: 12 }}>
            <button onClick={handleLogout} style={{ width: "100%", padding: "9px", background: C.redBg, border: `1px solid ${C.redBorder}`, color: C.redLight, borderRadius: 8, cursor: "pointer", fontSize: 13, fontWeight: 600, fontFamily: "inherit" }}>Deconectare</button>
          </div>
        </div>
      )}
      {showProfile && <div style={{ position: "fixed", inset: 0, zIndex: 499 }} onClick={() => setShowProfile(false)} />}

      {/* TOP BAR */}
      <div style={{ position: "sticky", top: 0, zIndex: 100, background: "rgba(13,13,13,0.95)", backdropFilter: "blur(10px)", borderBottom: `1px solid ${C.border}`, padding: "0 20px", height: 52, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <div style={{ width: 26, height: 26, background: C.red, borderRadius: 7, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13 }}>◈</div>
          <span style={{ fontSize: 16, fontWeight: 700, color: C.text, letterSpacing: "-0.3px" }}>Resell<span style={{ color: C.redLight }}>Track</span></span>
        </div>
        <button onClick={() => setShowProfile(v => !v)} style={{ display: "flex", alignItems: "center", gap: 8, background: C.faint, border: `1px solid ${C.border}`, borderRadius: 20, padding: "5px 12px 5px 5px", cursor: "pointer" }}>
          <div style={{ width: 24, height: 24, borderRadius: "50%", background: C.red, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12, fontWeight: 700, color: "#fff" }}>{user.name[0].toUpperCase()}</div>
          <span style={{ fontSize: 13, color: C.text, fontFamily: "inherit" }}>{user.name.split(" ")[0]}</span>
        </button>
      </div>

      {/* CONTENT */}
      <div style={{ position: "relative", zIndex: 1, maxWidth: 680, margin: "0 auto", padding: "24px 16px 100px" }}>
        {page === "dashboard" && <DashboardPage products={products} period={period} setPeriod={setPeriod} onAdd={() => setModal("add")} />}
        {page === "stock" && <StockPage products={products} onAdd={() => setModal("add")} onEdit={(p) => setModal(p)} onDelete={handleDelete} onSell={handleSell} />}
        {page === "reports" && <ReportPage products={products} />}
      </div>

      {/* BOTTOM NAV */}
      <nav style={{ position: "fixed", bottom: 0, left: 0, right: 0, background: "rgba(20,20,20,0.97)", backdropFilter: "blur(10px)", borderTop: `1px solid ${C.border}`, display: "flex", justifyContent: "center" }}>
        {NAV.map(n => (
          <button key={n.id} onClick={() => setPage(n.id)} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 2, padding: "10px 36px 14px", background: "none", border: "none", cursor: "pointer", color: page === n.id ? C.redLight : C.muted, fontFamily: "inherit", transition: "color 0.15s" }}>
            <span style={{ fontSize: 17, lineHeight: 1 }}>{n.icon}</span>
            <span style={{ fontSize: 10, fontWeight: page === n.id ? 600 : 400, textTransform: "uppercase", letterSpacing: "0.5px" }}>{n.label}</span>
            {page === n.id && <div style={{ width: 16, height: 2, background: C.red, borderRadius: 2, marginTop: 2 }} />}
          </button>
        ))}
      </nav>

      <style>{`* { box-sizing: border-box; } input::placeholder { color: #4a3a3a; } select option { background: #141414; color: #f0ece8; } ::-webkit-scrollbar { width: 4px; } ::-webkit-scrollbar-track { background: transparent; } ::-webkit-scrollbar-thumb { background: #3a2828; border-radius: 4px; }`}</style>
    </div>
  );
}
