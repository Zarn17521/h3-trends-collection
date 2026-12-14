import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import type { Session } from "@supabase/supabase-js";
import { isSupabaseConfigured, supabase } from "./lib/supabase";

type Category = { id: string; name: string; slug: string; is_active: boolean };
type Variant = { id: string; size: string; color: string; stock_quantity: number; is_active: boolean };
type Product = {
  id: string; name: string; brand: string; description: string; price_mmk: number;
  image_urls: string[]; is_active: boolean; is_featured: boolean; category_id: string | null;
  categories?: { name: string } | { name: string }[] | null; product_variants?: Variant[];
};
type Order = {
  id: string; order_number: string; customer_name: string; phone: string; delivery_address: string;
  payment_method: string; payment_status: string; order_status: string; total_mmk: number; created_at: string;
  order_items?: { product_name: string; selected_size: string; selected_color: string; quantity: number }[];
};
type VariantDraft = { id?: string; size: string; color: string; stock_quantity: string };
const statuses = ["pending", "confirmed", "preparing", "shipped", "delivered", "cancelled"];
const money = (n: number) => Number(n || 0).toLocaleString("en-US") + " Ks";
const getCategoryName = (value: Product["categories"]) => Array.isArray(value) ? value[0]?.name ?? "Category မရှိ" : value?.name ?? "Category မရှိ";

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authMode, setAuthMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [checkingRole, setCheckingRole] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [tab, setTab] = useState<"overview" | "products" | "categories" | "orders">("overview");
  const [loading, setLoading] = useState(false);
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [productName, setProductName] = useState("");
  const [brand, setBrand] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [active, setActive] = useState(false);
  const [featured, setFeatured] = useState(false);
  const [imageFiles, setImageFiles] = useState<File[]>([]);
  const [variants, setVariants] = useState<VariantDraft[]>([{ size: "M", color: "", stock_quantity: "0" }]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [categoryName, setCategoryName] = useState("");
  const [categorySlug, setCategorySlug] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!supabase) { setAuthLoading(false); return; }
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setAuthLoading(false); });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => listener.subscription.unsubscribe();
  }, []);

  async function loadData() {
    if (!supabase) return;
    setLoading(true);
    const [c, p, o] = await Promise.all([
      supabase.from("categories").select("id,name,slug,is_active").order("sort_order"),
      supabase.from("products").select("id,name,brand,description,price_mmk,image_urls,is_active,is_featured,category_id,categories(name),product_variants(id,size,color,stock_quantity,is_active)").order("created_at", { ascending: false }),
      supabase.from("orders").select("id,order_number,customer_name,phone,delivery_address,payment_method,payment_status,order_status,total_mmk,created_at,order_items(product_name,selected_size,selected_color,quantity)").order("created_at", { ascending: false }).limit(100)
    ]);
    if (c.error || p.error || o.error) setMessage([c.error?.message, p.error?.message, o.error?.message].filter(Boolean).join(" · "));
    setCategories((c.data ?? []) as Category[]);
    setProducts((p.data ?? []) as Product[]);
    setOrders((o.data ?? []) as Order[]);
    setLoading(false);
  }

  useEffect(() => {
    let live = true;
    async function checkAdmin() {
      if (!session?.user || !supabase) { setIsAdmin(false); return; }
      setCheckingRole(true);
      const { data, error } = await supabase.from("profiles").select("role").eq("id", session.user.id).maybeSingle();
      if (!live) return;
      const allowed = !error && data?.role === "admin";
      setIsAdmin(allowed);
      setCheckingRole(false);
      if (allowed) await loadData();
      else setMessage("ဒီအကောင့်မှာ Admin ခွင့်ပြုချက် မရှိသေးပါ။ Supabase profiles ထဲတွင် ယုံကြည်ရသော ပိုင်ရှင်အကောင့်ကို role = admin သတ်မှတ်ပါ။");
    }
    checkAdmin();
    return () => { live = false; };
  }, [session?.user?.id]);

  const totalStock = useMemo(() => products.reduce((sum, p) => sum + (p.product_variants ?? []).reduce((v, item) => v + item.stock_quantity, 0), 0), [products]);
  const pendingOrders = orders.filter(o => !["delivered", "cancelled"].includes(o.order_status)).length;

  async function submitAuth(event: FormEvent) {
    event.preventDefault();
    if (!supabase) return;
    setSaving(true); setMessage("");
    const result = authMode === "signup"
      ? await supabase.auth.signUp({ email: email.trim(), password })
      : await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setSaving(false);
    if (result.error) setMessage(result.error.message);
    else if (authMode === "signup" && !result.data.session) setMessage("အကောင့်ဖွင့်ပြီးပါပြီ။ Email အတည်ပြုပြီးမှ Login ဝင်ပါ။");
    else setMessage("အကောင့်အတည်ပြုနေသည်။");
  }

  function resetProductForm() {
    setEditingId(null); setProductName(""); setBrand(""); setDescription(""); setPrice("");
    setCategoryId(""); setActive(false); setFeatured(false); setImageFiles([]);
    setVariants([{ size: "M", color: "", stock_quantity: "0" }]);
  }

  function editProduct(product: Product) {
    setEditingId(product.id); setProductName(product.name); setBrand(product.brand);
    setDescription(product.description ?? ""); setPrice(String(product.price_mmk));
    setCategoryId(product.category_id ?? ""); setActive(product.is_active); setFeatured(product.is_featured);
    setImageFiles([]); setVariants((product.product_variants ?? []).map(v => ({ id: v.id, size: v.size, color: v.color, stock_quantity: String(v.stock_quantity) })));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function uploadImages(productId: string, existing: string[]) {
    if (!supabase || imageFiles.length === 0) return existing;
    const uploaded = [...existing];
    for (const file of imageFiles) {
      const safeName = file.name.toLowerCase().replace(/[^a-z0-9._-]/g, "-");
      const path = productId + "/" + Date.now() + "-" + safeName;
      const { error } = await supabase.storage.from("product-images").upload(path, file, { upsert: false });
      if (error) throw error;
      const { data } = supabase.storage.from("product-images").getPublicUrl(path);
      uploaded.push(data.publicUrl);
    }
    return uploaded;
  }

  async function saveProduct(event: FormEvent) {
    event.preventDefault();
    if (!supabase) return;
    if (!productName.trim() || !brand.trim() || !price || Number(price) < 0 || !categoryId) {
      setMessage("ပစ္စည်းအမည်၊ Brand၊ Category နဲ့ မှန်ကန်တဲ့ ဈေးနှုန်း ဖြည့်ပါ။"); return;
    }
    const rows = variants.filter(v => v.size.trim()).map(v => ({ ...("id" in v && v.id ? { id: v.id } : {}), size: v.size.trim(), color: v.color.trim(), stock_quantity: Math.max(0, Math.floor(Number(v.stock_quantity) || 0)), is_active: true }));
    if (!rows.length) { setMessage("Size အနည်းဆုံးတစ်ခု ထည့်ပါ။"); return; }
    setSaving(true); setMessage("");
    try {
      const values = { name: productName.trim(), brand: brand.trim(), description: description.trim(), price_mmk: Math.round(Number(price)), category_id: categoryId, is_active: active, is_featured: featured };
      let productId = editingId;
      let existingImages: string[] = [];
      if (editingId) {
        const old = products.find(p => p.id === editingId);
        existingImages = old?.image_urls ?? [];
        const { error } = await supabase.from("products").update(values).eq("id", editingId);
        if (error) throw error;
      } else {
        const { data, error } = await supabase.from("products").insert(values).select("id").single();
        if (error) throw error;
        productId = data.id;
      }
      if (!productId) throw new Error("Product ID မရရှိပါ။");
      const urls = await uploadImages(productId, existingImages);
      if (urls.length) {
        const { error } = await supabase.from("products").update({ image_urls: urls }).eq("id", productId);
        if (error) throw error;
      }
      const existingVariants = products.find(p => p.id === productId)?.product_variants ?? [];
      const retainedIds = rows.flatMap(row => row.id ? [row.id] : []);
      const removedIds = existingVariants.filter(v => !retainedIds.includes(v.id)).map(v => v.id);
      for (const row of rows) {
        const variantValues = { product_id: productId, size: row.size, color: row.color, stock_quantity: row.stock_quantity, is_active: true };
        const result = row.id
          ? await supabase.from("product_variants").update(variantValues).eq("id", row.id)
          : await supabase.from("product_variants").insert(variantValues);
        if (result.error) throw result.error;
      }
      if (removedIds.length) {
        const { error } = await supabase.from("product_variants").delete().in("id", removedIds);
        if (error) throw error;
      }
      setMessage(editingId ? "Product ပြင်ဆင်ပြီးပါပြီ။" : "Product အသစ် ထည့်ပြီးပါပြီ။");
      resetProductForm(); await loadData();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "သိမ်းဆည်းရာတွင် အမှားဖြစ်နေပါသည်။");
    } finally { setSaving(false); }
  }

  async function addVariant(product: Product) {
    if (!supabase) return;
    const size = window.prompt("Size (ဥပမာ S, M, L, XL)");
    if (!size?.trim()) return;
    const color = window.prompt("Color (မရှိလျှင် အလွတ်ထားပါ)") ?? "";
    const stock = Number(window.prompt("Stock အရေအတွက်", "0") ?? "0");
    const { error } = await supabase.from("product_variants").insert({ product_id: product.id, size: size.trim(), color: color.trim(), stock_quantity: Math.max(0, Math.floor(stock)), is_active: true });
    setMessage(error ? error.message : "Size / Color / Stock ထည့်ပြီးပါပြီ။");
    if (!error) await loadData();
  }

  async function changeStock(variant: Variant) {
    if (!supabase) return;
    const value = window.prompt("Stock အသစ်ထည့်ပါ", String(variant.stock_quantity));
    if (value === null || !/^\d+$/.test(value.trim())) return;
    const { error } = await supabase.from("product_variants").update({ stock_quantity: Number(value) }).eq("id", variant.id);
    setMessage(error ? error.message : "Stock ပြင်ပြီးပါပြီ။");
    if (!error) await loadData();
  }

  async function toggleProduct(product: Product) {
    if (!supabase) return;
    const { error } = await supabase.from("products").update({ is_active: !product.is_active }).eq("id", product.id);
    setMessage(error ? error.message : "Product အခြေအနေ ပြောင်းပြီးပါပြီ။");
    if (!error) await loadData();
  }

  async function saveCategory(event: FormEvent) {
    event.preventDefault();
    if (!supabase || !categoryName.trim() || !categorySlug.trim()) return;
    setSaving(true);
    const { error } = await supabase.from("categories").insert({ name: categoryName.trim(), slug: categorySlug.trim().toLowerCase().replace(/\s+/g, "-") });
    setSaving(false);
    setMessage(error ? error.message : "Category ထည့်ပြီးပါပြီ။");
    if (!error) { setCategoryName(""); setCategorySlug(""); await loadData(); }
  }

  async function setOrderStatus(orderId: string, order_status: string) {
    if (!supabase) return;
    const { error } = await supabase.from("orders").update({ order_status }).eq("id", orderId);
    setMessage(error ? error.message : "Order အခြေအနေ ပြောင်းပြီးပါပြီ။");
    if (!error) await loadData();
  }

  if (!isSupabaseConfigured) return <main className="auth-shell"><section className="auth-card"><p className="eyebrow">H3 TRENDS COLLECTION</p><h1>Admin App</h1><p>Supabase ချိတ်ဆက်မှု မပြည့်စုံသေးပါ။ Environment ထဲမှာ VITE_SUPABASE_URL နဲ့ VITE_SUPABASE_ANON_KEY ထည့်ပါ။</p></section></main>;
  if (authLoading) return <main className="auth-shell"><div className="loader">Loading…</div></main>;
  if (!session) return <main className="auth-shell"><form className="auth-card" onSubmit={submitAuth}>
    <p className="eyebrow">H3 TRENDS COLLECTION</p><h1>Admin {authMode === "login" ? "Login" : "Sign up"}</h1>
    <p className="muted">ဆိုင်ပိုင်ရှင်နှင့် ခွင့်ပြုထားသော Admin များအတွက်သာ</p>
    <label>Email<input type="email" value={email} onChange={e => setEmail(e.target.value)} required autoComplete="email" /></label>
    <label>Password<input type="password" value={password} onChange={e => setPassword(e.target.value)} required minLength={6} autoComplete={authMode === "login" ? "current-password" : "new-password"} /></label>
    <button className="primary" disabled={saving}>{saving ? "ခဏစောင့်ပါ…" : authMode === "login" ? "Login ဝင်မယ်" : "Account ဖွင့်မယ်"}</button>
    <button type="button" className="link-button" onClick={() => { setAuthMode(authMode === "login" ? "signup" : "login"); setMessage(""); }}>{authMode === "login" ? "ပထမဆုံး Account ဖွင့်ရန်" : "Login ပြန်ဝင်ရန်"}</button>
    {message && <p className="notice">{message}</p>}
  </form></main>;
  if (checkingRole) return <main className="auth-shell"><div className="loader">Admin ခွင့်ပြုချက် စစ်ဆေးနေသည်…</div></main>;
  if (!isAdmin) return <main className="auth-shell"><section className="auth-card"><p className="eyebrow">H3 TRENDS COLLECTION</p><h1>Admin Access လိုအပ်သည်</h1><p>{message}</p><p className="muted">Supabase SQL Editor မှ ယုံကြည်ရသော ပိုင်ရှင်အကောင့်ကိုသာ role = 'admin' သတ်မှတ်ပါ။</p><button className="primary" onClick={() => supabase?.auth.signOut()}>Sign out</button></section></main>;

  return <div className="app-shell">
    <aside className="sidebar"><div className="logo"><span>H3</span><div><b>TRENDS</b><small>COLLECTION ADMIN</small></div></div>
      <nav>{(["overview", "products", "categories", "orders"] as const).map(key => <button key={key} className={tab === key ? "nav-active" : ""} onClick={() => setTab(key)}>{({ overview: "▦  Overview", products: "□  Products", categories: "◇  Categories", orders: "▤  Orders" })[key]}</button>)}</nav>
      <div className="sidebar-bottom"><span>{session.user.email}</span><button onClick={() => supabase?.auth.signOut()}>Logout</button></div>
    </aside>
    <main className="main">
      <header className="topbar"><div><p className="eyebrow">H3 TRENDS COLLECTION</p><h1>{({ overview: "Dashboard", products: "Product Management", categories: "Categories", orders: "Order Management" })[tab]}</h1></div><button className="secondary" onClick={loadData}>↻ Refresh</button></header>
      {message && <div className="notice-banner"><span>{message}</span><button onClick={() => setMessage("")}>✕</button></div>}
      {loading && <p className="muted">Data ဖတ်နေသည်…</p>}
      {tab === "overview" && <><section className="stats"><article><span>Products</span><strong>{products.length}</strong></article><article><span>Categories</span><strong>{categories.length}</strong></article><article><span>Available Stock</span><strong>{totalStock.toLocaleString()}</strong></article><article><span>Active Orders</span><strong>{pendingOrders}</strong></article></section><section className="panel"><div className="panel-heading"><div><h2>နောက်ဆုံး Order များ</h2><p>COD order များ၏ လက်ရှိအခြေအနေ</p></div><button className="text-button" onClick={() => setTab("orders")}>အားလုံးကြည့်ရန် →</button></div>{orders.slice(0, 5).map(order => <div className="order-line" key={order.id}><div><b>{order.order_number}</b><small>{order.customer_name} · {order.phone}</small></div><strong>{money(order.total_mmk)}</strong><span className="status">{order.order_status}</span></div>)}{orders.length === 0 && <p className="empty">Order မရှိသေးပါ။</p>}</section></>}
      {tab === "products" && <div className="two-column"><section className="panel"><div className="panel-heading"><div><h2>{editingId ? "Product ပြင်ဆင်ရန်" : "Product အသစ်ထည့်ရန်"}</h2><p>အမည်၊ Brand၊ ဈေးနှုန်း၊ ဓာတ်ပုံ၊ Size နဲ့ Stock</p></div></div>
        <form className="form-grid" onSubmit={saveProduct}>
          <label>Product အမည်<input value={productName} onChange={e => setProductName(e.target.value)} required placeholder="ဥပမာ Oversize T-Shirt" /></label>
          <label>Brand<input value={brand} onChange={e => setBrand(e.target.value)} required placeholder="Brand နာမည်" /></label>
          <label>Category<select value={categoryId} onChange={e => setCategoryId(e.target.value)} required><option value="">ရွေးပါ</option>{categories.filter(c => c.is_active).map(c => <option value={c.id} key={c.id}>{c.name}</option>)}</select></label>
          <label>ဈေးနှုန်း (MMK)<input type="number" min="0" step="1" value={price} onChange={e => setPrice(e.target.value)} required placeholder="25000" /></label>
          <label className="full">Description<textarea value={description} onChange={e => setDescription(e.target.value)} rows={3} placeholder="ပစ္စည်းအကြောင်း အသေးစိတ်" /></label>
          <label className="full">Product ဓာတ်ပုံ<input type="file" accept="image/*" multiple onChange={e => setImageFiles(Array.from(e.target.files ?? []))} /><small>ဓာတ်ပုံများကို Supabase Storage ထဲသို့ တင်ပါမည်။</small></label>
          {!editingId && <div className="full variant-editor"><div className="panel-heading"><h3>Size / Color / Stock</h3><button type="button" className="text-button" onClick={() => setVariants(v => [...v, { size: "", color: "", stock_quantity: "0" }])}>+ Add option</button></div>{variants.map((v, i) => <div className="variant-inputs" key={i}><input aria-label="Size" placeholder="Size (M)" value={v.size} onChange={e => setVariants(old => old.map((x, n) => n === i ? { ...x, size: e.target.value } : x))} /><input aria-label="Color" placeholder="Color" value={v.color} onChange={e => setVariants(old => old.map((x, n) => n === i ? { ...x, color: e.target.value } : x))} /><input aria-label="Stock" type="number" min="0" placeholder="Stock" value={v.stock_quantity} onChange={e => setVariants(old => old.map((x, n) => n === i ? { ...x, stock_quantity: e.target.value } : x))} /></div>)}</div>}
          <div className="check-row full"><label><input type="checkbox" checked={active} onChange={e => setActive(e.target.checked)} /> Storefront မှာ ရောင်းမည်</label><label><input type="checkbox" checked={featured} onChange={e => setFeatured(e.target.checked)} /> Featured</label></div>
          <div className="actions full"><button className="primary" disabled={saving}>{saving ? "သိမ်းနေသည်…" : editingId ? "ပြင်ဆင်မှု သိမ်းမယ်" : "Product ထည့်မယ်"}</button>{editingId && <button type="button" className="secondary" onClick={resetProductForm}>မလုပ်တော့ပါ</button>}</div>
        </form></section>
        <section className="panel"><div className="panel-heading"><div><h2>Product စာရင်း</h2><p>{products.length} items</p></div></div>{products.map(product => <article className="product-row" key={product.id}><div className="product-thumb">{product.image_urls?.[0] ? <img src={product.image_urls[0]} alt="" /> : <b>H3</b>}</div><div className="product-info"><b>{product.name}</b><small>{product.brand} · {getCategoryName(product.categories)}</small><strong>{money(product.price_mmk)}</strong><small>{(product.product_variants ?? []).map(v => v.size + (v.color ? "/" + v.color : "") + ": " + v.stock_quantity).join(" · ") || "Variant မရှိ"}</small></div><div className="row-actions"><button className="text-button" onClick={() => editProduct(product)}>Edit</button><button className="text-button" onClick={() => addVariant(product)}>+ Size</button><button className="text-button" onClick={() => toggleProduct(product)}>{product.is_active ? "ပိတ်မယ်" : "ဖွင့်မယ်"}</button></div>{(product.product_variants ?? []).map(v => <button className="stock-chip" key={v.id} onClick={() => changeStock(v)}>{v.size}{v.color ? " · " + v.color : ""} — Stock {v.stock_quantity} (ပြင်ရန်)</button>)}</article>)}{products.length === 0 && <p className="empty">Product မရှိသေးပါ။ အပေါ်က Form မှ စတင်ထည့်နိုင်ပါတယ်။</p>}</section></div>}
      {tab === "categories" && <div className="two-column"><section className="panel"><h2>Category အသစ်ထည့်ရန်</h2><form className="form-grid" onSubmit={saveCategory}><label>Category အမည်<input value={categoryName} onChange={e => setCategoryName(e.target.value)} required placeholder="ဥပမာ T-Shirt" /></label><label>Slug<input value={categorySlug} onChange={e => setCategorySlug(e.target.value)} required placeholder="t-shirt" /></label><button className="primary full" disabled={saving}>Category ထည့်မယ်</button></form></section><section className="panel"><h2>Category စာရင်း</h2>{categories.map(c => <div className="order-line" key={c.id}><div><b>{c.name}</b><small>{c.slug}</small></div><span className="status">{c.is_active ? "Active" : "Hidden"}</span></div>)}</section></div>}
      {tab === "orders" && <section className="panel"><div className="panel-heading"><div><h2>Customer Orders</h2><p>Payment method: Cash on Delivery only</p></div></div>{orders.map(order => <article className="order-card" key={order.id}><div className="order-line"><div><b>{order.order_number}</b><small>{new Date(order.created_at).toLocaleString()}</small></div><strong>{money(order.total_mmk)}</strong><select value={order.order_status} onChange={e => setOrderStatus(order.id, e.target.value)}>{statuses.map(status => <option key={status} value={status}>{status}</option>)}</select></div><p><b>{order.customer_name}</b> · {order.phone}</p><p>{order.delivery_address}</p><p className="muted">COD · {order.payment_status}</p>{(order.order_items ?? []).map((item, i) => <small className="order-item" key={i}>{item.product_name} · {item.selected_size}{item.selected_color ? " / " + item.selected_color : ""} × {item.quantity}</small>)}</article>)}{orders.length === 0 && <p className="empty">Order မရှိသေးပါ။</p>}</section>}
    </main>
  </div>;
}
