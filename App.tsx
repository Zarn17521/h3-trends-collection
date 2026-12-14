import React, { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Image, SafeAreaView, ScrollView, StatusBar, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { isSupabaseConfigured, supabase } from "./src/lib/supabase";

type Variant = { id: string; size: string; color: string; stock_quantity: number };
type Product = { id: string; name: string; brand: string; category: string; price_mmk: number; description: string; image_urls: string[]; variants: Variant[] };
type CartLine = { product: Product; variant: Variant; quantity: number };
type TrackedOrder = { order_number: string; order_status: string; payment_status: string; total_mmk: number; created_at: string; items: { product_name: string; selected_size: string; selected_color: string; quantity: number }[] };
const orderSteps = ["pending", "confirmed", "preparing", "shipped", "delivered"];
const money = (n: number) => n.toLocaleString("en-US") + " Ks";
function styleOverrides<T extends object>(value: T): T { return value; }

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
    <View style={s.brandLockup}><View style={s.brandMark}><Text style={s.brandMarkText}>H3</Text></View><View><Text style={s.brand}>H3 TRENDS</Text><Text style={s.brandSub}>COLLECTION</Text></View></View>
    <TouchableOpacity style={s.bagButton} onPress={() => setTab("bag")}><Text style={s.bagIcon}>▢</Text>{count > 0 ? <View style={s.bagBadge}><Text style={s.bagBadgeText}>{count}</Text></View> : null}</TouchableOpacity>
  </View>;

  const ProductCard = ({ item }: { item: Product }) => {
    const available = item.variants.some(v => v.stock_quantity > 0);
    return <TouchableOpacity style={s.productCard} disabled={!available} onPress={() => {
      setSelected(item); setSelectedVariant(item.variants.find(v => v.stock_quantity > 0) ?? null);
    }}>
      <View style={s.productVisual}>{item.image_urls?.[0] ? <Image source={{ uri: item.image_urls[0] }} style={s.productImage} resizeMode="cover" /> : <View style={s.imageFallback}><Text style={s.visualMark}>H3</Text><Text style={s.visualType}>{item.brand.toUpperCase()}</Text></View>}
        {!available ? <Text style={s.tag}>ပစ္စည်းပြတ်</Text> : <Text style={s.stockTag}>In stock</Text>}
      </View>
      <View style={s.productInfo}><Text style={s.productBrand}>{item.brand || item.category}</Text><Text numberOfLines={2} style={s.productName}>{item.name}</Text><Text style={s.price}>{money(item.price_mmk)}</Text><Text style={s.productMeta}>{item.category} · {available ? "ရရှိနိုင်သည်" : "မရရှိနိုင်ပါ"}</Text></View>
    </TouchableOpacity>;
  };

  return <SafeAreaView style={s.safe}>
    <StatusBar barStyle="dark-content" backgroundColor="#F8F6F1" />
    <Header />
    {tab === "home" ? <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.content}>
      <View style={s.search}><Text style={s.searchIcon}>⌕</Text><TextInput value={query} onChangeText={setQuery} placeholder="ပစ္စည်း၊ Brand၊ အမျိုးအစား ရှာရန်..." placeholderTextColor="#8A9099" style={s.searchInput} returnKeyType="search" /></View>
      <View style={s.deliveryStrip}><Text style={s.deliveryIcon}>⌖</Text><Text style={s.deliveryText}>H3 Trends Collection <Text style={s.deliveryStrong}>· COD ဖြင့် အိမ်အရောက်ပို့ဆောင်ပေးသည်</Text></Text></View>
      <View style={s.hero}><View style={s.heroContent}><Text style={s.heroEyebrow}>H3 TRENDS COLLECTION</Text><Text style={s.heroTitle}>သင့်စတိုင်အသစ်{"\n"}ဒီမှာ စတင်လိုက်ပါ။</Text><Text style={s.heroCopy}>နေ့စဉ်ဝတ်ဆင်မှုအတွက် ရွေးချယ်စရာများ</Text><TouchableOpacity style={s.heroButton} onPress={() => { setCategory("အားလုံး"); setQuery(""); }}><Text style={s.heroButtonText}>ယခုပဲ ရှာဖွေမယ်  ›</Text></TouchableOpacity></View><View style={s.heroOrb}><Text style={s.heroOrbText}>H3</Text></View></View>
      <View style={s.sectionRow}><Text style={s.sectionTitle}>အမျိုးအစားများ</Text><Text style={s.muted}>CATEGORIES</Text></View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips}>
        {categories.map(c => <TouchableOpacity key={c} onPress={() => setCategory(c)} style={[s.chip, category === c && s.chipActive]}><Text style={[s.chipText, category === c && s.chipTextActive]}>{c}</Text></TouchableOpacity>)}
      </ScrollView>
      <View style={s.sectionRow}><Text style={s.sectionTitle}>{category === "အားလုံး" ? "သင့်အတွက် ရွေးချယ်ထားသည်" : category}</Text><Text style={s.muted}>{filtered.length} ITEMS</Text></View>
      {loading ? <ActivityIndicator style={{ margin: 30 }} color="#92734E" /> : null}
      {!loading && loadError ? <Text style={s.notice}>{loadError}</Text> : null}
      {!loading && !loadError && filtered.length === 0 ? <Text style={s.empty}>လက်ရှိ ရောင်းချနေသော ပစ္စည်း မရှိသေးပါ။</Text> : null}
      <View style={s.grid}>{filtered.map(p => <ProductCard key={p.id} item={p} />)}</View>
      <View style={s.trustStrip}><View style={s.trustItem}><Text style={s.trustIcon}>✓</Text><Text style={s.trustText}>ယုံကြည်စိတ်ချရသော ဝယ်ယူမှု</Text></View><View style={s.trustItem}><Text style={s.trustIcon}>₭</Text><Text style={s.trustText}>အိမ်အရောက် ငွေချေ</Text></View></View>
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
    <View style={s.bottomNav}>{[["home", "⌂", "ပင်မ"], ["orders", "◷", "အော်ဒါ"], ["bag", "▢", "Cart"], ["account", "○", "အကောင့်"]].map(([key, icon, label]) => <TouchableOpacity key={key} onPress={() => setTab(key)} style={[s.navItem, tab === key && s.navItemActive]}><Text style={[s.navIcon, tab === key && s.navActive]}>{icon}</Text><Text style={[s.navLabel, tab === key && s.navActive]}>{label}{key === "bag" && count ? " (" + count + ")" : ""}</Text></TouchableOpacity>)}</View>
  </SafeAreaView>;
}

const s = StyleSheet.create({
 safe:{flex:1,backgroundColor:"#F4F5F7"},
 header:{height:66,paddingHorizontal:18,flexDirection:"row",alignItems:"center",justifyContent:"space-between",backgroundColor:"#FFFFFF",borderBottomWidth:1,borderColor:"#E8EAF0"},
 brandLockup:{flexDirection:"row",alignItems:"center",gap:9},brandMark:{width:38,height:38,borderRadius:11,backgroundColor:"#17243A",alignItems:"center",justifyContent:"center"},brandMarkText:{fontSize:17,fontWeight:"900",color:"#FFFFFF"},brand:{fontSize:16,letterSpacing:1.3,fontWeight:"900",color:"#17243A"},brandSub:{fontSize:8,letterSpacing:3.2,color:"#A47B42",marginTop:2},
 bagButton:{width:43,height:43,borderRadius:13,backgroundColor:"#F1F3F6",alignItems:"center",justifyContent:"center"},bagIcon:{fontSize:21,color:"#17243A"},bagBadge:{position:"absolute",right:-3,top:-3,minWidth:18,height:18,paddingHorizontal:4,borderRadius:10,backgroundColor:"#D68A35",alignItems:"center",justifyContent:"center"},bagBadgeText:{fontSize:10,color:"#FFFFFF",fontWeight:"900"},
 content:{paddingHorizontal:16,paddingTop:13,paddingBottom:30},search:{height:48,backgroundColor:"#FFFFFF",borderRadius:13,marginBottom:9,flexDirection:"row",alignItems:"center",paddingHorizontal:14,borderWidth:1,borderColor:"#E2E6EC"},searchIcon:{fontSize:24,color:"#5D6878"},searchInput:{flex:1,marginLeft:9,fontSize:13,color:"#202B3C"},deliveryStrip:{height:34,flexDirection:"row",alignItems:"center",marginBottom:12,paddingHorizontal:3},deliveryIcon:{fontSize:18,color:"#A47B42",marginRight:7},deliveryText:{fontSize:10,color:"#657184"},deliveryStrong:{fontWeight:"700",color:"#344258"},
 hero:{backgroundColor:"#17243A",borderRadius:18,padding:20,minHeight:190,justifyContent:"center",overflow:"hidden",flexDirection:"row",alignItems:"center"},heroContent:{flex:1,zIndex:1},heroEyebrow:{color:"#E1B875",letterSpacing:1.4,fontSize:9,fontWeight:"800"},heroTitle:{color:"#FFFFFF",fontSize:22,lineHeight:31,fontWeight:"900",marginTop:11},heroCopy:{color:"#D2D9E4",fontSize:11,marginTop:9},heroButton:{alignSelf:"flex-start",backgroundColor:"#E5A34E",paddingHorizontal:14,paddingVertical:10,borderRadius:9,marginTop:15},heroButtonText:{color:"#17243A",fontSize:11,fontWeight:"900"},heroOrb:{width:94,height:94,borderRadius:47,backgroundColor:"#263B5A",borderWidth:1,borderColor:"#64758E",alignItems:"center",justifyContent:"center",marginLeft:5},heroOrbText:{fontSize:35,fontWeight:"900",letterSpacing:2,color:"#E1B875"},
 sectionRow:{flexDirection:"row",alignItems:"center",justifyContent:"space-between",marginTop:23,marginBottom:12},sectionTitle:{fontSize:15,fontWeight:"900",color:"#1B293D"},muted:{color:"#8B95A4",fontSize:9,letterSpacing:1,fontWeight:"700"},chips:{flexDirection:"row",gap:8,paddingBottom:3,paddingRight:10},chip:{paddingHorizontal:16,paddingVertical:10,borderRadius:20,borderWidth:1,borderColor:"#DDE2E9",backgroundColor:"#FFFFFF"},chipActive:{backgroundColor:"#17243A",borderColor:"#17243A"},chipText:{color:"#596579",fontSize:12,fontWeight:"600"},chipTextActive:{color:"#FFFFFF",fontWeight:"800"},
 grid:{flexDirection:"row",flexWrap:"wrap",justifyContent:"space-between"},productCard:{width:"48.5%",marginBottom:14,backgroundColor:"#FFFFFF",borderRadius:15,padding:7,overflow:"hidden",borderWidth:1,borderColor:"#E9ECF1"},productVisual:{height:174,justifyContent:"center",alignItems:"center",position:"relative",backgroundColor:"#EEF0F3",borderRadius:11,overflow:"hidden"},productImage:{width:"100%",height:"100%"},imageFallback:{flex:1,width:"100%",alignItems:"center",justifyContent:"center"},visualMark:{fontSize:40,fontWeight:"900",letterSpacing:4,color:"#A5ACB7"},visualType:{fontSize:8,letterSpacing:2,color:"#778294",marginTop:4},tag:{position:"absolute",top:8,left:8,backgroundColor:"#687386",color:"#FFFFFF",overflow:"hidden",borderRadius:5,paddingHorizontal:7,paddingVertical:5,fontSize:8,fontWeight:"800"},stockTag:{position:"absolute",top:8,left:8,backgroundColor:"#E6F3EA",color:"#287447",overflow:"hidden",borderRadius:5,paddingHorizontal:7,paddingVertical:5,fontSize:8,fontWeight:"800"},productInfo:{paddingHorizontal:4,paddingBottom:5},productBrand:{color:"#A47B42",fontSize:9,marginTop:9,letterSpacing:.6,fontWeight:"800"},productName:{color:"#263247",fontSize:12,fontWeight:"700",marginTop:5,minHeight:34,lineHeight:17},price:{color:"#17243A",fontWeight:"900",fontSize:14,marginTop:7},productMeta:{color:"#8993A1",fontSize:9,marginTop:5},trustStrip:{backgroundColor:"#FFFFFF",borderRadius:13,padding:14,marginTop:7,flexDirection:"row",justifyContent:"space-around",borderWidth:1,borderColor:"#E9ECF1"},trustItem:{alignItems:"center",gap:5},trustIcon:{fontSize:16,color:"#2D8050",fontWeight:"900"},trustText:{fontSize:9,color:"#687386",fontWeight:"600"},disclaimer:{color:"#999187",fontSize:10,lineHeight:16,marginTop:18},
 bottomNav:{height:68,backgroundColor:"#FFFFFF",borderTopWidth:1,borderColor:"#E8EAF0",flexDirection:"row",justifyContent:"space-around",alignItems:"center",paddingHorizontal:6},navItem:{alignItems:"center",justifyContent:"center",minWidth:66,height:52,borderRadius:13,paddingHorizontal:8},navItemActive:{backgroundColor:"#F0F3F7"},navIcon:{fontSize:20,color:"#8D97A5"},navLabel:{fontSize:9,color:"#8D97A5",marginTop:3,fontWeight:"600"},navActive:{color:"#17243A",fontWeight:"900"},
 pageTitle:{fontSize:23,fontWeight:"900",color:"#17243A",marginBottom:20},empty:{color:"#827B70",fontSize:13,lineHeight:22,marginTop:25},bagRow:{flexDirection:"row",gap:14,paddingVertical:15,borderBottomWidth:1,borderColor:"#E8EAF0"},bagThumb:{width:88,height:105,backgroundColor:"#EEF0F3",alignItems:"center",justifyContent:"center",overflow:"hidden",borderRadius:10},bagImage:{width:"100%",height:"100%"},qty:{flexDirection:"row",alignItems:"center",gap:17,marginTop:10},qtyBtn:{fontSize:19,color:"#6F5A3E"},qtyNum:{fontSize:12,fontWeight:"700"},totalRow:{flexDirection:"row",justifyContent:"space-between",marginVertical:22,paddingTop:15,borderTopWidth:1,borderColor:"#DED8CE"},total:{fontSize:18,color:"#96764F",fontWeight:"800",marginVertical:10},field:{borderWidth:1,borderColor:"#DDE2E9",backgroundColor:"#FFFFFF",borderRadius:11,padding:14,marginTop:10,fontSize:13,color:"#29251F"},codBox:{borderWidth:1,borderColor:"#D7C49F",backgroundColor:"#FBF7EE",padding:15,marginTop:10,borderRadius:12},codTitle:{color:"#302C26",fontSize:13,fontWeight:"700"},codCopy:{color:"#746B5F",fontSize:11,marginTop:7,lineHeight:17},address:{height:75,textAlignVertical:"top"},primaryButton:{backgroundColor:"#17243A",padding:16,alignItems:"center",marginTop:20,borderRadius:11},primaryText:{color:"#FFFFFF",fontSize:13,fontWeight:"800"},notice:{color:"#8C6841",fontSize:12,marginTop:12,lineHeight:18},orderNumber:{fontSize:16,fontWeight:"800",color:"#287447",marginTop:10},trackingHint:{fontSize:12,color:"#827B70",lineHeight:19,marginBottom:8},trackingCard:{backgroundColor:"#FFFFFF",borderRadius:16,padding:18,marginTop:22,borderWidth:1,borderColor:"#E8EAF0"},trackingTotal:{fontSize:20,fontWeight:"800",color:"#96764F",marginTop:8},trackingDate:{fontSize:11,color:"#8C857A",marginTop:5,marginBottom:14},statusHeadline:{fontSize:16,fontWeight:"800",color:"#302C26",marginTop:10,marginBottom:12},timelineRow:{flexDirection:"row",alignItems:"center",paddingVertical:9,borderBottomWidth:1,borderColor:"#F0ECE5",gap:10},timelineDot:{width:11,height:11,borderRadius:6,borderWidth:1.5,borderColor:"#BDB5A9"},timelineDotDone:{backgroundColor:"#92734E",borderColor:"#92734E"},timelineLabel:{fontSize:12,color:"#A49B8F"},timelineLabelDone:{color:"#302C26",fontWeight:"700"},timelineMark:{fontSize:13,color:"#92734E"},trackingItem:{paddingVertical:10,borderBottomWidth:1,borderColor:"#F0ECE5"},trackingItemName:{fontSize:13,color:"#302C26",fontWeight:"700"},
 modalBackdrop:{position:"absolute",top:0,bottom:68,left:0,right:0,backgroundColor:"rgba(15,24,39,0.58)",justifyContent:"flex-end"},modal:{backgroundColor:"#F4F5F7",padding:20,borderTopLeftRadius:22,borderTopRightRadius:22},close:{alignSelf:"flex-end",padding:5},closeText:{fontSize:18,color:"#5B554B"},detailVisual:{height:230,backgroundColor:"#EEF0F3",alignItems:"center",justifyContent:"center",marginBottom:12,borderRadius:14,overflow:"hidden"},detailImage:{width:"100%",height:"100%"},detailName:{fontSize:20,color:"#17243A",fontWeight:"900",marginTop:4},sizeChip:{borderWidth:1,borderColor:"#D8D0C3",paddingHorizontal:16,paddingVertical:10,marginTop:10},

 ...styleOverrides({
 /* Premium storefront polish: navy structure, warm shopping accent, cleaner cards */
 safe:{flex:1,backgroundColor:"#F3F5F8"},
 header:{height:68,paddingHorizontal:18,backgroundColor:"#17243A",borderBottomWidth:0},
 brand:{fontSize:16,letterSpacing:1.5,fontWeight:"900",color:"#FFFFFF"},
 brandSub:{fontSize:8,letterSpacing:3.2,color:"#F2A23A",marginTop:2},
 brandMark:{width:39,height:39,borderRadius:12,backgroundColor:"#F2A23A",alignItems:"center",justifyContent:"center"},
 brandMarkText:{fontSize:17,fontWeight:"900",color:"#17243A"},
 bagButton:{width:43,height:43,borderRadius:13,backgroundColor:"#263B58",alignItems:"center",justifyContent:"center"},
 bagIcon:{fontSize:21,color:"#FFFFFF"},
 search:{height:50,backgroundColor:"#FFFFFF",borderRadius:14,marginBottom:9,flexDirection:"row",alignItems:"center",paddingHorizontal:15,borderWidth:1,borderColor:"#DDE3EB"},
 searchInput:{flex:1,marginLeft:9,fontSize:13,color:"#202B3C"},
 hero:{backgroundColor:"#17243A",borderRadius:19,padding:21,minHeight:198,justifyContent:"center",overflow:"hidden",flexDirection:"row",alignItems:"center",borderWidth:1,borderColor:"#263B58"},
 heroOrb:{width:100,height:100,borderRadius:50,backgroundColor:"#263B58",borderWidth:2,borderColor:"#F2A23A",alignItems:"center",justifyContent:"center",marginLeft:5},
 heroOrbText:{fontSize:35,fontWeight:"900",letterSpacing:2,color:"#F2A23A"},
 heroButton:{alignSelf:"flex-start",backgroundColor:"#F2A23A",paddingHorizontal:15,paddingVertical:11,borderRadius:10,marginTop:15},
 heroButtonText:{color:"#17243A",fontSize:11,fontWeight:"900"},
 sectionTitle:{fontSize:16,fontWeight:"900",color:"#17243A"},
 chipActive:{backgroundColor:"#F2A23A",borderColor:"#F2A23A"},
 chipTextActive:{color:"#17243A",fontWeight:"900"},
 productCard:{width:"48.5%",marginBottom:14,backgroundColor:"#FFFFFF",borderRadius:16,padding:7,overflow:"hidden",borderWidth:1,borderColor:"#E5E9EF"},
 productVisual:{height:184,justifyContent:"center",alignItems:"center",position:"relative",backgroundColor:"#F0F2F5",borderRadius:12,overflow:"hidden"},
 productImage:{width:"100%",height:"100%"},
 price:{color:"#B45F13",fontWeight:"900",fontSize:15,marginTop:7},
 stockTag:{position:"absolute",top:8,left:8,backgroundColor:"#E9F5EC",color:"#287447",overflow:"hidden",borderRadius:6,paddingHorizontal:8,paddingVertical:5,fontSize:8,fontWeight:"800"},
 bottomNav:{height:72,backgroundColor:"#FFFFFF",borderTopWidth:1,borderColor:"#E4E8EE",flexDirection:"row",justifyContent:"space-around",alignItems:"center",paddingHorizontal:6,paddingBottom:4},
 navItemActive:{backgroundColor:"#FFF3E5"},
 navActive:{color:"#B45F13",fontWeight:"900"},
 primaryButton:{backgroundColor:"#F2A23A",padding:16,alignItems:"center",marginTop:20,borderRadius:12},
 primaryText:{color:"#17243A",fontSize:13,fontWeight:"900"},
 bagThumb:{width:92,height:108,backgroundColor:"#F0F2F5",alignItems:"center",justifyContent:"center",overflow:"hidden",borderRadius:12},
 trackingCard:{backgroundColor:"#FFFFFF",borderRadius:17,padding:18,marginTop:22,borderWidth:1,borderColor:"#E5E9EF"},
 modal:{backgroundColor:"#FFFFFF",padding:20,borderTopLeftRadius:24,borderTopRightRadius:24},
 detailVisual:{height:245,backgroundColor:"#F0F2F5",alignItems:"center",justifyContent:"center",marginBottom:12,borderRadius:16,overflow:"hidden"},
 sizeChip:{borderWidth:1,borderColor:"#D8DEE7",paddingHorizontal:16,paddingVertical:10,marginTop:10,borderRadius:10}

 })
});
