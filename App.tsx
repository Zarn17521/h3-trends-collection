import React, { useMemo, useState } from "react";
import { SafeAreaView, ScrollView, StatusBar, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";

type Product = { id: string; name: string; brand: string; category: string; price: number; color: string; sizes: string[]; tag?: string };
const PRODUCTS: Product[] = [
  { id: "p1", name: "Everyday Cotton Tee", brand: "Sis Burma", category: "အမျိုးသမီး", price: 28000, color: "Cream", sizes: ["S", "M", "L"], tag: "NEW" },
  { id: "p2", name: "Classic Oversized Tee", brand: "NRF", category: "အမျိုးသား", price: 32000, color: "Black", sizes: ["M", "L", "XL"], tag: "POPULAR" },
  { id: "p3", name: "Relaxed Fit Shirt", brand: "H3 Basics", category: "အမျိုးသမီး", price: 39000, color: "White", sizes: ["S", "M", "L"] },
  { id: "p4", name: "Daily Streetwear Tee", brand: "NRF", category: "အမျိုးသား", price: 35000, color: "Charcoal", sizes: ["M", "L", "XL"] },
  { id: "p5", name: "Soft Lounge Top", brand: "Sis Burma", category: "အမျိုးသမီး", price: 26000, color: "Sand", sizes: ["S", "M", "L"] },
  { id: "p6", name: "Essential Polo", brand: "H3 Basics", category: "အမျိုးသား", price: 42000, color: "Navy", sizes: ["M", "L", "XL"], tag: "NEW" }
];
const money = (n: number) => n.toLocaleString("en-US") + " Ks";
const categories = ["အားလုံး", "အမျိုးသမီး", "အမျိုးသား"];

export default function App() {
  const [category, setCategory] = useState("အားလုံး");
  const [query, setQuery] = useState("");
  const [bag, setBag] = useState<Record<string, number>>({});
  const [selected, setSelected] = useState<Product | null>(null);
  const [size, setSize] = useState("M");
  const [tab, setTab] = useState("home");
  const [notice, setNotice] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");

  const filtered = useMemo(() => PRODUCTS.filter(p =>
    (category === "အားလုံး" || p.category === category) &&
    (p.name + p.brand).toLowerCase().includes(query.toLowerCase())
  ), [category, query]);
  const count = Object.values(bag).reduce((a, b) => a + b, 0);
  const total = PRODUCTS.reduce((sum, p) => sum + p.price * (bag[p.id] || 0), 0);
  const add = (id: string) => setBag(old => ({ ...old, [id]: (old[id] || 0) + 1 }));
  const change = (id: string, delta: number) => setBag(old => {
    const next = { ...old, [id]: Math.max(0, (old[id] || 0) + delta) };
    if (!next[id]) delete next[id];
    return next;
  });
  const checkout = () => {
    if (!customerName.trim() || !phone.trim() || !address.trim()) {
      setNotice("အမည်၊ ဖုန်းနံပါတ်နဲ့ ပို့ဆောင်မယ့်လိပ်စာ ဖြည့်ပေးပါ။");
      return;
    }
    setNotice("COD အော်ဒါ Preview အောင်မြင်ပါပြီ။ Backend မချိတ်ရသေးတဲ့အတွက် အော်ဒါကို ဆိုင်ထံ မပို့ရသေးပါ။");
  };

  const Header = () => <View style={s.header}>
    <View><Text style={s.brand}>H3 TRENDS</Text><Text style={s.brandSub}>COLLECTION</Text></View>
    <TouchableOpacity style={s.bagButton} onPress={() => setTab("bag")}><Text style={s.bagIcon}>♧</Text><Text style={s.bagCount}>{count}</Text></TouchableOpacity>
  </View>;

  const ProductCard = ({ item }: { item: Product }) => <TouchableOpacity style={s.productCard} onPress={() => { setSelected(item); setSize(item.sizes[0]); }}>
    <View style={[s.productVisual, { backgroundColor: item.color === "Black" || item.color === "Charcoal" ? "#DAD7D1" : "#EAE5DC" }]}>
      <Text style={s.visualMark}>H3</Text><Text style={s.visualType}>{item.color.toUpperCase()}</Text>
      {item.tag ? <Text style={s.tag}>{item.tag}</Text> : null}
    </View>
    <Text style={s.productBrand}>{item.brand}</Text><Text style={s.productName}>{item.name}</Text><Text style={s.price}>{money(item.price)}</Text>
  </TouchableOpacity>;

  return <SafeAreaView style={s.safe}>
    <StatusBar barStyle="dark-content" backgroundColor="#F8F6F1" />
    <Header />
    {tab === "home" ? <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.content}>
      <View style={s.hero}>
        <Text style={s.heroEyebrow}>NEW SEASON · NEW YOU</Text>
        <Text style={s.heroTitle}>ဝတ်ဆင်မှုတိုင်းမှာ{ "\n" }ကိုယ့်စတိုင်ကို ဖော်ပြပါ။</Text>
        <Text style={s.heroCopy}>Local brands & everyday essentials</Text>
        <View style={s.heroLine} />
        <Text style={s.heroFoot}>YOUR STYLE · YOUR TREND</Text>
      </View>
      <View style={s.sectionRow}><Text style={s.sectionTitle}>အမျိုးအစားရွေးပါ</Text><Text style={s.muted}>CATEGORIES</Text></View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips}>
        {categories.map(c => <TouchableOpacity key={c} onPress={() => setCategory(c)} style={[s.chip, category === c && s.chipActive]}><Text style={[s.chipText, category === c && s.chipTextActive]}>{c}</Text></TouchableOpacity>)}
      </ScrollView>
      <View style={s.search}><Text style={s.searchIcon}>⌕</Text><TextInput value={query} onChangeText={setQuery} placeholder="အကျီ၊ Brand ရှာရန်..." placeholderTextColor="#99938A" style={s.searchInput} /></View>
      <View style={s.sectionRow}><Text style={s.sectionTitle}>ရွေးချယ်ထားသော အကျီများ</Text><Text style={s.muted}>{filtered.length} ITEMS</Text></View>
      <View style={s.grid}>{filtered.map(p => <ProductCard key={p.id} item={p} />)}</View>
      <View style={s.brandStrip}><Text style={s.brandStripTitle}>LOCAL BRANDS WE LOVE</Text><Text style={s.brandNames}>SIS BURMA     ·     NRF     ·     H3 BASICS</Text></View>
      <Text style={s.disclaimer}>ပြသထားသော ပစ္စည်းနှင့် ဈေးနှုန်းများသည် Demo အတွက်သာ ဖြစ်ပါသည်။</Text>
    </ScrollView> : tab === "bag" ? <ScrollView contentContainerStyle={s.content}>
      <Text style={s.pageTitle}>သင့် Shopping Bag</Text>
      {count === 0 ? <Text style={s.empty}>Shopping Bag ထဲမှာ ပစ္စည်းမရှိသေးပါ။</Text> : PRODUCTS.filter(p => bag[p.id]).map(p => <View key={p.id} style={s.bagRow}>
        <View style={s.bagThumb}><Text style={s.visualMark}>H3</Text></View><View style={{ flex: 1 }}><Text style={s.productBrand}>{p.brand}</Text><Text style={s.productName}>{p.name}</Text><Text style={s.price}>{money(p.price)}</Text><View style={s.qty}><TouchableOpacity onPress={() => change(p.id, -1)}><Text style={s.qtyBtn}>−</Text></TouchableOpacity><Text style={s.qtyNum}>{bag[p.id]}</Text><TouchableOpacity onPress={() => change(p.id, 1)}><Text style={s.qtyBtn}>+</Text></TouchableOpacity></View></View>
      </View>)}
      {count > 0 ? <><View style={s.totalRow}><Text style={s.sectionTitle}>စုစုပေါင်း</Text><Text style={s.total}>{money(total)}</Text></View><Text style={s.sectionTitle}>ပို့ဆောင်ရန် အချက်အလက်</Text><TextInput style={s.field} value={customerName} onChangeText={setCustomerName} placeholder="အမည်" /><TextInput style={s.field} value={phone} onChangeText={setPhone} placeholder="ဖုန်းနံပါတ်" keyboardType="phone-pad" /><TextInput style={[s.field, s.address]} value={address} onChangeText={setAddress} placeholder="ပို့ဆောင်မည့် လိပ်စာ" multiline />
        <Text style={s.sectionTitle}>ငွေပေးချေမှု</Text><View style={s.codBox}><Text style={s.codTitle}>အိမ်အရောက် ငွေသားချေ (Cash on Delivery)</Text><Text style={s.codCopy}>ပစ္စည်းလက်ခံရရှိချိန်တွင် ငွေသားဖြင့် ပေးချေနိုင်ပါသည်။</Text></View>
        <TouchableOpacity style={s.primaryButton} onPress={checkout}><Text style={s.primaryText}>အော်ဒါအချက်အလက် စစ်ဆေးမယ်</Text></TouchableOpacity>
        {notice ? <Text style={s.notice}>{notice}</Text> : null}
        <Text style={s.disclaimer}>လက်ရှိတွင် Cash on Delivery တစ်မျိုးတည်းကိုသာ လက်ခံပါသည်။ အော်ဒါအမှန်တကယ် တင်သွင်းနိုင်ရန် Backend ချိတ်ဆက်ရန် လိုအပ်ပါသေးသည်။</Text>
      </> : null}
    </ScrollView> : <ScrollView contentContainerStyle={s.content}><Text style={s.pageTitle}>ကျွန်ုပ်၏ အကောင့်</Text><Text style={s.empty}>Account login ကို Backend ချိတ်ဆက်သည့်အဆင့်တွင် ထည့်သွင်းပါမည်။</Text></ScrollView>}
    {selected ? <View style={s.modalBackdrop}><View style={s.modal}>
      <TouchableOpacity style={s.close} onPress={() => setSelected(null)}><Text style={s.closeText}>✕</Text></TouchableOpacity>
      <View style={s.detailVisual}><Text style={s.visualMark}>H3</Text><Text style={s.visualType}>{selected.color.toUpperCase()}</Text></View>
      <Text style={s.productBrand}>{selected.brand}</Text><Text style={s.detailName}>{selected.name}</Text><Text style={s.total}>{money(selected.price)}</Text>
      <Text style={s.sectionTitle}>Size ရွေးပါ</Text><View style={s.chips}>{selected.sizes.map(z => <TouchableOpacity key={z} onPress={() => setSize(z)} style={[s.sizeChip, size === z && s.chipActive]}><Text style={[s.chipText, size === z && s.chipTextActive]}>{z}</Text></TouchableOpacity>)}</View>
      <TouchableOpacity style={s.primaryButton} onPress={() => { add(selected.id); setSelected(null); setNotice(""); }}><Text style={s.primaryText}>Shopping Bag ထဲထည့်မယ်</Text></TouchableOpacity>
    </View></View> : null}
    <View style={s.bottomNav}>
      {[["home", "⌂", "ပင်မ"], ["bag", "▢", "အိတ်"], ["account", "○", "အကောင့်"]].map(([key, icon, label]) => <TouchableOpacity key={key} onPress={() => setTab(key)} style={s.navItem}><Text style={[s.navIcon, tab === key && s.navActive]}>{icon}</Text><Text style={[s.navLabel, tab === key && s.navActive]}>{label}{key === "bag" && count ? " (" + count + ")" : ""}</Text></TouchableOpacity>)}
    </View>
  </SafeAreaView>;
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#F8F6F1" }, header: { height: 70, paddingHorizontal: 22, flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderBottomWidth: 1, borderColor: "#EAE6DE" },
  brand: { fontSize: 21, letterSpacing: 3, fontWeight: "800", color: "#211F1B" }, brandSub: { fontSize: 9, letterSpacing: 5, color: "#9C8057", marginTop: 2 }, bagButton: { borderWidth: 1, borderColor: "#D8D0C3", borderRadius: 22, width: 42, height: 42, alignItems: "center", justifyContent: "center", flexDirection: "row" }, bagIcon: { fontSize: 20, color: "#25221E" }, bagCount: { fontSize: 10, color: "#9A7950", fontWeight: "700" },
  content: { padding: 20, paddingBottom: 35 }, hero: { backgroundColor: "#211F1B", borderRadius: 5, padding: 23, minHeight: 210, justifyContent: "center" }, heroEyebrow: { color: "#C5A77C", letterSpacing: 2, fontSize: 9, fontWeight: "700" }, heroTitle: { color: "#F8F2E8", fontSize: 24, lineHeight: 34, fontWeight: "700", marginTop: 14 }, heroCopy: { color: "#D2C9BB", fontSize: 12, marginTop: 12 }, heroLine: { height: 1, backgroundColor: "#806B4F", width: 48, marginTop: 17 }, heroFoot: { color: "#C5A77C", fontSize: 9, letterSpacing: 2, marginTop: 12 },
  sectionRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 27, marginBottom: 13 }, sectionTitle: { fontSize: 15, fontWeight: "700", color: "#25221E" }, muted: { color: "#9C958A", fontSize: 9, letterSpacing: 1 }, chips: { flexDirection: "row", gap: 8, paddingBottom: 3 }, chip: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 22, borderWidth: 1, borderColor: "#DED8CE" }, chipActive: { backgroundColor: "#211F1B", borderColor: "#211F1B" }, chipText: { color: "#5F5A52", fontSize: 12 }, chipTextActive: { color: "#FFF9F0" },
  search: { height: 46, backgroundColor: "#EFEBE4", borderRadius: 4, marginTop: 18, flexDirection: "row", alignItems: "center", paddingHorizontal: 13 }, searchIcon: { fontSize: 23, color: "#8B8377" }, searchInput: { flex: 1, marginLeft: 8, fontSize: 13, color: "#28251F" },
  grid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between" }, productCard: { width: "48%", marginBottom: 20 }, productVisual: { height: 174, justifyContent: "center", alignItems: "center", position: "relative" }, visualMark: { fontSize: 43, fontWeight: "900", letterSpacing: 4, color: "#A69A87" }, visualType: { fontSize: 8, letterSpacing: 2, color: "#766E62", marginTop: 4 }, tag: { position: "absolute", top: 10, left: 10, backgroundColor: "#211F1B", color: "#F4EADB", paddingHorizontal: 8, paddingVertical: 5, fontSize: 8, letterSpacing: 1 }, productBrand: { color: "#9B805D", fontSize: 10, marginTop: 9, letterSpacing: 1 }, productName: { color: "#27241F", fontSize: 13, fontWeight: "600", marginTop: 4 }, price: { color: "#28251F", fontWeight: "700", fontSize: 12, marginTop: 6 }, brandStrip: { backgroundColor: "#EDE8DF", padding: 18, marginTop: 8, alignItems: "center" }, brandStripTitle: { color: "#8C785B", letterSpacing: 2, fontSize: 9, fontWeight: "700" }, brandNames: { color: "#29251F", letterSpacing: 1, fontSize: 10, marginTop: 10 }, disclaimer: { color: "#999187", fontSize: 10, lineHeight: 16, marginTop: 18 },
  bottomNav: { height: 65, backgroundColor: "#FFFDF9", borderTopWidth: 1, borderColor: "#EAE6DE", flexDirection: "row", justifyContent: "space-around", alignItems: "center" }, navItem: { alignItems: "center", minWidth: 65 }, navIcon: { fontSize: 19, color: "#A49B8F" }, navLabel: { fontSize: 9, color: "#A49B8F", marginTop: 3 }, navActive: { color: "#92734E", fontWeight: "800" },
  pageTitle: { fontSize: 23, fontWeight: "800", color: "#211F1B", marginBottom: 20 }, empty: { color: "#827B70", fontSize: 13, lineHeight: 22, marginTop: 25 }, bagRow: { flexDirection: "row", gap: 14, paddingVertical: 15, borderBottomWidth: 1, borderColor: "#E8E2D8" }, bagThumb: { width: 88, height: 105, backgroundColor: "#EAE5DC", alignItems: "center", justifyContent: "center" }, qty: { flexDirection: "row", alignItems: "center", gap: 17, marginTop: 10 }, qtyBtn: { fontSize: 19, color: "#6F5A3E" }, qtyNum: { fontSize: 12, fontWeight: "700" }, totalRow: { flexDirection: "row", justifyContent: "space-between", marginVertical: 22, paddingTop: 15, borderTopWidth: 1, borderColor: "#DED8CE" }, total: { fontSize: 18, color: "#96764F", fontWeight: "800", marginVertical: 10 }, field: { borderWidth: 1, borderColor: "#DED8CE", backgroundColor: "#FFFDF9", borderRadius: 4, padding: 13, marginTop: 10, fontSize: 13, color: "#29251F" }, codBox: { borderWidth: 1, borderColor: "#9B805D", backgroundColor: "#F0EBE2", padding: 15, marginTop: 10, borderRadius: 4 }, codTitle: { color: "#302C26", fontSize: 13, fontWeight: "700" }, codCopy: { color: "#746B5F", fontSize: 11, marginTop: 7, lineHeight: 17 }, address: { height: 75, textAlignVertical: "top" }, payment: { borderWidth: 1, borderColor: "#DED8CE", padding: 14, marginTop: 9, borderRadius: 4 }, paymentActive: { borderColor: "#9B805D", backgroundColor: "#F0EBE2" }, paymentText: { color: "#302C26", fontSize: 13 }, primaryButton: { backgroundColor: "#211F1B", padding: 16, alignItems: "center", marginTop: 20, borderRadius: 4 }, primaryText: { color: "#FFF9F0", fontSize: 13, fontWeight: "700" }, notice: { color: "#8C6841", fontSize: 12, marginTop: 12, lineHeight: 18 },
  modalBackdrop: { position: "absolute", top: 0, bottom: 65, left: 0, right: 0, backgroundColor: "rgba(20,18,15,0.55)", justifyContent: "flex-end" }, modal: { backgroundColor: "#F8F6F1", padding: 22, borderTopLeftRadius: 18, borderTopRightRadius: 18 }, close: { alignSelf: "flex-end", padding: 5 }, closeText: { fontSize: 18, color: "#5B554B" }, detailVisual: { height: 170, backgroundColor: "#EAE5DC", alignItems: "center", justifyContent: "center", marginBottom: 12 }, detailName: { fontSize: 20, color: "#25221E", fontWeight: "800", marginTop: 4 }, sizeChip: { borderWidth: 1, borderColor: "#D8D0C3", paddingHorizontal: 16, paddingVertical: 10, marginTop: 10 }
});