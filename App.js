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
  KeyboardAvoidingView,
  ScrollView,
  Animated,
  Vibration,
  Modal,
  Keyboard,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';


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

// ===== RECEIPT SCANNER =====
// Needs a shop name first; everything read off the bill is saved under that shop.
const ReceiptScanner = ({ shop, onReceiptScanned }) => {
  const [image, setImage] = useState(null);
  const [extractedData, setExtractedData] = useState(null);
  const [isScanning, setIsScanning] = useState(false);

  const takeOrPickPhoto = async () => {
    if (!shop) return;
    const options = { mediaTypes: ['images'], allowsEditing: true, quality: 0.8 };
    let result;

    if (Platform.OS === 'web') {
      // No camera in the web preview, so pick an image file instead.
      result = await ImagePicker.launchImageLibraryAsync(options);
    } else {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission needed', 'Allow camera access to scan receipts.');
        return;
      }
      result = await ImagePicker.launchCameraAsync(options);
    }

    if (!result.canceled) {
      const uri = result.assets[0].uri;
      setImage(uri);
      processReceiptOCR(uri, shop);
    }
  };

  const processReceiptOCR = async (imageUri, shopName) => {
    setIsScanning(true);

    // Simulated OCR for now: returns sample items after 2 seconds.
    // A real text-recognition service can replace this later.
    setTimeout(() => {
      const mockResult = {
        storeName: shopName,
        date: new Date().toISOString().split('T')[0],
        total: 12.50,
        items: [
          { name: 'Organic Milk', price: 3.49, category: 'Dairy' },
          { name: 'Whole Wheat Bread', price: 2.89, category: 'Bakery' },
          { name: 'Greek Yogurt', price: 6.12, category: 'Dairy' },
        ],
      };

      setExtractedData(mockResult);
      setIsScanning(false);
      if (onReceiptScanned) {
        onReceiptScanned(mockResult);
      }
    }, 2000);
  };

  return (
    <View style={scanStyles.container}>
      {!image ? (
        <TouchableOpacity
          style={[scanStyles.scanButton, !shop && scanStyles.scanOff]}
          onPress={takeOrPickPhoto}
          disabled={!shop}
        >
          <Text style={scanStyles.buttonText}>📷 {shop ? `Scan bill from ${shop}` : 'Type the shop name first'}</Text>
        </TouchableOpacity>
      ) : (
        <View style={scanStyles.resultContainer}>
          <Image source={{ uri: image }} style={scanStyles.preview} />
          {isScanning ? (
            <Text style={scanStyles.statusText}>Reading items...</Text>
          ) : extractedData ? (
            <View style={scanStyles.dataBox}>
              <Text style={scanStyles.storeName}>{extractedData.storeName}</Text>
              {extractedData.items.map((item, index) => (
                <Text key={index}>
                  • {item.name}: ${item.price.toFixed(2)}
                </Text>
              ))}
            </View>
          ) : null}

          <TouchableOpacity
            style={scanStyles.resetButton}
            onPress={() => {
              setImage(null);
              setExtractedData(null);
            }}
          >
            <Text style={scanStyles.resetText}>Scan another bill</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
};

const scanStyles = StyleSheet.create({
  container: {},
  resultContainer: { width: '100%' },
  scanButton: {
    backgroundColor: '#4a6382',
    padding: 16,
    borderRadius: 10,
    alignItems: 'center',
  },
  scanOff: { backgroundColor: '#a7b2c0' },
  buttonText: { color: '#fff', fontSize: 15, fontWeight: 'bold' },
  preview: { width: '100%', height: 180, borderRadius: 8, marginBottom: 12 },
  statusText: { fontSize: 15, color: '#64748b', textAlign: 'center' },
  dataBox: { backgroundColor: '#f8fafc', padding: 14, borderRadius: 8 },
  storeName: { fontSize: 17, fontWeight: 'bold', color: '#0f172a', marginBottom: 6 },
  resetButton: { marginTop: 12, alignItems: 'center' },
  resetText: { color: '#4a6382', fontSize: 14, fontWeight: 'bold' },
});

// ===== TOOLS =====
// Export the task list, the shopping list or the saved prices, as text or CSV.
// The result appears on screen so it can be selected and copied.
const csvCell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;

const ToolsModule = ({ tasks = [], items = [], catalog = [] }) => {
  const [report, setReport] = useState('');
  const [reportTitle, setReportTitle] = useState('');

  const sortedTasks = [...tasks].sort((a, b) =>
    (a.date || '').localeCompare(b.date || '') || (a.hour * 60 + (a.minute || 0)) - (b.hour * 60 + (b.minute || 0)));
  const priced = [...catalog].filter(c => c.shop).sort((a, b) => a.shop.localeCompare(b.shop) || a.name.localeCompare(b.name));

  const exports = {
    tasks: {
      title: 'Tasks',
      text: () => sortedTasks.map(t =>
        `${t.completed ? '☑' : '☐'} ${t.date ? fullDate(t.date) : ''} ${fmtTime(t.hour, t.minute || 0)}  ${t.starred ? '★ ' : ''}${t.text}`).join('\n'),
      csv: () => ['date,time,task,done,important', ...sortedTasks.map(t =>
        [t.date, fmtTime(t.hour, t.minute || 0), t.text, t.completed ? 'yes' : 'no', t.starred ? 'yes' : 'no'].map(csvCell).join(','))].join('\n'),
    },
    shopping: {
      title: 'Shopping list',
      text: () => items.map(i => `${i.bought ? '☑' : '☐'} ${i.name}${i.shop ? ` (${i.shop})` : ''}${money(i.price) ? `  ${money(i.price)}` : ''}`).join('\n'),
      csv: () => ['item,shop,price,bought', ...items.map(i =>
        [i.name, i.shop, i.price ? i.price.toFixed(2) : '', i.bought ? 'yes' : 'no'].map(csvCell).join(','))].join('\n'),
    },
    prices: {
      title: 'Saved prices',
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
    setReportTitle(`${e.title} · ${format === 'csv' ? 'CSV / Excel' : 'Text'}`);
    setReport(out || '(nothing to export yet)');
  };

  return (
    <ScrollView contentContainerStyle={toolStyles.container}>
      {Object.keys(exports).map(key => (
        <View key={key} style={toolStyles.block}>
          <Text style={toolStyles.heading}>Export {exports[key].title.toLowerCase()}</Text>
          <View style={toolStyles.buttonRow}>
            <TouchableOpacity style={[toolStyles.btn, { backgroundColor: '#4a6382' }]} onPress={() => run(key, 'text')}>
              <Text style={toolStyles.btnText}>As Text</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[toolStyles.btn, { backgroundColor: '#2a9d8f' }]} onPress={() => run(key, 'csv')}>
              <Text style={toolStyles.btnText}>As CSV / Excel</Text>
            </TouchableOpacity>
          </View>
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

// Pull a time like "9:00 AM", "2 pm" or "14:30" off the front of a task.
// Returns null when no time is written, so the chosen time is used instead.
const parseTime = (text) => {
  const match = text.match(/^\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b/i);
  if (!match || (!match[2] && !match[3])) return null; // a bare number isn't a time
  let hour = parseInt(match[1], 10);
  const minute = match[2] ? parseInt(match[2], 10) : 0;
  const ampm = (match[3] || '').toLowerCase();
  if (ampm === 'pm' && hour < 12) hour += 12;
  if (ampm === 'am' && hour === 12) hour = 0;
  if (hour > 23 || minute > 59) return null;
  return { hour, minute };
};

// Round tick circle used for tasks and shopping items
const Check = ({ done, small }) => (
  <View style={[styles.check, small && styles.checkSmall, done && styles.checkOn]}>
    {done ? <Ionicons name="checkmark" size={small ? 13 : 16} color="#ffffff" /> : null}
  </View>
);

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
  const light = !!gradient;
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
          { backgroundColor: isToday ? '#f5b83d' : color, transform: [{ scale }] },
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
const HIGHLIGHTS = [null, '#ffd6a5', '#caffbf', '#9bf6ff', '#bdb2ff', '#ffc6ff', '#fdffb6', '#a0c4ff', '#ffadad'];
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
          onPress={() => onChange({ highlight: c })}
          style={[styles.swatch, { backgroundColor: c || '#ffffff' }, (value.highlight || null) === c && styles.swatchOn]}
        >
          {!c && <Text style={styles.noColor}>✕</Text>}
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

// The ⋯ menu: slides up from the bottom. Works for one row or many.
const RowMenu = ({ visible, title, value, isTask, count, onClose, onChange, onEdit, onDelete, onSelect }) => (
  <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
    <TouchableOpacity style={styles.sheetBackdrop} activeOpacity={1} onPress={onClose}>
      <TouchableOpacity activeOpacity={1} style={styles.sheet}>
        <View style={styles.sheetHandle} />
        <Text style={styles.sheetTitle} numberOfLines={1}>{count > 1 ? `${count} selected` : title}</Text>
        <View style={styles.sheetActions}>
          {isTask && (
            <TouchableOpacity style={styles.sheetAction} onPress={() => onChange({ starred: !value.starred })}>
              <Ionicons name={value.starred ? 'star' : 'star-outline'} size={22} color="#f59e0b" />
              <Text style={styles.sheetActionText}>{value.starred ? 'Unstar' : 'Important'}</Text>
            </TouchableOpacity>
          )}
          {isTask && count <= 1 && (
            <TouchableOpacity style={styles.sheetAction} onPress={onEdit}>
              <Ionicons name="create-outline" size={22} color="#4a6382" />
              <Text style={styles.sheetActionText}>Edit</Text>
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
        </View>
        <StylePanel value={value} onChange={onChange} />
        <TouchableOpacity style={styles.sheetDone} onPress={onClose}>
          <Text style={styles.activeText}>Done</Text>
        </TouchableOpacity>
      </TouchableOpacity>
    </TouchableOpacity>
  </Modal>
);

// Toolbar above a list: undo / redo, select, and (while selecting) move up / down
const ListToolbar = ({ canUndo, canRedo, onUndo, onRedo, selecting, count, onSelectToggle, onUp, onDown, onStyle }) => (
  <View style={styles.toolbar}>
    <TouchableOpacity style={[styles.toolBtn, !canUndo && styles.toolOff]} onPress={onUndo} disabled={!canUndo}>
      <Ionicons name="arrow-undo" size={18} color="#4a6382" />
    </TouchableOpacity>
    <TouchableOpacity style={[styles.toolBtn, !canRedo && styles.toolOff]} onPress={onRedo} disabled={!canRedo}>
      <Ionicons name="arrow-redo" size={18} color="#4a6382" />
    </TouchableOpacity>
    <View style={{ flex: 1 }} />
    {selecting && (
      <>
        <Text style={styles.selCount}>{count} selected</Text>
        <TouchableOpacity style={[styles.toolBtn, styles.moveBtn, !count && styles.toolOff]} onPress={onUp} disabled={!count}>
          <Ionicons name="arrow-up" size={18} color="#ffffff" />
        </TouchableOpacity>
        <TouchableOpacity style={[styles.toolBtn, styles.moveBtn, !count && styles.toolOff]} onPress={onDown} disabled={!count}>
          <Ionicons name="arrow-down" size={18} color="#ffffff" />
        </TouchableOpacity>
        <TouchableOpacity style={[styles.toolBtn, styles.styleBtn, !count && styles.toolOff]} onPress={onStyle} disabled={!count}>
          <Ionicons name="color-palette" size={18} color="#ffffff" />
        </TouchableOpacity>
      </>
    )}
    <TouchableOpacity style={[styles.selectBtn, selecting && styles.selectOn]} onPress={onSelectToggle}>
      <Ionicons name={selecting ? 'close' : 'checkbox-outline'} size={16} color={selecting ? '#ffffff' : '#4a6382'} />
      <Text style={[styles.selectText, selecting && { color: '#ffffff' }]}>{selecting ? 'Done' : 'Select'}</Text>
    </TouchableOpacity>
  </View>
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

// --- REMINDERS (phone notifications) ---
// Four ways to be reminded. On Android each one is its own notification
// "channel", which is what decides sound and vibration.
// If the phone itself is on vibrate or silent, it won't ring either way.
const REMINDER_MODES = [
  { key: 'off', label: 'Off', icon: 'notifications-off-outline' },
  { key: 'sound', label: 'Ring', icon: 'volume-high-outline' },
  { key: 'vibrate', label: 'Vibrate', icon: 'phone-portrait-outline' },
  { key: 'quiet', label: 'Silent', icon: 'notifications-outline' },
];
const REMINDER_LEADS = [
  { mins: 0, label: 'On time' },
  { mins: 10, label: '10 min before' },
  { mins: 30, label: '30 min before' },
];

// Reminders are in-app: when one is due, the app shows a pop-up alarm and
// vibrates (Ring / Vibrate). They work while the app is open.
// Note: real phone notifications (that ring when the app is closed) need the
// app installed on its own. Expo Go on Android doesn't allow them, and even
// loading that library there crashes the app, so it isn't used at all here.

// Returns { id, at, local } when set, or { error } explaining why not
const scheduleReminder = async ({ date, hour, minute, mode, lead }) => {
  if (mode === 'off') return {};
  const when = fromKey(date);
  when.setHours(hour, minute - (lead || 0), 0, 0);
  const at = when.getTime();
  if (at <= Date.now() + 5000) return { error: 'That time has already passed, so no reminder was set.' };
  return { id: `local-${Date.now()}`, at, local: true };
};

// In-app reminders simply stop when their task is ticked off or deleted
const cancelReminder = () => {};

// Pop-up shown by in-app reminders
const ReminderAlert = ({ task, onClose }) => (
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
        </View>
      ) : null}
    </View>
  </Modal>
);

// --- SCHEDULE POP-UP: calendar + time in one window ---
const WEEK_HEAD = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

// Used both for new tasks and for editing an existing one (`editing` = true)
const ScheduleModal = ({ visible, editing, initialText, initialDate, initialMins, initialReminder, initialLead, initialStyle, tasks, onCancel, onSave }) => {
  const [text, setText] = useState('');
  const [date, setDate] = useState(initialDate);
  const [hour12, setHour12] = useState(9);   // 1-12
  const [minute, setMinute] = useState(0);
  const [pm, setPm] = useState(false);
  const [month, setMonth] = useState(fromKey(initialDate));
  const [error, setError] = useState('');
  const [reminder, setReminder] = useState(initialReminder);
  const [lead, setLead] = useState(initialLead);
  const [saving, setSaving] = useState(false);
  const [look, setLook] = useState({});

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
    onSave({ text: text.trim(), date, mins: hour24 * 60 + minute, reminder, lead, look });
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
              <Ionicons name="chevron-back" size={20} color="#4a6382" />
            </TouchableOpacity>
            <Text style={styles.calMonth}>{MONTH_NAMES[month.getMonth()]} {month.getFullYear()}</Text>
            <TouchableOpacity style={styles.calArrow} onPress={() => moveMonth(1)}>
              <Ionicons name="chevron-forward" size={20} color="#4a6382" />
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
                    <Text style={[styles.calNum, picked && { color: '#1f2937', fontWeight: 'bold' }]}>{n}</Text>
                  </View>
                  <View style={[styles.calDot, hasTasks && { backgroundColor: k > today ? '#d62839' : '#4a6382' }]} />
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Time */}
          <View style={styles.timeBlock}>
            <TouchableOpacity style={styles.stepBtn} onPress={() => setHour12(h => (h === 1 ? 12 : h - 1))}>
              <Text style={styles.stepText}>−</Text>
            </TouchableOpacity>
            <Text style={styles.bigTime}>{hour12}:{pad(minute)}</Text>
            <TouchableOpacity style={styles.stepBtn} onPress={() => setHour12(h => (h === 12 ? 1 : h + 1))}>
              <Text style={styles.stepText}>+</Text>
            </TouchableOpacity>
            <View style={styles.ampm}>
              {['AM', 'PM'].map(p => {
                const on = (p === 'PM') === pm;
                return (
                  <TouchableOpacity key={p} style={[styles.ampmBtn, on && styles.ampmOn]} onPress={() => setPm(p === 'PM')}>
                    <Text style={[styles.ampmText, on && { color: '#ffffff' }]}>{p}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
          <View style={styles.minuteRow}>
            {[0, 15, 30, 45].map(m => (
              <TouchableOpacity key={m} style={[styles.minuteChip, minute === m && styles.minuteOn]} onPress={() => setMinute(m)}>
                <Text style={[styles.minuteText, minute === m && { color: '#ffffff' }]}>:{pad(m)}</Text>
              </TouchableOpacity>
            ))}
          </View>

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
            <View style={styles.remindRow}>
              {REMINDER_LEADS.map(l => (
                <TouchableOpacity key={l.mins} style={[styles.leadChip, lead === l.mins && styles.leadOn]} onPress={() => setLead(l.mins)}>
                  <Text style={[styles.remindText, lead === l.mins && { color: '#ffffff' }]}>{l.label}</Text>
                </TouchableOpacity>
              ))}
            </View>
          )}

          {/* Look of the task line */}
          <Text style={styles.remindTitle}>Look</Text>
          <View style={[styles.previewRow, look.highlight && { backgroundColor: look.highlight }]}>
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

// --- TODAY / TASK LIST SCREEN ---
// Sort key for a task: its manual position if moved, otherwise its time.
const taskKey = (t) => (typeof t.pos === 'number' ? t.pos : t.hour * 60 + (t.minute || 0));

const TaskScreen = ({ tasks, setTasks, history }) => {
  const now = new Date();
  const [viewMode, setViewMode] = useState('list'); // 'list' | 'timeline'
  const [inputText, setInputText] = useState('');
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
  useEffect(() => {
    // Keep the chosen day in view (each chip is 50px wide with its gap)
    const t = setTimeout(() => stripRef.current && stripRef.current.scrollTo({ x: (DAYS_BACK - 3) * 50, animated: false }), 0);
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
  const dayTasks = [...carried, ...ownTasks];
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
  const menuTask = menuFor && menuFor !== 'bulk' ? tasks.find(t => t.id === menuFor) : null;

  const toggleSelected = (id) => setSelectedIds(prev => {
    const next = new Set(prev);
    next.has(id) ? next.delete(id) : next.add(id);
    return next;
  });
  const stopSelecting = () => { setSelecting(false); setSelectedIds(new Set()); };

  const updateTasks = (ids, changes) =>
    setTasks(prev => prev.map(t => (ids.includes(t.id) ? { ...t, ...changes } : t)));

  // Saving from the schedule window: a new task, or changes to an existing one
  const saveScheduled = async ({ text, date, mins, reminder, lead, look }) => {
    const hour = Math.floor(mins / 60);
    const minute = mins % 60;
    const old = editingTask;
    if (old && old.reminderId) cancelReminder(old.reminderId);
    const r = await scheduleReminder({ text, date, hour, minute, mode: reminder, lead });
    setLastReminder(reminder);
    setLastLead(lead);
    const label = (REMINDER_MODES.find(m => m.key === reminder) || {}).label;
    setNotice(r.error || (r.id
      ? (r.local
        ? `Reminder set (${label.toLowerCase()}). It pops up while the app is open.`
        : `Reminder set (${label.toLowerCase()}) for ${fmtTime(hour, minute)}.`)
      : ''));
    const fields = {
      text, date, hour, minute, ...look,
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
        { id: Date.now().toString(), completed: false, type: 'task', pos: posFor(date, mins), ...fields },
      ]);
    }
    setTimeMins(mins);
    setSelectedDate(date);
    if (!old) setInputText('');
    setScheduleOpen(false);
    setEditingId(null);
    setNewLook({ highlight: randomColor() });
    setViewMode('list');
    Keyboard.dismiss();
  };

  // Quick add: typed text, on the chosen day, at the shown time
  const addTask = () => {
    if (!inputText.trim()) return;
    const typed = parseTime(inputText);
    const hour = typed ? typed.hour : Math.floor(timeMins / 60);
    const minute = typed ? typed.minute : timeMins % 60;
    const pos = posFor(selectedDate, hour * 60 + minute);
    setTasks(prev => [
      ...prev,
      {
        id: Date.now().toString(),
        text: inputText.trim(),
        completed: false,
        highlight: randomColor(),
        date: selectedDate,
        hour,
        minute,
        pos,
        type: 'task',
      },
    ]);
    setInputText('');
    Keyboard.dismiss();
    setViewMode('list');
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
  };

  // Master up / down arrows: move the selected rows of this day
  const moveTasks = (dir) => {
    const reordered = moveSelected(ownTasks, selectedIds, dir);
    // Re-use the day's existing sort keys in the new order, so nothing else shifts
    const keys = ownTasks.map(taskKey).sort((a, b) => a - b);
    const newPos = {};
    let prevKey = -Infinity;
    reordered.forEach((t, i) => {
      let k = keys[i];
      if (k <= prevKey) k = prevKey + 0.001;
      newPos[t.id] = k;
      prevKey = k;
    });
    setTasks(prev => prev.map(t => (t.id in newPos ? { ...t, pos: newPos[t.id] } : t)));
  };

  const openNew = () => { setEditingId(null); setScheduleOpen(true); };
  const openEdit = (id) => { setMenuFor(null); setEditingId(id); setScheduleOpen(true); };

  const menuIds = menuFor === 'bulk' ? [...selectedIds] : menuTask ? [menuTask.id] : [];
  const firstBulk = menuFor === 'bulk' ? tasks.find(t => selectedIds.has(t.id)) : null;
  const menuValue = menuTask || firstBulk || {};

  return (
    <View style={styles.screen}>
      {/* Header & Toggle */}
      <View style={styles.topBar}>
        <Text style={styles.title}>Daily Workspace</Text>
        <View style={styles.toggleRow}>
          <TouchableOpacity
            style={[styles.toggleBtn, viewMode === 'list' && styles.activeBtn]}
            onPress={() => setViewMode('list')}
          >
            <Text style={viewMode === 'list' ? styles.activeText : styles.btnText}>List</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.toggleBtn, viewMode === 'timeline' && styles.activeBtn]}
            onPress={() => setViewMode('timeline')}
          >
            <Text style={viewMode === 'timeline' ? styles.activeText : styles.btnText}>Timeline</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Day-by-day arrows, with a jump-to-today button */}
      <View style={styles.dateNav}>
        <TouchableOpacity style={styles.arrowBtn} onPress={() => moveDay(-1)}>
          <Text style={styles.arrowText}>‹</Text>
        </TouchableOpacity>
        <View style={{ alignItems: 'center', flex: 1 }}>
          <Text style={styles.dateNavText}>{fullDate(selectedDate)}</Text>
          {selectedDate !== today ? (
            <TouchableOpacity style={styles.todayJump} onPress={() => setSelectedDate(today)}>
              <Ionicons name="today" size={13} color="#1f2937" />
              <Text style={styles.todayJumpText}>Jump to today</Text>
            </TouchableOpacity>
          ) : (
            <Text style={styles.dateSub}>Today</Text>
          )}
        </View>
        <TouchableOpacity style={styles.arrowBtn} onPress={() => moveDay(1)}>
          <Text style={styles.arrowText}>›</Text>
        </TouchableOpacity>
      </View>

      {/* Date picker strip */}
      <View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          ref={stripRef}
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
      </View>

      {/* Input */}
      <View style={styles.inputRow}>
        <TextInput
          style={styles.input}
          placeholder="Add task..."
          value={inputText}
          onChangeText={setInputText}
          onSubmitEditing={addTask}
        />
        <TouchableOpacity style={styles.calBtn} onPress={openNew}>
          <Ionicons name="calendar-outline" size={22} color="#ffffff" />
        </TouchableOpacity>
        <TouchableOpacity style={styles.addBtn} onPress={addTask}>
          <Text style={styles.activeText}>Add</Text>
        </TouchableOpacity>
      </View>

      {/* Tap to open the calendar + time pop-up */}
      <TouchableOpacity style={styles.timePicker} onPress={openNew}>
        <Ionicons name="time-outline" size={16} color="#6d4fb0" />
        <Text style={styles.timeValue}>{fmtTime(Math.floor(timeMins / 60), timeMins % 60)}</Text>
        <Text style={styles.timeHint}>on {selectedDate === today ? 'today' : fullDate(selectedDate)} · tap to change</Text>
      </TouchableOpacity>
      {notice ? (
        <TouchableOpacity onPress={() => setNotice('')}>
          <Text style={styles.notice}>{notice}  ✕</Text>
        </TouchableOpacity>
      ) : null}

      <ScheduleModal
        visible={scheduleOpen}
        editing={!!editingTask}
        initialText={editingTask ? editingTask.text : inputText}
        initialDate={editingTask ? (editingTask.date || today) : selectedDate}
        initialMins={editingTask ? editingTask.hour * 60 + (editingTask.minute || 0) : timeMins}
        initialReminder={editingTask ? (editingTask.reminderId ? editingTask.reminderMode : 'off') : lastReminder}
        initialLead={editingTask ? (editingTask.reminderLead || 0) : lastLead}
        initialStyle={editingTask
          ? { highlight: editingTask.highlight || null, textColor: editingTask.textColor || editingTask.color, fontSize: editingTask.fontSize, isBold: editingTask.isBold }
          : newLook}
        tasks={tasks}
        onCancel={() => { setScheduleOpen(false); setEditingId(null); }}
        onSave={saveScheduled}
      />

      <RowMenu
        visible={!!menuFor && menuIds.length > 0}
        title={menuValue.text}
        value={menuValue}
        isTask
        count={menuIds.length}
        onClose={() => setMenuFor(null)}
        onChange={(c) => updateTasks(menuIds, c)}
        onEdit={() => openEdit(menuFor)}
        onSelect={() => { const id = menuFor; setMenuFor(null); setSelecting(true); setSelectedIds(new Set([id])); }}
        onDelete={() => { deleteTasks(menuIds); setMenuFor(null); stopSelecting(); }}
      />

      {/* Content */}
      {viewMode === 'list' ? (
        <View style={styles.paperSheet}>
          <ListToolbar
            canUndo={history.canUndo}
            canRedo={history.canRedo}
            onUndo={history.undo}
            onRedo={history.redo}
            selecting={selecting}
            count={selectedIds.size}
            onSelectToggle={() => (selecting ? stopSelecting() : setSelecting(true))}
            onUp={() => moveTasks(-1)}
            onDown={() => moveTasks(1)}
            onStyle={() => setMenuFor('bulk')}
          />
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
                <TouchableOpacity
                  style={[styles.row, item.highlight && { backgroundColor: item.highlight }, isSel && styles.rowSelected]}
                  onPress={() => (selecting ? toggleSelected(item.id) : toggleComplete(item.id))}
                  onLongPress={() => { setSelecting(true); toggleSelected(item.id); }}
                >
                  {selecting ? (
                    <Ionicons name={isSel ? 'checkbox' : 'square-outline'} size={20} color="#4a6382" style={{ marginRight: 10 }} />
                  ) : (
                    <Check done={item.completed} small />
                  )}
                  <Text style={[styles.rowTime, item.carriedFrom && styles.carriedTag]}>
                    {item.carriedFrom ? `from ${fullDate(item.carriedFrom).split(', ')[1]}` : fmtTime(item.hour, item.minute || 0)}
                  </Text>
                  {item.starred ? <Ionicons name="star" size={13} color="#f59e0b" style={{ marginRight: 4 }} /> : null}
                  <Text style={[styles.taskText, textLook(item), item.completed && styles.completed]} numberOfLines={2}>
                    {item.text}
                  </Text>
                  {item.reminderId ? (
                    <Ionicons
                      name={(REMINDER_MODES.find(m => m.key === item.reminderMode) || REMINDER_MODES[1]).icon}
                      size={14}
                      color="#b45309"
                      style={{ marginHorizontal: 2 }}
                    />
                  ) : null}
                  {!selecting && (
                    <TouchableOpacity style={styles.dotsBtn} hitSlop={10} onPress={() => setMenuFor(item.id)}>
                      <Ionicons name="ellipsis-vertical" size={16} color="#475569" />
                    </TouchableOpacity>
                  )}
                </TouchableOpacity>
              );
            }}
          />
          <Text style={styles.hint}>
            {selecting ? 'Tap rows to pick them · arrows move · palette styles' : 'Tap to tick off · ⋮ for star, edit, colours · hold to select'}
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

// Little tag shown next to a price: green "Lowest" or "+$0.55" in red
const PriceTag = ({ item }) => {
  if (item.isLowest) return <Text style={styles.lowestTag}>Lowest</Text>;
  if (item.extra > 0) return <Text style={styles.extraTag}>+${item.extra.toFixed(2)}</Text>;
  return null;
};

const money = (p) => (typeof p === 'number' && p > 0 ? `$${p.toFixed(2)}` : '');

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
const ShoppingScreen = ({ items, setItems, catalog, saveToCatalog, history }) => {
  const [name, setName] = useState('');
  const suggestions = findSuggestions(catalog, name);
  const [selecting, setSelecting] = useState(false);
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [menuFor, setMenuFor] = useState(null); // an item id, or 'bulk'

  const addItem = (picked) => {
    const entry = picked || { name: name.trim(), category: 'Other', price: 0, shop: '' };
    if (!entry.name) return;
    setItems(prev => [
      ...prev,
      {
        id: Date.now().toString(),
        name: entry.name,
        category: entry.category || 'Other',
        shop: entry.shop || '',
        price: entry.price || 0,
        bought: false,
        highlight: randomColor(),
      },
    ]);
    // A new name typed by hand is remembered, so it shows up next time.
    if (!picked) saveToCatalog([{ name: entry.name, shop: '', price: 0, category: 'Other' }]);
    setName('');
    Keyboard.dismiss();
  };

  const toggleBought = (id) => {
    setItems(prev => prev.map(i => (i.id === id ? { ...i, bought: !i.bought } : i)));
  };
  const toggleSelected = (id) => setSelectedIds(prev => {
    const next = new Set(prev);
    next.has(id) ? next.delete(id) : next.add(id);
    return next;
  });
  const stopSelecting = () => { setSelecting(false); setSelectedIds(new Set()); };
  const updateItems = (ids, changes) => setItems(prev => prev.map(i => (ids.includes(i.id) ? { ...i, ...changes } : i)));
  const deleteItems = (ids) => setItems(prev => prev.filter(i => !ids.includes(i.id)));
  const moveItems = (dir) => setItems(prev => moveSelected(prev, selectedIds, dir));

  const menuItem = menuFor && menuFor !== 'bulk' ? items.find(i => i.id === menuFor) : null;
  const menuIds = menuFor === 'bulk' ? [...selectedIds] : menuItem ? [menuItem.id] : [];
  const menuValue = menuItem || (menuFor === 'bulk' ? items.find(i => selectedIds.has(i.id)) : null) || {};

  const total = items.reduce((sum, i) => sum + (i.price || 0), 0);

  return (
    <View style={styles.screen}>
      <View style={styles.topBar}>
        <Text style={styles.title}>Daily Shopping List</Text>
        <Text style={styles.totalPill}>Total ${total.toFixed(2)}</Text>
      </View>
      <View style={styles.inputRow}>
        <TextInput
          style={styles.input}
          placeholder="Type an item, e.g. soap..."
          value={name}
          onChangeText={setName}
          onSubmitEditing={() => addItem()}
          autoCorrect={false}
        />
        <TouchableOpacity style={styles.addBtn} onPress={() => addItem()}>
          <Text style={styles.activeText}>Add</Text>
        </TouchableOpacity>
      </View>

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
        title={menuValue.name}
        value={menuValue}
        count={menuIds.length}
        onClose={() => setMenuFor(null)}
        onChange={(c) => updateItems(menuIds, c)}
        onSelect={() => { const id = menuFor; setMenuFor(null); setSelecting(true); setSelectedIds(new Set([id])); }}
        onDelete={() => { deleteItems(menuIds); setMenuFor(null); stopSelecting(); }}
      />

      <View style={{ flex: 1, paddingHorizontal: 12 }}>
        <ListToolbar
          canUndo={history.canUndo}
          canRedo={history.canRedo}
          onUndo={history.undo}
          onRedo={history.redo}
          selecting={selecting}
          count={selectedIds.size}
          onSelectToggle={() => (selecting ? stopSelecting() : setSelecting(true))}
          onUp={() => moveItems(-1)}
          onDown={() => moveItems(1)}
          onStyle={() => setMenuFor('bulk')}
        />
        <FlatList
          data={items}
          keyExtractor={item => item.id}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingBottom: 12 }}
          ListEmptyComponent={<Text style={styles.empty}>Your list is empty.</Text>}
          renderItem={({ item }) => {
            const isSel = selectedIds.has(item.id);
            return (
              <TouchableOpacity
                style={[styles.shopRow, item.highlight && { backgroundColor: item.highlight }, isSel && styles.rowSelected]}
                onPress={() => (selecting ? toggleSelected(item.id) : toggleBought(item.id))}
                onLongPress={() => { setSelecting(true); toggleSelected(item.id); }}
              >
                {/* ⋯ menu in front */}
                {!selecting && (
                  <TouchableOpacity style={styles.dotsFront} hitSlop={10} onPress={() => setMenuFor(item.id)}>
                    <Ionicons name="ellipsis-vertical" size={16} color="#475569" />
                  </TouchableOpacity>
                )}
                {selecting ? (
                  <Ionicons name={isSel ? 'checkbox' : 'square-outline'} size={20} color="#4a6382" style={{ marginRight: 10 }} />
                ) : (
                  <Check done={item.bought} small />
                )}
                <Text style={[styles.shopName, textLook(item), item.bought && styles.completed]} numberOfLines={1}>
                  {item.name}
                </Text>
                {item.shop ? <Text style={styles.shopMeta} numberOfLines={1}>{item.shop}</Text> : null}
                {money(item.price) ? <Text style={styles.shopPrice}>{money(item.price)}</Text> : null}
              </TouchableOpacity>
            );
          }}
        />
        <Text style={styles.hint}>
          {selecting ? 'Tap items to pick them · arrows move · palette styles' : 'Tap to tick · ⋮ for colours & delete · hold to select'}
        </Text>
      </View>
    </View>
  );
};

// --- RECEIPT SCANNER SCREEN ---
const ScannerScreen = ({ catalog, saveToCatalog, setCatalog }) => {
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
    setCatalog(prev => prev.filter((_, i) => i !== editing.i));
    setEditing(null);
  };

  return (
    <View style={styles.screen}>
      <View style={styles.topBar}>
        <Text style={styles.title}>Receipts</Text>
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
              <Ionicons name={shopOpen ? 'chevron-up' : 'chevron-down'} size={20} color="#4a6382" />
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
                    <Ionicons name="storefront-outline" size={16} color="#4a6382" style={{ marginRight: 8 }} />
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
          <Text style={[styles.cardTitle, { marginTop: 14 }]}>…or type an item from it</Text>
          <TextInput style={styles.formInput} placeholder="Item name" value={itemName} onChangeText={setItemName} />
          <TextInput
            style={styles.formInput}
            placeholder="Price"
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
                </TouchableOpacity>
              ))}
            </View>
          )}
          {shown.length === 0 ? (
            <Text style={styles.empty}>Scan a receipt or add a bill to start.</Text>
          ) : (
            shown.map((c, idx) => {
              const newItem = idx === 0 || norm(shown[idx - 1].name) !== norm(c.name);
              return (
                <TouchableOpacity
                  key={`${c.name}-${c.shop}-${c._i}`}
                  style={[styles.priceRow, newItem && idx > 0 && styles.priceRowGap, c.isLowest && styles.suggestionLowest]}
                  onPress={() => openEdit(c)}
                >
                  <Text style={[styles.savedName, !newItem && { color: '#94a3b8' }]} numberOfLines={1}>{c.name}</Text>
                  <Text style={styles.savedShop} numberOfLines={1}>{c.shop}</Text>
                  <Text style={styles.priceText}>{money(c.price)}</Text>
                  <View style={{ width: 60, alignItems: 'flex-end' }}><PriceTag item={c} /></View>
                  <Ionicons name="create-outline" size={14} color="#94a3b8" style={{ marginLeft: 4 }} />
                </TouchableOpacity>
              );
            })
          )}
          {shown.length > 0 ? <Text style={styles.hint}>Tap an item to fix its name, shop or price</Text> : null}
        </View>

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
                <Text style={styles.panelLabel}>Price</Text>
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
const ToolsScreen = ({ tasks, items, catalog, userEmail, onLogout }) => (
  <View style={styles.screen}>
    <View style={styles.topBar}>
      <Text style={styles.title}>Tools</Text>
      <TouchableOpacity onPress={onLogout}>
        <Text style={styles.logout}>Log out</Text>
      </TouchableOpacity>
    </View>
    <Text style={styles.signedIn}>Signed in as {userEmail}</Text>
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
      if (due.reminderMode === 'sound' || due.reminderMode === 'vibrate') Vibration.vibrate([0, 600, 300, 600, 300, 600]);
      setAlertTask(due);
    };
    check();
    const timer = setInterval(check, 5000);
    return () => clearInterval(timer);
  }, [hist.present.tasks]);

  // Add saved items. A shop name you've used before (any capitals) goes into
  // that same shop. The same item at the same shop is kept once, at its LOWEST price.
  // A name saved without a shop is only kept if that name isn't saved yet.
  const saveToCatalog = (newEntries) => {
    setCatalog(prev => mergeIntoCatalog(prev, newEntries));
  };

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
        {activeTab === 'today' && <TaskScreen tasks={tasks} setTasks={setTasks} history={history} />}
        {activeTab === 'shopping' && (
          <ShoppingScreen items={items} setItems={setItems} catalog={catalog} saveToCatalog={saveToCatalog} history={history} />
        )}
        {activeTab === 'scanner' && <ScannerScreen catalog={catalog} saveToCatalog={saveToCatalog} setCatalog={setCatalog} />}
        {activeTab === 'tools' && (
          <ToolsScreen tasks={tasks} items={items} catalog={catalog} userEmail={userEmail} onLogout={() => setUserEmail(null)} />
        )}
      </KeyboardAvoidingView>

      <ReminderAlert task={alertTask} onClose={() => { Vibration.cancel(); setAlertTask(null); }} />

      {/* Bottom Nav */}
      <View style={styles.navBar}>
        {TABS.map(tab => {
          const on = activeTab === tab.key;
          return (
            <TouchableOpacity key={tab.key} style={styles.navBtn} onPress={() => setActiveTab(tab.key)}>
              <View style={[styles.navPill, on && styles.navPillOn]}>
                <Ionicons name={on ? tab.icon : `${tab.icon}-outline`} size={22} color={on ? '#4a6382' : '#94a3b8'} />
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

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#eceef1' },
  screen: { flex: 1 },
  topBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 18, paddingTop: 14, paddingBottom: 8 },
  title: { fontSize: 22, fontWeight: '800', color: '#0f172a' },
  toggleRow: { flexDirection: 'row', gap: 6 },
  toggleBtn: { paddingVertical: 6, paddingHorizontal: 14, borderRadius: 8, backgroundColor: '#dde1e7' },
  activeBtn: { backgroundColor: '#4a6382' },
  btnText: { fontSize: 12, color: '#334155' },
  activeText: { fontSize: 12, color: '#ffffff', fontWeight: 'bold' },
  inputRow: { flexDirection: 'row', paddingHorizontal: 12, paddingVertical: 8, gap: 8 },
  input: { flex: 1, borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 10, paddingHorizontal: 14, paddingVertical: 10, backgroundColor: '#ffffff', fontSize: 15 },
  addBtn: { backgroundColor: '#2a9d8f', justifyContent: 'center', paddingHorizontal: 18, borderRadius: 10 },
  paperSheet: { flex: 1, paddingHorizontal: 12 },
  row: {
    flexDirection: 'row', alignItems: 'center', paddingVertical: 7, paddingHorizontal: 10,
    marginVertical: 4, borderRadius: 10, backgroundColor: '#ffffff',
    shadowColor: '#0f172a', shadowOpacity: 0.28, shadowRadius: 5, shadowOffset: { width: 0, height: 4 }, elevation: 6,
  },
  rowSelected: { borderWidth: 2, borderColor: '#4a6382' },
  check: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: '#b8c2cf', marginRight: 12, alignItems: 'center', justifyContent: 'center' },
  checkSmall: { width: 20, height: 20, borderRadius: 10, marginRight: 10 },
  shopRow: {
    flexDirection: 'row', alignItems: 'center', paddingVertical: 8, paddingHorizontal: 10,
    marginVertical: 4, borderRadius: 10, backgroundColor: '#ffffff',
    shadowColor: '#0f172a', shadowOpacity: 0.28, shadowRadius: 5, shadowOffset: { width: 0, height: 4 }, elevation: 6,
  },
  shopName: { flex: 1 },
  shopMeta: { fontSize: 12, color: '#334155', marginLeft: 8, maxWidth: 100 },
  shopPrice: { fontSize: 13, fontWeight: 'bold', color: '#1e293b', marginLeft: 8, minWidth: 48, textAlign: 'right' },
  checkOn: { backgroundColor: '#4a6382', borderColor: '#4a6382' },
  taskText: { fontSize: 15, flex: 1 },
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
  dateSub: { fontSize: 12, color: '#64748b', marginTop: 2 },
  dateNav: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingTop: 8 },
  arrowBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#fde2e4', alignItems: 'center', justifyContent: 'center' },
  arrowText: { fontSize: 26, lineHeight: 28, color: '#d62839', fontWeight: 'bold' },
  dateNavText: { fontSize: 17, fontWeight: 'bold', color: '#0f172a' },
  dayStrip: { paddingHorizontal: 10, paddingVertical: 10, gap: 6 },
  dayChip: { width: 44, borderRadius: 12, overflow: 'hidden' },
  dayGradient: { paddingVertical: 5, alignItems: 'center', borderRadius: 12 },
  dayChipActive: { borderWidth: 2, borderColor: '#1f2937', shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 6, shadowOffset: { width: 0, height: 3 }, elevation: 6 },
  dayTop: { fontSize: 10, color: '#475569' },
  dayNum: { fontSize: 15, fontWeight: 'bold', color: '#0f172a' },
  dayDot: { fontSize: 9, color: '#b45309', height: 11 },
  dayTextLight: { color: '#ffffff' },
  timePicker: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingBottom: 6, gap: 8 },
  stepBtn: { width: 30, height: 30, borderRadius: 15, backgroundColor: '#e8def8', alignItems: 'center', justifyContent: 'center' },
  stepText: { fontSize: 18, fontWeight: 'bold', color: '#6d4fb0' },
  timeValue: { fontSize: 15, fontWeight: 'bold', color: '#6d4fb0' },
  timeHint: { fontSize: 12, color: '#64748b' },
  rowTime: { width: 62, fontSize: 11, color: '#64748b' },
  carriedTag: { color: '#b45309', fontWeight: 'bold' },
  swatch: { width: 30, height: 30, borderRadius: 15, borderWidth: 1, borderColor: '#cbd5e1', alignItems: 'center', justifyContent: 'center' },
  swatchOn: { borderWidth: 3, borderColor: '#4a6382' },
  noColor: { fontSize: 14, color: '#94a3b8' },
  calBtn: { backgroundColor: '#8e7dbe', justifyContent: 'center', alignItems: 'center', width: 46, borderRadius: 10 },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.45)', justifyContent: 'center', padding: 16 },
  modalCard: { maxHeight: '92%', backgroundColor: '#ffffff', borderRadius: 18, padding: 16, shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 16, shadowOffset: { width: 0, height: 6 }, elevation: 12 },
  modalTitle: { fontSize: 18, fontWeight: '800', color: '#0f172a', marginBottom: 10 },
  calHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4, marginBottom: 4 },
  calArrow: { width: 34, height: 34, borderRadius: 17, backgroundColor: '#eef1f5', alignItems: 'center', justifyContent: 'center' },
  calMonth: { fontSize: 15, fontWeight: 'bold', color: '#0f172a' },
  calGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  calHead: { width: '14.28%', textAlign: 'center', fontSize: 11, color: '#94a3b8', paddingVertical: 4, fontWeight: '600' },
  calCell: { width: '14.28%', alignItems: 'center', paddingVertical: 2 },
  calDay: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  calToday: { borderWidth: 1.5, borderColor: '#4a6382' },
  calPicked: { backgroundColor: '#f5b83d', borderWidth: 0 },
  calNum: { fontSize: 14, color: '#1e293b' },
  calDot: { width: 5, height: 5, borderRadius: 3, marginTop: 1 },
  timeBlock: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, marginTop: 10 },
  bigTime: { fontSize: 28, fontWeight: '800', color: '#0f172a', minWidth: 84, textAlign: 'center' },
  ampm: { flexDirection: 'row', marginLeft: 6, borderRadius: 10, overflow: 'hidden', borderWidth: 1, borderColor: '#4a6382' },
  ampmBtn: { paddingHorizontal: 10, paddingVertical: 6 },
  ampmOn: { backgroundColor: '#4a6382' },
  ampmText: { fontSize: 13, fontWeight: 'bold', color: '#4a6382' },
  minuteRow: { flexDirection: 'row', justifyContent: 'center', gap: 8, marginTop: 10 },
  minuteChip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10, backgroundColor: '#eef1f5' },
  minuteOn: { backgroundColor: '#6d4fb0' },
  minuteText: { fontSize: 13, fontWeight: 'bold', color: '#334155' },
  remindTitle: { fontSize: 13, fontWeight: 'bold', color: '#334155', marginTop: 14, marginBottom: 6 },
  remindRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 6 },
  remindChip: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 7, borderRadius: 10, backgroundColor: '#eef1f5' },
  remindOn: { backgroundColor: '#4a6382' },
  remindText: { fontSize: 12, fontWeight: 'bold', color: '#334155' },
  leadChip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10, backgroundColor: '#fdf0d0' },
  leadOn: { backgroundColor: '#d99a1e' },
  notice: { marginHorizontal: 12, marginBottom: 4, paddingVertical: 6, paddingHorizontal: 10, borderRadius: 8, backgroundColor: '#fdf0d0', color: '#7c5a10', fontSize: 12, overflow: 'hidden' },
  alertCard: { alignItems: 'center', paddingVertical: 24 },
  alertTitle: { fontSize: 14, fontWeight: 'bold', color: '#d62839', marginTop: 6, textTransform: 'uppercase', letterSpacing: 1 },
  alertText: { fontSize: 20, fontWeight: '800', color: '#0f172a', textAlign: 'center', marginTop: 6 },
  alertWhen: { fontSize: 13, color: '#64748b', marginTop: 4 },
  modalSummary: { textAlign: 'center', marginTop: 12, color: '#475569', fontSize: 13 },
  modalError: { textAlign: 'center', marginTop: 6, color: '#dc2626', fontSize: 13 },
  modalButtons: { flexDirection: 'row', gap: 10, marginTop: 14 },
  modalBtn: { flex: 1, paddingVertical: 12, borderRadius: 10, alignItems: 'center' },
  modalCancel: { backgroundColor: '#eef1f5' },
  modalCancelText: { fontWeight: 'bold', color: '#475569' },
  modalSave: { backgroundColor: '#2a9d8f' },
  dropdown: { marginHorizontal: 12, marginTop: 0, marginBottom: 8, padding: 6, borderRadius: 16, backgroundColor: '#dde3ea', shadowColor: '#0f172a', shadowOpacity: 0.25, shadowRadius: 10, shadowOffset: { width: 0, height: 5 }, elevation: 10 },
  suggestion: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, paddingHorizontal: 12, marginVertical: 3, borderRadius: 12, backgroundColor: '#ffffff', shadowColor: '#0f172a', shadowOpacity: 0.15, shadowRadius: 4, shadowOffset: { width: 0, height: 2 }, elevation: 3 },
  suggestionLowest: { backgroundColor: '#d1fae5' },
  suggestionPrice: { fontSize: 13, fontWeight: 'bold', color: '#1e293b', marginLeft: 8, minWidth: 48, textAlign: 'right' },
  lowestTag: { marginLeft: 6, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, overflow: 'hidden', backgroundColor: '#16a34a', color: '#ffffff', fontSize: 10, fontWeight: 'bold', minWidth: 48, textAlign: 'center' },
  extraTag: { marginLeft: 6, fontSize: 11, color: '#dc2626', fontWeight: '600', minWidth: 48, textAlign: 'center' },
  suggestionName: { flex: 1, fontSize: 15, color: '#0f172a' },
  suggestionMeta: { fontSize: 12, color: '#64748b', marginLeft: 8 },
  card: { marginHorizontal: 16, marginTop: 16, padding: 16, borderRadius: 18, backgroundColor: '#ffffff', shadowColor: '#0f172a', shadowOpacity: 0.05, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 1 },
  cardTitle: { fontWeight: 'bold', fontSize: 15, marginBottom: 10, color: '#0f172a' },
  formInput: { borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, marginBottom: 8, backgroundColor: '#f8fafc' },
  saveBtn: { backgroundColor: '#e76f51', padding: 13, borderRadius: 10, alignItems: 'center' },
  priceRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#e2e8f0' },
  priceText: { width: 56, textAlign: 'right', fontWeight: 'bold', color: '#0f172a' },
  // Row tools: ⋯ menu, style panel, toolbar
  dotsBtn: { paddingHorizontal: 6, paddingVertical: 4, marginLeft: 2 },
  dotsFront: { paddingRight: 8, paddingVertical: 4 },
  panelLabel: { fontSize: 12, fontWeight: 'bold', color: '#475569', marginTop: 10, marginBottom: 6 },
  swatchRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  sizeBtn: { width: 40, height: 34, borderRadius: 8, backgroundColor: '#eef1f5', alignItems: 'center', justifyContent: 'center' },
  sizeOn: { backgroundColor: '#4a6382' },
  sheetBackdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.4)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: '#ffffff', borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 16, paddingBottom: 24 },
  sheetHandle: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: '#cbd5e1', marginBottom: 10 },
  sheetTitle: { fontSize: 16, fontWeight: '800', color: '#0f172a', marginBottom: 10 },
  sheetActions: { flexDirection: 'row', gap: 8, marginBottom: 4 },
  sheetAction: { flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: 12, backgroundColor: '#f1f5f9', gap: 4 },
  sheetActionText: { fontSize: 11, fontWeight: 'bold', color: '#334155' },
  sheetDone: { marginTop: 16, backgroundColor: '#4a6382', paddingVertical: 12, borderRadius: 10, alignItems: 'center' },
  toolbar: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 4 },
  toolBtn: { width: 34, height: 30, borderRadius: 8, backgroundColor: '#ffffff', alignItems: 'center', justifyContent: 'center', shadowColor: '#0f172a', shadowOpacity: 0.12, shadowRadius: 3, shadowOffset: { width: 0, height: 2 }, elevation: 2 },
  toolOff: { opacity: 0.35 },
  moveBtn: { backgroundColor: '#2a9d8f' },
  styleBtn: { backgroundColor: '#8e7dbe' },
  selCount: { fontSize: 12, fontWeight: 'bold', color: '#334155', marginRight: 2 },
  selectBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, height: 30, borderRadius: 8, backgroundColor: '#ffffff', shadowColor: '#0f172a', shadowOpacity: 0.12, shadowRadius: 3, shadowOffset: { width: 0, height: 2 }, elevation: 2 },
  selectOn: { backgroundColor: '#4a6382' },
  selectText: { fontSize: 12, fontWeight: 'bold', color: '#4a6382' },
  todayJump: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 3, paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999, backgroundColor: '#f5b83d' },
  todayJumpText: { fontSize: 12, fontWeight: 'bold', color: '#1f2937' },
  previewRow: { padding: 10, borderRadius: 10, backgroundColor: '#f8fafc', marginBottom: 2 },
  totalPill: { fontSize: 13, fontWeight: 'bold', color: '#ffffff', backgroundColor: '#4a6382', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, overflow: 'hidden' },
  // Receipts: shops
  savedHead: { flexDirection: 'row', alignItems: 'center', marginBottom: 8, gap: 8 },
  filterBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, backgroundColor: '#4a6382', maxWidth: 160 },
  filterText: { color: '#ffffff', fontSize: 12, fontWeight: 'bold' },
  savedName: { flex: 1, fontSize: 14, color: '#0f172a', fontWeight: '600' },
  savedShop: { fontSize: 12, color: '#475569', marginHorizontal: 6, maxWidth: 90 },
  priceRowGap: { marginTop: 6 },
  deleteBtn: { backgroundColor: '#dc2626' },
  shopInputWrap: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  shopToggle: { width: 42, height: 42, borderRadius: 10, backgroundColor: '#eef1f5', alignItems: 'center', justifyContent: 'center' },
  navBar: { flexDirection: 'row', backgroundColor: '#ffffff', borderTopLeftRadius: 22, borderTopRightRadius: 22, paddingTop: 6, paddingBottom: 4, shadowColor: '#0f172a', shadowOpacity: 0.08, shadowRadius: 12, shadowOffset: { width: 0, height: -2 }, elevation: 8 },
  navPill: { paddingHorizontal: 16, paddingVertical: 4, borderRadius: 999 },
  navPillOn: { backgroundColor: '#fdf0d0' },
  navLabel: { fontSize: 11, color: '#94a3b8', marginTop: 2, fontWeight: '600' },
  navLabelOn: { color: '#1f2937' },
  navBtn: { flex: 1, paddingVertical: 6, alignItems: 'center' },
});
