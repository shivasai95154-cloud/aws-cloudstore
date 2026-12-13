import React, { useCallback, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Activity, ArrowDownRight, ArrowUpRight, Boxes, Database, Search, Plus, RefreshCw, Pencil, Trash2, X, Zap, Package, Layers3, Server, CheckCircle2, AlertCircle } from "lucide-react";

const API = import.meta.env.VITE_API_BASE_URL ?? "";
const money = value => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(Number(value || 0));

function App() {
  const [products, setProducts] = useState([]);
  const [stats, setStats] = useState({ productCount: 0, unitsInStock: 0, averagePrice: 0, categoryCount: 0 });
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [cache, setCache] = useState("—");
  const [source, setSource] = useState("Waiting for API");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [modal, setModal] = useState(null);
  const [form, setForm] = useState({ name: "", category: "Accessories", description: "", price: "", stock: 0, image_url: "" });

  const request = useCallback(async (path, options = {}) => {
    const response = await fetch(`${API}/api${path}`, {
      ...options,
      headers: { "Content-Type": "application/json", ...(options.headers || {}) }
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body.error || `Request failed (${response.status})`);
    return { body, cache: response.headers.get("X-Cache") };
  }, []);

  const load = useCallback(async (term = search) => {
    setLoading(true); setError("");
    try {
      const [p, s] = await Promise.all([
        request(`/products?search=${encodeURIComponent(term)}`),
        request("/stats")
      ]);
      setProducts(p.body.data || []);
      setStats(s.body.data || {});
      setCache(p.cache || p.body.cache || "BYPASS");
      setSource(p.body.source || "API");
    } catch (e) { setError(e.message); }
    finally { setLoading(false); }
  }, [request, search]);

  useEffect(() => { load(""); }, []); // initial dashboard load
  useEffect(() => {
    const timer = setTimeout(() => load(search), 300);
    return () => clearTimeout(timer);
  }, [search]);

  const categories = useMemo(() => ["All products", ...new Set(products.map(p => p.category))], [products]);
  const [category, setCategory] = useState("All products");
  const visible = category === "All products" ? products : products.filter(p => p.category === category);

  function openCreate() {
    setForm({ name: "", category: "Accessories", description: "", price: "", stock: 0, image_url: "" });
    setModal({ mode: "create" });
  }
  function openEdit(p) {
    setForm({ name: p.name, category: p.category, description: p.description || "", price: p.price, stock: p.stock, image_url: p.image_url || "" });
    setModal({ mode: "edit", id: p.id });
  }
  async function save(e) {
    e.preventDefault();
    try {
      const editing = modal.mode === "edit";
      await request(editing ? `/products/${modal.id}` : "/products", {
        method: editing ? "PUT" : "POST",
        body: JSON.stringify({ ...form, price: Number(form.price), stock: Number(form.stock) })
      });
      setModal(null); setNotice(editing ? "Product updated successfully" : "Product added successfully");
      await load(search);
    } catch (e) { setError(e.message); }
  }
  async function remove(p) {
    if (!window.confirm(`Delete "${p.name}"?`)) return;
    try {
      await request(`/products/${p.id}`, { method: "DELETE" });
      setNotice("Product deleted"); await load(search);
    } catch (e) { setError(e.message); }
  }

  return <div className="app-shell">
    <aside className="sidebar">
      <div className="brand"><div className="brand-mark"><Boxes size={22}/></div><span>cloud<span className="brand-light">store</span></span></div>
      <div className="workspace"><div className="workspace-dot"/> <span>Workspace</span><span className="workspace-tag">AWS</span></div>
      <div className="nav-label">WORKSPACE</div>
      <div className="nav-item active"><Layers3 size={18}/> Product studio</div>
      <div className="nav-item"><Activity size={18}/> Activity</div>
      <div className="nav-label infrastructure-label">INFRASTRUCTURE</div>
      <div className="infra-card"><div className="infra-icon redis"><Zap size={16}/></div><div><b>ElastiCache</b><small>Redis · TTL enabled</small></div><span className="live-dot"/></div>
      <div className="infra-card"><div className="infra-icon mysql"><Database size={16}/></div><div><b>MySQL cluster</b><small>Primary + replica</small></div><span className="live-dot"/></div>
      <div className="infra-card"><div className="infra-icon api"><Server size={16}/></div><div><b>API service</b><small>Node.js · Express</small></div><span className="live-dot"/></div>
      <div className="sidebar-bottom"><div className="avatar">CS</div><div><b>CloudStore Admin</b><small>Administrator</small></div><div className="online-dot"/></div>
    </aside>

    <main className="main">
      <header className="topbar"><div className="breadcrumb">Workspace <span>/</span> <b>Product studio</b></div><div className="top-actions"><span className="environment"><i/> Production demo</span><button className="icon-button" onClick={() => load(search)} title="Refresh"><RefreshCw size={17}/></button><div className="top-avatar">CS</div></div></header>
      <section className="content">
        <motion.div className="welcome-row" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .45 }}>
          <div><div className="eyebrow"><span/> YOUR COMMERCE COMMAND CENTER</div><h1>Product <span>studio.</span></h1><p>One clear view of your catalog, inventory and cloud performance.</p></div>
          <button className="primary-button" onClick={openCreate}><Plus size={18}/> Add product</button>
        </motion.div>

        <div className="stats-grid">
          <Stat icon={<Package/>} label="Total products" value={stats.productCount ?? 0} trend="Catalog items" tone="purple" delay={.05}/>
          <Stat icon={<Boxes/>} label="Units in stock" value={stats.unitsInStock ?? 0} trend="Across all products" tone="blue" delay={.1}/>
          <Stat icon={<Database/>} label="Average price" value={money(stats.averagePrice)} trend="Catalog average" tone="green" delay={.15}/>
          <Stat icon={<Layers3/>} label="Categories" value={stats.categoryCount ?? 0} trend="Product groups" tone="orange" delay={.2}/>
        </div>

        <div className="performance-strip">
          <div className="performance-title"><div className="pulse-icon"><Activity size={17}/></div><div><b>Infrastructure pulse</b><small>Live application request telemetry</small></div></div>
          <div className="pulse-metric"><span>API source</span><b>{source.replaceAll("_", " ")}</b></div>
          <div className="pulse-metric"><span>Product cache</span><b className={cache === "HIT" ? "cache-hit" : ""}>{cache}</b></div>
          <div className="pulse-status"><i/> Services configured</div>
        </div>

        <div className="catalog-heading"><div><div className="eyebrow">YOUR INVENTORY</div><h2>Product catalog <span className="count-pill">{visible.length}</span></h2></div><div className="catalog-tools"><div className="search-box"><Search size={17}/><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search products..."/>{search && <button onClick={() => setSearch("")}><X size={14}/></button>}</div></div></div>
        <div className="filter-row">{categories.map(c => <button key={c} className={`filter-chip ${category === c ? "selected" : ""}`} onClick={() => setCategory(c)}>{c}</button>)}</div>

        {error && <div className="alert error"><AlertCircle size={17}/>{error}</div>}
        {notice && <div className="alert success"><CheckCircle2 size={17}/>{notice}<button onClick={() => setNotice("")}><X size={14}/></button></div>}
        {loading ? <div className="loading-state"><div className="spinner"/>Loading your catalog...</div> :
          <motion.div className="product-grid" layout>
            <AnimatePresence>
              {visible.map((p, i) => <motion.article className="product-card" key={p.id} layout initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: .96 }} transition={{ duration: .28, delay: Math.min(i * .035, .25) }}>
                <div className="product-image-wrap"><img src={p.image_url || "https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=900"} alt={p.name} onError={e => { e.currentTarget.src = "https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=900"; }}/><span className="category-tag">{p.category}</span><div className="card-actions"><button onClick={() => openEdit(p)} title="Edit"><Pencil size={15}/></button><button onClick={() => remove(p)} title="Delete"><Trash2 size={15}/></button></div></div>
                <div className="product-info"><div className="product-title-row"><h3>{p.name}</h3><b>{money(p.price)}</b></div><p>{p.description || "No description provided."}</p><div className="product-footer"><span><Boxes size={14}/> {p.stock} in stock</span><span className={Number(p.stock) > 0 ? "in-stock" : "out-stock"}><i/>{Number(p.stock) > 0 ? "In stock" : "Out of stock"}</span></div></div>
              </motion.article>)}
            </AnimatePresence>
            {!visible.length && <div className="empty-state"><Package size={30}/><b>No products found</b><span>Try another search or add a new product.</span></div>}
          </motion.div>
        }
        <footer className="footer"><span>© 2026 CloudStore · Built for the cloud.</span><span><i/> API connected through your AWS network</span></footer>
      </section>
    </main>

    <AnimatePresence>{modal && <motion.div className="modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={e => e.target === e.currentTarget && setModal(null)}>
      <motion.form className="modal" onSubmit={save} initial={{ opacity: 0, y: 20, scale: .97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 15 }}>
        <div className="modal-heading"><div><div className="eyebrow">CATALOG MANAGEMENT</div><h2>{modal.mode === "edit" ? "Edit product" : "Add a product"}</h2></div><button type="button" className="icon-button" onClick={() => setModal(null)}><X size={18}/></button></div>
        <label>Product name<input required value={form.name} onChange={e => setForm({...form, name:e.target.value})} placeholder="e.g. Wireless headphones"/></label>
        <div className="form-row"><label>Category<input required value={form.category} onChange={e => setForm({...form, category:e.target.value})} placeholder="Accessories"/></label><label>Price (USD)<input required type="number" min="0" step="0.01" value={form.price} onChange={e => setForm({...form, price:e.target.value})}/></label></div>
        <div className="form-row"><label>Stock quantity<input required type="number" min="0" step="1" value={form.stock} onChange={e => setForm({...form, stock:e.target.value})}/></label><label>Image URL<input value={form.image_url} onChange={e => setForm({...form, image_url:e.target.value})} placeholder="https://..."/></label></div>
        <label>Description<textarea rows="3" value={form.description} onChange={e => setForm({...form, description:e.target.value})} placeholder="A short product description"/></label>
        <div className="modal-actions"><button type="button" className="secondary-button" onClick={() => setModal(null)}>Cancel</button><button className="primary-button" type="submit">{modal.mode === "edit" ? "Save changes" : "Create product"} <ArrowUpRight size={16}/></button></div>
      </motion.form>
    </motion.div>}</AnimatePresence>
  </div>;
}

function Stat({ icon, label, value, trend, tone, delay }) {
  return <motion.div className="stat-card" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .4, delay }}>
    <div className={`stat-icon ${tone}`}>{icon}</div><div className="stat-label">{label}</div><div className="stat-value">{value}</div><div className="stat-trend"><ArrowDownRight size={14}/>{trend}</div>
  </motion.div>;
}
export default App;
