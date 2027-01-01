import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  Image,
  Alert,
  Platform,
  Linking,
  AppState,
  KeyboardAvoidingView,
  ScrollView,
  Animated,
  PanResponder,
  Vibration,
  Modal,
  Keyboard,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import AsyncStorage from '@react-native-async-storage/async-storage';
import DateTimePicker from '@react-native-community/datetimepicker';
import Constants from 'expo-constants';
import * as DocumentPicker from 'expo-document-picker';
import * as Sharing from 'expo-sharing';
import { File as PhoneFile, Directory, Paths } from 'expo-file-system';
import * as XLSX from 'xlsx';


// ===== LOGIN SCREEN =====
const AuthScreen = ({ onLogin }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSignUp, setIsSignUp] = useState(false);
  const [errorMSG, setErrorMSG] = useState('');

  const handleAuth = () => {
    if (!email || !password) {
      setErrorMSG('Please fill in all fields.');
      return;
    }
    setErrorMSG('');
    if (onLogin) {
      onLogin(email, password, isSignUp);
    }
  };

  return (
    <View style={authStyles.container}>
      <Text style={authStyles.title}>
        {isSignUp ? 'Create Account' : 'Welcome Back'}
      </Text>

      {errorMSG ? <Text style={authStyles.error}>{errorMSG}</Text> : null}

      <TextInput
        style={authStyles.input}
        placeholder="Email Address"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        keyboardType="email-address"
      />

      <TextInput
        style={authStyles.input}
        placeholder="Password"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
      />

      <TouchableOpacity style={authStyles.btn} onPress={handleAuth}>
        <Text style={authStyles.btnText}>
          {isSignUp ? 'Sign Up' : 'Log In'}
        </Text>
      </TouchableOpacity>

      <TouchableOpacity onPress={() => setIsSignUp(!isSignUp)}>
        <Text style={authStyles.toggleText}>
          {isSignUp
            ? 'Already have an account? Log In'
            : "Don't have an account? Sign Up"}
        </Text>
      </TouchableOpacity>
    </View>
  );
};

const authStyles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', padding: 24, backgroundColor: '#fff' },
  title: { fontSize: 28, fontWeight: '800', marginBottom: 24, textAlign: 'center', color: '#0f172a' },
  input: { borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 14, padding: 14, marginBottom: 12, backgroundColor: '#f8fafc', fontSize: 15 },
  btn: { backgroundColor: '#4a6382', padding: 16, borderRadius: 10, alignItems: 'center', marginTop: 4 },
  btnText: { color: '#fff', fontWeight: 'bold', fontSize: 16 },
  toggleText: { marginTop: 16, textAlign: 'center', color: '#4a6382' },
  error: { color: '#dc2626', marginBottom: 10, textAlign: 'center' },
});

// ===== READING A BILL =====
// The text reader gives every piece of text with its place on the photo. That
// place is used to put a name and its price back on the same printed line, even
// when the price is far over on the right or the photo is a bit tilted.
// Result: a clean list of { name, price }, where price is for ONE item.

const AMOUNT = String.raw`\d{1,3}(?:,\d{3})+\.\d{2}|\d{1,6}[.,]\d{2}`;
const CUR = String.raw`(?:rf|mvr|myr|rs|usd|\$)\.?`;
// A price at the end of a line: "25.90", "25.90 MVR", "Rf 7.00 A"
const END_PRICE = new RegExp(String.raw`(?:^|\s)(?:${CUR}\s*)?(${AMOUNT})\s*(?:${CUR})?(?:\s+[A-Z*#]{1,2})?\s*[|.,:;]?$`, 'i');
const UNIT_WORD = String.raw`(?:(?:units?|unt|pcs?|pieces?|nos?|ea|each|kgs?|gm?s?|ltrs?|btls?|pkts?|pks?|box|ctn|doz)\.?)`;
// "1.85 MVR / Units"
const PER_UNIT = new RegExp(String.raw`^(?:\d{1,4}\s+)?(?:${CUR}\s*)?(${AMOUNT})\s*(?:${CUR})?\s*(?:/|\bper\b)\s*\S{0,8}`, 'i');
// "2 pc @ 15.00", "3 x 19.00", "0.550 kg @ 30.00", perhaps followed by the line total
const QTY_AT = new RegExp(String.raw`^(\d{1,4}(?:[.,]\d{1,3})?)\s*${UNIT_WORD}?\s*[x×*@]\s*(?:${CUR}\s*)?(${AMOUNT})`, 'i');
// The same at the end of a name: "Milk 2 x 12.50"
const NAME_QTY_AT = new RegExp(String.raw`^(.*[A-Za-z\u0780-\u07BF].*?)\s+(\d{1,4}(?:[.,]\d{1,3})?)\s*${UNIT_WORD}?\s*[x×*@]\s*(?:${CUR}\s*)?(${AMOUNT})`, 'i');
// Lines that are never items
const NOT_AN_ITEM = /^\W*(bar\s*code|ean\b|sku\b|item\s*(code|no)|hsn\b|invoice|inv\b|receipt|pro\s*-?\s*forma|bill\s*(no|to|#)|order\s*(no|#|:)|date\s*[:.]|time\s*[:.]|tel\b|phone\b|mobile\b|fax\b|tin\b|gstin?\s*(no|tin|:)|cashier|counter\s*[:#\d]|served|customer|table\s*(no|#|:|\d)|qty\b|quantity\b|description\b|s\/?n\b|thank|www\.|https?:|e-?mail)/i;
// From here on the bill is adding up: the items are finished
const SUMMARY = /^\W*(sub\s*-?\s*tota[l1i]|grand\s*tota[l1i]|net\s*(total|amount)|tota[l1i]\s*($|[:\d]|rf|mvr|amount|qty|items?|due|inc)|amount\s*(due|payable)|t?gst\b|vat\b|s\.?c\.?\s*\d|service\s*(charge|chg)|discount\b|round(ing|ed)?\b|cash\s*($|[:\d]|rf|mvr|paid|tender)|change\s*($|[:\d]|rf|mvr|due)|card\s*($|[:\d]|pay)|paid\b|balance\b|tender)/i;
const TOTAL_LINE = /^\W*(sub\s*-?\s*tota[l1i]|grand\s*tota[l1i]|net\s*(total|amount)|tota[l1i]|amount\s*(due|payable))/i;

// Column headings such as "ITEM NAME" or "PRICE  QTY.  TOTAL"
const HEADINGS = /^(?:\W|\b(?:items?|name|product|particulars|description|unit|price|rate|qty|quantity|total|tota[1i]?|amount|amt|disc|no|sl|sr)\b)+$/i;

// A line of numbers only, with currency and tax marks around them, such as
// "RF 40.00   .968   *T RF 38.72" -> [{ value, money }, ...]; otherwise null
const numbersOnly = (line) => {
  const words = line.replace(/[*|:;#~_]+/g, ' ').replace(/([A-Za-z])\.(?=\d*\s)/g, '$1 ').split(/\s+/).filter(Boolean);
  const out = [];
  for (const w of words) {
    if (/^(?:rf|re|rr|kf|mvr|myr|rs|usd|\$|[a-z]|kgs?|pcs?|nos?|ea|x|×|@|=|[-–.,'"()]+)\.?$/i.test(w)) continue;
    const t = w.replace(/^(?:rf|mvr|rs|\$)\.?(?=[\d.])/i, '').replace(/[('"’\])}]+$/, '').replace(/^(\d{1,3}(?:,\d{3})+)(?=\.\d|$)/, m => m.replace(/,/g, ''));
    if (!/^\d*[.,]?\d+[.,]?$/.test(t)) return null;
    out.push({ value: parseFloat(t.replace(',', '.')), money: /^\d+[.,]\d{2}$/.test(t) });
  }
  return out;
};
// price, quantity and line total from such a line (price first or quantity first)
const splitNumbers = (n) => {
  if (n.length < 2 || !n.some(x => x.money)) return null;
  const qtyFirst = !n[0].money && n[1].money;
  if (n.length === 2) return qtyFirst ? null : { unit: n[0].value, qty: null, line: null };
  const unit = qtyFirst ? n[1].value : n[0].value;
  const qty = qtyFirst ? n[0].value : n[1].value;
  return { unit, qty, line: n[n.length - 1].value };
};

const toNumber = (s) => {
  // "1,234.50" or "55,56" -> number
  const t = String(s).replace(/\s/g, '');
  const sep = Math.max(t.lastIndexOf('.'), t.lastIndexOf(','));
  return parseFloat(`${t.slice(0, sep).replace(/[.,]/g, '')}.${t.slice(sep + 1)}`);
};
const hasWord = (s) => /[A-Za-z\u0780-\u07BF]{2,}/.test(s);
// Has a real name in it, not just a currency or tax mark next to numbers
const hasName = (s) => hasWord(s.replace(/\b(?:rf|re|rr|kf|mvr|myr|rs|usd)\b/gi, ' '));
const cents = (n) => Math.round(n * 100) / 100;

// Small reading mistakes inside numbers: "25 . 90", "1O.5O", "l5.00"
const fixNumbers = (s) => s
  .replace(/[（]/g, '(').replace(/[）]/g, ')')
  .replace(/(^|\s)(\d{1,4})\s*([.,])\s+(\d{2})(?!\d)/g, '$1$2$3$4')
  .replace(/(^|\s)(\d{1,4})\s+([.,]\d{2})(?!\d)/g, '$1$2$3')
  .replace(/(^|\s)([\dOolISB]{1,6}[.,][\dOolISB]{2})(?=\s|$)/g, (m, pre, num) => (
    /\d/.test(num) ? pre + num.replace(/[Oo]/g, '0').replace(/[lI]/g, '1').replace(/S/g, '5').replace(/B/g, '8') : m
  ))
  .replace(/\s+/g, ' ')
  .trim();

const cleanName = (s) => s
  .replace(/\s*[-–—]\s*\d{4,}\s*$/, '') // the shop's own item number: "PUMPKIN 1KG - 18863"
  .replace(/[|_~•]+/g, ' ')
  .replace(/^[\s\-–.,:;*#']+/, '')
  .replace(/([A-Za-z]{2,})\s+(?:pcs?|nos?|ea)\s*[.·-]*\s*$/i, '$1') // a unit left over after the name
  .replace(/[\s\-–.,:;*#·]+$/, '')
  .replace(/\s{2,}/g, ' ')
  .trim();

const middle = (list) => { const s = [...list].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : 0; };

// Pieces of text with places -> printed lines, top to bottom, each read left to right
const toPrintedLines = (result) => {
  const boxOf = (o) => {
    const b = o && o.boundingBox;
    return b && b.height > 0 ? { x: b.x, y: b.y, w: b.width, h: b.height } : null;
  };
  const pieces = [];
  const tilts = [];
  ((result && result.blocks) || []).forEach(block => (block.lines || []).forEach(line => {
    const words = (line.elements || []).map(e => ({ text: e.text, box: boxOf(e) })).filter(e => e.box && String(e.text).trim());
    const whole = boxOf(line);
    const parts = words.length ? words : whole ? [{ text: line.text, box: whole }] : [];
    if (!parts.length) return;
    if (parts.length > 1) {
      const a = parts[0].box, z = parts[parts.length - 1].box;
      const dx = (z.x + z.w / 2) - (a.x + a.w / 2);
      if (dx > 4 * a.h) tilts.push(((z.y + z.h / 2) - (a.y + a.h / 2)) / dx);
    }
    // One read line can cover both the name and the price; keep the words together
    pieces.push({
      text: parts.map(p => p.text).join(' '),
      left: parts[0].box.x,
      right: parts[parts.length - 1].box.x + parts[parts.length - 1].box.w,
      cx: parts.reduce((s, p) => s + p.box.x + p.box.w / 2, 0) / parts.length,
      cy: parts.reduce((s, p) => s + p.box.y + p.box.h / 2, 0) / parts.length,
      h: middle(parts.map(p => p.box.h)),
    });
  }));
  if (!pieces.length) return [];
  const tilt = tilts.length >= 3 ? middle(tilts) : 0;
  pieces.forEach(p => { p.y = p.cy - tilt * p.cx; });
  const textH = middle(pieces.map(p => p.h));

  // Longest-reaching left pieces start the lines; the rest join the closest line
  // that has free space where they are.
  const rows = [];
  [...pieces].sort((a, b) => a.left - b.left).forEach(p => {
    let best = null, bestGap = Infinity;
    rows.forEach(r => {
      const last = r.parts[r.parts.length - 1];
      const gap = Math.abs(last.y - p.y);
      const clash = r.parts.some(q => Math.min(q.right, p.right) - Math.max(q.left, p.left) > textH * 0.5);
      if (!clash && gap < textH * 0.8 && gap < bestGap) { best = r; bestGap = gap; }
    });
    if (best) best.parts.push(p);
    else rows.push({ parts: [p] });
  });
  return rows
    .map(r => ({ y: r.parts.reduce((s, p) => s + p.y, 0) / r.parts.length, text: r.parts.map(p => p.text).join('  ') }))
    .sort((a, b) => a.y - b.y)
    .map(r => r.text);
};

// Printed lines -> { items: [{ name, price, check }], total, adds }
//  check: the numbers for this item don't agree, so look at it
//  adds:  true / false when the bill's own subtotal does / doesn't match the
//         items found, null when there's no subtotal on the photo
const parseBill = (lines) => {
  const found = [];   // { name, qty, unit, line }
  const totals = [];
  let open = null;    // the item still waiting for more of its lines
  let ended = false;
  const start = (name) => { open = { name, qty: null, unit: null, line: null }; found.push(open); };

  lines.map(l => fixNumbers(String(l))).filter(Boolean).forEach(line => {
    const end = line.match(END_PRICE);
    const priced = found.some(f => f.unit || f.line);
    if (SUMMARY.test(line) && (priced || end)) {
      if (priced) ended = true;
      if (end && TOTAL_LINE.test(line)) totals.push(toNumber(end[1]));
      return;
    }
    if (ended) {
      if (end && !hasWord(line.replace(new RegExp(CUR, 'ig'), ''))) totals.push(toNumber(end[1]));
      return;
    }
    if (NOT_AN_ITEM.test(line) || /^\W*\d{7,14}\W*$/.test(line)) return;

    if (HEADINGS.test(line)) { open = null; return; }

    // "RF 40.00   .968   RF 38.72" under a name: price, quantity, total
    const row = splitNumbers(numbersOnly(line) || []);
    if (row) {
      // No name was read above it: keep the price, so only the name is missing
      if (!open || open.unit !== null) { start(''); open.noName = true; }
      Object.assign(open, row);
      return;
    }
    // "2 pc @ 15.00   30.00 A" under a name
    const at = line.match(QTY_AT);
    if (at && open) {
      open.qty = toNumberOrInt(at[1]);
      open.unit = toNumber(at[2]);
      const rest = line.slice(at[0].length).match(END_PRICE);
      if (rest) open.line = toNumber(rest[1]);
      return;
    }
    // "1.85 MVR / Units" under a name
    const per = line.match(PER_UNIT);
    if (per && open) { open.unit = toNumber(per[1]); return; }
    // A price alone on its line
    if (end && !hasWord(line.slice(0, end.index))) {
      const left = line.slice(0, end.index).trim();
      if (open && open.line === null && (!left || /^\d{1,3}$/.test(left))) {
        open.line = toNumber(end[1]);
        if (left) open.qty = Number(left);
      }
      return;
    }
    // "Milk 2 x 12.50   25.00"
    const inName = line.match(NAME_QTY_AT);
    if (inName) {
      start(inName[1]);
      open.qty = toNumberOrInt(inName[2]);
      open.unit = toNumber(inName[3]);
      const rest = line.slice(inName[0].length).match(END_PRICE);
      if (rest) open.line = toNumber(rest[1]);
      return;
    }
    if (!hasName(line)) return; // numbers that couldn't be read properly
    if (end) { start(line.slice(0, end.index)); open.line = toNumber(end[1]); return; }
    start(line);
    // "PUMPKIN 1KG - 18863": the shop's item number shows this is an item, so it
    // stays in the list even when its price can't be read
    open.sure = /[A-Za-z].*[-–—]\s*\d{4,}\s*$/.test(line);
  });

  const items = found.filter(f => f.unit || f.line || f.sure);
  // Bills with a quantity column print "14 ROSHI". Take the number off only when
  // it really is a quantity: most lines start with one, or the sums agree.
  const lead = (f) => f.name.match(/^\W*(\d{1,3})\s*[x×]?\s+(?=\S*[A-Za-z\u0780-\u07BF])/);
  const mostHave = items.length > 1 && items.filter(lead).length >= items.length * 0.6;
  const out = items.map(f => {
    const m = lead(f);
    const n = m ? Number(m[1]) : 0;
    const agrees = m && f.unit && f.line && Math.abs(f.unit * n - f.line) <= 0.011 * n;
    const isQty = m && n > 0 && (mostHave || agrees || /^\W*\d{1,3}\s*[x×]\s/i.test(f.name));
    const name = cleanName(isQty ? f.name.slice(m[0].length) : f.name);
    const qty = f.qty || (isQty ? n : null);
    const price = f.unit || (qty && f.line ? cents(f.line / qty) : f.line);
    const check = !!(f.unit && f.line && qty && Math.abs(f.unit * qty - f.line) > Math.max(0.011 * qty + 0.001, f.line * 0.005));
    return { name, price, check, noName: f.noName, line: f.line || cents((price || 0) * (qty || 1)) };
  }).filter(f => (hasWord(f.name) || f.noName) && (f.price > 0 || f.price === null));

  const sum = cents(out.reduce((s, f) => s + f.line, 0));
  const known = totals.filter(t => t > 0);
  const adds = !known.length || !out.length ? null : known.some(t => Math.abs(t - sum) < 0.05);
  return { items: out.map(({ name, price, check }) => ({ name, price, check })), adds, total: known.length ? known[0] : null, sum };
};
const toNumberOrInt = (s) => parseFloat(String(s).replace(',', '.'));

// ===== RECEIPT SCANNER =====
// Takes a photo of a bill, reads it ON THE PHONE (Google ML Kit, through
// expo-mlkit-ocr: free, works offline) and shows a clean table of names and
// prices to check before saving under the shop you typed.
// The text reader is part of the installed app only, not Expo Go or the web
// preview: there you type items in by hand instead.
let textReader;
const getTextReader = () => {
  if (textReader !== undefined) return textReader;
  textReader = null;
  if (Platform.OS === 'web' || IN_EXPO_GO) return null;
  try {
    const mod = require('expo-mlkit-ocr');
    if (mod && mod.recognizeText) textReader = mod;
  } catch (e) {
    textReader = null;
  }
  return textReader;
};

const ReceiptScanner = ({ shop, onReceiptScanned }) => {
  const [image, setImage] = useState(null);
  const [status, setStatus] = useState('idle'); // idle | reading | review | none | error
  const [rows, setRows] = useState([]);         // items to check: { key, name, price (text), check }
  const [bill, setBill] = useState(null);       // { adds, total } from the bill
  const [msg, setMsg] = useState('');
  const rowCount = useRef(0);
  const canRead = !!getTextReader();

  const reset = () => { setImage(null); setRows([]); setBill(null); setMsg(''); setStatus('idle'); };

  const getPhoto = async (fromCamera) => {
    if (!shop) return;
    const options = { mediaTypes: ['images'], allowsEditing: true, quality: 1 };
    let result;
    if (fromCamera && Platform.OS !== 'web') {
      const { status: perm } = await ImagePicker.requestCameraPermissionsAsync();
      if (perm !== 'granted') {
        Alert.alert('Permission needed', 'Allow camera access to scan bills.');
        return;
      }
      result = await ImagePicker.launchCameraAsync(options);
    } else {
      result = await ImagePicker.launchImageLibraryAsync(options);
    }
    if (result.canceled) return;
    const uri = result.assets[0].uri;
    setImage(uri);
    readBill(uri);
  };

  const newKey = () => `r${(rowCount.current += 1)}`;
  const readBill = async (uri) => {
    const reader = getTextReader();
    if (!reader) { setStatus('none'); return; }
    setStatus('reading');
    try {
      const parsed = parseBill(toPrintedLines(await reader.recognizeText(uri)));
      setBill({ adds: parsed.adds, total: parsed.total });
      setRows(parsed.items.map(it => ({ key: newKey(), name: it.name, price: it.price ? it.price.toFixed(2) : '', check: it.check })));
      setStatus('review');
    } catch (e) {
      setStatus('error');
    }
  };

  const updateRow = (key, changes) => setRows(prev => prev.map(r => (r.key === key ? { ...r, ...changes, check: false } : r)));
  const removeRow = (key) => setRows(prev => prev.filter(r => r.key !== key));
  const addRow = () => setRows(prev => [...prev, { key: newKey(), name: '', price: '' }]);

  const good = rows
    .map(r => ({ name: r.name.trim(), price: parseFloat(String(r.price).replace(',', '.')) }))
    .filter(r => r.name && r.price > 0);
  const unfinished = rows.length - good.length;

  const save = () => {
    if (!good.length) return;
    onReceiptScanned({ storeName: shop, items: good.map(r => ({ ...r, category: 'Other' })) });
    reset();
  };
  // The same list as an Excel file, laid out like the price template
  const toExcel = async () => {
    setMsg('');
    try {
      await shareExcel(`Bill-${todayKey()}.xlsx`, [{
        name: 'Prices',
        rows: [['Shop', 'Item', 'Price (Rf)'], ...good.map(r => [shop, r.name, r.price])],
        widths: [24, 34, 14],
      }]);
    } catch (e) {
      if (!wasCancelled(e)) setMsg('Couldn\'t make the Excel file. Please try again.');
    }
  };

  if (!image) {
    return (
      <View style={scanStyles.container}>
        <View style={scanStyles.btnRow}>
          <TouchableOpacity
            style={[scanStyles.scanButton, { backgroundColor: T.primary, flex: 1 }, !shop && scanStyles.scanOff]}
            onPress={() => getPhoto(true)}
            disabled={!shop}
          >
            <Text style={scanStyles.buttonText}>📷 {shop ? 'Take photo' : 'Type the shop name first'}</Text>
          </TouchableOpacity>
          {shop ? (
            <TouchableOpacity style={[scanStyles.scanButton, { backgroundColor: T.add }]} onPress={() => getPhoto(false)}>
              <Text style={scanStyles.buttonText}>🖼 Gallery</Text>
            </TouchableOpacity>
          ) : null}
        </View>
        {shop ? (
          <Text style={scanStyles.tip}>
            {canRead
              ? 'Tip: lay the bill flat in good light and hold the phone straight above it. Keep the names AND the prices in the picture, and the subtotal if you can.'
              : 'Reading bills works in the installed app. Here, type the items below.'}
          </Text>
        ) : null}
      </View>
    );
  }

  return (
    <View style={scanStyles.resultContainer}>
      <Image source={{ uri: image }} style={scanStyles.preview} />
      {status === 'reading' && <Text style={scanStyles.statusText}>Reading the bill…</Text>}
      {status === 'none' && (
        <Text style={scanStyles.statusText}>Reading bills works in the installed app, not here. Type the items below instead.</Text>
      )}
      {status === 'error' && (
        <Text style={scanStyles.statusText}>Couldn't read that photo. Try again with better light, or type the items below.</Text>
      )}

      {status === 'review' && (
        <View style={scanStyles.dataBox}>
          <Text style={scanStyles.storeName}>{shop}</Text>
          {rows.length === 0 ? (
            <Text style={scanStyles.statusText}>No items found. Add them yourself, or try a clearer photo.</Text>
          ) : (
            <Text style={scanStyles.countText}>{rows.length} item{rows.length === 1 ? '' : 's'}. Tap a name or price to fix it.</Text>
          )}

          {/* The table: item name, price for one */}
          <View style={scanStyles.table}>
            <View style={[scanStyles.tableRow, { backgroundColor: T.primary }]}>
              <Text style={[scanStyles.headCell, { flex: 1 }]}>Item</Text>
              <Text style={[scanStyles.headCell, { width: 74, paddingHorizontal: 4, textAlign: 'right' }]}>Price (Rf)</Text>
              <View style={{ width: 24 }} />
            </View>
            {rows.map(r => (
              <View key={r.key} style={[scanStyles.tableRow, r.check && scanStyles.checkRow]}>
                <TextInput
                  style={[scanStyles.cell, { flex: 1 }]}
                  value={r.name}
                  placeholder="Item name"
                  multiline
                  blurOnSubmit
                  onChangeText={(v) => updateRow(r.key, { name: v.replace(/\n/g, ' ') })}
                />
                <TextInput
                  style={[scanStyles.cell, scanStyles.priceCell]}
                  value={r.price}
                  placeholder="0.00"
                  keyboardType="decimal-pad"
                  selectTextOnFocus
                  onChangeText={(v) => updateRow(r.key, { price: v })}
                />
                <TouchableOpacity onPress={() => removeRow(r.key)} hitSlop={6} style={scanStyles.removeBtn} accessibilityLabel="Remove line">
                  <Ionicons name="close" size={18} color="#dc2626" />
                </TouchableOpacity>
              </View>
            ))}
          </View>
          <TouchableOpacity onPress={addRow} style={scanStyles.addLine}>
            <Ionicons name="add-circle-outline" size={18} color={T.primary} />
            <Text style={[scanStyles.addLineText, { color: T.primary }]}>Add a line</Text>
          </TouchableOpacity>

          {bill && bill.adds === true ? (
            <Text style={scanStyles.okText}>✓ Nothing missing: with the quantities, it matches the bill's Rf {bill.total.toFixed(2)}.</Text>
          ) : null}
          {bill && bill.adds === false ? (
            <Text style={scanStyles.warnText}>With the quantities, this doesn't match the bill's Rf {bill.total.toFixed(2)}. Check for a missing or misread line.</Text>
          ) : null}
          {rows.some(r => r.check) ? (
            <Text style={scanStyles.warnText}>Check the yellow lines: their price and quantity don't match on the bill.</Text>
          ) : null}
          {unfinished > 0 ? (
            <Text style={scanStyles.warnText}>{unfinished} line{unfinished === 1 ? '' : 's'} without a name or price won't be saved.</Text>
          ) : null}
          {msg ? <Text style={scanStyles.warnText}>{msg}</Text> : null}

          <TouchableOpacity
            style={[scanStyles.scanButton, { backgroundColor: T.save, marginTop: 10 }, !good.length && scanStyles.scanOff]}
            onPress={save}
            disabled={!good.length}
          >
            <Text style={scanStyles.buttonText}>Save {good.length} item{good.length === 1 ? '' : 's'} under {shop}</Text>
          </TouchableOpacity>
          {good.length ? (
            <TouchableOpacity style={scanStyles.resetButton} onPress={toExcel}>
              <Text style={[scanStyles.resetText, { color: T.primary }]}>Get this list as an Excel file</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      )}

      <TouchableOpacity style={scanStyles.resetButton} onPress={reset}>
        <Text style={[scanStyles.resetText, { color: T.primary }]}>{status === 'review' ? 'Cancel' : 'Scan another bill'}</Text>
      </TouchableOpacity>
    </View>
  );
};

const scanStyles = StyleSheet.create({
  container: {},
  btnRow: { flexDirection: 'row', gap: 8 },
  resultContainer: { width: '100%' },
  scanButton: {
    backgroundColor: '#4a6382',
    paddingVertical: 14,
    paddingHorizontal: 14,
    borderRadius: 10,
    alignItems: 'center',
  },
  scanOff: { backgroundColor: '#a7b2c0' },
  buttonText: { color: '#fff', fontSize: 15, fontWeight: 'bold' },
  tip: { fontSize: 12, color: '#64748b', marginTop: 8 },
  preview: { width: '100%', height: 180, borderRadius: 8, marginBottom: 12, resizeMode: 'cover' },
  statusText: { fontSize: 14, color: '#64748b', textAlign: 'center', marginVertical: 6 },
  dataBox: { backgroundColor: '#f8fafc', padding: 12, borderRadius: 10 },
  storeName: { fontSize: 16, fontWeight: 'bold', color: '#0f172a', marginBottom: 8 },
  countText: { fontSize: 12, color: '#64748b', marginTop: -4, marginBottom: 8 },
  table: { borderWidth: 1, borderColor: '#d9dbe0', borderRadius: 8, overflow: 'hidden', backgroundColor: '#ffffff', marginBottom: 8 },
  tableRow: { flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: '#e2e5ea' },
  headCell: { color: '#ffffff', fontWeight: 'bold', fontSize: 13, paddingVertical: 7, paddingHorizontal: 8 },
  cell: { minWidth: 0, paddingHorizontal: 6, paddingVertical: 7, fontSize: 13, color: '#0f172a', textAlignVertical: 'center' },
  priceCell: { width: 70, textAlign: 'right', fontWeight: 'bold', borderLeftWidth: 1, borderLeftColor: '#e2e5ea' },
  checkRow: { backgroundColor: '#fef3c7' },
  removeBtn: { width: 28, alignItems: 'center' },
  addLine: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2, marginBottom: 8 },
  addLineText: { fontSize: 13, fontWeight: 'bold' },
  okText: { fontSize: 12, fontWeight: 'bold', color: '#15803d', marginTop: 4 },
  warnText: { fontSize: 12, color: '#b45309', marginTop: 4 },
  resetButton: { marginTop: 12, alignItems: 'center' },
  templateRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 },
  resetText: { color: '#4a6382', fontSize: 14, fontWeight: 'bold' },
});

// ===== EXCEL FILES =====
const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

// sheets: [{ name, rows, widths }] -> an Excel workbook
const makeWorkbook = (sheets) => {
  const wb = XLSX.utils.book_new();
  sheets.forEach(({ name, rows, widths }) => {
    const ws = XLSX.utils.aoa_to_sheet(rows);
    ws['!cols'] = widths.map(wch => ({ wch }));
    XLSX.utils.book_append_sheet(wb, ws, name);
  });
  return wb;
};
const workbookBytes = (wb) => new Uint8Array(XLSX.write(wb, { type: 'array', bookType: 'xlsx' }));

// Opens the phone's Share window with the file (WhatsApp, Viber, email, Drive…).
// In the web preview it simply downloads.
const shareExcel = async (fileName, sheets) => {
  const wb = makeWorkbook(sheets);
  if (Platform.OS === 'web') { XLSX.writeFile(wb, fileName); return; }
  const file = new PhoneFile(Paths.cache, fileName);
  if (file.exists) file.delete();
  file.create();
  await file.write(workbookBytes(wb));
  await Sharing.shareAsync(file.uri, { mimeType: XLSX_MIME, dialogTitle: fileName, UTI: 'org.openxmlformats.spreadsheetml.sheet' });
};

// Lets you pick a folder on the phone and puts the file there (Android)
const saveExcelToPhone = async (fileName, sheets) => {
  const folder = await Directory.pickDirectoryAsync();
  if (!folder) return false;
  const file = folder.createFile(fileName, XLSX_MIME);
  await file.write(workbookBytes(makeWorkbook(sheets)));
  return true;
};
const wasCancelled = (e) => /cancel/i.test(String((e && e.message) || e));

// The empty price list to fill in, with an example on a second sheet
const PRICE_TEMPLATE = [
  { name: 'Prices', rows: [['Shop', 'Item', 'Price (Rf)']], widths: [24, 34, 14] },
  {
    name: 'Example',
    rows: [
      ['Fill in the first sheet like this, one item per row:'],
      ['Shop', 'Item', 'Price (Rf)'],
      ['Agora', 'Tuna can 185g', 25.5],
      ['Agora', 'Rice 5kg', 95],
      ['City Store', 'Tuna can 185g', 24],
    ],
    widths: [24, 34, 14],
  },
];

// ===== IMPORT A PRICE LIST (Excel .xlsx / .xls or .csv) =====
// Any sheet with columns named like Shop, Item and Price works (the header row
// can be anywhere near the top, e.g. under a title). Rows without a shop use
// the shop typed on the Receipts page.
const findCol = (row, re) => row.findIndex(c => re.test(String(c == null ? '' : c).trim()));
const parsePriceList = (rows, fallbackShop) => {
  // Find the header row in the first 15 rows
  let h = -1, cShop = -1, cItem = -1, cPrice = -1;
  for (let r = 0; r < Math.min(rows.length, 15); r++) {
    const row = rows[r] || [];
    const ci = findCol(row, /^(item|items|item name|product|name|description)\b/i);
    const cp = findCol(row, /^(price|rate|amount|cost|unit price)\b|\(rf\)|^rf$|^mvr$/i);
    if (ci >= 0 && cp >= 0) { h = r; cItem = ci; cPrice = cp; cShop = findCol(row, /^(shop|store|supplier|vendor|shop name)\b/i); break; }
  }
  if (h < 0) return { error: 'Couldn\'t find the columns. The first row of the list needs headings like Shop, Item and Price.' };
  const items = [];
  let skipped = 0;
  for (let r = h + 1; r < rows.length; r++) {
    const row = rows[r] || [];
    const name = String(row[cItem] == null ? '' : row[cItem]).trim();
    const rawPrice = row[cPrice];
    const found = String(rawPrice == null ? '' : rawPrice).replace(/,(?=\d{3})/g, '').match(/\d+(?:[.,]\d+)?/);
    const price = typeof rawPrice === 'number' ? rawPrice : found ? parseFloat(found[0].replace(',', '.')) : NaN;
    const shop = (cShop >= 0 ? String(row[cShop] == null ? '' : row[cShop]).trim() : '') || fallbackShop;
    if (!name && !rawPrice) continue;           // empty row
    if (!name || !(price > 0) || !shop) { skipped++; continue; }
    items.push({ name, price: Math.round(price * 100) / 100, shop, category: 'Other' });
  }
  if (!items.length) {
    return { error: cShop < 0 && !fallbackShop ? 'The list has no Shop column. Type the shop name above first, then import again.' : 'No rows with an item and a price were found.' };
  }
  return { items, skipped, shops: [...new Set(items.map(i => norm(i.shop)))].length };
};

// Read a picked file into rows (arrays of cells)
const readSheetRows = async (asset) => {
  const isCsv = /\.(csv|txt)$/i.test(asset.name || '');
  let wb;
  if (Platform.OS === 'web') {
    const res = await fetch(asset.uri);
    wb = isCsv
      ? XLSX.read(await res.text(), { type: 'string' })
      : XLSX.read(new Uint8Array(await res.arrayBuffer()), { type: 'array' });
  } else {
    const file = new PhoneFile(asset.uri);
    wb = isCsv
      ? XLSX.read(await file.text(), { type: 'string' })
      : XLSX.read(await file.base64(), { type: 'base64' });
  }
  // Use the sheet named "Prices" if there is one, otherwise the first sheet
  const name = wb.SheetNames.find(n => /price/i.test(n)) || wb.SheetNames[0];
  return XLSX.utils.sheet_to_json(wb.Sheets[name], { header: 1, raw: true, defval: '' });
};

const ImportPrices = ({ shop, onImport }) => {
  const [found, setFound] = useState(null);  // parse result waiting to be imported
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const getTemplate = async () => {
    try { await shareExcel('Price-list-template.xlsx', PRICE_TEMPLATE); }
    catch (e) { setMsg('Couldn\'t make the template file.'); }
  };

  const pick = async () => {
    setMsg(''); setFound(null);
    try {
      const res = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true, multiple: false });
      if (res.canceled || !res.assets || !res.assets.length) return;
      const asset = res.assets[0];
      if (/\.pdf$/i.test(asset.name || '')) {
        setMsg('PDF files can\'t be read here. Take a screenshot of the PDF bill and use "Gallery" above, or copy it into the Excel template.');
        return;
      }
      setBusy(true);
      const rows = await readSheetRows(asset);
      const parsed = parsePriceList(rows, shop);
      if (parsed.error) setMsg(parsed.error);
      else setFound({ ...parsed, file: asset.name });
    } catch (e) {
      setMsg('Couldn\'t open that file. Use an Excel (.xlsx) or CSV file.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View>
      <TouchableOpacity style={[scanStyles.scanButton, { backgroundColor: T.cal }]} onPress={pick} disabled={busy}>
        <Text style={scanStyles.buttonText}>{busy ? 'Reading file…' : '📄 Import from Excel / CSV'}</Text>
      </TouchableOpacity>
      <View style={scanStyles.templateRow}>
        <Text style={[scanStyles.tip, { flex: 1, marginTop: 0 }]}>Columns: Shop · Item · Price (Rf)</Text>
        <TouchableOpacity onPress={getTemplate} hitSlop={8}>
          <Text style={[scanStyles.resetText, { color: T.primary }]}>Get the template</Text>
        </TouchableOpacity>
      </View>
      {msg ? <Text style={scanStyles.warnText}>{msg}</Text> : null}
      {found && (
        <View style={[scanStyles.dataBox, { marginTop: 8 }]}>
          <Text style={scanStyles.storeName}>
            Found {found.items.length} item{found.items.length === 1 ? '' : 's'} from {found.shops} shop{found.shops === 1 ? '' : 's'}
          </Text>
          {found.items.slice(0, 6).map((it, i) => (
            <Text key={i} style={{ fontSize: 13, color: '#334155' }} numberOfLines={1}>
              • {it.name} · {it.shop} · Rf {it.price.toFixed(2)}
            </Text>
          ))}
          {found.items.length > 6 ? <Text style={{ fontSize: 12, color: '#64748b' }}>…and {found.items.length - 6} more</Text> : null}
          {found.skipped ? <Text style={scanStyles.warnText}>{found.skipped} row{found.skipped === 1 ? '' : 's'} skipped (missing item or price).</Text> : null}
          <View style={[scanStyles.btnRow, { marginTop: 10 }]}>
            <TouchableOpacity style={[scanStyles.scanButton, { backgroundColor: '#94a3b8', flex: 1 }]} onPress={() => setFound(null)}>
              <Text style={scanStyles.buttonText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[scanStyles.scanButton, { backgroundColor: T.save, flex: 2 }]}
              onPress={() => { onImport(found.items); setFound(null); }}
            >
              <Text style={scanStyles.buttonText}>Import {found.items.length}</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
    </View>
  );
};

// ===== TOOLS =====
// Export the task list, the shopping list or the saved prices: as a real Excel
// file to share or save, or as text / CSV on screen to select and copy.
const csvCell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;

const ToolsModule = ({ tasks = [], items: allItems = [], catalog = [] }) => {
  const items = allItems.filter(i => !i.heading);
  const [report, setReport] = useState('');
  const [reportTitle, setReportTitle] = useState('');

  const sortedTasks = [...tasks].sort((a, b) =>
    (a.date || '').localeCompare(b.date || '') || (a.hour * 60 + (a.minute || 0)) - (b.hour * 60 + (b.minute || 0)));
  const priced = [...catalog].filter(c => c.shop).sort((a, b) => a.shop.localeCompare(b.shop) || a.name.localeCompare(b.name));

  const headName = (i) => { const h = allItems.find(x => x.heading && x.id === i.groupId); return h ? h.name : ''; };
  const exports = {
    tasks: {
      title: 'Tasks',
      sheet: () => ({
        name: 'Tasks', widths: [14, 11, 44, 8, 11],
        rows: [['Date', 'Time', 'Task', 'Done', 'Important'], ...sortedTasks.map(t =>
          [t.date || '', fmtTime(t.hour, t.minute || 0), t.text, t.completed ? 'Yes' : 'No', t.starred ? 'Yes' : 'No'])],
      }),
      text: () => sortedTasks.map(t =>
        `${t.completed ? '☑' : '☐'} ${t.date ? fullDate(t.date) : ''} ${fmtTime(t.hour, t.minute || 0)}  ${t.starred ? '★ ' : ''}${t.text}`).join('\n'),
      csv: () => ['date,time,task,done,important', ...sortedTasks.map(t =>
        [t.date, fmtTime(t.hour, t.minute || 0), t.text, t.completed ? 'yes' : 'no', t.starred ? 'yes' : 'no'].map(csvCell).join(','))].join('\n'),
    },
    shopping: {
      title: 'Shopping list',
      sheet: () => ({
        name: 'Shopping', widths: [34, 22, 12, 9, 12, 18],
        rows: [['Item', 'Shop', 'Price (Rf)', 'Bought', 'Bought on', 'Heading'], ...items.map(i =>
          [i.name, i.shop || '', i.price ? i.price : '', i.bought ? 'Yes' : 'No', i.boughtOn || '', headName(i)])],
      }),
      text: () => items.filter(i => !boughtBefore(i, todayKey())).map(i => `${i.bought ? '☑' : '☐'} ${i.name}${i.shop ? ` (${i.shop})` : ''}${money(i.price) ? `  ${money(i.price)}` : ''}`).join('\n'),
      csv: () => ['item,shop,price,bought', ...items.map(i =>
        [i.name, i.shop, i.price ? i.price.toFixed(2) : '', i.bought ? 'yes' : 'no'].map(csvCell).join(','))].join('\n'),
    },
    prices: {
      title: 'Saved prices',
      sheet: () => ({
        name: 'Prices', widths: [24, 34, 14],
        rows: [['Shop', 'Item', 'Price (Rf)'], ...priced.map(c => [c.shop, c.name, c.price ? c.price : ''])],
      }),
      text: () => {
        let last = '';
        return priced.map(c => {
          const head = c.shop !== last ? `\n${c.shop}\n` : '';
          last = c.shop;
          return `${head}  • ${c.name}  ${money(c.price)}`;
        }).join('\n').trim();
      },
      csv: () => ['shop,item,price', ...priced.map(c =>
        [c.shop, c.name, c.price ? c.price.toFixed(2) : ''].map(csvCell).join(','))].join('\n'),
    },
  };

  const run = (key, format) => {
    const e = exports[key];
    const out = e[format]();
    setReportTitle(`${e.title} · ${format === 'csv' ? 'CSV' : 'Text'}`);
    setReport(out || '(nothing to export yet)');
  };

  // Real Excel file. `where`: 'share' or 'phone'
  const [excelFor, setExcelFor] = useState(null);
  const [excelNote, setExcelNote] = useState('');
  const makeExcel = async (key, where) => {
    setExcelNote('');
    const sheet = exports[key].sheet();
    if (sheet.rows.length < 2) { setExcelNote('Nothing to export yet.'); return; }
    const fileName = `Daily-Tasks-${sheet.name}-${todayKey()}.xlsx`;
    try {
      if (where === 'phone') {
        if (await saveExcelToPhone(fileName, [sheet])) setExcelNote(`Saved ${fileName}`);
      } else {
        await shareExcel(fileName, [sheet]);
        if (Platform.OS === 'web') setExcelNote(`Saved ${fileName}`);
      }
    } catch (e) {
      if (!wasCancelled(e)) {
        setExcelNote(where === 'phone'
          ? 'Couldn\'t save in that folder. Pick or make another folder, or use Share.'
          : 'Couldn\'t make the Excel file. Please try again.');
      }
    }
  };
  // On Android ask: share it, or save it on the phone. Elsewhere, share covers both.
  const pressExcel = (key) => {
    setExcelNote('');
    if (Platform.OS === 'android') setExcelFor(v => (v === key ? null : key));
    else { setExcelFor(key); makeExcel(key, 'share'); }
  };

  return (
    <ScrollView contentContainerStyle={toolStyles.container}>
      {Object.keys(exports).map(key => (
        <View key={key} style={toolStyles.block}>
          <Text style={toolStyles.heading}>Export {exports[key].title.toLowerCase()}</Text>
          <View style={toolStyles.buttonRow}>
            <TouchableOpacity style={[toolStyles.btn, { backgroundColor: T.add, flex: 1.4 }]} onPress={() => pressExcel(key)}>
              <Text style={toolStyles.btnText}>Excel file</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[toolStyles.btn, { backgroundColor: T.primary }]} onPress={() => run(key, 'text')}>
              <Text style={toolStyles.btnText}>Text</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[toolStyles.btn, { backgroundColor: T.primary }]} onPress={() => run(key, 'csv')}>
              <Text style={toolStyles.btnText}>CSV</Text>
            </TouchableOpacity>
          </View>
          {excelFor === key && Platform.OS === 'android' ? (
            <View style={[toolStyles.buttonRow, { marginTop: 8 }]}>
              <TouchableOpacity style={[toolStyles.btn, toolStyles.softBtn]} onPress={() => makeExcel(key, 'share')}>
                <Text style={toolStyles.softText}>Share it</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[toolStyles.btn, toolStyles.softBtn]} onPress={() => makeExcel(key, 'phone')}>
                <Text style={toolStyles.softText}>Save on phone</Text>
              </TouchableOpacity>
            </View>
          ) : null}
          {excelFor === key && excelNote ? <Text style={toolStyles.excelNote}>{excelNote}</Text> : null}
        </View>
      ))}
      {report ? (
        <View style={toolStyles.outputBox}>
          <Text style={toolStyles.outputTitle}>{reportTitle} — press and hold to copy</Text>
          <Text style={toolStyles.output} selectable>{report}</Text>
        </View>
      ) : null}
    </ScrollView>
  );
};

const toolStyles = StyleSheet.create({
  container: { padding: 16, paddingBottom: 30 },
  block: { backgroundColor: '#ffffff', borderRadius: 14, padding: 14, marginBottom: 12, shadowColor: '#0f172a', shadowOpacity: 0.12, shadowRadius: 6, shadowOffset: { width: 0, height: 3 }, elevation: 4 },
  heading: { fontWeight: 'bold', fontSize: 15, marginBottom: 10, color: '#0f172a' },
  buttonRow: { flexDirection: 'row', gap: 10 },
  btn: { flex: 1, paddingVertical: 11, borderRadius: 10, alignItems: 'center' },
  btnText: { color: '#ffffff', fontWeight: 'bold', fontSize: 13 },
  softBtn: { backgroundColor: '#e2e8f0' },
  softText: { color: '#1e293b', fontWeight: 'bold', fontSize: 13 },
  excelNote: { marginTop: 8, fontSize: 12, color: '#475569' },
  outputBox: { backgroundColor: '#ffffff', borderRadius: 14, padding: 14 },
  outputTitle: { fontSize: 12, color: '#64748b', marginBottom: 6, fontWeight: '600' },
  output: { padding: 10, backgroundColor: '#f8fafc', borderRadius: 8, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace', fontSize: 12 },
});

// --- DATE & TIME HELPERS ---
const pad = (n) => String(n).padStart(2, '0');
const toKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const fromKey = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const fullDate = (k) => { const d = fromKey(k); return `${DAY_NAMES[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]}`; };
const fmtTime = (h, m = 0) => `${h % 12 === 0 ? 12 : h % 12}:${pad(m)} ${h >= 12 ? 'PM' : 'AM'}`;
const todayKey = () => toKey(new Date());

// Round tick circle used for tasks and shopping items
const Check = ({ done, small }) => (
  <View style={[styles.check, small && styles.checkSmall, done && styles.checkOn]}>
    {done ? <Ionicons name="checkmark" size={small ? 13 : 16} color="#ffffff" /> : null}
  </View>
);

// --- COLOUR THEMES (only colours change; every button works the same) ---
const THEMES = [
  { key: 'slate', name: 'Slate', primary: '#4a6382', bg: '#eceef1', card: '#ffffff', accent: '#f5b83d', accentText: '#1f2937', accentSoft: '#fdf0d0', add: '#2a9d8f', cal: '#8e7dbe', save: '#e76f51', soft: '#dde1e7', soft2: '#eef1f5', arrowBg: '#fde2e4', arrow: '#d62839', time: '#6d4fb0', timeBg: '#f3effc', title: '#1f2937', chip: null },
  { key: 'lagoon', name: 'Lagoon', primary: '#0f766e', bg: '#d9f0eb', card: '#f4fbf9', accent: '#0f766e', accentText: '#ffffff', accentSoft: '#cdeee7', add: '#0f766e', cal: '#5fb3a6', save: '#0f766e', soft: '#d3ebe6', soft2: '#e6f5f2', arrowBg: '#d3ebe6', arrow: '#0f766e', time: '#0f766e', timeBg: '#e0f3ef', title: '#0b3d38', chip: '#eaf6f3' },
  { key: 'apricot', name: 'Apricot', primary: '#c2410c', bg: '#fbe8dc', card: '#fff6ef', accent: '#e2570f', accentText: '#ffffff', accentSoft: '#fcdcc8', add: '#d9530f', cal: '#f0a77a', save: '#c2410c', soft: '#f6d9c6', soft2: '#fbeae0', arrowBg: '#f9d6c2', arrow: '#c2410c', time: '#b3410f', timeBg: '#fde7da', title: '#3a1a0a', chip: '#fbe3d4' },
  { key: 'ocean', name: 'Ocean', primary: '#1d4ed8', bg: '#e3ecfb', card: '#f7faff', accent: '#2563eb', accentText: '#ffffff', accentSoft: '#d6e3fb', add: '#0ea5e9', cal: '#6d8ff0', save: '#1d4ed8', soft: '#d9e4f8', soft2: '#ecf2fd', arrowBg: '#dbe6fb', arrow: '#1d4ed8', time: '#1e40af', timeBg: '#e5edfc', title: '#0b1f4d', chip: '#e9f0fc' },
  { key: 'rose', name: 'Rose', primary: '#be185d', bg: '#fbe7ef', card: '#fff7fa', accent: '#db2777', accentText: '#ffffff', accentSoft: '#fbd3e3', add: '#e0457b', cal: '#f093b6', save: '#be185d', soft: '#f6d6e3', soft2: '#fcebf2', arrowBg: '#f9d3e2', arrow: '#be185d', time: '#9d174d', timeBg: '#fde4ee', title: '#4a0b25', chip: '#fce6ef' },
  { key: 'forest', name: 'Forest', primary: '#2f6b3a', bg: '#e6efe1', card: '#f7fbf4', accent: '#5a9a4b', accentText: '#ffffff', accentSoft: '#d6e9cc', add: '#3f8a4a', cal: '#8bb77a', save: '#2f6b3a', soft: '#d9e6d1', soft2: '#edf4e8', arrowBg: '#dbe9d2', arrow: '#2f6b3a', time: '#2f6b3a', timeBg: '#e5f0de', title: '#1b3320', chip: '#eaf3e4' },
  { key: 'lavender', name: 'Lavender', primary: '#6d28d9', bg: '#ede7fb', card: '#faf7ff', accent: '#8b5cf6', accentText: '#ffffff', accentSoft: '#e2d7fb', add: '#7c3aed', cal: '#b49cf5', save: '#6d28d9', soft: '#e2daf7', soft2: '#f2edfd', arrowBg: '#e5dcfb', arrow: '#6d28d9', time: '#5b21b6', timeBg: '#efe9fd', title: '#2a1257', chip: '#f1ecfd' },
  { key: 'sunflower', name: 'Sunflower', primary: '#a16207', bg: '#fbf3d6', card: '#fffbea', accent: '#eab308', accentText: '#1f2937', accentSoft: '#fbecb1', add: '#ca8a04', cal: '#e5b94a', save: '#a16207', soft: '#f3e6b5', soft2: '#fcf5dc', arrowBg: '#f8e8ad', arrow: '#a16207', time: '#854d0e', timeBg: '#fcf1c9', title: '#3b2a05', chip: '#fdf4d3' },
];
// The theme in use. Changed from the Tools tab (see MainApp).
let T = THEMES[0];

// Each weekday gets its own soft colour in the date strip
const DAY_COLORS = ['#fde2e4', '#e2ece9', '#dbe7f5', '#fff1c1', '#e8def8', '#d9f2e6', '#fbe4d5'];
const FUTURE_GRADIENT = ['#ff7a7a', '#d62839']; // days ahead that have tasks

// One day in the date strip. Pops up (springs bigger) when it's picked.
const DayChip = ({ label, num, dots, color, gradient, active, isToday, onPress }) => {
  const scale = useRef(new Animated.Value(active ? 1.12 : 1)).current;
  useEffect(() => {
    Animated.spring(scale, { toValue: active ? 1.12 : 1, friction: 4, tension: 160, useNativeDriver: true }).start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);
  const light = !!gradient || (isToday && T.accentText === '#ffffff');
  const inner = (
    <>
      <Text style={[styles.dayTop, light && styles.dayTextLight]}>{label}</Text>
      <Text style={[styles.dayNum, light && styles.dayTextLight]}>{num}</Text>
      <Text style={[styles.dayDot, light && styles.dayTextLight]}>{dots}</Text>
    </>
  );
  return (
    <TouchableOpacity activeOpacity={0.8} onPress={onPress}>
      <Animated.View
        style={[
          styles.dayChip,
          { backgroundColor: isToday ? T.accent : (T.chip || color), transform: [{ scale }] },
          active && styles.dayChipActive,
        ]}
      >
        {gradient ? (
          <LinearGradient colors={gradient} style={styles.dayGradient}>{inner}</LinearGradient>
        ) : (
          <View style={styles.dayGradient}>{inner}</View>
        )}
      </Animated.View>
    </TouchableOpacity>
  );
};

// --- COLOURS, FONTS & SHARED ROW TOOLS ---
// Highlight colours (null = no highlight). New rows get one of these at random.
const HIGHLIGHTS = [null, '#c8956b', '#ffd6a5', '#caffbf', '#9bf6ff', '#bdb2ff', '#ffc6ff', '#fdffb6', '#a0c4ff', '#ffadad'];
const COPPER = '#c8956b'; // task pills with no colour picked

// Lighter / darker version of a colour, for the glossy pill look.
// amt > 0 mixes in white, amt < 0 mixes in black (0..1).
const shade = (hex, amt) => {
  const h = (hex || COPPER).replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map(c => c + c).join('') : h, 16);
  const mix = (c) => Math.round(amt >= 0 ? c + (255 - c) * amt : c * (1 + amt));
  const r = mix((n >> 16) & 255), g = mix((n >> 8) & 255), b = mix(n & 255);
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
};
const glossOf = (base) => [shade(base, 0.45), shade(base, 0.12), base, shade(base, -0.22)];

// Two-colour gradient fills for rows (pick in the ⋮ menu under "Gradient")
const GRADIENTS = [
  { key: 'sunset', colors: ['#ffd3a5', '#fd8a8a'] },
  { key: 'ocean', colors: ['#c2e9fb', '#81a4f8'] },
  { key: 'mint', colors: ['#e3fcb0', '#6fd3a0'] },
  { key: 'lavender', colors: ['#f0dcff', '#a593e0'] },
  { key: 'gold', colors: ['#fff3b0', '#e8a33d'] },
];
// The fill for a row: { colors, locations?, diagonal }
const fillOf = (item, doneGrey) => {
  if (doneGrey) return { colors: glossOf('#b8bec7'), locations: [0, 0.4, 0.7, 1] };
  const g = item.gradient && GRADIENTS.find(x => x.key === item.gradient);
  if (g) return { colors: g.colors, diagonal: true };
  return { colors: glossOf(item.highlight || COPPER), locations: [0, 0.4, 0.7, 1] };
};
// Draws a row's fill behind its content, with a soft shine on the top half
const RowFill = ({ item, doneGrey, radius }) => {
  const f = fillOf(item, doneGrey);
  return (
    <>
      <LinearGradient
        colors={f.colors}
        locations={f.locations}
        start={f.diagonal ? { x: 0, y: 0 } : { x: 0.5, y: 0 }}
        end={f.diagonal ? { x: 1, y: 1 } : { x: 0.5, y: 1 }}
        style={[styles.fillLayer, { borderRadius: radius }]}
      />
      <View style={[styles.shineLayer, { borderTopLeftRadius: radius, borderTopRightRadius: radius }]} />
    </>
  );
};

const AUTO_COLORS = HIGHLIGHTS.slice(1);
const randomColor = () => AUTO_COLORS[Math.floor(Math.random() * AUTO_COLORS.length)];
const TEXT_COLORS = ['#1e293b', '#b91c1c', '#1d4ed8', '#15803d', '#7e22ce', '#c2410c'];
const SIZES = [{ key: 'S', size: 13 }, { key: 'M', size: 15 }, { key: 'L', size: 18 }];

// How a row's text looks, from its saved style
const textLook = (item) => ({
  color: item.textColor || item.color || '#1e293b',
  fontSize: item.fontSize || 15,
  fontWeight: item.isBold || item.starred ? 'bold' : 'normal',
});

// Highlight, text colour, size and bold. Used in the ⋯ menu and in Edit.
const StylePanel = ({ value, onChange }) => (
  <View>
    <Text style={styles.panelLabel}>Highlight</Text>
    <View style={styles.swatchRow}>
      {HIGHLIGHTS.map(c => (
        <TouchableOpacity
          key={c || 'none'}
          onPress={() => onChange({ highlight: c, gradient: null })}
          style={[styles.swatch, { backgroundColor: c || '#ffffff' }, !value.gradient && (value.highlight || null) === c && styles.swatchOn]}
        >
          {!c && <Text style={styles.noColor}>✕</Text>}
        </TouchableOpacity>
      ))}
    </View>
    <Text style={styles.panelLabel}>Gradient</Text>
    <View style={styles.swatchRow}>
      {GRADIENTS.map(g => (
        <TouchableOpacity key={g.key} onPress={() => onChange({ gradient: g.key })}>
          <LinearGradient
            colors={g.colors}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[styles.gradSwatch, value.gradient === g.key && styles.swatchOn]}
          />
        </TouchableOpacity>
      ))}
    </View>
    <Text style={styles.panelLabel}>Text colour</Text>
    <View style={styles.swatchRow}>
      {TEXT_COLORS.map(c => (
        <TouchableOpacity
          key={c}
          onPress={() => onChange({ textColor: c })}
          style={[styles.swatch, { backgroundColor: c }, (value.textColor || value.color || TEXT_COLORS[0]) === c && styles.swatchOn]}
        />
      ))}
    </View>
    <Text style={styles.panelLabel}>Text size & bold</Text>
    <View style={styles.swatchRow}>
      {SIZES.map(s => {
        const on = (value.fontSize || 15) === s.size;
        return (
          <TouchableOpacity key={s.key} style={[styles.sizeBtn, on && styles.sizeOn]} onPress={() => onChange({ fontSize: s.size })}>
            <Text style={[{ fontSize: s.size, fontWeight: 'bold', color: '#334155' }, on && { color: '#ffffff' }]}>A</Text>
          </TouchableOpacity>
        );
      })}
      <TouchableOpacity style={[styles.sizeBtn, value.isBold && styles.sizeOn]} onPress={() => onChange({ isBold: !value.isBold })}>
        <Text style={[{ fontSize: 16, fontWeight: '900', color: '#334155' }, value.isBold && { color: '#ffffff' }]}>B</Text>
      </TouchableOpacity>
    </View>
  </View>
);

// The ⋮ menu: slides up from the bottom. Works for one row or many.
// `part`: 'all' (actions and colours), 'more' (actions only) or 'style' (colours only)
const RowMenu = ({ visible, part = 'all', title, value, isTask, count, onClose, onChange, onEdit, onDelete, onSelect, onToggleDone, onSend, onMoveTo }) => (
  <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
    <TouchableOpacity style={styles.sheetBackdrop} activeOpacity={1} onPress={onClose}>
      <TouchableOpacity activeOpacity={1} style={styles.sheet}>
        <View style={styles.sheetHandle} />
        <Text style={styles.sheetTitle} numberOfLines={1}>{count > 1 ? `${count} selected` : title}</Text>
        {part !== 'style' && <View style={styles.sheetActions}>
          {onToggleDone && (
            <TouchableOpacity style={styles.sheetAction} onPress={onToggleDone}>
              <Ionicons name={value.completed || value.bought ? 'arrow-undo-circle-outline' : 'checkmark-circle'} size={22} color="#15803d" />
              <Text style={styles.sheetActionText}>
                {isTask ? (value.completed ? 'Not done' : 'Done') : (value.bought ? 'Not bought' : 'Bought')}
              </Text>
            </TouchableOpacity>
          )}
          {isTask && (
            <TouchableOpacity style={styles.sheetAction} onPress={() => onChange({ starred: !value.starred })}>
              <Ionicons name={value.starred ? 'star' : 'star-outline'} size={22} color="#f59e0b" />
              <Text style={styles.sheetActionText}>{value.starred ? 'Unstar' : 'Important'}</Text>
            </TouchableOpacity>
          )}
          {onEdit && count <= 1 && (
            <TouchableOpacity style={styles.sheetAction} onPress={onEdit}>
              <Ionicons name="create-outline" size={22} color={T.primary} />
              <Text style={styles.sheetActionText}>Edit</Text>
            </TouchableOpacity>
          )}
          {onSend && count <= 1 && (
            <TouchableOpacity style={styles.sheetAction} onPress={onSend}>
              <Ionicons name="paper-plane-outline" size={22} color="#2563eb" />
              <Text style={styles.sheetActionText}>Send</Text>
            </TouchableOpacity>
          )}
          {onMoveTo && (
            <TouchableOpacity style={styles.sheetAction} onPress={onMoveTo}>
              <Ionicons name="return-down-forward" size={22} color="#2563eb" />
              <Text style={styles.sheetActionText}>Put under…</Text>
            </TouchableOpacity>
          )}
          {count <= 1 && onSelect && (
            <TouchableOpacity style={styles.sheetAction} onPress={onSelect}>
              <Ionicons name="checkbox-outline" size={22} color="#2a9d8f" />
              <Text style={styles.sheetActionText}>Select more</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity style={styles.sheetAction} onPress={onDelete}>
            <Ionicons name="trash-outline" size={22} color="#dc2626" />
            <Text style={[styles.sheetActionText, { color: '#dc2626' }]}>Delete</Text>
          </TouchableOpacity>
        </View>}
        {part !== 'more' && <StylePanel value={value} onChange={onChange} />}
        <TouchableOpacity style={styles.sheetDone} onPress={onClose}>
          <Text style={styles.activeText}>Close</Text>
        </TouchableOpacity>
      </TouchableOpacity>
    </TouchableOpacity>
  </Modal>
);

// Press and hold a row and this toolbar opens above the list, with every
// editing button in one place.
const EditToolbar = ({ count, canUndo, canRedo, onUndo, onRedo, onEdit, onColour, onUp, onDown, onMore, onDone }) => {
  const Btn = ({ icon, label, onPress, off, color, strong }) => (
    <TouchableOpacity
      style={[styles.editBtn, strong && { backgroundColor: T.primary }, off && styles.toolOff]}
      onPress={onPress}
      disabled={!!off}
      accessibilityLabel={label}
    >
      <Ionicons name={icon} size={18} color={strong ? '#ffffff' : color || T.primary} />
      <Text style={[styles.editBtnText, strong && { color: '#ffffff' }]} numberOfLines={1}>{label}</Text>
    </TouchableOpacity>
  );
  return (
    <View style={styles.editBar}>
      {Btn({ icon: 'create-outline', label: 'Edit', onPress: onEdit, off: count !== 1 })}
      {Btn({ icon: 'color-palette-outline', label: 'Colour', onPress: onColour, off: !count })}
      {Btn({ icon: 'arrow-up', label: 'Up', onPress: onUp, off: !count })}
      {Btn({ icon: 'arrow-down', label: 'Down', onPress: onDown, off: !count })}
      {Btn({ icon: 'ellipsis-horizontal', label: 'More', onPress: onMore, off: !count })}
      {Btn({ icon: 'arrow-undo', label: 'Undo', onPress: onUndo, off: !canUndo })}
      {Btn({ icon: 'arrow-redo', label: 'Redo', onPress: onRedo, off: !canRedo })}
      {Btn({ icon: 'checkmark', label: 'Done', onPress: onDone, strong: true })}
    </View>
  );
};

// Choose between looks, e.g. List / Classic
const LookSwitch = ({ options, value, onChange }) => (
  <View style={styles.toggleRow}>
    {options.map(o => (
      <TouchableOpacity key={o.key} style={[styles.toggleBtn, value === o.key && styles.activeBtn]} onPress={() => onChange(o.key)}>
        <Text style={value === o.key ? styles.activeText : styles.btnText}>{o.label}</Text>
      </TouchableOpacity>
    ))}
  </View>
);

// Pin a page: the app then opens on it, until it's unpinned
const PinButton = ({ on, onPress }) => (
  <TouchableOpacity
    style={[styles.pinBtn, on && styles.pinBtnOn]}
    onPress={onPress}
    hitSlop={4}
    accessibilityLabel={on ? 'Unpin this page' : 'Pin this page'}
  >
    <Ionicons name={on ? 'pin' : 'pin-outline'} size={16} color={on ? T.accentText : T.primary} />
  </TouchableOpacity>
);

// Move the selected rows one step up (-1) or down (+1) within `ordered`.
// Returns the new order. Selected rows move together as a group.
const moveSelected = (ordered, selected, dir) => {
  const list = [...ordered];
  const isSel = (x) => selected.has(x.id);
  if (dir < 0) {
    for (let i = 1; i < list.length; i++) {
      if (isSel(list[i]) && !isSel(list[i - 1])) [list[i - 1], list[i]] = [list[i], list[i - 1]];
    }
  } else {
    for (let i = list.length - 2; i >= 0; i--) {
      if (isSel(list[i]) && !isSel(list[i + 1])) [list[i + 1], list[i]] = [list[i], list[i + 1]];
    }
  }
  return list;
};

// --- REMINDERS ---
// Five choices. In the installed app these are real phone notifications that
// work even when the app is closed. On Android each choice is its own
// notification "channel", which decides sound and vibration:
//  - Ring: notification sound + vibration (follows the phone's ring/silent mode)
//  - Vibrate: vibration only, no sound
//  - Silent: just appears, no sound or vibration
//  - Alarm: plays on the ALARM volume like a clock alarm, so it still rings when
//    the phone is on silent, with a long vibration
const REMINDER_MODES = [
  { key: 'off', label: 'Off', icon: 'notifications-off-outline' },
  { key: 'sound', label: 'Ring', icon: 'volume-high-outline' },
  { key: 'vibrate', label: 'Vibrate', icon: 'phone-portrait-outline' },
  { key: 'quiet', label: 'Silent', icon: 'notifications-outline' },
  { key: 'alarm', label: 'Alarm', icon: 'alarm-outline' },
];
// "On time", then every 5 minutes up to 2 hours before
const REMINDER_LEADS = [0, ...Array.from({ length: 24 }, (_, i) => (i + 1) * 5)];
const leadLabel = (m) => {
  if (!m) return 'On time';
  if (m < 60) return `${m} min before`;
  const h = Math.floor(m / 60), r = m % 60;
  return r ? `${h} h ${r} min before` : `${h} h before`;
};

// Real phone notifications are loaded only where they work: in the installed
// app. Inside Expo Go on Android they were removed by Expo, and loading them
// there crashes the app, so there (and in the web preview) reminders are
// in-app instead: a pop-up + vibration while the app is open.
const IN_EXPO_GO = Constants.executionEnvironment === 'storeClient' || Constants.appOwnership === 'expo';
const PHONE_NOTIFICATIONS_OK = Platform.OS !== 'web' && !(Platform.OS === 'android' && IN_EXPO_GO);
let notifModule;
const getNotifications = () => {
  if (notifModule !== undefined) return notifModule;
  notifModule = null;
  if (!PHONE_NOTIFICATIONS_OK) return null;
  try {
    const N = require('expo-notifications');
    // While the app is open, still show the notification (and its sound)
    N.setNotificationHandler({
      handleNotification: async (n) => {
        const mode = n.request.content.data && n.request.content.data.mode;
        return {
          shouldShowAlert: true, shouldShowBanner: true, shouldShowList: true,
          shouldPlaySound: mode === 'sound' || mode === 'alarm', shouldSetBadge: false,
        };
      },
    });
    notifModule = N;
  } catch (e) {
    notifModule = null;
  }
  return notifModule;
};

let channelsReady = false;
const setupChannels = async (N) => {
  if (channelsReady || Platform.OS !== 'android') return;
  await N.setNotificationChannelAsync('ring', {
    name: 'Ring', importance: N.AndroidImportance.HIGH,
    sound: 'default', vibrationPattern: [0, 300, 200, 300], enableVibrate: true,
  });
  await N.setNotificationChannelAsync('vibrate', {
    name: 'Vibrate only', importance: N.AndroidImportance.HIGH,
    sound: null, vibrationPattern: [0, 500, 250, 500, 250, 500], enableVibrate: true,
  });
  await N.setNotificationChannelAsync('quiet', {
    name: 'Silent', importance: N.AndroidImportance.DEFAULT,
    sound: null, enableVibrate: false, vibrationPattern: [0],
  });
  await N.setNotificationChannelAsync('alarm', {
    name: 'Alarm', importance: N.AndroidImportance.MAX,
    sound: 'default', bypassDnd: true, enableVibrate: true,
    vibrationPattern: [0, 1000, 500, 1000, 500, 1000, 500, 1000, 500, 1000],
    audioAttributes: {
      usage: N.AndroidAudioUsage.ALARM,
      contentType: N.AndroidAudioContentType.SONIFICATION,
    },
    lockscreenVisibility: N.AndroidNotificationVisibility.PUBLIC,
  });
  channelsReady = true;
};

// A "Send message" button on each reminder. Tapping it opens the app with the
// message ready (see MainApp, which listens for it).
const SEND_CATEGORY = 'taskReminder';
const SEND_ACTION = 'sendMessage';
let sendButtonReady = false;
const setupSendButton = async (N) => {
  if (sendButtonReady) return;
  try {
    await N.setNotificationCategoryAsync(SEND_CATEGORY, [
      { identifier: SEND_ACTION, buttonTitle: 'Send message', options: { opensAppToForeground: true } },
    ]);
    sendButtonReady = true;
  } catch (e) { /* the reminder still works without the button */ }
};

// Returns { id, at, local } when set, or { error } explaining why not.
// `local` = an in-app reminder (pops up while the app is open).
const scheduleReminder = async ({ taskId, text, date, hour, minute, mode, lead }) => {
  if (mode === 'off') return {};
  const when = fromKey(date);
  when.setHours(hour, minute - (lead || 0), 0, 0);
  const at = when.getTime();
  if (at <= Date.now() + 5000) return { error: 'That time has already passed, so no reminder was set.' };
  const local = { id: `local-${Date.now()}`, at, local: true };
  const N = getNotifications();
  if (!N) return local;
  try {
    const perm = await N.requestPermissionsAsync();
    if (!perm.granted) {
      return { ...local, error: 'Notifications are turned off for this app, so the reminder only pops up while the app is open. Turn them on in your phone settings.' };
    }
    await setupChannels(N);
    await setupSendButton(N);
    const channelId = mode === 'sound' ? 'ring' : mode;
    const id = await N.scheduleNotificationAsync({
      content: {
        title: mode === 'alarm' ? `⏰ ${text}` : (lead ? `In ${leadLabel(lead).replace(' before', '')}: ${text}` : text),
        body: `${fullDate(date)} at ${fmtTime(hour, minute)}`,
        sound: mode === 'sound' || mode === 'alarm' ? 'default' : false,
        priority: mode === 'alarm' ? 'max' : 'high',
        data: { mode, taskId },
        categoryIdentifier: SEND_CATEGORY,
      },
      trigger: { type: N.SchedulableTriggerInputTypes.DATE, date: when, channelId },
    });
    return { id, at };
  } catch (e) {
    return local;
  }
};

const cancelReminder = (id) => {
  if (!id || String(id).startsWith('local-')) return; // in-app reminders just stop with the task
  const N = getNotifications();
  if (N) N.cancelScheduledNotificationAsync(id).catch(() => {});
};

// Pop-up shown by in-app reminders
const ReminderAlert = ({ task, onClose, onSend }) => (
  <Modal visible={!!task} transparent animationType="fade" onRequestClose={onClose}>
    <View style={styles.modalBackdrop}>
      {task ? (
        <View style={[styles.modalCard, styles.alertCard]}>
          <Ionicons name="alarm" size={44} color="#d62839" />
          <Text style={styles.alertTitle}>Reminder</Text>
          <Text style={styles.alertText}>{task.text}</Text>
          <Text style={styles.alertWhen}>{fullDate(task.date)} at {fmtTime(task.hour, task.minute || 0)}</Text>
          <TouchableOpacity style={[styles.modalBtn, styles.modalSave, { alignSelf: 'stretch', marginTop: 16 }]} onPress={onClose}>
            <Text style={styles.activeText}>OK</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.modalBtn, styles.modalCancel, { alignSelf: 'stretch', marginTop: 8 }]} onPress={onSend}>
            <Text style={styles.modalCancelText}>Send message</Text>
          </TouchableOpacity>
        </View>
      ) : null}
    </View>
  </Modal>
);

// --- SCHEDULE POP-UP: calendar + time in one window ---
const WEEK_HEAD = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

// Used both for new tasks and for editing an existing one (`editing` = true)
const ScheduleModal = ({ visible, editing, initialText, initialDate, initialMins, initialReminder, initialLead, initialStyle, initialSendTo, tasks, onCancel, onSave }) => {
  const [text, setText] = useState('');
  const [date, setDate] = useState(initialDate);
  const [hour12, setHour12] = useState(9);   // 1-12
  const [minute, setMinute] = useState(0);
  const [pm, setPm] = useState(false);
  const [clockOpen, setClockOpen] = useState(false); // the phone's clock picker
  const leadRef = useRef(null);
  const [month, setMonth] = useState(fromKey(initialDate));
  const [error, setError] = useState('');
  const [reminder, setReminder] = useState(initialReminder);
  const [lead, setLead] = useState(initialLead);
  const [saving, setSaving] = useState(false);
  const [look, setLook] = useState({});
  const [sendTo, setSendTo] = useState(''); // phone number to message about this task

  // Fill the window each time it opens
  useEffect(() => {
    if (!visible) return;
    const h = Math.floor(initialMins / 60);
    setText(initialText);
    setDate(initialDate);
    setHour12(h % 12 === 0 ? 12 : h % 12);
    setMinute(initialMins % 60);
    setPm(h >= 12);
    setMonth(fromKey(initialDate));
    setError('');
    setReminder(initialReminder);
    setLead(initialLead);
    setSaving(false);
    setLook(initialStyle || {});
    setSendTo(initialSendTo || '');
    // Only refill when the window opens, not on every change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const today = todayKey();
  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const cells = [
    ...Array(first.getDay()).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];
  const moveMonth = (n) => setMonth(new Date(month.getFullYear(), month.getMonth() + n, 1));
  const hour24 = (hour12 % 12) + (pm ? 12 : 0);

  const save = () => {
    if (!text.trim()) {
      setError('Type what the task is first.');
      return;
    }
    setSaving(true);
    onSave({ text: text.trim(), date, mins: hour24 * 60 + minute, reminder, lead, look, sendTo: sendTo.trim() });
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={styles.modalBackdrop}>
        <View style={styles.modalCard}>
          <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <Text style={styles.modalTitle}>{editing ? 'Edit task' : 'Schedule task'}</Text>
          <TextInput
            style={styles.formInput}
            placeholder="What do you need to do?"
            value={text}
            onChangeText={(v) => { setText(v); setError(''); }}
          />

          {/* Month calendar */}
          <View style={styles.calHeader}>
            <TouchableOpacity style={styles.calArrow} onPress={() => moveMonth(-1)}>
              <Ionicons name="chevron-back" size={20} color={T.primary} />
            </TouchableOpacity>
            <Text style={styles.calMonth}>{MONTH_NAMES[month.getMonth()]} {month.getFullYear()}</Text>
            <TouchableOpacity style={styles.calArrow} onPress={() => moveMonth(1)}>
              <Ionicons name="chevron-forward" size={20} color={T.primary} />
            </TouchableOpacity>
          </View>
          <View style={styles.calGrid}>
            {WEEK_HEAD.map((w, i) => (
              <Text key={`h${i}`} style={styles.calHead}>{w}</Text>
            ))}
            {cells.map((n, i) => {
              if (!n) return <View key={`e${i}`} style={styles.calCell} />;
              const k = toKey(new Date(month.getFullYear(), month.getMonth(), n));
              const picked = k === date;
              const hasTasks = tasks.some(t => (t.date || today) === k && !t.completed);
              return (
                <TouchableOpacity key={k} style={styles.calCell} onPress={() => setDate(k)}>
                  <View style={[styles.calDay, k === today && styles.calToday, picked && styles.calPicked]}>
                    <Text style={[styles.calNum, picked && { color: T.accentText, fontWeight: 'bold' }]}>{n}</Text>
                  </View>
                  <View style={[styles.calDot, hasTasks && { backgroundColor: k > today ? '#d62839' : '#4a6382' }]} />
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Time: tap to open the phone's clock and pick any hour and minute */}
          <TouchableOpacity style={styles.timeTap} onPress={() => setClockOpen(true)}>
            <Ionicons name="time-outline" size={26} color={T.time} />
            <Text style={styles.bigTime}>{hour12}:{pad(minute)} {pm ? 'PM' : 'AM'}</Text>
            <Text style={styles.timeTapHint}>Tap to change</Text>
          </TouchableOpacity>

          {clockOpen && Platform.OS !== 'web' && (
            <DateTimePicker
              mode="time"
              display={Platform.OS === 'ios' ? 'spinner' : 'clock'}
              is24Hour={false}
              value={(() => { const d = new Date(); d.setHours((hour12 % 12) + (pm ? 12 : 0), minute, 0, 0); return d; })()}
              onChange={(event, picked) => {
                // Android closes its clock by itself; iOS keeps the spinner open until "Done"
                if (Platform.OS === 'android') setClockOpen(false);
                if (event.type === 'set' && picked) {
                  const h = picked.getHours();
                  setHour12(h % 12 === 0 ? 12 : h % 12);
                  setMinute(picked.getMinutes());
                  setPm(h >= 12);
                }
              }}
            />
          )}
          {clockOpen && Platform.OS === 'ios' && (
            <TouchableOpacity style={[styles.modalBtn, styles.modalCancel, { marginTop: 6 }]} onPress={() => setClockOpen(false)}>
              <Text style={styles.modalCancelText}>Done</Text>
            </TouchableOpacity>
          )}

          {/* Web preview has no phone clock: simple buttons instead */}
          {clockOpen && Platform.OS === 'web' && (
            <View style={styles.webClock}>
              <View style={styles.webClockRow}>
                <Text style={styles.webClockLabel}>Hour</Text>
                <TouchableOpacity style={styles.stepBtn} onPress={() => setHour12(h => (h === 1 ? 12 : h - 1))}><Text style={styles.stepText}>−</Text></TouchableOpacity>
                <Text style={styles.webClockVal}>{hour12}</Text>
                <TouchableOpacity style={styles.stepBtn} onPress={() => setHour12(h => (h === 12 ? 1 : h + 1))}><Text style={styles.stepText}>+</Text></TouchableOpacity>
              </View>
              <View style={styles.webClockRow}>
                <Text style={styles.webClockLabel}>Minute</Text>
                <TouchableOpacity style={styles.stepBtn} onPress={() => setMinute(m => (m + 59) % 60)}><Text style={styles.stepText}>−</Text></TouchableOpacity>
                <Text style={styles.webClockVal}>{pad(minute)}</Text>
                <TouchableOpacity style={styles.stepBtn} onPress={() => setMinute(m => (m + 1) % 60)}><Text style={styles.stepText}>+</Text></TouchableOpacity>
              </View>
              <View style={[styles.webClockRow, { justifyContent: 'center' }]}>
                {['AM', 'PM'].map(p => {
                  const on = (p === 'PM') === pm;
                  return (
                    <TouchableOpacity key={p} style={[styles.ampmBtn, styles.ampmBox, on && styles.ampmOn]} onPress={() => setPm(p === 'PM')}>
                      <Text style={[styles.ampmText, on && { color: '#ffffff' }]}>{p}</Text>
                    </TouchableOpacity>
                  );
                })}
                <TouchableOpacity style={[styles.ampmBtn, styles.ampmBox, { marginLeft: 12 }]} onPress={() => setClockOpen(false)}>
                  <Text style={styles.ampmText}>OK</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {/* Reminder */}
          <Text style={styles.remindTitle}>Reminder</Text>
          <View style={styles.remindRow}>
            {REMINDER_MODES.map(m => {
              const on = reminder === m.key;
              return (
                <TouchableOpacity key={m.key} style={[styles.remindChip, on && styles.remindOn]} onPress={() => setReminder(m.key)}>
                  <Ionicons name={m.icon} size={16} color={on ? '#ffffff' : '#4a6382'} />
                  <Text style={[styles.remindText, on && { color: '#ffffff' }]}>{m.label}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
          {reminder !== 'off' && (
            <View>
              <Text style={styles.leadTitle}>When: {leadLabel(lead)}</Text>
              {/* Scroll sideways: On time, then every 5 minutes up to 2 hours before */}
              <ScrollView
                horizontal
                ref={leadRef}
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.leadStrip}
                onLayout={() => {
                  const i = Math.max(0, REMINDER_LEADS.indexOf(lead));
                  if (leadRef.current) leadRef.current.scrollTo({ x: Math.max(0, i * 70 - 100), animated: false });
                }}
              >
                {REMINDER_LEADS.map(m => (
                  <TouchableOpacity key={m} style={[styles.leadChip, lead === m && styles.leadOn]} onPress={() => setLead(m)}>
                    <Text style={[styles.remindText, lead === m && { color: '#ffffff' }]}>
                      {m === 0 ? 'On time' : m < 60 ? `${m} min` : `${Math.floor(m / 60)}h ${m % 60 ? `${m % 60}m` : ''}`.trim()}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          )}

          {/* Someone to message about this task */}
          <Text style={styles.remindTitle}>Message someone (optional)</Text>
          <TextInput
            style={styles.formInput}
            placeholder="Phone number, e.g. +960 7771234"
            value={sendTo}
            onChangeText={setSendTo}
            keyboardType="phone-pad"
          />

          {/* Look of the task line */}
          <Text style={styles.remindTitle}>Look</Text>
          <View style={styles.previewRow}>
            <RowFill item={look} radius={14} />
            <Text style={textLook(look)} numberOfLines={1}>{text || 'Preview'}</Text>
          </View>
          <StylePanel value={look} onChange={(c) => setLook(l => ({ ...l, ...c }))} />

          <Text style={styles.modalSummary}>{fullDate(date)} at {fmtTime(hour24, minute)}</Text>
          {error ? <Text style={styles.modalError}>{error}</Text> : null}

          <View style={styles.modalButtons}>
            <TouchableOpacity style={[styles.modalBtn, styles.modalCancel]} onPress={onCancel}>
              <Text style={styles.modalCancelText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.modalBtn, styles.modalSave, saving && { opacity: 0.6 }]} onPress={save} disabled={saving}>
              <Text style={styles.activeText}>Save</Text>
            </TouchableOpacity>
          </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

// Colours you can give an important date (hold the date)
const DATE_COLORS = [
  { c: '#dc2626', name: 'Red' }, { c: '#f97316', name: 'Orange' }, { c: '#facc15', name: 'Yellow' },
  { c: '#16a34a', name: 'Green' }, { c: '#2563eb', name: 'Blue' }, { c: '#9333ea', name: 'Purple' }, { c: '#ec4899', name: 'Pink' },
];

// --- DATE POP-UP: month calendar, that month's tasks, and the next 8 days ---
// A small arrow under a date means it has tasks: red = something to do, grey =
// all done. Works for past and coming months.
const DatePickerModal = ({ visible, tasks, selectedDate, dayColors, onDayColor, onPick, onClose }) => {
  const [colorFor, setColorFor] = useState(null); // the date being given a colour
  const [month, setMonth] = useState(fromKey(selectedDate));
  useEffect(() => { if (visible) { setMonth(fromKey(selectedDate)); setColorFor(null); } }, [visible]); // eslint-disable-line react-hooks/exhaustive-deps
  const today = todayKey();
  const openCount = (k) => tasks.filter(t => !t.completed && (t.date || today) === k).length;
  const anyCount = (k) => tasks.filter(t => (t.date || today) === k).length;
  const goMonth = (n) => { setColorFor(null); setMonth(new Date(month.getFullYear(), month.getMonth() + n, 1)); };
  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const cells = [...Array(first.getDay()).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => i + 1)];
  // Every task of the month on screen, by day
  const monthKey = toKey(first).slice(0, 7);
  const byDay = {};
  tasks.forEach(t => {
    const k = t.date || today;
    if (k.slice(0, 7) === monthKey) (byDay[k] = byDay[k] || []).push(t);
  });
  const monthDays = Object.keys(byDay).sort().map(k => ({
    k,
    list: byDay[k].sort((p, q) => (!!p.completed - !!q.completed) || (p.hour * 60 + (p.minute || 0)) - (q.hour * 60 + (q.minute || 0))),
  }));
  const isThisMonth = monthKey === today.slice(0, 7);
  const next8 = Array.from({ length: 8 }, (_, i) => toKey(addDays(fromKey(today), i + 1)));

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.modalBackdrop}>
        <View style={styles.modalCard}>
          <ScrollView showsVerticalScrollIndicator={false}>
            <Text style={styles.modalTitle}>Pick a day</Text>
            <View style={styles.calHeader}>
              <TouchableOpacity style={styles.calArrow} onPress={() => goMonth(-1)} accessibilityLabel="Month before">
                <Ionicons name="chevron-back" size={20} color={T.primary} />
              </TouchableOpacity>
              <Text style={styles.calMonth}>{MONTH_NAMES[month.getMonth()]} {month.getFullYear()}</Text>
              <TouchableOpacity style={styles.calArrow} onPress={() => goMonth(1)} accessibilityLabel="Next month">
                <Ionicons name="chevron-forward" size={20} color={T.primary} />
              </TouchableOpacity>
            </View>
            <View style={styles.calGrid}>
              {WEEK_HEAD.map((w, i) => <Text key={`h${i}`} style={styles.calHead}>{w}</Text>)}
              {cells.map((n, i) => {
                if (!n) return <View key={`e${i}`} style={styles.calCell} />;
                const k = toKey(new Date(month.getFullYear(), month.getMonth(), n));
                const count = openCount(k);
                const future = k > today && count > 0;
                const picked = k === selectedDate;
                const own = dayColors[k];
                const inner = (
                  <Text
                    style={[
                      styles.calNum,
                      (future || own) && { color: '#ffffff', fontWeight: 'bold' },
                      own === '#facc15' && { color: '#1e293b' },
                      picked && { fontWeight: 'bold' },
                    ]}
                  >
                    {n}
                  </Text>
                );
                return (
                  <TouchableOpacity
                    key={k}
                    style={styles.calCell}
                    onPress={() => onPick(k)}
                    onLongPress={() => setColorFor(k)}
                    accessibilityLabel={`${fullDate(k)}${anyCount(k) ? `, ${anyCount(k)} tasks` : ''}`}
                  >
                    {own ? (
                      <View style={[styles.calDay, { backgroundColor: own }, (picked || colorFor === k) && styles.calPickedRing]}>{inner}</View>
                    ) : future ? (
                      <LinearGradient colors={FUTURE_GRADIENT} style={[styles.calDay, (picked || colorFor === k) && styles.calPickedRing]}>{inner}</LinearGradient>
                    ) : (
                      <View style={[styles.calDay, k === today && styles.calToday, picked && styles.calPicked, colorFor === k && styles.calPickedRing]}>{inner}</View>
                    )}
                    <View style={styles.calMark}>
                      {anyCount(k) ? <Ionicons name="caret-up" size={13} color={count ? '#dc2626' : '#94a3b8'} /> : null}
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>

            {colorFor ? (
              <View style={styles.dayColorBox}>
                <Text style={styles.panelLabel}>Colour for {fullDate(colorFor)}</Text>
                <View style={styles.dayColorRow}>
                  {DATE_COLORS.map(o => (
                    <TouchableOpacity
                      key={o.c}
                      style={[styles.dayColor, { backgroundColor: o.c }, dayColors[colorFor] === o.c && styles.calPickedRing]}
                      onPress={() => { onDayColor(colorFor, o.c); setColorFor(null); }}
                      accessibilityLabel={`${o.name} date`}
                    />
                  ))}
                  <TouchableOpacity
                    style={[styles.dayColor, { backgroundColor: '#e2e8f0' }]}
                    onPress={() => { onDayColor(colorFor, null); setColorFor(null); }}
                    accessibilityLabel="No colour"
                  >
                    <Ionicons name="close" size={16} color="#475569" />
                  </TouchableOpacity>
                </View>
              </View>
            ) : (
              <Text style={styles.calHint}>Red arrow = tasks to do · grey = all done{'\n'}Hold a date to give it a colour</Text>
            )}

            {/* Every task of the month on screen */}
            <Text style={styles.remindTitle}>Tasks in {MONTH_NAMES[month.getMonth()]}</Text>
            {monthDays.length === 0 ? <Text style={styles.calHint}>No tasks in this month.</Text> : null}
            {monthDays.map(({ k, list }) => (
              <TouchableOpacity key={k} style={styles.monthDay} onPress={() => onPick(k)} accessibilityLabel={`Open ${fullDate(k)}`}>
                <View style={[styles.monthDate, dayColors[k] && { backgroundColor: dayColors[k] }]}>
                  <Text style={[styles.monthNum, dayColors[k] && { color: dayColors[k] === '#facc15' ? '#1e293b' : '#ffffff' }]}>{fromKey(k).getDate()}</Text>
                  <Text style={[styles.monthWeek, dayColors[k] && { color: dayColors[k] === '#facc15' ? '#1e293b' : '#ffffff' }]}>{fullDate(k).slice(0, 3)}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  {list.map(t => (
                    <View key={t.id} style={styles.monthTask}>
                      <Ionicons name={t.completed ? 'checkbox-outline' : 'square-outline'} size={15} color={t.completed ? '#94a3b8' : T.primary} />
                      <Text style={[styles.monthText, t.completed && styles.completed]} numberOfLines={2}>{t.text}</Text>
                      <Text style={styles.classicMeta}>{fmtTime(t.hour, t.minute || 0)}</Text>
                    </View>
                  ))}
                </View>
              </TouchableOpacity>
            ))}

            {/* Next 8 days at a glance */}
            {isThisMonth ? <Text style={styles.remindTitle}>Next 8 days</Text> : null}
            {(isThisMonth ? next8 : []).map(k => {
              const dayTasks = tasks
                .filter(t => !t.completed && (t.date || today) === k)
                .sort((a, b) => (a.hour * 60 + (a.minute || 0)) - (b.hour * 60 + (b.minute || 0)));
              const has = dayTasks.length > 0;
              const row = (
                <>
                  <Text style={[styles.upDate, has && { color: '#ffffff' }]}>{fullDate(k)}</Text>
                  <Text style={[styles.upTasks, has && { color: '#ffffff' }]} numberOfLines={1}>
                    {has ? `${dayTasks.length} · ${dayTasks[0].text}` : 'Nothing planned'}
                  </Text>
                </>
              );
              return (
                <TouchableOpacity key={k} onPress={() => onPick(k)} style={styles.upRowWrap}>
                  {has ? (
                    <LinearGradient colors={FUTURE_GRADIENT} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.upRow}>{row}</LinearGradient>
                  ) : (
                    <View style={[styles.upRow, { backgroundColor: '#f1f5f9' }]}>{row}</View>
                  )}
                </TouchableOpacity>
              );
            })}

            <View style={styles.modalButtons}>
              <TouchableOpacity style={[styles.modalBtn, styles.modalCancel]} onPress={onClose}>
                <Text style={styles.modalCancelText}>Close</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.modalBtn, styles.modalSave]} onPress={() => onPick(today)}>
                <Text style={styles.activeText}>Go to today</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

// A task row you can swipe right (left to right) or double-tap to mark done
// / not done. A single tap does `onSingleTap` (after a short wait, so a
// double-tap isn't mistaken for it). With `enabled` off (while selecting),
// taps act straight away and swiping is off.
// `flat` = thin ruled line (classic look). `instantTap` = a single tap acts
// straight away, and a quick second tap is ignored (so double-tap works too).
const SwipeRow = ({ enabled, done, onToggleDone, onSingleTap, onLongPress, style, flat, instantTap, children }) => {
  const x = useRef(new Animated.Value(0)).current;
  const lastTap = useRef(0);
  const singleTimer = useRef(null);
  const cb = useRef({});
  cb.current = { enabled, onToggleDone, onSingleTap };
  useEffect(() => () => clearTimeout(singleTimer.current), []);

  const pan = useRef(PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => cb.current.enabled && g.dx > 12 && Math.abs(g.dx) > Math.abs(g.dy) * 2,
    onPanResponderMove: (_, g) => x.setValue(Math.max(0, Math.min(g.dx, 180))),
    onPanResponderRelease: (_, g) => {
      if (g.dx > 90) {
        Animated.timing(x, { toValue: 420, duration: 160, useNativeDriver: true }).start(() => {
          x.setValue(0);
          cb.current.onToggleDone();
        });
      } else {
        Animated.spring(x, { toValue: 0, useNativeDriver: true }).start();
      }
    },
    onPanResponderTerminate: () => Animated.spring(x, { toValue: 0, useNativeDriver: true }).start(),
  })).current;

  const handlePress = () => {
    if (!enabled) { if (onSingleTap) onSingleTap(); return; }
    const now = Date.now();
    if (instantTap) {
      if (now - lastTap.current >= 300) { lastTap.current = now; onSingleTap(); }
      return;
    }
    if (now - lastTap.current < 300) {
      clearTimeout(singleTimer.current);
      lastTap.current = 0;
      onToggleDone();
    } else {
      lastTap.current = now;
      clearTimeout(singleTimer.current);
      if (onSingleTap) singleTimer.current = setTimeout(onSingleTap, 300);
    }
  };

  return (
    <View style={flat ? styles.classicWrap : styles.swipeWrap}>
      {/* Shows behind the row while you swipe */}
      <View style={[styles.swipeBg, flat && { borderRadius: 0 }, done && { backgroundColor: '#94a3b8' }]}>
        <Ionicons name={done ? 'arrow-undo' : 'checkmark-circle'} size={20} color="#ffffff" />
        <Text style={styles.swipeText}>{done ? 'Not done' : 'Done'}</Text>
      </View>
      <Animated.View style={{ transform: [{ translateX: x }] }} {...pan.panHandlers}>
        <TouchableOpacity activeOpacity={0.85} style={style} onPress={handlePress} onLongPress={onLongPress} delayLongPress={450}>
          {children}
        </TouchableOpacity>
      </Animated.View>
    </View>
  );
};

// One line of the classic look: a tick box and plain text on ruled paper, like
// a notes app. Used for tasks and for shopping.
const ClassicRow = ({ item, text, done, right, selecting, isSel, instantTap, onTick, onRowTap, onLongPress, onDots }) => (
  <SwipeRow
    flat
    enabled={!selecting}
    done={done}
    instantTap={instantTap}
    style={[styles.classicRow, isSel && styles.classicSelected]}
    onToggleDone={onTick}
    onSingleTap={onRowTap}
    onLongPress={onLongPress}
  >
    {/* A thin strip in the row's own colour */}
    <LinearGradient colors={fillOf(item, done).colors} style={styles.classicStrip} />
    <TouchableOpacity onPress={selecting ? onRowTap : onTick} hitSlop={{ top: 6, bottom: 6, left: 10, right: 6 }}>
      <Ionicons
        name={selecting ? (isSel ? 'checkmark-circle' : 'ellipse-outline') : done ? 'checkbox-outline' : 'square-outline'}
        size={21}
        color={selecting ? T.primary : done ? '#94a3b8' : '#1f2937'}
      />
    </TouchableOpacity>
    <Text style={[styles.classicText, textLook(item), done && styles.completed]} numberOfLines={2}>{text}</Text>
    {right}
    {selecting && (
      <TouchableOpacity style={styles.dotsBtn} hitSlop={8} onPress={onDots}>
        <Ionicons name="ellipsis-vertical" size={18} color="#475569" />
      </TouchableOpacity>
    )}
  </SwipeRow>
);

// --- SEND A TASK AS A MESSAGE ---
// Opens the phone's SMS, WhatsApp or Viber with the number and message filled
// in; you press send there. (Messages straight to another person's copy of
// this app would need a server and accounts: a later step.)
const SendModal = ({ visible, task, lastNumber, onClose, onUsedNumber }) => {
  const [number, setNumber] = useState('');
  const [text, setText] = useState('');
  const [err, setErr] = useState('');
  useEffect(() => {
    if (!visible || !task) return;
    setNumber(task.sendTo || lastNumber || '+960 ');
    setText(`Reminder: ${task.text} – ${fullDate(task.date || todayKey())} at ${fmtTime(task.hour, task.minute || 0)}`);
    setErr('');
  }, [visible]); // eslint-disable-line react-hooks/exhaustive-deps

  const digits = number.replace(/[^\d+]/g, '');
  const open = async (app) => {
    let bare = digits.replace(/^(\+|00)/, '');
    if (bare.length === 7) bare = `960${bare}`; // a Maldives number typed without 960
    if (app !== 'viber' && bare.length < 10) { setErr('Type the phone number first, e.g. +960 7771234.'); return; }
    const msg = encodeURIComponent(text);
    const url = app === 'sms'
      ? `sms:${digits}${Platform.OS === 'ios' ? '&' : '?'}body=${msg}`
      : app === 'whatsapp'
        ? `https://wa.me/${bare}?text=${msg}`
        : `viber://forward?text=${msg}`;
    try {
      await Linking.openURL(url);
      if (app !== 'viber') onUsedNumber(number.trim());
      onClose();
    } catch (e) {
      setErr(app === 'sms' ? 'Couldn\'t open the messages app.' : `Couldn't open ${app === 'whatsapp' ? 'WhatsApp' : 'Viber'}. Is it installed?`);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.modalBackdrop}>
        <View style={styles.modalCard}>
          <Text style={styles.modalTitle}>Send this task</Text>
          <Text style={styles.panelLabel}>Phone number</Text>
          <TextInput style={styles.formInput} value={number} onChangeText={(v) => { setNumber(v); setErr(''); }} keyboardType="phone-pad" placeholder="+960 7771234" />
          <Text style={styles.panelLabel}>Message</Text>
          <TextInput style={[styles.formInput, { minHeight: 70, textAlignVertical: 'top' }]} value={text} onChangeText={setText} multiline />
          {err ? <Text style={styles.modalError}>{err}</Text> : null}
          <View style={styles.sendRow}>
            <TouchableOpacity style={[styles.sendBtn, { backgroundColor: '#2563eb' }]} onPress={() => open('sms')}>
              <Ionicons name="chatbubble-ellipses" size={18} color="#ffffff" />
              <Text style={styles.activeText}>SMS</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.sendBtn, { backgroundColor: '#25a244' }]} onPress={() => open('whatsapp')}>
              <Ionicons name="logo-whatsapp" size={18} color="#ffffff" />
              <Text style={styles.activeText}>WhatsApp</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.sendBtn, { backgroundColor: '#7360f2' }]} onPress={() => open('viber')}>
              <Ionicons name="call" size={18} color="#ffffff" />
              <Text style={styles.activeText}>Viber</Text>
            </TouchableOpacity>
          </View>
          <Text style={styles.sendHint}>Viber opens your chats to pick the person; SMS and WhatsApp go straight to this number.</Text>
          <TouchableOpacity style={[styles.modalBtn, styles.modalCancel, { marginTop: 10 }]} onPress={onClose}>
            <Text style={styles.modalCancelText}>Cancel</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};


// --- TODAY / TASK LIST SCREEN ---
// A fresh id for a new row (two rows made in the same moment still differ)
let idCount = 0;
const newId = () => `${Date.now()}-${(idCount += 1)}`;
// Sort key for a task: its manual position if moved, otherwise its time.
const taskKey = (t) => (typeof t.pos === 'number' ? t.pos : t.hour * 60 + (t.minute || 0));

const TaskScreen = ({ tasks, setTasks, history, look, onLook, onSend, pin, dayColors, onDayColor }) => {
  const now = new Date();
  // 'list' (coloured rows) or 'classic' (plain checklist) is remembered by the
  // app; the timeline is only a temporary view on top of it.
  const [timeline, setTimeline] = useState(false);
  const viewMode = timeline ? 'timeline' : look;
  const setView = (v) => {
    stopSelecting();
    setTimeline(v === 'timeline');
    if (v !== 'timeline') onLook(v);
  };
  const [selectedDate, setSelectedDate] = useState(todayKey());
  // Time for the next quick-added task: starts at the next full hour
  const [timeMins, setTimeMins] = useState(Math.min(now.getHours() + 1, 23) * 60);
  const listRef = useRef(null);

  // Day strip: two weeks either side of the chosen day. The arrows move one
  // day at a time with no limit, and the strip follows along.
  const DAYS_BACK = 14;
  const selected = fromKey(selectedDate);
  const days = Array.from({ length: DAYS_BACK * 2 + 1 }, (_, i) => toKey(addDays(selected, i - DAYS_BACK)));
  const stripRef = useRef(null);
  const [datePickerOpen, setDatePickerOpen] = useState(false);
  useEffect(() => {
    // Scroll so the chosen day is the 2nd chip, with one day before it and
    // the next days after it (each chip is 39px wide with its gap)
    const x = (DAYS_BACK - 1) * 39;
    const t = setTimeout(() => stripRef.current && stripRef.current.scrollTo({ x, animated: false }), 0);
    return () => clearTimeout(t);
  }, [selectedDate]);
  const moveDay = (n) => setSelectedDate(toKey(addDays(fromKey(selectedDate), n)));
  const today = todayKey();
  const tomorrow = toKey(addDays(now, 1));

  // Unticked tasks from earlier days carry over onto today's page, at the top.
  // They stay on their own day's page too; ticking one ticks it everywhere.
  const carried = selectedDate === today
    ? tasks
        .filter(t => (t.date || today) < today && !t.completed)
        .sort((a, b) => (a.date || '').localeCompare(b.date || '') || taskKey(a) - taskKey(b))
        .map(t => ({ ...t, carriedFrom: t.date }))
    : [];
  const ownTasks = tasks.filter(t => (t.date || today) === selectedDate).sort((a, b) => taskKey(a) - taskKey(b));
  // Still-to-do tasks on top (in order), finished ones drop to the bottom
  const dayTasks = [...carried, ...ownTasks.filter(t => !t.completed), ...ownTasks.filter(t => t.completed)];
  const byTime = (a, b) => (a.hour * 60 + (a.minute || 0)) - (b.hour * 60 + (b.minute || 0));
  const timedTasks = [...ownTasks].sort(byTime);

  // Where a new task at `mins` should sit in the day's list
  const posFor = (date, mins) => {
    const list = tasks.filter(t => (t.date || today) === date).sort((a, b) => taskKey(a) - taskKey(b));
    const i = list.findIndex(t => t.hour * 60 + (t.minute || 0) > mins);
    if (list.length === 0) return mins;
    if (i === -1) return Math.max(taskKey(list[list.length - 1]) + 1, mins);
    if (i === 0) return Math.min(taskKey(list[0]) - 1, mins);
    return (taskKey(list[i - 1]) + taskKey(list[i])) / 2;
  };

  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const editingTask = editingId ? tasks.find(t => t.id === editingId) : null;
  // Remember the last reminder choice for next time
  const [lastReminder, setLastReminder] = useState('sound');
  const [lastLead, setLastLead] = useState(0);
  const [notice, setNotice] = useState('');
  const [newLook, setNewLook] = useState({ highlight: randomColor() });

  // Selecting several rows, and the ⋯ menu
  const [selecting, setSelecting] = useState(false);
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [menuFor, setMenuFor] = useState(null); // a task id, or 'bulk'
  const [menuPart, setMenuPart] = useState('all');
  const openMenu = (who, part) => { setMenuPart(part); setMenuFor(who); };
  const [quickText, setQuickText] = useState(''); // the "type a task" line of the classic look
  const menuTask = menuFor && menuFor !== 'bulk' ? tasks.find(t => t.id === menuFor) : null;

  const toggleSelected = (id) => setSelectedIds(prev => {
    const next = new Set(prev);
    next.has(id) ? next.delete(id) : next.add(id);
    return next;
  });
  const stopSelecting = () => { setSelecting(false); setSelectedIds(new Set()); };
  // Press and hold: select this row and open the toolbar
  const holdRow = (id) => { setSelecting(true); setSelectedIds(prev => new Set([...prev, id])); };

  const updateTasks = (ids, changes) =>
    setTasks(prev => prev.map(t => (ids.includes(t.id) ? { ...t, ...changes } : t)));

  // Saving from the schedule window: a new task, or changes to an existing one
  const saveScheduled = async ({ text, date, mins, reminder, lead, look: rowLook, sendTo }) => {
    const hour = Math.floor(mins / 60);
    const minute = mins % 60;
    const old = editingTask;
    const id = old ? old.id : newId();
    if (old && old.reminderId) cancelReminder(old.reminderId);
    const r = await scheduleReminder({ taskId: id, text, date, hour, minute, mode: reminder, lead });
    setLastReminder(reminder);
    setLastLead(lead);
    const label = (REMINDER_MODES.find(m => m.key === reminder) || {}).label;
    const at = r.at ? new Date(r.at) : null;
    const atText = at ? fmtTime(at.getHours(), at.getMinutes()) : '';
    setNotice(r.error || (r.id
      ? (r.local
        ? `Reminder set (${label.toLowerCase()}) for ${atText}. It pops up while the app is open.`
        : `Reminder set (${label.toLowerCase()}) for ${atText}. It works even when the app is closed.`)
      : ''));
    const fields = {
      text, date, hour, minute, ...rowLook, sendTo,
      reminderId: r.id || null,
      reminderMode: r.id ? reminder : 'off',
      reminderAt: r.at || null,
      reminderLocal: !!r.local,
      reminderFired: false,
      reminderLead: lead,
    };
    if (old) {
      const moved = old.date !== date || old.hour !== hour || (old.minute || 0) !== minute;
      setTasks(prev => prev.map(t => (t.id === old.id ? { ...t, ...fields, pos: moved ? posFor(date, mins) : t.pos } : t)));
    } else {
      setTasks(prev => [
        ...prev,
        { id, completed: false, type: 'task', pos: posFor(date, mins), ...fields },
      ]);
    }
    setTimeMins(mins);
    setSelectedDate(date);
    setScheduleOpen(false);
    setEditingId(null);
    setNewLook({ highlight: randomColor() });
    setTimeline(false);
    setQuickText('');
    Keyboard.dismiss();
  };

  // Classic look: type a task, press Enter, type the next one. It goes on
  // today's list at the next full hour, with no reminder.
  const quickAdd = () => {
    const text = quickText.trim();
    if (!text) return;
    const mins = Math.min(new Date().getHours() + 1, 23) * 60;
    setTasks(prev => [...prev, {
      id: newId(), completed: false, type: 'task', text, date: today,
      hour: Math.floor(mins / 60), minute: 0, pos: posFor(today, mins), highlight: randomColor(),
    }]);
    setQuickText('');
  };

  // Ticking off or deleting a task also cancels its reminder
  const toggleComplete = (id) => {
    setTasks(prev =>
      prev.map(t => {
        if (t.id !== id) return t;
        if (!t.completed && t.reminderId) {
          cancelReminder(t.reminderId);
          return { ...t, completed: true, reminderId: null, reminderMode: 'off' };
        }
        return { ...t, completed: !t.completed };
      })
    );
  };

  const deleteTasks = (ids) => {
    tasks.forEach(t => { if (ids.includes(t.id) && t.reminderId) cancelReminder(t.reminderId); });
    setTasks(prev => prev.filter(x => !ids.includes(x.id)));
    // The toolbar stays open, so Undo is right there
    setSelectedIds(prev => new Set([...prev].filter(id => !ids.includes(id))));
  };

  // Up / down arrows: move the selected rows within their own day
  const moveTasks = (dir) => {
    const newPos = {};
    const dates = new Set(tasks.filter(t => selectedIds.has(t.id)).map(t => t.date || today));
    dates.forEach(date => {
      const list = tasks.filter(t => (t.date || today) === date).sort((x, y) => taskKey(x) - taskKey(y));
      // Re-use the day's existing sort keys in the new order, so nothing else shifts
      const keys = list.map(taskKey);
      let prevKey = -Infinity;
      moveSelected(list, selectedIds, dir).forEach((t, i) => {
        let k = keys[i];
        if (k <= prevKey) k = prevKey + 0.001;
        newPos[t.id] = k;
        prevKey = k;
      });
    });
    setTasks(prev => prev.map(t => (t.id in newPos ? { ...t, pos: newPos[t.id] } : t)));
  };

  // Done tasks drop down, so a quick second tap would hit the next one: ignore it
  const lastTick = useRef(0);
  const tickOnce = (id) => {
    if (Date.now() - lastTick.current < 350) return;
    lastTick.current = Date.now();
    toggleComplete(id);
  };

  // Classic look: every day in one list with a small heading per day. Earlier
  // days that still have something to do come first, then today and the days
  // ahead. Earlier days that are completely done go to the bottom.
  const classicRows = () => {
    const byDay = {};
    tasks.forEach(t => { const k = t.date || today; (byDay[k] = byDay[k] || []).push(t); });
    const finishedDay = (k) => k < today && byDay[k].every(t => t.completed);
    const keys = Object.keys(byDay).sort();
    return [...keys.filter(k => !finishedDay(k)), ...keys.filter(finishedDay).reverse()].flatMap(k => [
      { heading: true, id: `h-${k}`, day: k, finished: finishedDay(k), left: byDay[k].filter(t => !t.completed).length },
      ...byDay[k].sort((x, y) => (!!x.completed - !!y.completed) || (taskKey(x) - taskKey(y))),
    ]);
  };
  const dayHeading = (k) => {
    const d = fromKey(k);
    const year = d.getFullYear() !== now.getFullYear() ? ` ${d.getFullYear()}` : '';
    return `${k === today ? 'Today · ' : k === tomorrow ? 'Tomorrow · ' : ''}${fullDate(k)}${year}`;
  };

  const openNew = () => { setEditingId(null); setScheduleOpen(true); };
  const openEdit = (id) => { setMenuFor(null); setEditingId(id); setScheduleOpen(true); };

  const menuIds = menuFor === 'bulk' ? [...selectedIds] : menuTask ? [menuTask.id] : [];
  const firstBulk = menuFor === 'bulk' ? tasks.find(t => selectedIds.has(t.id)) : null;
  const menuValue = menuTask || firstBulk || {};

  return (
    <View style={styles.screen}>
      {/* Header card: title, date strip with arrows, and the add-task row */}
      <View style={styles.headerCard}>
        <View style={styles.headRow}>
          <Text style={styles.brandTitle} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>Daily Tasks</Text>
          <View style={styles.toggleRow}>
            <LookSwitch
              options={[{ key: 'list', label: 'List' }, { key: 'classic', label: 'Classic' }, { key: 'timeline', label: 'Timeline' }]}
              value={viewMode}
              onChange={setView}
            />
            {pin}
          </View>
        </View>

        {/* Classic look: just a line to type in, so more tasks fit on the screen */}
        {viewMode === 'classic' ? (
          <View style={styles.inputRow}>
            <TextInput
              style={styles.input}
              placeholder="Type a task for today..."
              value={quickText}
              onChangeText={setQuickText}
              onSubmitEditing={quickAdd}
              submitBehavior="submit"
            />
            <TouchableOpacity style={[styles.addBtn, { backgroundColor: T.cal }]} onPress={openNew} accessibilityLabel="Pick date and time">
              <Ionicons name="calendar" size={18} color="#ffffff" />
            </TouchableOpacity>
            <TouchableOpacity style={styles.addBtn} onPress={quickAdd}>
              <Text style={styles.activeText}>Add</Text>
            </TouchableOpacity>
          </View>
        ) : (<>
        {/* Date strip on the left, the chosen date with ‹ › on the right */}
        <View style={styles.dateRow}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            ref={stripRef}
            style={{ flex: 1 }}
            contentContainerStyle={styles.dayStrip}
          >
            {days.map(k => {
              const d = fromKey(k);
              const active = k === selectedDate;
              const count = tasks.filter(t => !t.completed && (
                (t.date || today) === k || (k === today && (t.date || today) < today)
              )).length;
              const top = k === today ? 'Today' : k === tomorrow ? 'Tmrw' : DAY_NAMES[d.getDay()];
              // Show the month name on the 1st so you can tell months apart
              const label = d.getDate() === 1 && k !== today && k !== tomorrow ? MONTHS[d.getMonth()] : top;
              return (
                <DayChip
                  key={k}
                  label={label}
                  num={d.getDate()}
                  dots={count > 0 ? '•'.repeat(Math.min(count, 3)) : ' '}
                  color={DAY_COLORS[d.getDay()]}
                  gradient={k > today && count > 0 ? FUTURE_GRADIENT : null}
                  isToday={k === today}
                  active={active}
                  onPress={() => setSelectedDate(k)}
                />
              );
            })}
          </ScrollView>
          <View style={styles.dateBox}>
            <View style={styles.dateBoxTop}>
              <TouchableOpacity style={styles.arrowBtn} hitSlop={6} onPress={() => moveDay(-1)}>
                <Ionicons name="chevron-back" size={16} color={T.arrow} />
              </TouchableOpacity>
              {/* Tap the date for the calendar + next days */}
              <TouchableOpacity onPress={() => setDatePickerOpen(true)} style={styles.dateTap}>
                <Text style={styles.dateNavText} numberOfLines={1}>{fromKey(selectedDate).getDate()} {MONTHS[fromKey(selectedDate).getMonth()]}</Text>
                <Ionicons name="caret-down" size={11} color="#64748b" />
              </TouchableOpacity>
              <TouchableOpacity style={styles.arrowBtn} hitSlop={6} onPress={() => moveDay(1)}>
                <Ionicons name="chevron-forward" size={16} color={T.arrow} />
              </TouchableOpacity>
            </View>
            {selectedDate !== today ? (
              <TouchableOpacity style={styles.todayJump} onPress={() => setSelectedDate(today)}>
                <Text style={styles.todayJumpText}>{DAY_NAMES[fromKey(selectedDate).getDay()]} ·</Text>
                <Ionicons name="today" size={12} color={T.accentText} />
                <Text style={styles.todayJumpText}>Today</Text>
              </TouchableOpacity>
            ) : (
              <Text style={styles.dateSub}>Today</Text>
            )}
          </View>
        </View>

        {/* One Add button: it opens the window with text, date, time, reminder and colours */}
        <View style={styles.inputRow}>
          <TouchableOpacity style={styles.addTaskBtn} onPress={openNew}>
            <Ionicons name="add-circle" size={22} color="#ffffff" />
            <Text style={styles.addTaskText}>Add task</Text>
            <Text style={styles.addTaskSub} numberOfLines={1}>
              {selectedDate === today ? 'today' : fullDate(selectedDate)}
            </Text>
          </TouchableOpacity>
        </View>
        </>)}
      </View>

      {notice ? (
        <TouchableOpacity onPress={() => setNotice('')}>
          <Text style={styles.notice}>{notice}  ✕</Text>
        </TouchableOpacity>
      ) : null}

      <DatePickerModal
        visible={datePickerOpen}
        tasks={tasks}
        selectedDate={selectedDate}
        dayColors={dayColors}
        onDayColor={onDayColor}
        onPick={(k) => { setSelectedDate(k); setDatePickerOpen(false); }}
        onClose={() => setDatePickerOpen(false)}
      />

      <ScheduleModal
        visible={scheduleOpen}
        editing={!!editingTask}
        initialText={editingTask ? editingTask.text : (viewMode === 'classic' ? quickText : '')}
        initialDate={editingTask ? (editingTask.date || today) : (viewMode === 'classic' ? today : selectedDate)}
        initialMins={editingTask ? editingTask.hour * 60 + (editingTask.minute || 0) : timeMins}
        initialReminder={editingTask ? (editingTask.reminderId ? editingTask.reminderMode : 'off') : lastReminder}
        initialLead={editingTask ? (editingTask.reminderLead || 0) : lastLead}
        initialStyle={editingTask
          ? { highlight: editingTask.highlight || null, gradient: editingTask.gradient || null, textColor: editingTask.textColor || editingTask.color, fontSize: editingTask.fontSize, isBold: editingTask.isBold }
          : newLook}
        initialSendTo={editingTask ? editingTask.sendTo : ''}
        tasks={tasks}
        onCancel={() => { setScheduleOpen(false); setEditingId(null); }}
        onSave={saveScheduled}
      />

      <RowMenu
        visible={!!menuFor && menuIds.length > 0}
        part={menuPart}
        title={menuValue.text}
        value={menuValue}
        isTask
        count={menuIds.length}
        onClose={() => setMenuFor(null)}
        onChange={(c) => updateTasks(menuIds, c)}
        onEdit={() => openEdit(menuIds[0])}
        onSend={() => { const id = menuIds[0]; setMenuFor(null); onSend(id); }}
        onToggleDone={() => {
          const makeDone = !menuValue.completed;
          menuIds.forEach(id => {
            const t = tasks.find(x => x.id === id);
            if (t && !!t.completed !== makeDone) toggleComplete(id);
          });
          setMenuFor(null);
        }}
        onDelete={() => { deleteTasks(menuIds); setMenuFor(null); }}
      />

      {/* Content */}
      {viewMode === 'classic' ? (
        <View style={styles.paperSheet}>
          {selecting && (
            <EditToolbar
              count={selectedIds.size}
              canUndo={history.canUndo}
              canRedo={history.canRedo}
              onUndo={history.undo}
              onRedo={history.redo}
              onEdit={() => openEdit([...selectedIds][0])}
              onColour={() => openMenu('bulk', 'style')}
              onUp={() => moveTasks(-1)}
              onDown={() => moveTasks(1)}
              onMore={() => openMenu('bulk', 'more')}
              onDone={stopSelecting}
            />
          )}
          <FlatList
            style={styles.classicPaper}
            data={classicRows()}
            keyExtractor={item => item.id}
            keyboardShouldPersistTaps="handled"
            ListEmptyComponent={<Text style={styles.empty}>No tasks yet. Type one above.</Text>}
            renderItem={({ item }) => (item.heading ? (
              <View style={styles.classicHead}>
                <Text style={[styles.classicHeadText, item.day === today && { color: T.primary }, item.finished && { color: '#94a3b8' }]}>
                  {dayHeading(item.day)}
                </Text>
                <Text style={styles.classicMeta}>{item.left ? `${item.left} to do` : 'all done'}</Text>
              </View>
            ) : (
              <ClassicRow
                item={item}
                text={item.text}
                done={!!item.completed}
                selecting={selecting}
                isSel={selectedIds.has(item.id)}
                onTick={() => tickOnce(item.id)}
                onRowTap={selecting ? () => toggleSelected(item.id) : null}
                onLongPress={() => holdRow(item.id)}
                onDots={() => openMenu(item.id, 'all')}
                right={(
                  <>
                    {item.starred ? <Ionicons name="star" size={13} color="#d97706" style={{ marginLeft: 6 }} /> : null}
                    {item.reminderId ? <Ionicons name="notifications-outline" size={13} color="#64748b" style={{ marginLeft: 4 }} /> : null}
                    <Text style={styles.classicMeta}>{fmtTime(item.hour, item.minute || 0)}</Text>
                  </>
                )}
              />
            ))}
          />
          <Text style={styles.hint}>
            {selecting ? 'Tap rows to pick more · ⋮ for one task' : 'Tap the box, double-tap or swipe right = done · hold to edit'}
          </Text>
        </View>
      ) : viewMode === 'list' ? (
        <View style={styles.paperSheet}>
          {selecting && (
            <EditToolbar
              count={selectedIds.size}
              canUndo={history.canUndo}
              canRedo={history.canRedo}
              onUndo={history.undo}
              onRedo={history.redo}
              onEdit={() => openEdit([...selectedIds][0])}
              onColour={() => openMenu('bulk', 'style')}
              onUp={() => moveTasks(-1)}
              onDown={() => moveTasks(1)}
              onMore={() => openMenu('bulk', 'more')}
              onDone={stopSelecting}
            />
          )}
          <FlatList
            ref={listRef}
            data={dayTasks}
            keyExtractor={item => (item.carriedFrom ? `c-${item.id}` : item.id)}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ paddingBottom: 12 }}
            ListEmptyComponent={<Text style={styles.empty}>Nothing planned for this day.</Text>}
            renderItem={({ item }) => {
              const isSel = selectedIds.has(item.id);
              return (
                // Rounded card: shadow outside, shiny colour or gradient inside
                <SwipeRow
                  enabled={!selecting}
                  done={!!item.completed}
                  style={[styles.pillShell, isSel && styles.pillSelected]}
                  onToggleDone={() => toggleComplete(item.id)}
                  onSingleTap={selecting ? () => toggleSelected(item.id) : null}
                  onLongPress={() => holdRow(item.id)}
                >
                  <View style={styles.pill}>
                    <RowFill item={item} doneGrey={item.completed} radius={14} />
                    {selecting ? (
                      <Ionicons name={isSel ? 'checkbox' : 'square-outline'} size={24} color="#1f2937" style={{ marginRight: 10 }} />
                    ) : item.completed ? (
                      <Ionicons name="checkmark-circle" size={20} color="#15803d" style={{ marginRight: 8 }} />
                    ) : null}
                    <View style={{ flex: 1 }}>
                      <View style={styles.pillTop}>
                        <Text style={[styles.pillTime, item.carriedFrom && styles.carriedTag]}>
                          {item.carriedFrom ? `from ${fullDate(item.carriedFrom).split(', ')[1]}` : fmtTime(item.hour, item.minute || 0)}
                        </Text>
                        {item.starred ? <Ionicons name="star" size={12} color="#b45309" style={{ marginLeft: 4 }} /> : null}
                        {item.reminderId ? (
                          <Ionicons
                            name={(REMINDER_MODES.find(m => m.key === item.reminderMode) || REMINDER_MODES[1]).icon}
                            size={12}
                            color="#1f2937"
                            style={{ marginLeft: 4 }}
                          />
                        ) : null}
                      </View>
                      <Text
                        style={[styles.pillText, textLook({ fontSize: 16, ...item }), item.completed && styles.completed]}
                        numberOfLines={2}
                      >
                        {item.text}
                      </Text>
                    </View>
                    {selecting && (
                      <TouchableOpacity style={styles.dotsBtn} hitSlop={10} onPress={() => openMenu(item.id, 'all')}>
                        <Ionicons name="ellipsis-vertical" size={20} color="#111827" />
                      </TouchableOpacity>
                    )}
                  </View>
                </SwipeRow>
              );
            }}
          />
          <Text style={styles.hint}>
            {selecting ? 'Tap rows to pick more · ⋮ for one task' : 'Swipe right or double-tap = done · hold to edit'}
          </Text>
        </View>
      ) : (
        <FlatList
          data={Array.from({ length: 18 }, (_, i) => i + 6)}
          keyExtractor={h => String(h)}
          renderItem={({ item: hour }) => {
            const scheduled = timedTasks.filter(t => t.hour === hour);
            return (
              <View style={styles.timeRow}>
                <Text style={styles.timeLabel}>{fmtTime(hour)}</Text>
                <View style={styles.slot}>
                  {scheduled.map(t => (
                    <TouchableOpacity
                      key={t.id}
                      onPress={() => openEdit(t.id)}
                      style={[styles.chip, { backgroundColor: t.completed ? '#94a3b8' : (t.highlight || '#4a6382') }]}
                    >
                      <Text style={[styles.chipText, t.highlight && !t.completed && { color: '#0f172a' }]}>
                        {t.starred ? '★ ' : ''}{(t.minute || 0) > 0 ? `:${pad(t.minute)} ` : ''}{t.text}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            );
          }}
        />
      )}
    </View>
  );
};

// --- SAVED PRICES (from receipts) ---
// Each saved item: { name, shop, price, category }. One entry per item + shop,
// so the same item can have a different price at each shop.
const norm = (s) => (s || '').trim().toLowerCase();

// Items whose name starts with the typed letters come first, then items that
// contain them anywhere. Same item at several shops: cheapest first.
const findSuggestions = (catalog, text) => {
  const q = norm(text);
  if (!q) return [];
  const starts = [];
  const contains = [];
  catalog.forEach((c) => {
    const n = norm(c.name);
    if (n.startsWith(q)) starts.push(c);
    else if (n.includes(q)) contains.push(c);
  });
  return withPriceRank([...starts.sort(byNameThenPrice), ...contains.sort(byNameThenPrice)].slice(0, 8));
};

// Group the same item together (ignoring capitals), lowest price first.
// Items with no price yet go to the end of their group.
const priceOrInf = (p) => (typeof p === 'number' && p > 0 ? p : Infinity);
const byNameThenPrice = (a, b) =>
  norm(a.name).localeCompare(norm(b.name)) || priceOrInf(a.price) - priceOrInf(b.price);

// When the same item is saved at 2+ shops, mark the cheapest one and work out
// how much more each other shop costs.
const withPriceRank = (list) => {
  const lowest = {};
  const counts = {};
  list.forEach(c => {
    if (priceOrInf(c.price) === Infinity) return;
    const n = norm(c.name);
    counts[n] = (counts[n] || 0) + 1;
    lowest[n] = Math.min(lowest[n] ?? Infinity, c.price);
  });
  return list.map(c => {
    const n = norm(c.name);
    if ((counts[n] || 0) < 2 || priceOrInf(c.price) === Infinity) return c;
    const extra = c.price - lowest[n];
    return { ...c, isLowest: extra < 0.005, extra };
  });
};

// Little tag shown next to a price: green "Lowest" or "+Rf 0.55" in red
const PriceTag = ({ item }) => {
  if (item.isLowest) return <Text style={styles.lowestTag}>Lowest</Text>;
  if (item.extra > 0) return <Text style={styles.extraTag}>+Rf {item.extra.toFixed(2)}</Text>;
  return null;
};

// Prices are in Maldivian rufiyaa
const money = (p) => (typeof p === 'number' && p > 0 ? `Rf ${p.toFixed(2)}` : '');

// Merge new saved items into the list (see saveToCatalog for the rules)
const mergeIntoCatalog = (prev, newEntries) => {
  const next = [...prev];
  newEntries.forEach(e => {
    if (!e.name) return;
    if (!e.shop) {
      if (!next.some(c => norm(c.name) === norm(e.name))) next.push(e);
      return;
    }
    // Use the spelling of a shop that's already saved
    const known = next.find(c => c.shop && norm(c.shop) === norm(e.shop));
    const entry = { ...e, shop: known ? known.shop : e.shop.trim() };
    const i = next.findIndex(c => norm(c.name) === norm(entry.name) && norm(c.shop) === norm(entry.shop));
    if (i >= 0) {
      const oldP = priceOrInf(next[i].price);
      const newP = priceOrInf(entry.price);
      if (newP < oldP) next[i] = { ...next[i], price: entry.price };
    } else {
      // Replace a no-shop placeholder for this name, if there is one
      const ph = next.findIndex(c => norm(c.name) === norm(entry.name) && !c.shop);
      if (ph >= 0) next[ph] = entry;
      else next.push(entry);
    }
  });
  return next;
};

// --- SHOPPING LIST SCREEN ---
// Today's date, kept right while the app stays open past midnight
const useToday = () => {
  const [day, setDay] = useState(todayKey());
  useEffect(() => {
    const check = () => setDay(todayKey());
    const timer = setInterval(check, 20000);
    const sub = AppState.addEventListener('change', check);
    return () => { clearInterval(timer); sub.remove(); };
  }, []);
  return day;
};
// "30 Dec"
const dayMonth = (k) => {
  const d = fromKey(k);
  return `${d.getDate()} ${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getMonth()]}`;
};
// The list starts fresh every day: things bought on an earlier day leave it (and
// stay under "Bought before"), things not bought yet carry on.
const boughtBefore = (i, today) => !!i.bought && i.boughtOn !== today;
const isPending = (i, today) => !i.bought && !!i.addedOn && i.addedOn < today;
// Lists saved by older versions have no dates
const withDates = (list) => list.map(i => (i.bought || i.heading ? i : { ...i, addedOn: i.addedOn || todayKey() }));

const ShoppingScreen = ({ items: allItems, setItems, catalog, saveToCatalog, history, look, onLook, pin, folded, setFolded }) => {
  const [name, setName] = useState('');
  const suggestions = findSuggestions(catalog, name);
  const today = useToday();
  // Headings ("Vegetables") are kept in the same list, marked `heading`. An item
  // belongs to one through its `groupId`.
  const headings = allItems.filter(i => i.heading);
  const groupOf = (i) => (headings.some(h => h.id === i.groupId) ? i.groupId : null);
  const current = allItems.filter(i => !i.heading && !boughtBefore(i, today));
  // Things you've bought drop to the bottom; the rest keep their order
  const items = [...current.filter(i => !i.bought), ...current.filter(i => i.bought)];
  const old = allItems.filter(i => boughtBefore(i, today));
  // What the list shows: items without a heading, then each heading with its own
  const rows = [
    ...items.filter(i => !groupOf(i)),
    ...headings.flatMap(h => {
      const own = items.filter(i => i.groupId === h.id);
      return [
        { ...h, count: own.length, left: own.filter(i => !i.bought).length },
        ...(folded.includes(h.id) ? [] : own),
      ];
    }),
  ];
  const [addTo, setAddTo] = useState(null);         // heading id that new items go under
  const target = headings.find(h => h.id === addTo) || null;
  const [headEdit, setHeadEdit] = useState(null);   // { id (null = new), name }
  const [moveIds, setMoveIds] = useState(null);     // items waiting for a heading to be picked
  const fold = (id) => setFolded(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]));
  const unfold = (id) => setFolded(prev => prev.filter(x => x !== id));
  const saveHeading = () => {
    const text = headEdit.name.trim();
    if (!text) return;
    if (headEdit.id) {
      setItems(prev => prev.map(i => (i.id === headEdit.id ? { ...i, name: text } : i)));
    } else {
      const same = headings.find(h => norm(h.name) === norm(text));
      const id = same ? same.id : newId();
      setItems(prev => [
        ...prev.map(i => (moveIds && moveIds.includes(i.id) ? { ...i, groupId: id } : i)),
        ...(same ? [] : [{ id, heading: true, name: text }]),
      ]);
      unfold(id);
      if (moveIds) setMoveIds(null);
      else setAddTo(id); // what you type next goes under it
    }
    setHeadEdit(null);
  };
  const deleteHeading = (id, withItems) => {
    setItems(prev => prev
      .filter(i => i.id !== id && !(withItems && i.groupId === id && !boughtBefore(i, today)))
      .map(i => (i.groupId === id ? { ...i, groupId: null } : i)));
    setHeadEdit(null);
  };
  const moveHeading = (id, dir) => setItems(prev => {
    const order = moveSelected(prev.filter(i => i.heading), new Set([id]), dir);
    let n = 0;
    return prev.map(i => (i.heading ? order[n++] : i));
  });
  const putUnder = (groupId) => {
    setItems(prev => prev.map(i => (moveIds.includes(i.id) ? { ...i, groupId } : i)));
    if (groupId) unfold(groupId);
    setMoveIds(null);
  };
  const pendingCount = items.filter(i => isPending(i, today)).length;
  const [showOld, setShowOld] = useState(false);
  const [selecting, setSelecting] = useState(false);
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [menuFor, setMenuFor] = useState(null); // an item id, or 'bulk'
  const [menuPart, setMenuPart] = useState('all');
  const openMenu = (who, part) => { setMenuPart(part); setMenuFor(who); };
  const [editing, setEditing] = useState(null); // { id, name, shop, price }
  const [editError, setEditError] = useState('');

  const addItem = (picked) => {
    const entry = picked || { name: name.trim(), category: 'Other', price: 0, shop: '' };
    if (!entry.name) return;
    setItems(prev => [
      ...prev,
      {
        id: newId(),
        name: entry.name,
        category: entry.category || 'Other',
        shop: entry.shop || '',
        price: entry.price || 0,
        bought: false,
        addedOn: todayKey(),
        highlight: randomColor(),
        groupId: target ? target.id : null,
      },
    ]);
    if (target) unfold(target.id);
    // A new name typed by hand is remembered, so it shows up next time.
    if (!picked) saveToCatalog([{ name: entry.name, shop: '', price: 0, category: 'Other' }]);
    setName('');
    // In the classic look the keyboard stays open, to type the next item
    if (look !== 'classic' || picked) Keyboard.dismiss();
  };

  const setBought = (bought) => ({ bought, boughtOn: bought ? todayKey() : null });
  // The list moves up when a row drops down, so the second tap of a double tap
  // would land on the next row: ignore it.
  const lastTick = useRef(0);
  const toggleBought = (id) => {
    if (Date.now() - lastTick.current < 350) return;
    lastTick.current = Date.now();
    setItems(prev => prev.map(i => (i.id === id ? { ...i, ...setBought(!i.bought) } : i)));
  };
  // Put something bought before on today's list again
  const buyAgain = (o) => setItems(prev => [
    ...prev, { ...o, id: newId(), bought: false, boughtOn: null, addedOn: todayKey() },
  ]);
  const clearOld = () => setItems(prev => prev.filter(i => !boughtBefore(i, todayKey())));
  const toggleSelected = (id) => setSelectedIds(prev => {
    const next = new Set(prev);
    next.has(id) ? next.delete(id) : next.add(id);
    return next;
  });
  const stopSelecting = () => { setSelecting(false); setSelectedIds(new Set()); };
  const holdRow = (id) => { setSelecting(true); setSelectedIds(prev => new Set([...prev, id])); };
  const updateItems = (ids, changes) => setItems(prev => prev.map(i => (ids.includes(i.id) ? { ...i, ...changes } : i)));
  const deleteItems = (ids) => {
    setItems(prev => prev.filter(i => !ids.includes(i.id)));
    setSelectedIds(prev => new Set([...prev].filter(id => !ids.includes(id))));
  };
  const openEdit = (id) => {
    const it = items.find(i => i.id === id);
    if (!it) return;
    setMenuFor(null);
    setEditError('');
    setEditing({ id, name: it.name, shop: it.shop || '', price: it.price ? String(it.price) : '' });
  };
  const saveEdit = () => {
    const raw = String(editing.price).trim().replace(',', '.');
    const p = raw ? Number(raw) : 0;
    if (!editing.name.trim()) { setEditError('Type the item name.'); return; }
    if (!(p >= 0)) { setEditError('Type the price as a number, e.g. 25.50.'); return; }
    updateItems([editing.id], { name: editing.name.trim(), shop: editing.shop.trim(), price: p });
    setEditing(null);
  };
  // Up / down: each item moves among its neighbours on the screen (same heading,
  // both bought or both not). Everything else keeps its place.
  const moveItems = (dir) => setItems(prev => {
    const part = (i) => (i.heading || boughtBefore(i, today) ? null : `${groupOf(i) || ''}|${!!i.bought}`);
    const queues = {};
    prev.forEach(i => { const k = part(i); if (k) (queues[k] = queues[k] || []).push(i); });
    Object.keys(queues).forEach(k => { queues[k] = moveSelected(queues[k], selectedIds, dir); });
    return prev.map(i => (part(i) ? queues[part(i)].shift() : i));
  });

  const menuItem = menuFor && menuFor !== 'bulk' ? items.find(i => i.id === menuFor) : null;
  const menuIds = menuFor === 'bulk' ? [...selectedIds] : menuItem ? [menuItem.id] : [];
  const menuValue = menuItem || (menuFor === 'bulk' ? items.find(i => selectedIds.has(i.id)) : null) || {};

  const total = items.reduce((sum, i) => sum + (i.price || 0), 0);

  return (
    <View style={styles.screen}>
      <View style={styles.topBar}>
        <Text style={[styles.title, { flex: 1, fontSize: 18 }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>Daily Shopping List</Text>
        <Text style={[styles.totalPill, { marginHorizontal: 6 }]}>Total Rf {total.toFixed(2)}</Text>
        {pin}
      </View>
      <View style={styles.inputRow}>
        <TextInput
          style={styles.input}
          placeholder={target ? `Type an item for ${target.name}...` : 'Type an item, e.g. soap...'}
          value={name}
          onChangeText={setName}
          onSubmitEditing={() => addItem()}
          submitBehavior={look === 'classic' ? 'submit' : 'blurAndSubmit'}
          autoCorrect={false}
        />
        <TouchableOpacity style={styles.addBtn} onPress={() => addItem()}>
          <Text style={styles.activeText}>Add</Text>
        </TouchableOpacity>
      </View>

      {target ? (
        <View style={styles.targetBar}>
          <Ionicons name="return-down-forward" size={15} color={T.primary} />
          <Text style={styles.targetText} numberOfLines={1}>Adding under {target.name}</Text>
          <TouchableOpacity onPress={() => setAddTo(null)} hitSlop={10} accessibilityLabel="Stop adding under this heading">
            <Ionicons name="close-circle" size={18} color="#64748b" />
          </TouchableOpacity>
        </View>
      ) : null}

      {/* Drop-down of matching items from your saved receipts */}
      {suggestions.length > 0 && (
        <View style={styles.dropdown}>
          {suggestions.map((s, idx) => (
            <TouchableOpacity
              key={`${s.name}-${s.shop}-${idx}`}
              style={[styles.suggestion, s.isLowest && styles.suggestionLowest]}
              onPress={() => addItem(s)}
            >
              <Text style={styles.suggestionName} numberOfLines={1}>{s.name}</Text>
              <Text style={styles.suggestionMeta} numberOfLines={1}>{s.shop}</Text>
              <Text style={styles.suggestionPrice}>{money(s.price)}</Text>
              <PriceTag item={s} />
            </TouchableOpacity>
          ))}
        </View>
      )}

      <RowMenu
        visible={!!menuFor && menuIds.length > 0}
        part={menuPart}
        title={menuValue.name}
        value={menuValue}
        count={menuIds.length}
        onClose={() => setMenuFor(null)}
        onChange={(c) => updateItems(menuIds, c)}
        onEdit={() => openEdit(menuIds[0])}
        onToggleDone={() => { updateItems(menuIds, setBought(!menuValue.bought)); setMenuFor(null); }}
        onMoveTo={() => { setMoveIds(menuIds); setMenuFor(null); }}
        onSelect={selecting ? null : () => { const id = menuFor; setMenuFor(null); holdRow(id); }}
        onDelete={() => { deleteItems(menuIds); setMenuFor(null); }}
      />

      {/* Pick the heading to put items under */}
      <Modal visible={!!moveIds && !headEdit} transparent animationType="fade" onRequestClose={() => setMoveIds(null)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Put under which heading?</Text>
            <ScrollView style={{ maxHeight: 300 }}>
              {headings.map(h => (
                <TouchableOpacity key={h.id} style={styles.headPick} onPress={() => putUnder(h.id)}>
                  <Text style={styles.headPickText}>{h.name}</Text>
                </TouchableOpacity>
              ))}
              {headings.length ? (
                <TouchableOpacity style={styles.headPick} onPress={() => putUnder(null)}>
                  <Text style={[styles.headPickText, { color: '#64748b' }]}>No heading</Text>
                </TouchableOpacity>
              ) : null}
              <TouchableOpacity style={styles.headPick} onPress={() => setHeadEdit({ id: null, name: '' })}>
                <Text style={[styles.headPickText, { color: T.primary }]}>+ New heading</Text>
              </TouchableOpacity>
            </ScrollView>
            <TouchableOpacity style={[styles.modalBtn, styles.modalCancel, { flex: 0, marginTop: 10 }]} onPress={() => setMoveIds(null)}>
              <Text style={styles.modalCancelText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Make, rename, move or delete a heading */}
      <Modal visible={!!headEdit} transparent animationType="fade" onRequestClose={() => setHeadEdit(null)}>
        <View style={styles.modalBackdrop}>
          {headEdit ? (
            <View style={styles.modalCard}>
              <Text style={styles.modalTitle}>{headEdit.id ? 'Heading' : 'New heading'}</Text>
              <TextInput
                style={styles.formInput}
                placeholder="e.g. Vegetables"
                value={headEdit.name}
                onChangeText={(v) => setHeadEdit(e => ({ ...e, name: v }))}
                onSubmitEditing={saveHeading}
                autoFocus={!headEdit.id}
              />
              {headEdit.id ? (
                <View style={styles.headTools}>
                  <TouchableOpacity style={styles.headTool} onPress={() => moveHeading(headEdit.id, -1)}>
                    <Ionicons name="arrow-up" size={18} color={T.primary} />
                    <Text style={styles.sheetActionText}>Move up</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.headTool} onPress={() => moveHeading(headEdit.id, 1)}>
                    <Ionicons name="arrow-down" size={18} color={T.primary} />
                    <Text style={styles.sheetActionText}>Move down</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.headTool} onPress={() => deleteHeading(headEdit.id, false)}>
                    <Ionicons name="trash-outline" size={18} color="#dc2626" />
                    <Text style={[styles.sheetActionText, styles.headToolText]}>Delete heading, keep items</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.headTool} onPress={() => deleteHeading(headEdit.id, true)}>
                    <Ionicons name="trash" size={18} color="#dc2626" />
                    <Text style={[styles.sheetActionText, styles.headToolText]}>Delete heading and items</Text>
                  </TouchableOpacity>
                </View>
              ) : null}
              <View style={styles.modalButtons}>
                <TouchableOpacity style={[styles.modalBtn, styles.modalCancel]} onPress={() => setHeadEdit(null)}>
                  <Text style={styles.modalCancelText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.modalBtn, styles.modalSave]} onPress={saveHeading}>
                  <Text style={styles.activeText}>{headEdit.id ? 'Save' : 'Add'}</Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : null}
        </View>
      </Modal>

      {/* Edit one item */}
      <Modal visible={!!editing} transparent animationType="fade" onRequestClose={() => setEditing(null)}>
        <View style={styles.modalBackdrop}>
          {editing ? (
            <View style={styles.modalCard}>
              <Text style={styles.modalTitle}>Edit item</Text>
              <Text style={styles.panelLabel}>Item name</Text>
              <TextInput style={styles.formInput} value={editing.name} onChangeText={(v) => setEditing(e => ({ ...e, name: v }))} />
              <Text style={styles.panelLabel}>Shop</Text>
              <TextInput style={styles.formInput} value={editing.shop} onChangeText={(v) => setEditing(e => ({ ...e, shop: v }))} />
              <Text style={styles.panelLabel}>Price (Rf)</Text>
              <TextInput style={styles.formInput} value={editing.price} keyboardType="decimal-pad" onChangeText={(v) => setEditing(e => ({ ...e, price: v }))} />
              {editError ? <Text style={styles.modalError}>{editError}</Text> : null}
              <View style={styles.modalButtons}>
                <TouchableOpacity style={[styles.modalBtn, styles.modalCancel]} onPress={() => setEditing(null)}>
                  <Text style={styles.modalCancelText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.modalBtn, styles.modalSave]} onPress={saveEdit}>
                  <Text style={styles.activeText}>Save</Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : null}
        </View>
      </Modal>

      <View style={{ flex: 1, paddingHorizontal: 12 }}>
        {selecting ? (
          <EditToolbar
            count={selectedIds.size}
            canUndo={history.canUndo}
            canRedo={history.canRedo}
            onUndo={history.undo}
            onRedo={history.redo}
            onEdit={() => openEdit([...selectedIds][0])}
            onColour={() => openMenu('bulk', 'style')}
            onUp={() => moveItems(-1)}
            onDown={() => moveItems(1)}
            onMore={() => openMenu('bulk', 'more')}
            onDone={stopSelecting}
          />
        ) : (
          <View style={styles.toolbar}>
            <TouchableOpacity style={[styles.toolBtn, !history.canUndo && styles.toolOff]} onPress={history.undo} disabled={!history.canUndo}>
              <Ionicons name="arrow-undo" size={18} color={T.primary} />
            </TouchableOpacity>
            <TouchableOpacity style={[styles.toolBtn, !history.canRedo && styles.toolOff]} onPress={history.redo} disabled={!history.canRedo}>
              <Ionicons name="arrow-redo" size={18} color={T.primary} />
            </TouchableOpacity>
            <TouchableOpacity style={styles.selectBtn} onPress={() => setSelecting(true)}>
              <Ionicons name="checkbox-outline" size={16} color={T.primary} />
              <Text style={styles.selectText}>Select</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.selectBtn} onPress={() => { setHeadEdit({ id: null, name: name.trim() }); setName(''); }}>
              <Ionicons name="add" size={16} color={T.primary} />
              <Text style={styles.selectText}>Heading</Text>
            </TouchableOpacity>
            <View style={{ flex: 1 }} />
            <LookSwitch options={[{ key: 'list', label: 'List' }, { key: 'classic', label: 'Classic' }]} value={look} onChange={onLook} />
          </View>
        )}
        <FlatList
          key={look}
          style={look === 'classic' && styles.classicPaper}
          data={rows}
          keyExtractor={item => item.id}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingBottom: 12 }}
          ListEmptyComponent={<Text style={styles.empty}>Your list is empty.</Text>}
          ListHeaderComponent={pendingCount ? (
            <View style={styles.pendingBar}>
              <Ionicons name="time-outline" size={14} color="#b45309" />
              <Text style={styles.pendingText}>{pendingCount} pending from before</Text>
            </View>
          ) : null}
          ListFooterComponent={old.length ? (
            <View style={{ marginTop: 12 }}>
              <TouchableOpacity style={styles.oldHead} onPress={() => setShowOld(v => !v)}>
                <Ionicons name={showOld ? 'chevron-down' : 'chevron-forward'} size={16} color="#64748b" />
                <Text style={styles.oldTitle}>Bought before ({old.length})</Text>
                {showOld ? (
                  <TouchableOpacity onPress={clearOld} hitSlop={10}>
                    <Text style={styles.oldClear}>Clear</Text>
                  </TouchableOpacity>
                ) : null}
              </TouchableOpacity>
              {showOld ? [...old].sort((a, b) => ((a.boughtOn || '') < (b.boughtOn || '') ? 1 : -1)).map(o => (
                <View key={o.id} style={styles.oldRow}>
                  <Text style={styles.oldName} numberOfLines={1}>{o.name}</Text>
                  <Text style={styles.classicMeta}>{o.boughtOn ? dayMonth(o.boughtOn) : 'earlier'}</Text>
                  {money(o.price) ? <Text style={styles.classicMeta}>{money(o.price)}</Text> : null}
                  <TouchableOpacity style={styles.againBtn} onPress={() => buyAgain(o)} hitSlop={6} accessibilityLabel={`Buy ${o.name} again`}>
                    <Ionicons name="add" size={14} color={T.primary} />
                    <Text style={[styles.pickText, { color: T.primary, fontSize: 12 }]}>Again</Text>
                  </TouchableOpacity>
                </View>
              )) : null}
            </View>
          ) : null}
          renderItem={({ item }) => {
            if (item.heading) {
              const shut = folded.includes(item.id);
              return (
                <TouchableOpacity
                  style={[styles.groupRow, look === 'classic' && styles.groupRowClassic]}
                  onPress={() => fold(item.id)}
                  onLongPress={() => setHeadEdit({ id: item.id, name: item.name })}
                  accessibilityLabel={`${shut ? 'Show' : 'Hide'} ${item.name}`}
                >
                  <Ionicons name={shut ? 'chevron-forward' : 'chevron-down'} size={18} color={T.primary} />
                  <Text style={styles.groupName} numberOfLines={1}>{item.name}</Text>
                  <Text style={styles.classicMeta}>{!item.count ? 'empty' : item.left ? `${item.left} to buy` : 'all bought'}</Text>
                  <TouchableOpacity
                    style={[styles.groupBtn, addTo === item.id && { backgroundColor: T.accent }]}
                    hitSlop={6}
                    onPress={() => { setAddTo(addTo === item.id ? null : item.id); unfold(item.id); }}
                    accessibilityLabel={`Add under ${item.name}`}
                  >
                    <Ionicons name="add" size={18} color={addTo === item.id ? T.accentText : T.primary} />
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={{ paddingLeft: 8 }}
                    hitSlop={8}
                    onPress={() => setHeadEdit({ id: item.id, name: item.name })}
                    accessibilityLabel={`Change ${item.name}`}
                  >
                    <Ionicons name="ellipsis-vertical" size={17} color="#475569" />
                  </TouchableOpacity>
                </TouchableOpacity>
              );
            }
            const inset = groupOf(item) ? { marginLeft: 22 } : null; // a step to the right under its heading
            const since = isPending(item, today) ? <Text style={styles.sinceText}>{dayMonth(item.addedOn)}</Text> : null;
            const isSel = selectedIds.has(item.id);
            if (look === 'classic') {
              return (
                <View style={inset}><ClassicRow
                  item={item}
                  text={item.name}
                  done={!!item.bought}
                  selecting={selecting}
                  isSel={isSel}
                  instantTap
                  onTick={() => toggleBought(item.id)}
                  onRowTap={() => (selecting ? toggleSelected(item.id) : toggleBought(item.id))}
                  onLongPress={() => holdRow(item.id)}
                  onDots={() => openMenu(item.id, 'all')}
                  right={(
                    <>
                      {since}
                      {item.shop ? <Text style={[styles.classicMeta, { maxWidth: 90 }]} numberOfLines={1}>{item.shop}</Text> : null}
                      {money(item.price) ? <Text style={[styles.classicMeta, { color: '#334155' }]}>{money(item.price)}</Text> : null}
                    </>
                  )}
                /></View>
              );
            }
            return (
              <TouchableOpacity
                style={[styles.shopRow, inset, isSel && styles.rowSelected]}
                onPress={() => (selecting ? toggleSelected(item.id) : toggleBought(item.id))}
                onLongPress={() => holdRow(item.id)}
              >
                <RowFill item={item} radius={10} />
                {/* ⋮ menu in front */}
                {!selecting && (
                  <TouchableOpacity style={styles.dotsFront} hitSlop={10} onPress={() => openMenu(item.id, 'all')}>
                    <Ionicons name="ellipsis-vertical" size={16} color="#475569" />
                  </TouchableOpacity>
                )}
                {selecting ? (
                  <Ionicons name={isSel ? 'checkbox' : 'square-outline'} size={20} color={T.primary} style={{ marginRight: 10 }} />
                ) : (
                  <Check done={item.bought} small />
                )}
                <Text style={[styles.shopName, textLook(item), item.bought && styles.completed]} numberOfLines={1}>
                  {item.name}
                </Text>
                {since}
                {item.shop ? <Text style={styles.shopMeta} numberOfLines={1}>{item.shop}</Text> : null}
                {money(item.price) ? <Text style={styles.shopPrice}>{money(item.price)}</Text> : null}
                {selecting && (
                  <TouchableOpacity style={styles.dotsBtn} hitSlop={8} onPress={() => openMenu(item.id, 'all')}>
                    <Ionicons name="ellipsis-vertical" size={18} color="#111827" />
                  </TouchableOpacity>
                )}
              </TouchableOpacity>
            );
          }}
        />
        <Text style={styles.hint}>
          {selecting ? 'Tap items to pick more · ⋮ for one item' : look === 'classic' ? 'Tap to tick · hold to edit' : 'Tap to tick · ⋮ for colours & delete · hold to edit'}
        </Text>
      </View>
    </View>
  );
};

// --- RECEIPT SCANNER SCREEN ---
const ScannerScreen = ({ catalog, saveToCatalog, setCatalog, pin }) => {
  const [note, setNote] = useState('');
  const [shop, setShop] = useState('');
  const [shopOpen, setShopOpen] = useState(false); // shop drop-down showing?
  const [itemName, setItemName] = useState('');
  const [price, setPrice] = useState('');

  // Shops already saved, so a repeated name lands in the same shop
  const shops = [];
  catalog.forEach(c => { if (c.shop && !shops.some(s => norm(s) === norm(c.shop))) shops.push(c.shop); });
  shops.sort((a, b) => a.localeCompare(b));
  const shopName = () => {
    const typed = shop.trim();
    return shops.find(s => norm(s) === norm(typed)) || typed;
  };

  // Typing a bill in by hand: item + price, saved under the shop above
  const addManual = () => {
    const p = parseFloat(price.replace(',', '.'));
    if (!shop.trim()) { setNote('Type the shop name first.'); return; }
    if (!itemName.trim() || isNaN(p)) { setNote('Fill in the item and the price.'); return; }
    const s = shopName();
    saveToCatalog([{ name: itemName.trim(), shop: s, price: p, category: 'Other' }]);
    setNote(`Saved ${itemName.trim()} under ${s}.`);
    setItemName('');
    setPrice('');
  };

  // Saved prices: one list, same items next to each other (cheapest first),
  // with the shop on the same line. "Lowest" compares the same item across shops.
  // `_i` remembers where each entry lives in the saved list, for editing.
  const [shopFilter, setShopFilter] = useState(null); // null = all shops
  const [filterOpen, setFilterOpen] = useState(false);
  const ranked = withPriceRank(
    catalog.map((c, i) => ({ ...c, _i: i })).filter(c => c.shop).sort(byNameThenPrice)
  );
  const shown = shopFilter ? ranked.filter(c => norm(c.shop) === norm(shopFilter)) : ranked;

  // Editing one saved entry: name, shop and price
  const [editing, setEditing] = useState(null); // { i, name, shop, price }
  const [editError, setEditError] = useState('');
  const openEdit = (c) => {
    setEditError('');
    setEditing({ i: c._i, name: c.name, shop: c.shop, price: c.price ? String(c.price) : '' });
  };
  const saveEdit = () => {
    const p = parseFloat(String(editing.price).replace(',', '.'));
    if (!editing.name.trim() || !editing.shop.trim() || isNaN(p)) {
      setEditError('Fill in the name, shop and price.');
      return;
    }
    const knownShop = shops.find(x => norm(x) === norm(editing.shop)) || editing.shop.trim();
    const updated = { ...catalog[editing.i], name: editing.name.trim(), shop: knownShop, price: p };
    setCatalog(prev => {
      const next = prev.map((c, i) => (i === editing.i ? updated : c));
      // If this now matches another saved entry (same item, same shop), keep just this one
      return next.filter((c, i) => i === editing.i || !(norm(c.name) === norm(updated.name) && norm(c.shop) === norm(updated.shop)));
    });
    setEditing(null);
  };
  const deleteEdit = () => {
    removeSaved(c => keyOf(c) === keyOf(catalog[editing.i]));
    setEditing(null);
  };

  // Deleting many at once: pick rows, or a whole shop. Always asks first, and
  // can be undone afterwards.
  const keyOf = (c) => `${norm(c.name)}|${norm(c.shop)}`;
  const [selecting, setSelecting] = useState(false);
  const [picked, setPicked] = useState(new Set()); // keyOf() of the picked rows
  const [confirm, setConfirm] = useState(null);    // { title, text, match }
  const [removed, setRemoved] = useState(null);    // the entries just deleted, for Undo
  const stopSelecting = () => { setSelecting(false); setPicked(new Set()); };
  const togglePick = (c) => setPicked(prev => {
    const next = new Set(prev);
    if (!next.delete(keyOf(c))) next.add(keyOf(c));
    return next;
  });
  const allPicked = shown.length > 0 && shown.every(c => picked.has(keyOf(c)));
  const pickAll = () => setPicked(prev => {
    const next = new Set(prev);
    shown.forEach(c => (allPicked ? next.delete(keyOf(c)) : next.add(keyOf(c))));
    return next;
  });
  const pickedCount = ranked.filter(c => picked.has(keyOf(c))).length;
  const count = (n) => `${n} item${n === 1 ? '' : 's'}`;
  const removeSaved = (match) => {
    const gone = catalog.filter(c => c.shop && match(c));
    if (!gone.length) return;
    setCatalog(prev => prev.filter(c => !(c.shop && match(c))));
    setRemoved(gone);
    // Don't stay on a shop that has nothing left
    if (shopFilter && !catalog.some(c => c.shop && norm(c.shop) === norm(shopFilter) && !match(c))) setShopFilter(null);
  };
  const undoRemove = () => {
    setCatalog(prev => [...prev, ...removed.filter(r => !prev.some(c => keyOf(c) === keyOf(r)))]);
    setRemoved(null);
  };
  const askPicked = () => setConfirm({
    title: `Delete ${count(pickedCount)}?`,
    match: c => picked.has(keyOf(c)),
  });
  const askShop = (name) => setConfirm({
    title: `Delete the whole shop "${name}"?`,
    text: `All ${count(catalog.filter(c => norm(c.shop) === norm(name)).length)} saved under it will go.`,
    match: c => norm(c.shop) === norm(name),
  });

  return (
    <View style={styles.screen}>
      <View style={styles.topBar}>
        <Text style={styles.title}>Receipts</Text>
        {pin}
      </View>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 30 }}>
        {/* 1. Shop name first */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>1. Which shop is this bill from?</Text>
          <View style={styles.shopInputWrap}>
            <TextInput
              style={[styles.formInput, { flex: 1, marginBottom: 0 }]}
              placeholder="Type or pick a shop"
              value={shop}
              onChangeText={(v) => { setShop(v); setNote(''); setShopOpen(true); }}
              onFocus={() => setShopOpen(true)}
              onBlur={() => setTimeout(() => setShopOpen(false), 200)}
            />
            <TouchableOpacity style={styles.shopToggle} onPress={() => setShopOpen(o => !o)}>
              <Ionicons name={shopOpen ? 'chevron-up' : 'chevron-down'} size={20} color={T.primary} />
            </TouchableOpacity>
          </View>

          {/* Drop-down list of saved shops that match what's typed */}
          {shopOpen && (() => {
            const q = norm(shop);
            const matches = shops
              .filter(s => !q || norm(s).includes(q))
              .sort((a, b) => (norm(b).startsWith(q) - norm(a).startsWith(q)) || a.localeCompare(b));
            const exact = shops.some(s => norm(s) === q);
            if (!matches.length && !q) return null;
            return (
              <View style={styles.dropdown}>
                {matches.map(s => (
                  <TouchableOpacity
                    key={s}
                    style={[styles.suggestion, norm(s) === q && styles.suggestionLowest]}
                    onPress={() => { setShop(s); setShopOpen(false); Keyboard.dismiss(); }}
                  >
                    <Ionicons name="storefront-outline" size={16} color={T.primary} style={{ marginRight: 8 }} />
                    <Text style={styles.suggestionName}>{s}</Text>
                    <Text style={styles.suggestionMeta}>
                      {catalog.filter(c => norm(c.shop) === norm(s)).length} items
                    </Text>
                  </TouchableOpacity>
                ))}
                {q && !exact ? (
                  <TouchableOpacity
                    style={styles.suggestion}
                    onPress={() => { setShop(shop.trim()); setShopOpen(false); Keyboard.dismiss(); }}
                  >
                    <Ionicons name="add-circle-outline" size={16} color="#2a9d8f" style={{ marginRight: 8 }} />
                    <Text style={styles.suggestionName}>New shop: "{shop.trim()}"</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            );
          })()}
        </View>

        {/* 2. Scan, or type items in */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>2. Scan the bill</Text>
          <ReceiptScanner
            shop={shop.trim() ? shopName() : ''}
            onReceiptScanned={(receipt) => {
              saveToCatalog(receipt.items.map(it => ({ ...it, shop: receipt.storeName })));
              setNote(`Saved ${receipt.items.length} items under ${receipt.storeName}.`);
            }}
          />
          <Text style={[styles.cardTitle, { marginTop: 14 }]}>…or import a price list</Text>
          <ImportPrices
            shop={shop.trim() ? shopName() : ''}
            onImport={(list) => {
              saveToCatalog(list);
              const n = [...new Set(list.map(i => norm(i.shop)))].length;
              setNote(`Imported ${list.length} item${list.length === 1 ? '' : 's'} from ${n} shop${n === 1 ? '' : 's'}. If an item was already saved for the same shop, the lower price is kept.`);
            }}
          />
          <Text style={[styles.cardTitle, { marginTop: 14 }]}>…or type an item from it</Text>
          <TextInput style={styles.formInput} placeholder="Item name" value={itemName} onChangeText={setItemName} />
          <TextInput
            style={styles.formInput}
            placeholder="Price (Rf)"
            value={price}
            onChangeText={setPrice}
            keyboardType="decimal-pad"
          />
          <TouchableOpacity style={styles.saveBtn} onPress={addManual}>
            <Text style={styles.activeText}>Save item</Text>
          </TouchableOpacity>
        </View>

        {note ? (
          <View style={styles.note}>
            <Text style={{ fontWeight: 'bold' }}>{note}</Text>
          </View>
        ) : null}

        {/* Everything saved, in one list */}
        <View style={styles.card}>
          <View style={styles.savedHead}>
            <Text style={[styles.cardTitle, { flex: 1, marginBottom: 0 }]}>Saved prices ({shown.length})</Text>
            {/* Small drop-down to show one shop only */}
            <TouchableOpacity style={styles.filterBtn} onPress={() => setFilterOpen(o => !o)}>
              <Ionicons name="storefront-outline" size={14} color="#ffffff" />
              <Text style={styles.filterText} numberOfLines={1}>{shopFilter || 'All shops'}</Text>
              <Ionicons name={filterOpen ? 'chevron-up' : 'chevron-down'} size={14} color="#ffffff" />
            </TouchableOpacity>
          </View>
          {filterOpen && (
            <View style={[styles.dropdown, { marginHorizontal: 0 }]}>
              {[null, ...shops].map(s => (
                <TouchableOpacity
                  key={s || 'all'}
                  style={[styles.suggestion, (shopFilter || null) === s && styles.suggestionLowest]}
                  onPress={() => { setShopFilter(s); setFilterOpen(false); }}
                >
                  <Text style={styles.suggestionName}>{s || 'All shops'}</Text>
                  <Text style={styles.suggestionMeta}>
                    {s ? catalog.filter(c => norm(c.shop) === norm(s)).length : catalog.filter(c => c.shop).length} items
                  </Text>
                  {s ? (
                    <TouchableOpacity
                      style={{ marginLeft: 12 }}
                      hitSlop={8}
                      onPress={() => { setFilterOpen(false); askShop(s); }}
                      accessibilityLabel={`Delete shop ${s}`}
                    >
                      <Ionicons name="trash-outline" size={18} color="#dc2626" />
                    </TouchableOpacity>
                  ) : null}
                </TouchableOpacity>
              ))}
            </View>
          )}
          {/* Pick many rows, or delete the shop that's showing */}
          {shown.length > 0 && !selecting ? (
            <View style={styles.pickBar}>
              <TouchableOpacity style={styles.pickBtn} onPress={() => setSelecting(true)}>
                <Ionicons name="checkbox-outline" size={16} color={T.primary} />
                <Text style={[styles.pickText, { color: T.primary }]}>Select</Text>
              </TouchableOpacity>
              {shopFilter ? (
                <TouchableOpacity style={[styles.pickBtn, { flexShrink: 1 }]} onPress={() => askShop(shopFilter)}>
                  <Ionicons name="trash-outline" size={16} color="#dc2626" />
                  <Text style={[styles.pickText, { color: '#dc2626', flexShrink: 1 }]} numberOfLines={1}>Delete shop {shopFilter}</Text>
                </TouchableOpacity>
              ) : null}
            </View>
          ) : null}
          {selecting ? (
            <View style={styles.pickBar}>
              <TouchableOpacity style={styles.pickBtn} onPress={pickAll}>
                <Text style={[styles.pickText, { color: T.primary }]}>{allPicked ? 'None' : 'All'}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.pickBtn, { flex: 1, justifyContent: 'center', backgroundColor: '#dc2626' }, !pickedCount && styles.toolOff]}
                onPress={askPicked}
                disabled={!pickedCount}
              >
                <Ionicons name="trash" size={16} color="#ffffff" />
                <Text style={[styles.pickText, { color: '#ffffff' }]}>Delete {pickedCount || ''}</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.pickBtn} onPress={stopSelecting}>
                <Text style={[styles.pickText, { color: '#334155' }]}>Cancel</Text>
              </TouchableOpacity>
            </View>
          ) : null}
          {removed ? (
            <View style={styles.undoBar}>
              <Text style={{ flex: 1, color: '#334155', fontSize: 13 }}>Deleted {count(removed.length)}.</Text>
              <TouchableOpacity onPress={undoRemove} hitSlop={10}>
                <Text style={[styles.pickText, { color: T.primary }]}>Undo</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => setRemoved(null)} hitSlop={10} accessibilityLabel="Close">
                <Ionicons name="close" size={16} color="#64748b" />
              </TouchableOpacity>
            </View>
          ) : null}
          {shown.length === 0 ? (
            <Text style={styles.empty}>Scan a receipt or add a bill to start.</Text>
          ) : (
            shown.map((c, idx) => {
              const newItem = idx === 0 || norm(shown[idx - 1].name) !== norm(c.name);
              return (
                <TouchableOpacity
                  key={`${c.name}-${c.shop}-${c._i}`}
                  style={[styles.priceRow, newItem && idx > 0 && styles.priceRowGap, c.isLowest && styles.suggestionLowest, selecting && picked.has(keyOf(c)) && styles.classicSelected]}
                  onPress={() => (selecting ? togglePick(c) : openEdit(c))}
                  onLongPress={() => { setSelecting(true); setPicked(prev => new Set([...prev, keyOf(c)])); }}
                >
                  {selecting ? (
                    <Ionicons
                      name={picked.has(keyOf(c)) ? 'checkmark-circle' : 'ellipse-outline'}
                      size={20}
                      color={T.primary}
                      style={{ marginRight: 8 }}
                    />
                  ) : null}
                  <Text style={[styles.savedName, !newItem && { color: '#94a3b8' }]} numberOfLines={1}>{c.name}</Text>
                  <Text style={styles.savedShop} numberOfLines={1}>{c.shop}</Text>
                  <Text style={styles.priceText}>{money(c.price)}</Text>
                  <View style={{ width: 60, alignItems: 'flex-end' }}><PriceTag item={c} /></View>
                  {selecting ? null : <Ionicons name="create-outline" size={14} color="#94a3b8" style={{ marginLeft: 4 }} />}
                </TouchableOpacity>
              );
            })
          )}
          {shown.length > 0 ? <Text style={styles.hint}>{selecting ? 'Tap items to pick them, then Delete' : 'Tap an item to fix it · hold to select many'}</Text> : null}
        </View>

        {/* Ask before deleting many */}
        <Modal visible={!!confirm} transparent animationType="fade" onRequestClose={() => setConfirm(null)}>
          <View style={styles.modalBackdrop}>
            {confirm ? (
              <View style={styles.modalCard}>
                <Text style={styles.modalTitle}>{confirm.title}</Text>
                <Text style={{ color: '#475569', marginBottom: 12, textAlign: 'center' }}>
                  {confirm.text ? `${confirm.text} ` : ''}Your shopping list stays as it is.
                </Text>
                <View style={styles.modalButtons}>
                  <TouchableOpacity style={[styles.modalBtn, styles.modalCancel]} onPress={() => setConfirm(null)}>
                    <Text style={styles.modalCancelText}>Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.modalBtn, styles.deleteBtn]}
                    onPress={() => { removeSaved(confirm.match); setConfirm(null); stopSelecting(); }}
                  >
                    <Text style={styles.activeText}>Yes, delete</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ) : null}
          </View>
        </Modal>

        {/* Edit a saved item */}
        <Modal visible={!!editing} transparent animationType="fade" onRequestClose={() => setEditing(null)}>
          <View style={styles.modalBackdrop}>
            {editing ? (
              <View style={styles.modalCard}>
                <Text style={styles.modalTitle}>Edit saved item</Text>
                <Text style={styles.panelLabel}>Item name</Text>
                <TextInput style={styles.formInput} value={editing.name} onChangeText={(v) => setEditing(e => ({ ...e, name: v }))} />
                <Text style={styles.panelLabel}>Shop</Text>
                <TextInput style={styles.formInput} value={editing.shop} onChangeText={(v) => setEditing(e => ({ ...e, shop: v }))} />
                <Text style={styles.panelLabel}>Price (Rf)</Text>
                <TextInput
                  style={styles.formInput}
                  value={editing.price}
                  keyboardType="decimal-pad"
                  onChangeText={(v) => setEditing(e => ({ ...e, price: v }))}
                />
                {editError ? <Text style={styles.modalError}>{editError}</Text> : null}
                <View style={styles.modalButtons}>
                  <TouchableOpacity style={[styles.modalBtn, styles.deleteBtn]} onPress={deleteEdit}>
                    <Text style={styles.activeText}>Delete</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={[styles.modalBtn, styles.modalCancel]} onPress={() => setEditing(null)}>
                    <Text style={styles.modalCancelText}>Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={[styles.modalBtn, styles.modalSave]} onPress={saveEdit}>
                    <Text style={styles.activeText}>Save</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ) : null}
          </View>
        </Modal>
      </ScrollView>
    </View>
  );
};

// --- TOOLS SCREEN ---
const ToolsScreen = ({ tasks, items, catalog, userEmail, onLogout, themeKey, onTheme, pin }) => (
  <View style={styles.screen}>
    <View style={styles.topBar}>
      <Text style={styles.title}>Tools</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <TouchableOpacity onPress={onLogout}>
          <Text style={styles.logout}>Log out</Text>
        </TouchableOpacity>
        {pin}
      </View>
    </View>
    <Text style={styles.signedIn}>Signed in as {userEmail}</Text>

    {/* Colour themes: only the colours change */}
    <View style={styles.themeBlock}>
      <Text style={styles.cardTitle}>Theme</Text>
      <View style={styles.themeGrid}>
        {THEMES.map(th => {
          const on = th.key === themeKey;
          return (
            <TouchableOpacity key={th.key} style={[styles.themeCard, on && styles.themeCardOn]} onPress={() => onTheme(th.key)}>
              <View style={[styles.themePreview, { backgroundColor: th.bg }]}>
                <View style={[styles.themeBar, { backgroundColor: th.primary }]} />
                <View style={styles.themeDots}>
                  <View style={[styles.themeDot, { backgroundColor: th.accent }]} />
                  <View style={[styles.themeDot, { backgroundColor: th.add }]} />
                  <View style={[styles.themeDot, { backgroundColor: th.card, borderWidth: 1, borderColor: th.soft }]} />
                </View>
              </View>
              <Text style={[styles.themeName, on && { color: T.primary }]}>{th.name}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>

    <ToolsModule tasks={tasks} items={items} catalog={catalog} />
  </View>
);

// --- MAIN WRAPPER: LOGIN, THEN BOTTOM TABS ---
const TABS = [
  { key: 'today', label: 'Today', icon: 'calendar' },
  { key: 'shopping', label: 'Shopping', icon: 'cart' },
  { key: 'scanner', label: 'Receipts', icon: 'receipt' },
  { key: 'tools', label: 'Tools', icon: 'construct' },
];

function MainApp() {
  const [userEmail, setUserEmail] = useState(null);
  const [activeTab, setActiveTab] = useState('today');
  // The pinned page (the app opens on it), and the look of each list
  const [pinnedTab, setPinnedTab] = useState(null);
  const [taskLook, setTaskLook] = useState('list');   // 'list' | 'classic'
  const [dayColors, setDayColors] = useState({});      // important dates: { '2027-01-15': '#dc2626' }
  const [folded, setFolded] = useState([]);            // shopping headings that are folded away
  const [shopLook, setShopLook] = useState('list');   // 'list' | 'classic'
  // Sending a task as a message
  const [sendFor, setSendFor] = useState(null);       // a task id
  const [lastNumber, setLastNumber] = useState('');
  // Colour theme: switching rebuilds the styles, then everything redraws
  const [themeKey, setThemeKey] = useState('slate');
  if (T.key !== themeKey) {
    T = THEMES.find(th => th.key === themeKey) || THEMES[0];
    styles = makeStyles(T);
  }

  // Tasks and shopping items keep a history, so changes can be undone / redone
  const [hist, setHist] = useState({
    past: [],
    present: {
      tasks: [
        { id: '1', text: 'Team Sync', completed: false, textColor: '#1d4ed8', isBold: true, highlight: '#a0c4ff', date: todayKey(), hour: 9, minute: 0, type: 'task' },
        { id: '2', text: 'Buy cosmetics & essentials', completed: false, textColor: '#15803d', highlight: '#caffbf', date: todayKey(), hour: 14, minute: 0, type: 'task' },
      ],
      items: [
        { id: '1', name: 'Organic Milk', category: 'Dairy', shop: 'QuickMart', bought: false, price: 3.49, highlight: '#9bf6ff' },
        { id: '2', name: 'Whole Wheat Bread', category: 'Bakery', shop: 'QuickMart', bought: true, price: 2.89, highlight: '#ffd6a5' },
      ],
    },
    future: [],
  });
  const tasks = hist.present.tasks;
  const items = hist.present.items;
  const change = (key) => (updater) => setHist(h => {
    const current = h.present[key];
    const next = typeof updater === 'function' ? updater(current) : updater;
    if (next === current) return h;
    return { past: [...h.past.slice(-49), h.present], present: { ...h.present, [key]: next }, future: [] };
  });
  const setTasks = change('tasks');
  const setItems = change('items');
  const history = {
    canUndo: hist.past.length > 0,
    canRedo: hist.future.length > 0,
    undo: () => setHist(h => (h.past.length
      ? { past: h.past.slice(0, -1), present: h.past[h.past.length - 1], future: [h.present, ...h.future] }
      : h)),
    redo: () => setHist(h => (h.future.length
      ? { past: [...h.past, h.present], present: h.future[0], future: h.future.slice(1) }
      : h)),
  };

  // Saved item prices from receipts and bills (sample entries to start with)
  const [catalog, setCatalog] = useState([
    { name: 'Organic Milk', shop: 'QuickMart', price: 3.49, category: 'Dairy' },
    { name: 'Whole Wheat Bread', shop: 'QuickMart', price: 2.89, category: 'Bakery' },
    { name: 'Soap', shop: 'QuickMart', price: 1.25, category: 'Household' },
    { name: 'Shampoo', shop: 'QuickMart', price: 4.5, category: 'Household' },
    { name: 'Shampoo', shop: 'City Store', price: 3.95, category: 'Household' },
  ]);

  // Sign-in is local only for now: any email + password gets you in.
  // A real account system (e.g. Firebase) can plug in here later.
  const handleLogin = (email) => setUserEmail(email);

  // In-app reminders: every few seconds, check for one that's due.
  // Marking it done doesn't go into undo history.
  const [alertTask, setAlertTask] = useState(null);
  useEffect(() => {
    const check = () => {
      const due = hist.present.tasks.find(t =>
        t.reminderLocal && !t.reminderFired && !t.completed && t.reminderAt && t.reminderAt <= Date.now());
      if (!due) return;
      const markFired = (list) => list.map(t => (t.id === due.id ? { ...t, reminderFired: true } : t));
      setHist(h => ({
        past: h.past.map(p => ({ ...p, tasks: markFired(p.tasks) })),
        present: { ...h.present, tasks: markFired(h.present.tasks) },
        future: h.future.map(f => ({ ...f, tasks: markFired(f.tasks) })),
      }));
      // Alarm keeps buzzing until OK is tapped; Ring / Vibrate buzz a few times
      if (due.reminderMode === 'alarm') Vibration.vibrate([0, 1000, 600], true);
      else if (due.reminderMode === 'sound' || due.reminderMode === 'vibrate') Vibration.vibrate([0, 600, 300, 600, 300, 600]);
      setAlertTask(due);
    };
    check();
    const timer = setInterval(check, 5000);
    return () => clearInterval(timer);
  }, [hist.present.tasks]);

  // --- SAVING ON THE PHONE ---
  // Everything is kept in the phone's storage, so it's still there after the
  // app is closed: tasks, shopping list, saved prices, theme and sign-in.
  // (Undo history starts fresh each time the app opens.)
  const STORE_KEY = 'dailyTasks.v1';
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(STORE_KEY);
        if (raw) {
          const saved = JSON.parse(raw);
          if (Array.isArray(saved.tasks) && Array.isArray(saved.items)) {
            setHist({ past: [], present: { tasks: saved.tasks, items: withDates(saved.items) }, future: [] });
          }
          if (Array.isArray(saved.catalog)) setCatalog(saved.catalog);
          if (saved.themeKey && THEMES.some(th => th.key === saved.themeKey)) setThemeKey(saved.themeKey);
          if (saved.userEmail) setUserEmail(saved.userEmail);
          if (saved.pinnedTab && TABS.some(t => t.key === saved.pinnedTab)) {
            setPinnedTab(saved.pinnedTab);
            setActiveTab(saved.pinnedTab);
          }
          if (saved.taskLook === 'classic') setTaskLook('classic');
          if (saved.shopLook === 'classic') setShopLook('classic');
          if (Array.isArray(saved.folded)) setFolded(saved.folded);
          if (saved.dayColors && typeof saved.dayColors === 'object') setDayColors(saved.dayColors);
          if (saved.lastNumber) setLastNumber(saved.lastNumber);
        }
      } catch (e) {
        // Unreadable save: start with the sample data instead
      }
      setLoaded(true);
    })();
  }, []);

  // Save a moment after any change (waits half a second so fast edits save once)
  useEffect(() => {
    if (!loaded) return;
    const t = setTimeout(() => {
      const data = { version: 1, savedAt: Date.now(), tasks, items, catalog, themeKey, userEmail, pinnedTab, taskLook, shopLook, lastNumber, folded, dayColors };
      AsyncStorage.setItem(STORE_KEY, JSON.stringify(data)).catch(() => {});
    }, 500);
    return () => clearTimeout(t);
  }, [loaded, tasks, items, catalog, themeKey, userEmail, pinnedTab, taskLook, shopLook, lastNumber, folded, dayColors]);

  // "Send message" tapped on a phone reminder: open the message window for that
  // task. Also works when the tap is what started the app.
  useEffect(() => {
    if (!loaded) return undefined;
    const N = getNotifications();
    if (!N) return undefined;
    const handle = (r) => {
      if (!r || r.actionIdentifier !== SEND_ACTION) return;
      const n = r.notification.request;
      if (n.content.data && n.content.data.taskId) setSendFor(n.content.data.taskId);
      try {
        N.clearLastNotificationResponse(); // so it isn't handled again next time
        N.dismissNotificationAsync(n.identifier).catch(() => {});
      } catch (e) { /* nothing to clear */ }
    };
    let sub;
    try {
      sub = N.addNotificationResponseReceivedListener(handle);
      handle(N.getLastNotificationResponse());
    } catch (e) { /* reminders still work without it */ }
    return () => { if (sub) sub.remove(); };
  }, [loaded]);

  // Add saved items. A shop name you've used before (any capitals) goes into
  // that same shop. The same item at the same shop is kept once, at its LOWEST price.
  // A name saved without a shop is only kept if that name isn't saved yet.
  const saveToCatalog = (newEntries) => {
    setCatalog(prev => mergeIntoCatalog(prev, newEntries));
  };

  const pin = (key) => (
    <PinButton on={pinnedTab === key} onPress={() => setPinnedTab(p => (p === key ? null : key))} />
  );

  // Until the saved data has been read, show a short loading screen
  if (!loaded) {
    return (
      <SafeAreaView style={[styles.container, { alignItems: 'center', justifyContent: 'center' }]}>
        <Text style={[styles.brandTitle, { flex: 0, fontSize: 26 }]}>Daily Tasks</Text>
        <Text style={[styles.dateSub, { marginTop: 8 }]}>Loading your tasks…</Text>
      </SafeAreaView>
    );
  }

  if (!userEmail) {
    return (
      <SafeAreaView style={styles.container} edges={['top', 'bottom', 'left', 'right']}>
        <StatusBar style="dark" />
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <AuthScreen onLogin={handleLogin} />
        </KeyboardAvoidingView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom', 'left', 'right']}>
      <StatusBar style="dark" />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        {activeTab === 'today' && (
          <TaskScreen
            tasks={tasks}
            setTasks={setTasks}
            history={history}
            look={taskLook}
            onLook={setTaskLook}
            onSend={setSendFor}
            pin={pin('today')}
            dayColors={dayColors}
            onDayColor={(k, c) => setDayColors(prev => { const next = { ...prev }; if (c) next[k] = c; else delete next[k]; return next; })}
          />
        )}
        {activeTab === 'shopping' && (
          <ShoppingScreen items={items} setItems={setItems} catalog={catalog} saveToCatalog={saveToCatalog} history={history} look={shopLook} onLook={setShopLook} pin={pin('shopping')} folded={folded} setFolded={setFolded} />
        )}
        {activeTab === 'scanner' && <ScannerScreen catalog={catalog} saveToCatalog={saveToCatalog} setCatalog={setCatalog} pin={pin('scanner')} />}
        {activeTab === 'tools' && (
          <ToolsScreen
            tasks={tasks}
            items={items}
            catalog={catalog}
            userEmail={userEmail}
            onLogout={() => setUserEmail(null)}
            themeKey={themeKey}
            onTheme={setThemeKey}
            pin={pin('tools')}
          />
        )}
      </KeyboardAvoidingView>

      <ReminderAlert
        task={alertTask}
        onClose={() => { Vibration.cancel(); setAlertTask(null); }}
        onSend={() => { Vibration.cancel(); setSendFor(alertTask.id); setAlertTask(null); }}
      />
      <SendModal
        visible={!!sendFor && tasks.some(t => t.id === sendFor)}
        task={tasks.find(t => t.id === sendFor)}
        lastNumber={lastNumber}
        onUsedNumber={setLastNumber}
        onClose={() => setSendFor(null)}
      />

      {/* Bottom Nav */}
      <View style={styles.navBar}>
        {TABS.map(tab => {
          const on = activeTab === tab.key;
          return (
            <TouchableOpacity key={tab.key} style={styles.navBtn} onPress={() => setActiveTab(tab.key)}>
              <View style={[styles.navPill, on && styles.navPillOn]}>
                <Ionicons name={on ? tab.icon : `${tab.icon}-outline`} size={22} color={on ? T.primary : '#94a3b8'} />
              </View>
              <Text style={[styles.navLabel, on && styles.navLabelOn]}>{tab.label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </SafeAreaView>
  );
}

// SafeAreaProvider keeps the app clear of the phone's status bar at the
// top and the navigation buttons at the bottom, on any phone size.
export default function App() {
  return (
    <SafeAreaProvider>
      <MainApp />
    </SafeAreaProvider>
  );
}

// All screen styles, built from the current theme's colours
const makeStyles = (T) => StyleSheet.create({
  container: { flex: 1, backgroundColor: T.bg },
  screen: { flex: 1 },
  topBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 18, paddingTop: 14, paddingBottom: 8 },
  title: { fontSize: 22, fontWeight: '800', color: T.title },
  toggleRow: { flexDirection: 'row', gap: 4 },
  toggleBtn: { paddingVertical: 6, paddingHorizontal: 8, borderRadius: 8, backgroundColor: T.soft },
  activeBtn: { backgroundColor: T.primary },
  btnText: { fontSize: 12, color: '#334155' },
  activeText: { fontSize: 12, color: '#ffffff', fontWeight: 'bold' },
  inputRow: { flexDirection: 'row', paddingHorizontal: 12, paddingVertical: 8, gap: 6 },
  input: { flex: 1, minWidth: 0, borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: '#f8fafc', fontSize: 15 },
  addBtn: { backgroundColor: T.add, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 10, flexShrink: 0 },
  paperSheet: { flex: 1, paddingHorizontal: 12 },
  row: {
    flexDirection: 'row', alignItems: 'center', paddingVertical: 7, paddingHorizontal: 10,
    marginVertical: 4, borderRadius: 10, backgroundColor: T.card,
    shadowColor: '#0f172a', shadowOpacity: 0.28, shadowRadius: 5, shadowOffset: { width: 0, height: 4 }, elevation: 6,
  },
  pillShell: {
    borderRadius: 14,
    shadowColor: '#000000', shadowOpacity: 0.45, shadowRadius: 6, shadowOffset: { width: 0, height: 5 }, elevation: 8,
    backgroundColor: COPPER,
  },
  swipeWrap: { marginVertical: 5 },
  swipeBg: {
    position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: 14,
    backgroundColor: '#16a34a', flexDirection: 'row', alignItems: 'center', paddingLeft: 16, gap: 6,
  },
  swipeText: { color: '#ffffff', fontWeight: '800', fontSize: 14 },
  pill: {
    flexDirection: 'row', alignItems: 'center', borderRadius: 14, overflow: 'hidden',
    paddingVertical: 4, paddingLeft: 14, paddingRight: 8,
    borderWidth: 1, borderColor: 'rgba(0,0,0,0.18)',
  },
  fillLayer: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  shineLayer: { position: 'absolute', top: 0, left: 0, right: 0, height: '48%', backgroundColor: 'rgba(255,255,255,0.22)' },
  gradSwatch: { width: 30, height: 30, borderRadius: 15, borderWidth: 1, borderColor: '#cbd5e1' },
  pinBtn: { width: 30, height: 29, borderRadius: 8, backgroundColor: T.soft, alignItems: 'center', justifyContent: 'center' },
  pinBtnOn: { backgroundColor: T.accent },
  themeBlock: { marginHorizontal: 16, marginTop: 12, padding: 14, borderRadius: 14, backgroundColor: T.card },
  themeGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  themeCard: { width: '23%', alignItems: 'center', padding: 4, borderRadius: 10, borderWidth: 2, borderColor: 'transparent' },
  themeCardOn: { borderColor: T.primary },
  themePreview: { width: '100%', height: 44, borderRadius: 8, padding: 5, justifyContent: 'space-between' },
  themeBar: { height: 8, borderRadius: 4, width: '70%' },
  themeDots: { flexDirection: 'row', gap: 3 },
  themeDot: { width: 10, height: 10, borderRadius: 5 },
  themeName: { fontSize: 11, fontWeight: 'bold', color: '#475569', marginTop: 4 },
  addTaskBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 11, paddingHorizontal: 14,
    borderRadius: 12, backgroundColor: T.add,
    shadowColor: '#0f172a', shadowOpacity: 0.2, shadowRadius: 4, shadowOffset: { width: 0, height: 3 }, elevation: 4,
  },
  addTaskText: { color: '#ffffff', fontSize: 16, fontWeight: '800' },
  addTaskSub: { flex: 1, textAlign: 'right', color: 'rgba(255,255,255,0.85)', fontSize: 12, fontWeight: '600' },
  headerCard: {
    margin: 10, marginBottom: 4, paddingTop: 10, borderRadius: 18, backgroundColor: T.card,
    shadowColor: '#0f172a', shadowOpacity: 0.12, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 4,
  },
  headRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14 },
  brandTitle: {
    flex: 1, fontSize: 20, fontWeight: '600', color: T.title, marginRight: 6,
    fontFamily: Platform.select({ ios: 'Georgia', android: 'serif', default: 'Georgia, serif' }),
  },
  dateRow: { flexDirection: 'row', alignItems: 'center', paddingLeft: 10, paddingRight: 6, marginTop: 4 },
  dateBox: { alignItems: 'center', paddingLeft: 4, borderLeftWidth: 1, borderLeftColor: T.soft2 },
  dateBoxTop: { flexDirection: 'row', alignItems: 'center' },
  pillSelected: { borderWidth: 2, borderColor: '#1f2937' },
  pillTop: { flexDirection: 'row', alignItems: 'center' },
  pillTime: { fontSize: 10, fontWeight: 'bold', color: '#111827' },
  pillText: { marginTop: -1 },
  rowSelected: { borderWidth: 2, borderColor: T.primary },
  check: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: '#b8c2cf', marginRight: 12, alignItems: 'center', justifyContent: 'center' },
  checkSmall: { width: 20, height: 20, borderRadius: 10, marginRight: 10 },
  shopRow: {
    flexDirection: 'row', alignItems: 'center', paddingVertical: 8, paddingHorizontal: 10,
    marginVertical: 4, borderRadius: 10, backgroundColor: T.card, overflow: 'hidden',
    shadowColor: '#0f172a', shadowOpacity: 0.28, shadowRadius: 5, shadowOffset: { width: 0, height: 4 }, elevation: 6,
  },
  shopName: { flex: 1 },
  shopMeta: { fontSize: 12, color: '#334155', marginLeft: 8, maxWidth: 100 },
  shopPrice: { fontSize: 13, fontWeight: 'bold', color: '#1e293b', marginLeft: 8, minWidth: 48, textAlign: 'right' },
  checkOn: { backgroundColor: T.primary, borderColor: T.primary },
  completed: { textDecorationLine: 'line-through', color: '#94a3b8' },
  empty: { textAlign: 'center', color: '#94a3b8', marginTop: 24 },
  hint: { textAlign: 'center', color: '#a8a29e', fontSize: 11, paddingVertical: 8 },
  timeRow: { flexDirection: 'row', minHeight: 50, alignItems: 'center', paddingHorizontal: 15 },
  timeLabel: { width: 70, fontSize: 12, color: '#64748b' },
  slot: { flex: 1, minHeight: 50, borderBottomWidth: 1, borderBottomColor: '#e6e9f2', justifyContent: 'center', paddingVertical: 6, gap: 6 },
  chip: { paddingVertical: 6, paddingHorizontal: 12, borderRadius: 12, alignSelf: 'flex-start' },
  chipText: { color: '#fff', fontSize: 12, fontWeight: 'bold' },
  note: { marginHorizontal: 20, marginTop: 16, padding: 15, backgroundColor: '#ecfdf5', borderRadius: 16 },
  signedIn: { paddingHorizontal: 20, paddingTop: 14, color: '#64748b', fontSize: 12 },
  logout: { color: '#dc2626', fontWeight: 'bold', fontSize: 13 },
  dateSub: { fontSize: 12, color: '#64748b', marginTop: 3, fontWeight: '600' },
  arrowBtn: { width: 26, height: 26, borderRadius: 13, backgroundColor: T.arrowBg, alignItems: 'center', justifyContent: 'center' },
  dateNavText: { fontSize: 15, fontWeight: '800', color: '#0f172a', marginHorizontal: 3 },
  dayStrip: { paddingLeft: 2, paddingRight: 4, paddingVertical: 6, gap: 5 },
  dayChip: { width: 34, borderRadius: 10, overflow: 'hidden' },
  dayGradient: { paddingVertical: 3, alignItems: 'center', borderRadius: 10 },
  dayChipActive: { borderWidth: 2, borderColor: T.title, shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 6, shadowOffset: { width: 0, height: 3 }, elevation: 6 },
  dayTop: { fontSize: 8.5, color: '#475569' },
  dayNum: { fontSize: 13, fontWeight: 'bold', color: '#0f172a' },
  dayDot: { fontSize: 8, color: '#b45309', height: 9 },
  dayTextLight: { color: '#ffffff' },
  stepBtn: { width: 30, height: 30, borderRadius: 15, backgroundColor: '#e8def8', alignItems: 'center', justifyContent: 'center' },
  stepText: { fontSize: 18, fontWeight: 'bold', color: T.time },
  carriedTag: { color: '#b45309', fontWeight: 'bold' },
  swatch: { width: 30, height: 30, borderRadius: 15, borderWidth: 1, borderColor: '#cbd5e1', alignItems: 'center', justifyContent: 'center' },
  swatchOn: { borderWidth: 3, borderColor: T.primary },
  noColor: { fontSize: 14, color: '#94a3b8' },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.45)', justifyContent: 'center', padding: 16 },
  modalCard: { maxHeight: '92%', backgroundColor: T.card, borderRadius: 18, padding: 16, shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 16, shadowOffset: { width: 0, height: 6 }, elevation: 12 },
  modalTitle: { fontSize: 18, fontWeight: '800', color: '#0f172a', marginBottom: 10 },
  calHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4, marginBottom: 4 },
  calArrow: { width: 34, height: 34, borderRadius: 17, backgroundColor: T.soft2, alignItems: 'center', justifyContent: 'center' },
  calMonth: { fontSize: 15, fontWeight: 'bold', color: '#0f172a' },
  calGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  calHead: { width: '14.28%', textAlign: 'center', fontSize: 11, color: '#94a3b8', paddingVertical: 4, fontWeight: '600' },
  calCell: { width: '14.28%', alignItems: 'center', paddingVertical: 2 },
  calDay: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  calToday: { borderWidth: 1.5, borderColor: T.primary },
  calPickedRing: { borderWidth: 2, borderColor: '#1f2937' },
  dateTap: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  upRowWrap: { marginBottom: 6 },
  upRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, paddingHorizontal: 10, borderRadius: 10 },
  upDate: { width: 92, fontSize: 12, fontWeight: 'bold', color: '#334155' },
  upTasks: { flex: 1, fontSize: 12, color: '#64748b' },
  calPicked: { backgroundColor: T.accent, borderWidth: 0 },
  calNum: { fontSize: 14, color: '#1e293b' },
  calMark: { height: 11, marginTop: -2, alignItems: 'center', justifyContent: 'center' },
  calHint: { fontSize: 11, lineHeight: 16, color: '#64748b', textAlign: 'center', marginTop: 4 },
  dayColorBox: { marginTop: 6, padding: 10, borderRadius: 10, backgroundColor: '#f1f5f9' },
  dayColorRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 },
  dayColor: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  monthDay: { flexDirection: 'row', gap: 10, paddingVertical: 7, borderBottomWidth: 1, borderBottomColor: '#e2e5ea' },
  monthDate: { width: 40, alignSelf: 'flex-start', alignItems: 'center', paddingVertical: 4, borderRadius: 9, backgroundColor: T.soft },
  monthNum: { fontSize: 16, fontWeight: '800', color: '#1e293b' },
  monthWeek: { fontSize: 10, fontWeight: 'bold', color: '#64748b' },
  monthTask: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 24 },
  monthText: { flex: 1, fontSize: 13.5, color: '#1e293b' },
  calDot: { width: 5, height: 5, borderRadius: 3, marginTop: 1 },
  timeTap: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 12, paddingVertical: 10, borderRadius: 12, backgroundColor: T.timeBg },
  timeTapHint: { fontSize: 11, color: '#64748b', fontWeight: '600' },
  webClock: { marginTop: 8, padding: 10, borderRadius: 12, backgroundColor: T.soft2, gap: 8 },
  webClockRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  webClockLabel: { width: 56, fontSize: 13, fontWeight: 'bold', color: '#334155' },
  webClockVal: { minWidth: 34, textAlign: 'center', fontSize: 18, fontWeight: '800', color: '#0f172a' },
  ampmBox: { borderRadius: 8, borderWidth: 1, borderColor: T.primary },
  bigTime: { fontSize: 28, fontWeight: '800', color: '#0f172a', minWidth: 84, textAlign: 'center' },
  ampmBtn: { paddingHorizontal: 10, paddingVertical: 6 },
  ampmOn: { backgroundColor: T.primary },
  ampmText: { fontSize: 13, fontWeight: 'bold', color: T.primary },
  remindTitle: { fontSize: 13, fontWeight: 'bold', color: '#334155', marginTop: 14, marginBottom: 6 },
  remindRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 6 },
  remindChip: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 7, borderRadius: 10, backgroundColor: T.soft2 },
  remindOn: { backgroundColor: T.primary },
  remindText: { fontSize: 12, fontWeight: 'bold', color: '#334155' },
  leadChip: { width: 64, alignItems: 'center', paddingVertical: 7, borderRadius: 10, backgroundColor: T.accentSoft },
  leadStrip: { gap: 6, paddingVertical: 2, paddingRight: 8 },
  leadTitle: { fontSize: 12, fontWeight: 'bold', color: '#475569', marginTop: 2, marginBottom: 6 },
  leadOn: { backgroundColor: T.primary },
  notice: { marginHorizontal: 12, marginBottom: 4, paddingVertical: 6, paddingHorizontal: 10, borderRadius: 8, backgroundColor: T.accentSoft, color: '#7c5a10', fontSize: 12, overflow: 'hidden' },
  alertCard: { alignItems: 'center', paddingVertical: 24 },
  alertTitle: { fontSize: 14, fontWeight: 'bold', color: '#d62839', marginTop: 6, textTransform: 'uppercase', letterSpacing: 1 },
  alertText: { fontSize: 20, fontWeight: '800', color: '#0f172a', textAlign: 'center', marginTop: 6 },
  alertWhen: { fontSize: 13, color: '#64748b', marginTop: 4 },
  modalSummary: { textAlign: 'center', marginTop: 12, color: '#475569', fontSize: 13 },
  modalError: { textAlign: 'center', marginTop: 6, color: '#dc2626', fontSize: 13 },
  modalButtons: { flexDirection: 'row', gap: 10, marginTop: 14 },
  modalBtn: { flex: 1, paddingVertical: 12, borderRadius: 10, alignItems: 'center' },
  modalCancel: { backgroundColor: T.soft2 },
  modalCancelText: { fontWeight: 'bold', color: '#475569' },
  modalSave: { backgroundColor: T.add },
  dropdown: { marginHorizontal: 12, marginTop: 0, marginBottom: 8, padding: 6, borderRadius: 16, backgroundColor: T.soft, shadowColor: '#0f172a', shadowOpacity: 0.25, shadowRadius: 10, shadowOffset: { width: 0, height: 5 }, elevation: 10 },
  suggestion: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, paddingHorizontal: 12, marginVertical: 3, borderRadius: 12, backgroundColor: T.card, shadowColor: '#0f172a', shadowOpacity: 0.15, shadowRadius: 4, shadowOffset: { width: 0, height: 2 }, elevation: 3 },
  suggestionLowest: { backgroundColor: '#d1fae5' },
  suggestionPrice: { fontSize: 13, fontWeight: 'bold', color: '#1e293b', marginLeft: 8, minWidth: 48, textAlign: 'right' },
  lowestTag: { marginLeft: 6, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, overflow: 'hidden', backgroundColor: '#16a34a', color: '#ffffff', fontSize: 10, fontWeight: 'bold', minWidth: 48, textAlign: 'center' },
  extraTag: { marginLeft: 6, fontSize: 11, color: '#dc2626', fontWeight: '600', minWidth: 48, textAlign: 'center' },
  suggestionName: { flex: 1, fontSize: 15, color: '#0f172a' },
  suggestionMeta: { fontSize: 12, color: '#64748b', marginLeft: 8 },
  card: { marginHorizontal: 16, marginTop: 16, padding: 16, borderRadius: 18, backgroundColor: T.card, shadowColor: '#0f172a', shadowOpacity: 0.05, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 1 },
  cardTitle: { fontWeight: 'bold', fontSize: 15, marginBottom: 10, color: '#0f172a' },
  formInput: { borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, marginBottom: 8, backgroundColor: '#f8fafc' },
  saveBtn: { backgroundColor: T.save, padding: 13, borderRadius: 10, alignItems: 'center' },
  priceRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#e2e8f0' },
  priceText: { width: 68, textAlign: 'right', fontWeight: 'bold', color: '#0f172a' },
  // Row tools: ⋯ menu, style panel, toolbar
  dotsBtn: { paddingHorizontal: 6, paddingVertical: 4, marginLeft: 2 },
  dotsFront: { paddingRight: 8, paddingVertical: 4 },
  panelLabel: { fontSize: 12, fontWeight: 'bold', color: '#475569', marginTop: 10, marginBottom: 6 },
  swatchRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  sizeBtn: { width: 40, height: 34, borderRadius: 8, backgroundColor: T.soft2, alignItems: 'center', justifyContent: 'center' },
  sizeOn: { backgroundColor: T.primary },
  sheetBackdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.4)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: T.card, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 16, paddingBottom: 24 },
  sheetHandle: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: '#cbd5e1', marginBottom: 10 },
  sheetTitle: { fontSize: 16, fontWeight: '800', color: '#0f172a', marginBottom: 10 },
  sheetActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 4 },
  sheetAction: { flexBasis: '28%', flexGrow: 1, alignItems: 'center', paddingVertical: 10, borderRadius: 12, backgroundColor: '#f1f5f9', gap: 4 },
  sheetActionText: { fontSize: 11, fontWeight: 'bold', color: '#334155' },
  sheetDone: { marginTop: 16, backgroundColor: T.primary, paddingVertical: 12, borderRadius: 10, alignItems: 'center' },
  editBar: { flexDirection: 'row', gap: 4, paddingTop: 4, paddingBottom: 6 },
  editBtn: { flex: 1, minHeight: 42, borderRadius: 9, backgroundColor: T.card, alignItems: 'center', justifyContent: 'center', shadowColor: '#0f172a', shadowOpacity: 0.12, shadowRadius: 2, shadowOffset: { width: 0, height: 1 }, elevation: 2 },
  editBtnText: { fontSize: 9.5, fontWeight: 'bold', color: '#334155', marginTop: 1 },
  // Classic look
  classicPaper: { backgroundColor: '#fdfdfb', borderRadius: 10, marginTop: 4 },
  classicWrap: { borderBottomWidth: 1, borderBottomColor: '#d9dbe0' },
  classicRow: { flexDirection: 'row', alignItems: 'center', minHeight: 34, paddingVertical: 4, paddingLeft: 14, paddingRight: 8, backgroundColor: '#fdfdfb' },
  classicSelected: { backgroundColor: T.accentSoft },
  classicStrip: { position: 'absolute', left: 0, top: 3, bottom: 3, width: 4, borderTopRightRadius: 3, borderBottomRightRadius: 3 },
  classicText: { flex: 1, marginLeft: 10 },
  classicMeta: { fontSize: 11, color: '#64748b', marginLeft: 8 },
  classicHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 9, paddingBottom: 4, paddingHorizontal: 10, borderBottomWidth: 1, borderBottomColor: '#d9dbe0' },
  classicHeadText: { fontSize: 12.5, fontWeight: '800', color: '#334155' },
  sendRow: { flexDirection: 'row', gap: 8, marginTop: 8 },
  sendBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 12, borderRadius: 10 },
  sendHint: { fontSize: 11, color: '#64748b', marginTop: 6 },
  toolbar: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingVertical: 2 },
  toolBtn: { width: 28, height: 24, borderRadius: 6, backgroundColor: T.card, alignItems: 'center', justifyContent: 'center', shadowColor: '#0f172a', shadowOpacity: 0.12, shadowRadius: 2, shadowOffset: { width: 0, height: 1 }, elevation: 2 },
  toolOff: { opacity: 0.35 },
  selectBtn: { flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 8, height: 24, borderRadius: 6, backgroundColor: T.card, shadowColor: '#0f172a', shadowOpacity: 0.12, shadowRadius: 2, shadowOffset: { width: 0, height: 1 }, elevation: 2 },
  selectText: { fontSize: 11, fontWeight: 'bold', color: T.primary },
  todayJump: { flexDirection: 'row', alignItems: 'center', gap: 3, marginTop: 3, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, backgroundColor: T.accent },
  todayJumpText: { fontSize: 11, fontWeight: 'bold', color: T.accentText },
  previewRow: { padding: 10, borderRadius: 14, overflow: 'hidden', marginBottom: 2 },
  totalPill: { fontSize: 13, fontWeight: 'bold', color: '#ffffff', backgroundColor: T.primary, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, overflow: 'hidden' },
  // Receipts: shops
  targetBar: { flexDirection: 'row', alignItems: 'center', gap: 6, marginHorizontal: 12, marginBottom: 6, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 9, backgroundColor: T.accentSoft },
  targetText: { flex: 1, fontSize: 12.5, fontWeight: 'bold', color: '#334155' },
  groupRow: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 38, marginTop: 8, marginBottom: 2, paddingHorizontal: 8, borderRadius: 10, backgroundColor: T.soft },
  groupRowClassic: { marginTop: 0, marginBottom: 0, borderRadius: 0, borderBottomWidth: 1, borderBottomColor: '#d9dbe0' },
  groupName: { flex: 1, fontSize: 15, fontWeight: '800', color: '#1e293b' },
  groupBtn: { width: 28, height: 28, borderRadius: 8, marginLeft: 6, backgroundColor: T.card, alignItems: 'center', justifyContent: 'center' },
  headPick: { paddingVertical: 12, paddingHorizontal: 6, borderBottomWidth: 1, borderBottomColor: '#e2e5ea' },
  headPickText: { fontSize: 15, fontWeight: 'bold', color: '#1e293b' },
  headTools: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10, marginBottom: 12 },
  headTool: { flexBasis: '45%', flexGrow: 1, alignItems: 'center', gap: 4, paddingVertical: 10, paddingHorizontal: 6, borderRadius: 12, backgroundColor: '#f1f5f9' },
  headToolText: { color: '#dc2626', textAlign: 'center' },
  pendingBar: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingVertical: 5, paddingHorizontal: 8 },
  pendingText: { fontSize: 12, fontWeight: 'bold', color: '#b45309' },
  sinceText: { fontSize: 11, fontWeight: 'bold', color: '#b45309', marginLeft: 6 },
  oldHead: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 8, paddingHorizontal: 8 },
  oldTitle: { flex: 1, fontSize: 13, fontWeight: 'bold', color: '#64748b' },
  oldClear: { fontSize: 13, fontWeight: 'bold', color: '#dc2626' },
  oldRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6, paddingHorizontal: 10, borderTopWidth: 1, borderTopColor: '#e2e5ea' },
  oldName: { flex: 1, fontSize: 14, color: '#64748b' },
  againBtn: { flexDirection: 'row', alignItems: 'center', gap: 2, marginLeft: 10, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, backgroundColor: T.soft },
  pickBar: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  pickBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, minHeight: 34, paddingHorizontal: 12, borderRadius: 9, backgroundColor: T.soft },
  pickText: { fontSize: 13, fontWeight: 'bold' },
  undoBar: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: '#eef2f7', borderRadius: 9, paddingHorizontal: 12, paddingVertical: 9, marginBottom: 8 },
  savedHead: { flexDirection: 'row', alignItems: 'center', marginBottom: 8, gap: 8 },
  filterBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, backgroundColor: T.primary, maxWidth: 160 },
  filterText: { color: '#ffffff', fontSize: 12, fontWeight: 'bold' },
  savedName: { flex: 1, fontSize: 14, color: '#0f172a', fontWeight: '600' },
  savedShop: { fontSize: 12, color: '#475569', marginHorizontal: 6, maxWidth: 90 },
  priceRowGap: { marginTop: 6 },
  deleteBtn: { backgroundColor: '#dc2626' },
  shopInputWrap: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  shopToggle: { width: 42, height: 42, borderRadius: 10, backgroundColor: T.soft2, alignItems: 'center', justifyContent: 'center' },
  navBar: { flexDirection: 'row', backgroundColor: T.card, borderTopLeftRadius: 22, borderTopRightRadius: 22, paddingTop: 6, paddingBottom: 4, shadowColor: '#0f172a', shadowOpacity: 0.08, shadowRadius: 12, shadowOffset: { width: 0, height: -2 }, elevation: 8 },
  navPill: { paddingHorizontal: 16, paddingVertical: 4, borderRadius: 999 },
  navPillOn: { backgroundColor: T.accentSoft },
  navLabel: { fontSize: 11, color: '#94a3b8', marginTop: 2, fontWeight: '600' },
  navLabelOn: { color: '#1f2937' },
  navBtn: { flex: 1, paddingVertical: 6, alignItems: 'center' },
});
let styles = makeStyles(T);
