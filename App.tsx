import React, { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Image, SafeAreaView, ScrollView, StatusBar, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { isSupabaseConfigured, supabase } from "./src/lib/supabase";

type Variant = { id: string; size: string; color: string; stock_quantity: number };
type Product = { id: string; name: string; brand: string; category: string; price_mmk: number; description: string; image_urls: string[]; variants: Variant[] };
type CartLine = { product: Product; variant: Variant; quantity: number };
type TrackedOrder = { order_number: string; order_status: string; payment_status: string; total_mmk: number; created_at: string; items: { product_name: string; selected_size: string; selected_color: string; quantity: number }[] };
const orderSteps = ["pending", "confirmed", "preparing", "shipped", "delivered"];
const money = (n: number) => n.toLocaleString("en-US") + " Ks";

export default function App() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [category, setCategory] = useState("အားလုံး");
  const [query, setQuery] = useState("");
  const [bag, setBag] = useState<Record<string, CartLine>>({});
  const [selected, setSelected] = useState<Product | null>(null);
  const [selectedVariant, setSelectedVariant] = useState<Variant | null>(null);
  const [tab, setTab] = useState("home");
  const [notice, setNotice] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [orderNumber, setOrderNumber] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [trackingNumber, setTrackingNumber] = useState("");
  const [trackingPhone, setTrackingPhone] = useState("");
  const [trackingLoading, setTrackingLoading] = useState(false);
  const [trackedOrder, setTrackedOrder] = useState<TrackedOrder | null>(null);
  const [trackingMessage, setTrackingMessage] = useState("");

  useEffect(() => {
    let mounted = true;
    async function loadProducts() {
      if (!supabase) {
        if (mounted) { setLoadError("Supabase မချိတ်ဆက်ရသေးပါ။ Build environment ထဲမှာ EXPO_PUBLIC_SUPABASE_URL နဲ့ EXPO_PUBLIC_SUPABASE_ANON_KEY ထည့်ပါ။"); setLoading(false); }
        return;
      }
      const { data, error } = await supabase
        .from("products")
        .select("id,name,brand,description,price_mmk,image_urls,categories(name),product_variants(id,size,color,stock_quantity,is_active)")
        .eq("is_active", true)
        .eq("product_variants.is_active", true)
        .order("created_at", { ascending: false });
      if (!mounted) return;
      if (error) { setLoadError("ပစ္စည်းစာရင်း ဖတ်မရပါ။ Supabase RLS နဲ့ Table ကို စစ်ဆေးပါ။ " + error.message); setProducts([]); }
      else {
        const rows = (data ?? []) as any[];
        const mapped: Product[] = rows.map(row => ({
          id: row.id, name: row.name, brand: row.brand, description: row.description ?? "",
          price_mmk: row.price_mmk, image_urls: row.image_urls ?? [],
          category: row.categories?.name ?? "အခြား",
          variants: (row.product_variants ?? []).filter((v: any) => v.is_active).map((v: any) => ({
            id: v.id, size: v.size, color: v.color ?? "", stock_quantity: v.stock_quantity
          }))
        })).filter(p => p.variants.length > 0);
        setProducts(mapped);
        setLoadError("");
      }
      setLoading(false);
    }
    loadProducts();
    return () => { mounted = false; };
  }, []);

  const categories = useMemo(() => ["အားလုံး", ...Array.from(new Set(products.map(p => p.category)))], [products]);
  const filtered = useMemo(() => products.filter(p =>
    (category === "အားလုံး" || p.category === category) &&
    (p.name + " " + p.brand).toLowerCase().includes(query.toLowerCase())
  ), [products, category, query]);
  const lines = Object.values(bag);
  const count = lines.reduce((n, line) => n + line.quantity, 0);
  const total = lines.reduce((n, line) => n + line.product.price_mmk * line.quantity, 0);

  const add = (product: Product, variant: Variant) => {
    setBag(old => {
      const current = old[variant.id]?.quantity ?? 0;
      if (current >= variant.stock_quantity) return old;
      return { ...old, [variant.id]: { product, variant, quantity: current + 1 } };
    });
    setNotice("");
  };
  const change = (variantId: string, delta: number) => setBag(old => {
    const line = old[variantId];
    if (!line) return old;
    const quantity = Math.max(0, Math.min(line.variant.stock_quantity, line.quantity + delta));
    const next = { ...old };
    if (quantity === 0) delete next[variantId];
    else next[variantId] = { ...line, quantity };
    return next;
  });

  const checkout = async () => {
    if (!customerName.trim() || !phone.trim() || !address.trim()) {
      setNotice("အမည်၊ ဖုန်းနံပါတ်နဲ့ ပို့ဆောင်မယ့်လိပ်စာ ဖြည့်ပေးပါ။"); return;
    }
    if (!lines.length) { setNotice("Shopping Bag ထဲမှာ ပစ္စည်းမရှိသေးပါ။"); return; }
    if (!supabase) { setNotice("Supabase မချိတ်ဆက်ရသေးပါ။"); return; }
    setSubmitting(true); setNotice(""); setOrderNumber("");
    const { data, error } = await supabase.rpc("place_cod_order", {
      p_customer_name: customerName.trim(),
      p_phone: phone.trim(),
      p_delivery_address: address.trim(),
      p_notes: "",
      p_items: lines.map(line => ({ variant_id: line.variant.id, quantity: line.quantity }))
    });
    setSubmitting(false);
    if (error) { setNotice("အော်ဒါမတင်နိုင်ပါ။ Stock သို့မဟုတ် အချက်အလက်ကို စစ်ပြီး ထပ်ကြိုးစားပါ။ " + error.message); return; }
    const result = (Array.isArray(data) ? data[0] : data) as { order_number?: string } | null;
    if (!result?.order_number) { setNotice("အော်ဒါတင်ပြီးကြောင်း အတည်ပြုချက် မရရှိပါ။ Order history ကို စစ်ပါ။"); return; }
    setOrderNumber(result.order_number);
    setTrackingNumber(result.order_number); setTrackingPhone(phone);
    setBag({}); setCustomerName(""); setPhone(""); setAddress("");
    setNotice("အော်ဒါတင်ခြင်း အောင်မြင်ပါပြီ။ ပစ္စည်းလက်ခံချိန်တွင် ငွေသားပေးချေပါ။");
  };

  const lookupOrder = async () => {
    if (!trackingNumber.trim() || !trackingPhone.trim()) { setTrackingMessage("Order Number နဲ့ မှာယူစဉ်သုံးခဲ့တဲ့ ဖုန်းနံပါတ် ဖြည့်ပါ။"); return; }
    if (!supabase) { setTrackingMessage("Supabase ချိတ်ဆက်မှု မရှိပါ။"); return; }
    setTrackingLoading(true); setTrackingMessage(""); setTrackedOrder(null);
    const { data, error } = await supabase.rpc("lookup_cod_order", { p_order_number: trackingNumber.trim(), p_phone: trackingPhone.trim() });
    setTrackingLoading(false);
    if (error) { setTrackingMessage("Order ရှာမရပါ။ နောက်မှ ထပ်ကြိုးစားပါ။ " + error.message); return; }
    const row = (Array.isArray(data) ? data[0] : data) as TrackedOrder | undefined;
    if (!row) { setTrackingMessage("Order မတွေ့ပါ။ Order Number နဲ့ ဖုန်းနံပါတ်ကို ပြန်စစ်ပါ။"); return; }
    setTrackedOrder(row);
  };

  const Header = () => <View style={s.header}>
    <View><Text style={s.brand}>H3 TRENDS</Text><Text style={s.brandSub}>COLLECTION</Text></View>
    <TouchableOpacity style={s.bagButton} onPress={() => setTab("bag")}><Text style={s.bagIcon}>♧</Text><Text style={s.bagCount}>{count}</Text></TouchableOpacity>
  </View>;

  const ProductCard = ({ item }: { item: Product }) => {
    const available = item.variants.some(v => v.stock_quantity > 0);
    return <TouchableOpacity style={s.productCard} disabled={!available} onPress={() => {
      setSelected(item); setSelectedVariant(item.variants.find(v => v.stock_quantity > 0) ?? null);
    }}>
      <View style={s.productVisual}>{item.image_urls?.[0] ? <Image source={{ uri: item.image_urls[0] }} style={s.productImage} resizeMode="cover" /> : <><Text style={s.visualMark}>H3</Text><Text style={s.visualType}>{item.brand.toUpperCase()}</Text></>}
        {!available ? <Text style={s.tag}>SOLD OUT</Text> : null}
      </View>
      <Text style={s.productBrand}>{item.category}</Text><Text style={s.productName}>{item.name}</Text><Text style={s.price}>{money(item.price_mmk)}</Text>
    </TouchableOpacity>;
  };

  return <SafeAreaView style={s.safe}>
    <StatusBar barStyle="dark-content" backgroundColor="#F8F6F1" />
    <Header />
    {tab === "home" ? <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.content}>
      <View style={s.hero}><Text style={s.heroEyebrow}>NEW SEASON · NEW YOU</Text><Text style={s.heroTitle}>ဝတ်ဆင်မှုတိုင်းမှာ{"\n"}ကိုယ့်စတိုင်ကို ဖော်ပြပါ။</Text><Text style={s.heroCopy}>Local brands & everyday essentials</Text><View style={s.heroLine} /><Text style={s.heroFoot}>YOUR STYLE · YOUR TREND</Text></View>
      <View style={s.sectionRow}><Text style={s.sectionTitle}>အမျိုးအစားရွေးပါ</Text><Text style={s.muted}>CATEGORIES</Text></View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips}>
        {categories.map(c => <TouchableOpacity key={c} onPress={() => setCategory(c)} style={[s.chip, category === c && s.chipActive]}><Text style={[s.chipText, category === c && s.chipTextActive]}>{c}</Text></TouchableOpacity>)}
      </ScrollView>
      <View style={s.search}><Text style={s.searchIcon}>⌕</Text><TextInput value={query} onChangeText={setQuery} placeholder="အကျီ၊ Brand ရှာရန်..." placeholderTextColor="#99938A" style={s.searchInput} /></View>
      <View style={s.sectionRow}><Text style={s.sectionTitle}>ရောင်းချနေသော ပစ္စည်းများ</Text><Text style={s.muted}>{filtered.length} ITEMS</Text></View>
      {loading ? <ActivityIndicator style={{ margin: 30 }} color="#92734E" /> : null}
      {!loading && loadError ? <Text style={s.notice}>{loadError}</Text> : null}
      {!loading && !loadError && filtered.length === 0 ? <Text style={s.empty}>လက်ရှိ ရောင်းချနေသော ပစ္စည်း မရှိသေးပါ။</Text> : null}
      <View style={s.grid}>{filtered.map(p => <ProductCard key={p.id} item={p} />)}</View>
      <View style={s.brandStrip}><Text style={s.brandStripTitle}>LOCAL BRANDS WE LOVE</Text><Text style={s.brandNames}>H3 TRENDS COLLECTION</Text></View>
      <Text style={s.disclaimer}>ဈေးနှုန်းနှင့် Stock ကို Store Database မှ တိုက်ရိုက်ရယူထားပါသည်။</Text>
    </ScrollView> : tab === "bag" ? <ScrollView contentContainerStyle={s.content}>
      <Text style={s.pageTitle}>သင့် Shopping Bag</Text>
      {count === 0 ? <Text style={s.empty}>Shopping Bag ထဲမှာ ပစ္စည်းမရှိသေးပါ။</Text> : lines.map(line => <View key={line.variant.id} style={s.bagRow}>
        <View style={s.bagThumb}>{line.product.image_urls?.[0] ? <Image source={{ uri: line.product.image_urls[0] }} style={s.bagImage} resizeMode="cover" /> : <Text style={s.visualMark}>H3</Text>}</View><View style={{ flex: 1 }}>
          <Text style={s.productBrand}>{line.product.brand}</Text><Text style={s.productName}>{line.product.name}</Text>
          <Text style={s.price}>{line.variant.size}{line.variant.color ? " · " + line.variant.color : ""} · {money(line.product.price_mmk)}</Text>
          <View style={s.qty}><TouchableOpacity onPress={() => change(line.variant.id, -1)}><Text style={s.qtyBtn}>−</Text></TouchableOpacity><Text style={s.qtyNum}>{line.quantity}</Text><TouchableOpacity onPress={() => change(line.variant.id, 1)}><Text style={s.qtyBtn}>+</Text></TouchableOpacity><Text style={s.muted}>Stock {line.variant.stock_quantity}</Text></View>
        </View>
      </View>)}
      {count > 0 ? <><View style={s.totalRow}><Text style={s.sectionTitle}>စုစုပေါင်း</Text><Text style={s.total}>{money(total)}</Text></View>
        <Text style={s.sectionTitle}>ပို့ဆောင်ရန် အချက်အလက်</Text>
        <TextInput style={s.field} value={customerName} onChangeText={setCustomerName} placeholder="အမည်" />
        <TextInput style={s.field} value={phone} onChangeText={setPhone} placeholder="ဖုန်းနံပါတ်" keyboardType="phone-pad" />
        <TextInput style={[s.field, s.address]} value={address} onChangeText={setAddress} placeholder="ပို့ဆောင်မည့် လိပ်စာ" multiline />
        <Text style={s.sectionTitle}>ငွေပေးချေမှု</Text><View style={s.codBox}><Text style={s.codTitle}>အိမ်အရောက် ငွေသားချေ (Cash on Delivery)</Text><Text style={s.codCopy}>ပစ္စည်းလက်ခံရရှိချိန်တွင် ငွေသားဖြင့် ပေးချေနိုင်ပါသည်။</Text></View>
        <TouchableOpacity style={[s.primaryButton, submitting && { opacity: 0.6 }]} disabled={submitting} onPress={checkout}><Text style={s.primaryText}>{submitting ? "အော်ဒါတင်နေသည်..." : "COD အော်ဒါတင်မယ်"}</Text></TouchableOpacity>
        {notice ? <Text style={s.notice}>{notice}</Text> : null}{orderNumber ? <Text style={s.orderNumber}>Order Number: {orderNumber}</Text> : null}
      </> : null}
    </ScrollView> : tab === "orders" ? <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled"><Text style={s.pageTitle}>အော်ဒါအခြေအနေ စစ်ရန်</Text><Text style={s.trackingHint}>Order တင်ပြီးရရှိထားတဲ့ Order Number နဲ့ ဖုန်းနံပါတ်ကို ထည့်ပါ။</Text><TextInput style={s.field} value={trackingNumber} onChangeText={setTrackingNumber} placeholder="Order Number (ဥပမာ H3-...)" autoCapitalize="characters" /><TextInput style={s.field} value={trackingPhone} onChangeText={setTrackingPhone} placeholder="မှာယူစဉ်သုံးခဲ့သော ဖုန်းနံပါတ်" keyboardType="phone-pad" /><TouchableOpacity style={[s.primaryButton, trackingLoading && { opacity: 0.6 }]} disabled={trackingLoading} onPress={lookupOrder}><Text style={s.primaryText}>{trackingLoading ? "ရှာဖွေနေသည်..." : "Order အခြေအနေ စစ်မယ်"}</Text></TouchableOpacity>{trackingMessage ? <Text style={s.notice}>{trackingMessage}</Text> : null}{trackedOrder ? <View style={s.trackingCard}><Text style={s.orderNumber}>{trackedOrder.order_number}</Text><Text style={s.trackingTotal}>{money(trackedOrder.total_mmk)}</Text><Text style={s.trackingDate}>မှာယူချိန် {new Date(trackedOrder.created_at).toLocaleString("en-US")}</Text><Text style={s.sectionTitle}>လက်ရှိအခြေအနေ</Text><Text style={s.statusHeadline}>{trackedOrder.order_status === "cancelled" ? "အော်ဒါ ပယ်ဖျက်ထားသည်" : ({ pending: "အော်ဒါ လက်ခံရရှိပါပြီ", confirmed: "အော်ဒါ အတည်ပြုပြီးပါပြီ", preparing: "ပစ္စည်း ပြင်ဆင်နေပါသည်", shipped: "ပစ္စည်း ပို့ဆောင်နေပါသည်", delivered: "ပစ္စည်း ပို့ဆောင်ပြီးပါပြီ" } as Record<string,string>)[trackedOrder.order_status] ?? trackedOrder.order_status}</Text>{trackedOrder.order_status === "cancelled" ? <Text style={s.notice}>ဆိုင်ကို ဆက်သွယ်ပြီး အသေးစိတ် မေးမြန်းနိုင်ပါသည်။</Text> : orderSteps.map((step, index) => { const current = orderSteps.indexOf(trackedOrder.order_status); const done = index <= current; return <View key={step} style={s.timelineRow}><View style={[s.timelineDot, done && s.timelineDotDone]} /><View style={{ flex: 1 }}><Text style={[s.timelineLabel, done && s.timelineLabelDone]}>{({ pending: "အော်ဒါ လက်ခံရရှိ", confirmed: "အတည်ပြုပြီး", preparing: "ပစ္စည်း ပြင်ဆင်နေ", shipped: "ပို့ဆောင်နေ", delivered: "ပို့ဆောင်ပြီး" } as Record<string,string>)[step]}</Text></View><Text style={s.timelineMark}>{done ? "✓" : "○"}</Text></View>; })}<Text style={s.sectionTitle}>မှာယူထားသော ပစ္စည်းများ</Text>{(trackedOrder.items ?? []).map((item, index) => <View key={index} style={s.trackingItem}><Text style={s.trackingItemName}>{item.product_name}</Text><Text style={s.trackingDate}>{item.selected_size}{item.selected_color ? " · " + item.selected_color : ""} · Qty {item.quantity}</Text></View>)}<Text style={s.codCopy}>ငွေပေးချေမှု: အိမ်အရောက် ငွေသားချေ (COD)</Text></View> : null}</ScrollView> : <ScrollView contentContainerStyle={s.content}><Text style={s.pageTitle}>ကျွန်ုပ်၏ အကောင့်</Text><Text style={s.empty}>Guest Checkout ဖြင့် အော်ဒါတင်နိုင်ပါသည်။ အော်ဒါအခြေအနေကို အောက်ပါ Orders မှာ စစ်ဆေးနိုင်ပါသည်။</Text></ScrollView>}
    {selected ? <View style={s.modalBackdrop}><View style={s.modal}>
      <TouchableOpacity style={s.close} onPress={() => setSelected(null)}><Text style={s.closeText}>✕</Text></TouchableOpacity>
      <View style={s.detailVisual}>{selected.image_urls?.[0] ? <Image source={{ uri: selected.image_urls[0] }} style={s.detailImage} resizeMode="cover" /> : <><Text style={s.visualMark}>H3</Text><Text style={s.visualType}>{selected.brand.toUpperCase()}</Text></>}</View>
      <Text style={s.productBrand}>{selected.brand}</Text><Text style={s.detailName}>{selected.name}</Text><Text style={s.total}>{money(selected.price_mmk)}</Text>
      <Text style={s.sectionTitle}>Size / Color ရွေးပါ</Text><View style={s.chips}>{selected.variants.map(v => <TouchableOpacity key={v.id} disabled={v.stock_quantity < 1} onPress={() => setSelectedVariant(v)} style={[s.sizeChip, selectedVariant?.id === v.id && s.chipActive, v.stock_quantity < 1 && { opacity: 0.35 }]}><Text style={[s.chipText, selectedVariant?.id === v.id && s.chipTextActive]}>{v.size}{v.color ? " / " + v.color : ""} ({v.stock_quantity})</Text></TouchableOpacity>)}</View>
      <TouchableOpacity style={s.primaryButton} disabled={!selectedVariant || selectedVariant.stock_quantity < 1} onPress={() => { if (selectedVariant) add(selected, selectedVariant); setSelected(null); }}><Text style={s.primaryText}>Shopping Bag ထဲထည့်မယ်</Text></TouchableOpacity>
    </View></View> : null}
    <View style={s.bottomNav}>{[["home", "⌂", "ပင်မ"], ["orders", "◷", "အော်ဒါ"], ["bag", "▢", "အိတ်"], ["account", "○", "အကောင့်"]].map(([key, icon, label]) => <TouchableOpacity key={key} onPress={() => setTab(key)} style={s.navItem}><Text style={[s.navIcon, tab === key && s.navActive]}>{icon}</Text><Text style={[s.navLabel, tab === key && s.navActive]}>{label}{key === "bag" && count ? " (" + count + ")" : ""}</Text></TouchableOpacity>)}</View>
  </SafeAreaView>;
}

const s = StyleSheet.create({
 safe:{flex:1,backgroundColor:"#F8F6F1"},header:{height:70,paddingHorizontal:22,flexDirection:"row",alignItems:"center",justifyContent:"space-between",borderBottomWidth:1,borderColor:"#EAE6DE"},
 brand:{fontSize:21,letterSpacing:3,fontWeight:"800",color:"#211F1B"},brandSub:{fontSize:9,letterSpacing:5,color:"#9C8057",marginTop:2},bagButton:{borderWidth:1,borderColor:"#D8D0C3",borderRadius:22,width:42,height:42,alignItems:"center",justifyContent:"center",flexDirection:"row"},bagIcon:{fontSize:20,color:"#25221E"},bagCount:{fontSize:10,color:"#9A7950",fontWeight:"700"},
 content:{padding:20,paddingBottom:35},hero:{backgroundColor:"#211F1B",borderRadius:18,padding:23,minHeight:210,justifyContent:"center"},heroEyebrow:{color:"#C5A77C",letterSpacing:2,fontSize:9,fontWeight:"700"},heroTitle:{color:"#F8F2E8",fontSize:24,lineHeight:34,fontWeight:"700",marginTop:14},heroCopy:{color:"#D2C9BB",fontSize:12,marginTop:12},heroLine:{height:1,backgroundColor:"#806B4F",width:48,marginTop:17},heroFoot:{color:"#C5A77C",fontSize:9,letterSpacing:2,marginTop:12},
 sectionRow:{flexDirection:"row",alignItems:"center",justifyContent:"space-between",marginTop:27,marginBottom:13},sectionTitle:{fontSize:15,fontWeight:"700",color:"#25221E"},muted:{color:"#9C958A",fontSize:9,letterSpacing:1},chips:{flexDirection:"row",gap:8,paddingBottom:3,flexWrap:"wrap"},chip:{paddingHorizontal:16,paddingVertical:10,borderRadius:22,borderWidth:1,borderColor:"#DED8CE"},chipActive:{backgroundColor:"#211F1B",borderColor:"#211F1B"},chipText:{color:"#5F5A52",fontSize:12},chipTextActive:{color:"#FFF9F0"},
 search:{height:46,backgroundColor:"#EFEBE4",borderRadius:4,marginTop:18,flexDirection:"row",alignItems:"center",paddingHorizontal:13},searchIcon:{fontSize:23,color:"#8B8377"},searchInput:{flex:1,marginLeft:8,fontSize:13,color:"#28251F"},
 grid:{flexDirection:"row",flexWrap:"wrap",justifyContent:"space-between"},productCard:{width:"48%",marginBottom:20,backgroundColor:"#FFFDF9",borderRadius:14,padding:7,overflow:"hidden"},productVisual:{height:190,justifyContent:"center",alignItems:"center",position:"relative",backgroundColor:"#EAE5DC",borderRadius:12,overflow:"hidden"},productImage:{width:"100%",height:"100%"},bagImage:{width:"100%",height:"100%"},detailImage:{width:"100%",height:"100%"},visualMark:{fontSize:43,fontWeight:"900",letterSpacing:4,color:"#A69A87"},visualType:{fontSize:8,letterSpacing:2,color:"#766E62",marginTop:4},tag:{position:"absolute",top:10,left:10,backgroundColor:"#211F1B",color:"#F4EADB",paddingHorizontal:8,paddingVertical:5,fontSize:8,letterSpacing:1},productBrand:{color:"#9B805D",fontSize:10,marginTop:9,letterSpacing:1},productName:{color:"#27241F",fontSize:13,fontWeight:"600",marginTop:4},price:{color:"#28251F",fontWeight:"700",fontSize:12,marginTop:6},brandStrip:{backgroundColor:"#EDE8DF",padding:18,marginTop:8,alignItems:"center"},brandStripTitle:{color:"#8C785B",letterSpacing:2,fontSize:9,fontWeight:"700"},brandNames:{color:"#29251F",letterSpacing:1,fontSize:10,marginTop:10},disclaimer:{color:"#999187",fontSize:10,lineHeight:16,marginTop:18},
 bottomNav:{height:65,backgroundColor:"#FFFDF9",borderTopWidth:1,borderColor:"#EAE6DE",flexDirection:"row",justifyContent:"space-around",alignItems:"center"},navItem:{alignItems:"center",minWidth:65},navIcon:{fontSize:19,color:"#A49B8F"},navLabel:{fontSize:9,color:"#A49B8F",marginTop:3},navActive:{color:"#92734E",fontWeight:"800"},
 pageTitle:{fontSize:23,fontWeight:"800",color:"#211F1B",marginBottom:20},empty:{color:"#827B70",fontSize:13,lineHeight:22,marginTop:25},bagRow:{flexDirection:"row",gap:14,paddingVertical:15,borderBottomWidth:1,borderColor:"#E8E2D8"},bagThumb:{width:88,height:105,backgroundColor:"#EAE5DC",alignItems:"center",justifyContent:"center",overflow:"hidden",borderRadius:10},qty:{flexDirection:"row",alignItems:"center",gap:17,marginTop:10},qtyBtn:{fontSize:19,color:"#6F5A3E"},qtyNum:{fontSize:12,fontWeight:"700"},totalRow:{flexDirection:"row",justifyContent:"space-between",marginVertical:22,paddingTop:15,borderTopWidth:1,borderColor:"#DED8CE"},total:{fontSize:18,color:"#96764F",fontWeight:"800",marginVertical:10},field:{borderWidth:1,borderColor:"#DED8CE",backgroundColor:"#FFFDF9",borderRadius:4,padding:13,marginTop:10,fontSize:13,color:"#29251F"},codBox:{borderWidth:1,borderColor:"#9B805D",backgroundColor:"#F0EBE2",padding:15,marginTop:10,borderRadius:4},codTitle:{color:"#302C26",fontSize:13,fontWeight:"700"},codCopy:{color:"#746B5F",fontSize:11,marginTop:7,lineHeight:17},address:{height:75,textAlignVertical:"top"},primaryButton:{backgroundColor:"#211F1B",padding:16,alignItems:"center",marginTop:20,borderRadius:4},primaryText:{color:"#FFF9F0",fontSize:13,fontWeight:"700"},notice:{color:"#8C6841",fontSize:12,marginTop:12,lineHeight:18},orderNumber:{fontSize:16,fontWeight:"800",color:"#3D7654",marginTop:10},trackingHint:{fontSize:12,color:"#827B70",lineHeight:19,marginBottom:8},trackingCard:{backgroundColor:"#FFFDF9",borderRadius:16,padding:18,marginTop:22,borderWidth:1,borderColor:"#E8E2D8"},trackingTotal:{fontSize:20,fontWeight:"800",color:"#96764F",marginTop:8},trackingDate:{fontSize:11,color:"#8C857A",marginTop:5,marginBottom:14},statusHeadline:{fontSize:16,fontWeight:"800",color:"#302C26",marginTop:10,marginBottom:12},timelineRow:{flexDirection:"row",alignItems:"center",paddingVertical:9,borderBottomWidth:1,borderColor:"#F0ECE5",gap:10},timelineDot:{width:11,height:11,borderRadius:6,borderWidth:1.5,borderColor:"#BDB5A9"},timelineDotDone:{backgroundColor:"#92734E",borderColor:"#92734E"},timelineLabel:{fontSize:12,color:"#A49B8F"},timelineLabelDone:{color:"#302C26",fontWeight:"700"},timelineMark:{fontSize:13,color:"#92734E"},trackingItem:{paddingVertical:10,borderBottomWidth:1,borderColor:"#F0ECE5"},trackingItemName:{fontSize:13,color:"#302C26",fontWeight:"700"},
 modalBackdrop:{position:"absolute",top:0,bottom:65,left:0,right:0,backgroundColor:"rgba(20,18,15,0.55)",justifyContent:"flex-end"},modal:{backgroundColor:"#F8F6F1",padding:22,borderTopLeftRadius:18,borderTopRightRadius:18},close:{alignSelf:"flex-end",padding:5},closeText:{fontSize:18,color:"#5B554B"},detailVisual:{height:170,backgroundColor:"#EAE5DC",alignItems:"center",justifyContent:"center",marginBottom:12},detailName:{fontSize:20,color:"#25221E",fontWeight:"800",marginTop:4},sizeChip:{borderWidth:1,borderColor:"#D8D0C3",paddingHorizontal:16,paddingVertical:10,marginTop:10}
});
