import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  Image,
  Button,
  Alert,
  Platform,
  KeyboardAvoidingView,
  ScrollView,
  Animated,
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
const ReceiptScanner = ({ onReceiptScanned, onComparePrices }) => {
  const [image, setImage] = useState(null);
  const [extractedData, setExtractedData] = useState(null);
  const [isScanning, setIsScanning] = useState(false);

  const takeOrPickPhoto = async () => {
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
      processReceiptOCR(uri);
    }
  };

  const processReceiptOCR = async (imageUri) => {
    setIsScanning(true);

    // Simulated OCR for now: returns sample items after 2 seconds.
    // A real text-recognition service can replace this later.
    setTimeout(() => {
      const mockResult = {
        storeName: 'QuickMart',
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
        <TouchableOpacity style={scanStyles.scanButton} onPress={takeOrPickPhoto}>
          <Text style={scanStyles.buttonText}>📷 Scan Receipt</Text>
        </TouchableOpacity>
      ) : (
        <View style={scanStyles.resultContainer}>
          <Image source={{ uri: image }} style={scanStyles.preview} />
          {isScanning ? (
            <Text style={scanStyles.statusText}>Extracting items...</Text>
          ) : extractedData ? (
            <View style={scanStyles.dataBox}>
              <Text style={scanStyles.storeName}>Store: {extractedData.storeName}</Text>
              <Text>Total: ${extractedData.total.toFixed(2)}</Text>
              <Text style={scanStyles.header}>Extracted Items:</Text>
              {extractedData.items.map((item, index) => (
                <Text key={index}>
                  • {item.name}: ${item.price.toFixed(2)}
                </Text>
              ))}
              <TouchableOpacity
                style={scanStyles.compareButton}
                onPress={() => onComparePrices && onComparePrices(extractedData.items[0].name)}
              >
                <Text style={scanStyles.compareText}>Compare Item Prices</Text>
              </TouchableOpacity>
            </View>
          ) : null}

          <TouchableOpacity
            style={scanStyles.resetButton}
            onPress={() => {
              setImage(null);
              setExtractedData(null);
            }}
          >
            <Text style={scanStyles.resetText}>Scan Another</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
};

const scanStyles = StyleSheet.create({
  container: { padding: 20 },
  resultContainer: { width: '100%' },
  scanButton: {
    backgroundColor: '#4a6382',
    padding: 16,
    borderRadius: 10,
    alignItems: 'center',
  },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: 'bold' },
  preview: { width: '100%', height: 200, borderRadius: 8, marginBottom: 16 },
  statusText: { fontSize: 16, color: '#64748b', textAlign: 'center' },
  dataBox: { backgroundColor: '#f8fafc', padding: 16, borderRadius: 8 },
  storeName: { fontSize: 18, fontWeight: 'bold', color: '#0f172a' },
  header: { fontWeight: '600', marginTop: 10, marginBottom: 4 },
  compareButton: {
    marginTop: 12,
    backgroundColor: '#0d9488',
    padding: 10,
    borderRadius: 6,
    alignItems: 'center',
  },
  compareText: { color: '#fff', fontWeight: '500' },
  resetButton: { marginTop: 16, alignItems: 'center' },
  resetText: { color: '#4a6382', fontSize: 14 },
});
// ===== TOOLS =====
// Text/CSV export of the task list.
// `items` is the app's task list (each task has `text` or `title`).
const ToolsModule = ({ items = [] }) => {
  const [report, setReport] = useState('');

  const exportList = (format) => {
    const list = items.length ? items : [{ id: '1', title: 'Sample Task', completed: false }];
    const titleOf = (i) => i.title || i.text || '';
    let output = '';
    if (format === 'text') {
      output = list.map((i) => `${i.completed ? '☑' : '☐'} ${titleOf(i)}`).join('\n');
    } else if (format === 'csv') {
      const rows = list.map((i) => `${i.id},"${titleOf(i).replace(/"/g, '""')}",${i.completed}`);
      output = ['id,task,completed', ...rows].join('\n');
    }
    // Shown on screen so it can be selected and copied.
    setReport(output);
  };

  return (
    <View style={toolStyles.container}>
      {/* Export Options */}
      <Text style={toolStyles.heading}>Export tasks</Text>
      <View style={toolStyles.buttonRow}>
        <View style={{ flex: 1 }}>
          <Button title="As Text" onPress={() => exportList('text')} />
        </View>
        <View style={{ flex: 1 }}>
          <Button title="As CSV/Excel" onPress={() => exportList('csv')} />
        </View>
      </View>
      {report ? <Text style={toolStyles.output} selectable>{report}</Text> : null}
    </View>
  );
};

const toolStyles = StyleSheet.create({
  container: { padding: 20 },
  heading: { fontWeight: 'bold', fontSize: 16, marginBottom: 8, color: '#0f172a' },
  buttonRow: { flexDirection: 'row', gap: 10 },
  output: { marginTop: 12, padding: 12, backgroundColor: '#f8fafc', borderRadius: 6, fontFamily: 'monospace' },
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

// Highlight colours for tasks (null = no highlight)
const HIGHLIGHTS = [null, '#fef08a', '#bbf7d0', '#bae6fd', '#fbcfe8', '#fed7aa', '#ddd6fe', '#fecaca'];

// --- TODAY / TASK LIST SCREEN ---
const TaskScreen = ({ tasks, setTasks }) => {
  const now = new Date();
  const [viewMode, setViewMode] = useState('list'); // 'list' | 'timeline'
  const [inputText, setInputText] = useState('');
  const [selectedDate, setSelectedDate] = useState(todayKey());
  // Time for the next task: starts at the next full hour, moves in 30-minute steps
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

  const byTime = (a, b) => (a.hour * 60 + (a.minute || 0)) - (b.hour * 60 + (b.minute || 0));
  // Unticked tasks from earlier days carry over onto today's page, at the top.
  // They stay on their own day's page too; ticking one ticks it everywhere.
  const carried = selectedDate === today
    ? tasks
        .filter(t => (t.date || today) < today && !t.completed)
        .sort((a, b) => (a.date || '').localeCompare(b.date || '') || byTime(a, b))
        .map(t => ({ ...t, carriedFrom: t.date }))
    : [];
  const dayTasks = [
    ...carried,
    ...tasks.filter(t => (t.date || today) === selectedDate).sort(byTime),
  ];
  const timedTasks = dayTasks.filter(t => !t.carriedFrom);

  const stepTime = (delta) => setTimeMins(m => (m + delta + 1440) % 1440);

  const addTask = () => {
    if (!inputText.trim()) return;
    const typed = parseTime(inputText);
    const hour = typed ? typed.hour : Math.floor(timeMins / 60);
    const minute = typed ? typed.minute : timeMins % 60;
    setTasks(prev => [
      ...prev,
      {
        id: Date.now().toString(),
        text: inputText.trim(),
        completed: false,
        color: '#1e293b',
        isBold: false,
        date: selectedDate,
        hour,
        minute,
        type: 'task',
      },
    ]);
    setInputText('');
    Keyboard.dismiss();
    setViewMode('list');
  };

  const toggleComplete = (id) => {
    setTasks(prev =>
      prev.map(t => (t.id === id ? { ...t, completed: !t.completed } : t))
    );
  };

  const deleteTask = (id) => {
    setTasks(prev => prev.filter(t => t.id !== id));
  };

  // Star = important. Highlight = background colour of the line.
  const [paletteFor, setPaletteFor] = useState(null);
  const updateTask = (id, changes) =>
    setTasks(prev => prev.map(t => (t.id === id ? { ...t, ...changes } : t)));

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

      {/* Day-by-day arrows */}
      <View style={styles.dateNav}>
        <TouchableOpacity style={styles.arrowBtn} onPress={() => moveDay(-1)}>
          <Text style={styles.arrowText}>‹</Text>
        </TouchableOpacity>
        <View style={{ alignItems: 'center', flex: 1 }}>
          <Text style={styles.dateNavText}>{fullDate(selectedDate)}</Text>
          {selectedDate !== today ? (
            <TouchableOpacity onPress={() => setSelectedDate(today)}>
              <Text style={styles.backToday}>Back to today</Text>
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
        <TouchableOpacity style={styles.addBtn} onPress={addTask}>
          <Text style={styles.activeText}>Add</Text>
        </TouchableOpacity>
      </View>

      {/* Time picker for the new task */}
      <View style={styles.timePicker}>
        <Text style={styles.timePickerLabel}>⏰ Time</Text>
        <TouchableOpacity style={styles.stepBtn} onPress={() => stepTime(-30)}>
          <Text style={styles.stepText}>−</Text>
        </TouchableOpacity>
        <Text style={styles.timeValue}>{fmtTime(Math.floor(timeMins / 60), timeMins % 60)}</Text>
        <TouchableOpacity style={styles.stepBtn} onPress={() => stepTime(30)}>
          <Text style={styles.stepText}>+</Text>
        </TouchableOpacity>
        <Text style={styles.timeHint}>on {selectedDate === today ? 'today' : fullDate(selectedDate)}</Text>
      </View>

      {/* Content */}
      {viewMode === 'list' ? (
        <View style={styles.paperSheet}>
          <FlatList
            ref={listRef}
            data={dayTasks}
            keyExtractor={item => item.id}
            keyboardShouldPersistTaps="handled"
            ListEmptyComponent={<Text style={styles.empty}>Nothing planned for this day.</Text>}
            renderItem={({ item }) => (
              <View>
                <TouchableOpacity
                  style={[styles.row, item.highlight && { backgroundColor: item.highlight }]}
                  onPress={() => toggleComplete(item.id)}
                  onLongPress={() => deleteTask(item.id)}
                >
                  <Check done={item.completed} small />
                  <Text style={[styles.rowTime, item.carriedFrom && styles.carriedTag]}>
                    {item.carriedFrom ? `from ${fullDate(item.carriedFrom).split(', ')[1]}` : fmtTime(item.hour, item.minute || 0)}
                  </Text>
                  <Text
                    style={[
                      styles.taskText,
                      { color: item.color, fontWeight: item.isBold || item.starred ? 'bold' : 'normal' },
                      item.completed && styles.completed,
                    ]}
                  >
                    {item.text}
                  </Text>
                  <TouchableOpacity
                    style={styles.iconBtn}
                    hitSlop={8}
                    onPress={() => setPaletteFor(paletteFor === item.id ? null : item.id)}
                  >
                    <View style={[styles.colorDot, { backgroundColor: item.highlight || '#ffffff' }]} />
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.iconBtn}
                    hitSlop={8}
                    onPress={() => updateTask(item.id, { starred: !item.starred })}
                  >
                    <Text style={[styles.star, item.starred && styles.starOn]}>{item.starred ? '★' : '☆'}</Text>
                  </TouchableOpacity>
                </TouchableOpacity>

                {/* Highlight colour picker for this task */}
                {paletteFor === item.id && (
                  <View style={styles.palette}>
                    {HIGHLIGHTS.map(c => (
                      <TouchableOpacity
                        key={c || 'none'}
                        onPress={() => { updateTask(item.id, { highlight: c }); setPaletteFor(null); }}
                        style={[
                          styles.swatch,
                          { backgroundColor: c || '#ffffff' },
                          (item.highlight || null) === c && styles.swatchOn,
                        ]}
                      >
                        {!c && <Text style={styles.noColor}>✕</Text>}
                      </TouchableOpacity>
                    ))}
                  </View>
                )}
              </View>
            )}
          />
          <Text style={styles.hint}>Tap to tick off · ● colour · ☆ important · Long-press to delete</Text>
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
                    <View
                      key={t.id}
                      style={[styles.chip, { backgroundColor: t.completed ? '#94a3b8' : (t.highlight || t.color) }]}
                    >
                      <Text style={[styles.chipText, t.highlight && !t.completed && { color: '#0f172a' }]}>
                        {t.starred ? '★ ' : ''}{(t.minute || 0) > 0 ? `:${pad(t.minute)} ` : ''}{t.text}
                      </Text>
                    </View>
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
  const byNameThenPrice = (a, b) =>
    a.name.localeCompare(b.name) || (a.price ?? Infinity) - (b.price ?? Infinity);
  return [...starts.sort(byNameThenPrice), ...contains.sort(byNameThenPrice)].slice(0, 8);
};

const money = (p) => (typeof p === 'number' && p > 0 ? `$${p.toFixed(2)}` : '');

// --- SHOPPING LIST SCREEN ---
const ShoppingScreen = ({ items, setItems, catalog, saveToCatalog }) => {
  const [name, setName] = useState('');
  const suggestions = findSuggestions(catalog, name);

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
      },
    ]);
    // A new name typed by hand is remembered, so it shows up next time.
    if (!picked) saveToCatalog([{ name: entry.name, shop: '', price: 0, category: 'Other' }]);
    setName('');
    Keyboard.dismiss();
  };

  const toggleBought = (id) => {
    setItems(prev =>
      prev.map(i => (i.id === id ? { ...i, bought: !i.bought } : i))
    );
  };

  const deleteItem = (id) => {
    setItems(prev => prev.filter(i => i.id !== id));
  };

  const total = items.reduce((sum, i) => sum + (i.price || 0), 0);

  return (
    <View style={styles.screen}>
      <View style={styles.topBar}>
        <Text style={styles.title}>Daily Shopping List</Text>
        <Text style={styles.btnText}>Total ${total.toFixed(2)}</Text>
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
              style={styles.suggestion}
              onPress={() => addItem(s)}
            >
              <Text style={styles.suggestionName}>{s.name}</Text>
              <Text style={styles.suggestionMeta}>
                {[s.shop, money(s.price)].filter(Boolean).join(' • ')}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      )}

      <FlatList
        data={items}
        keyExtractor={item => item.id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingHorizontal: 14 }}
        ListEmptyComponent={<Text style={styles.empty}>Your list is empty.</Text>}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={styles.shopRow}
            onPress={() => toggleBought(item.id)}
            onLongPress={() => deleteItem(item.id)}
          >
            <Check done={item.bought} small />
            {/* One slim line: name on the left, shop and price on the right */}
            <Text style={[styles.shopName, item.bought && styles.completed]} numberOfLines={1}>
              {item.name}
            </Text>
            {item.shop ? <Text style={styles.shopMeta} numberOfLines={1}>{item.shop}</Text> : null}
            {money(item.price) ? <Text style={styles.shopPrice}>{money(item.price)}</Text> : null}
          </TouchableOpacity>
        )}
      />
    </View>
  );
};

// --- RECEIPT SCANNER SCREEN ---
const ScannerScreen = ({ catalog, saveToCatalog }) => {
  const [compareNote, setCompareNote] = useState('');
  const [shop, setShop] = useState('');
  const [itemName, setItemName] = useState('');
  const [price, setPrice] = useState('');

  // Typing a bill in by hand: shop + item + price
  const addManual = () => {
    const p = parseFloat(price.replace(',', '.'));
    if (!itemName.trim() || !shop.trim() || isNaN(p)) {
      setCompareNote('Fill in the shop, the item and the price.');
      return;
    }
    saveToCatalog([{ name: itemName.trim(), shop: shop.trim(), price: p, category: 'Other' }]);
    setCompareNote(`Saved ${itemName.trim()} at ${shop.trim()} for $${p.toFixed(2)}.`);
    setItemName('');
    setPrice('');
    Keyboard.dismiss();
  };

  // Cheapest shop for each item, using the prices you have saved
  const compare = (receiptItems) => {
    const lines = receiptItems.map((it) => {
      const options = catalog.filter(c => norm(c.name) === norm(it.name) && c.price > 0);
      if (options.length < 2) return `${it.name}: only one shop saved so far`;
      const best = options.reduce((a, b) => (b.price < a.price ? b : a));
      return `${it.name}: cheapest at ${best.shop} (${money(best.price)})`;
    });
    setCompareNote(lines.join('\n'));
  };

  const sorted = [...catalog]
    .filter(c => c.shop)
    .sort((a, b) => a.name.localeCompare(b.name) || a.price - b.price);

  return (
    <View style={styles.screen}>
      <View style={styles.topBar}>
        <Text style={styles.title}>Receipts</Text>
      </View>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 30 }}>
        <ReceiptScanner
          onReceiptScanned={(receipt) =>
            saveToCatalog(receipt.items.map(it => ({ ...it, shop: receipt.storeName })))
          }
          onComparePrices={() => compare(catalog.filter(c => c.shop))}
        />

        {/* Add a bill by hand */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Add from a bill</Text>
          <TextInput style={styles.formInput} placeholder="Shop name" value={shop} onChangeText={setShop} />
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

        {compareNote ? (
          <View style={styles.note}>
            <Text style={{ fontWeight: 'bold' }}>{compareNote}</Text>
          </View>
        ) : null}

        {/* Everything saved from receipts */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Saved prices ({sorted.length})</Text>
          {sorted.length === 0 ? (
            <Text style={styles.empty}>Scan a receipt or add a bill to start.</Text>
          ) : (
            sorted.map((c, idx) => (
              <View key={`${c.name}-${c.shop}-${idx}`} style={styles.priceRow}>
                <Text style={{ flex: 1 }}>{c.name}</Text>
                <Text style={styles.suggestionMeta}>{c.shop}</Text>
                <Text style={styles.priceText}>{money(c.price)}</Text>
              </View>
            ))
          )}
        </View>
      </ScrollView>
    </View>
  );
};

// --- TOOLS SCREEN ---
const ToolsScreen = ({ tasks, userEmail, onLogout }) => (
  <View style={styles.screen}>
    <View style={styles.topBar}>
      <Text style={styles.title}>Tools</Text>
      <TouchableOpacity onPress={onLogout}>
        <Text style={styles.logout}>Log out</Text>
      </TouchableOpacity>
    </View>
    <Text style={styles.signedIn}>Signed in as {userEmail}</Text>
    <ToolsModule items={tasks} />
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
  const [tasks, setTasks] = useState([
    { id: '1', text: 'Team Sync', completed: false, color: '#4a6382', isBold: true, date: todayKey(), hour: 9, minute: 0, type: 'task' },
    { id: '2', text: 'Buy cosmetics & essentials', completed: false, color: '#0f766e', isBold: false, date: todayKey(), hour: 14, minute: 0, type: 'task' },
  ]);
  const [items, setItems] = useState([
    { id: '1', name: 'Organic Milk', category: 'Dairy', shop: 'QuickMart', bought: false, price: 3.49 },
    { id: '2', name: 'Whole Wheat Bread', category: 'Bakery', shop: 'QuickMart', bought: true, price: 2.89 },
  ]);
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

  // Add or update saved items. Same item at the same shop: the newest price wins.
  // A name saved without a shop is only kept if that name isn't saved yet.
  const saveToCatalog = (newEntries) => {
    setCatalog(prev => {
      const next = [...prev];
      newEntries.forEach(e => {
        if (!e.name) return;
        if (!e.shop) {
          if (!next.some(c => norm(c.name) === norm(e.name))) next.push(e);
          return;
        }
        const i = next.findIndex(c => norm(c.name) === norm(e.name) && norm(c.shop) === norm(e.shop));
        if (i >= 0) next[i] = { ...next[i], ...e };
        else {
          // Replace a no-shop placeholder for this name, if there is one
          const ph = next.findIndex(c => norm(c.name) === norm(e.name) && !c.shop);
          if (ph >= 0) next[ph] = e;
          else next.push(e);
        }
      });
      return next;
    });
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
        {activeTab === 'today' && <TaskScreen tasks={tasks} setTasks={setTasks} />}
        {activeTab === 'shopping' && (
          <ShoppingScreen items={items} setItems={setItems} catalog={catalog} saveToCatalog={saveToCatalog} />
        )}
        {activeTab === 'scanner' && <ScannerScreen catalog={catalog} saveToCatalog={saveToCatalog} />}
        {activeTab === 'tools' && (
          <ToolsScreen tasks={tasks} userEmail={userEmail} onLogout={() => setUserEmail(null)} />
        )}
      </KeyboardAvoidingView>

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
    flexDirection: 'row', alignItems: 'center', paddingVertical: 8, paddingHorizontal: 12,
    marginVertical: 3, borderRadius: 10, backgroundColor: '#ffffff',
    shadowColor: '#0f172a', shadowOpacity: 0.06, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 2,
  },
  check: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: '#b8c2cf', marginRight: 12, alignItems: 'center', justifyContent: 'center' },
  checkSmall: { width: 20, height: 20, borderRadius: 10, marginRight: 10 },
  shopRow: {
    flexDirection: 'row', alignItems: 'center', paddingVertical: 8, paddingHorizontal: 12,
    marginVertical: 3, borderRadius: 10, backgroundColor: '#ffffff',
    shadowColor: '#0f172a', shadowOpacity: 0.04, shadowRadius: 4, shadowOffset: { width: 0, height: 1 }, elevation: 1,
  },
  shopName: { flex: 1, fontSize: 15, color: '#1e293b' },
  shopMeta: { fontSize: 12, color: '#64748b', marginLeft: 8, maxWidth: 100 },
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
  backToday: { fontSize: 12, color: '#4a6382', fontWeight: 'bold', marginTop: 2 },
  dayStrip: { paddingHorizontal: 10, paddingVertical: 10, gap: 6 },
  dayChip: { width: 44, borderRadius: 12, overflow: 'hidden' },
  dayGradient: { paddingVertical: 5, alignItems: 'center', borderRadius: 12 },
  dayChipActive: { borderWidth: 2, borderColor: '#1f2937', shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 6, shadowOffset: { width: 0, height: 3 }, elevation: 6 },
  dayTop: { fontSize: 10, color: '#475569' },
  dayNum: { fontSize: 15, fontWeight: 'bold', color: '#0f172a' },
  dayDot: { fontSize: 9, color: '#b45309', height: 11 },
  dayTextLight: { color: '#ffffff' },
  timePicker: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingBottom: 6, gap: 8 },
  timePickerLabel: { fontSize: 13, color: '#334155' },
  stepBtn: { width: 30, height: 30, borderRadius: 15, backgroundColor: '#e8def8', alignItems: 'center', justifyContent: 'center' },
  stepText: { fontSize: 18, fontWeight: 'bold', color: '#6d4fb0' },
  timeValue: { fontSize: 15, fontWeight: 'bold', color: '#6d4fb0', minWidth: 76, textAlign: 'center' },
  timeHint: { fontSize: 12, color: '#64748b' },
  rowTime: { width: 62, fontSize: 11, color: '#64748b' },
  carriedTag: { color: '#b45309', fontWeight: 'bold' },
  iconBtn: { paddingHorizontal: 6, paddingVertical: 2 },
  colorDot: { width: 14, height: 14, borderRadius: 7, borderWidth: 1, borderColor: '#94a3b8' },
  star: { fontSize: 18, color: '#94a3b8' },
  starOn: { color: '#f59e0b' },
  palette: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, padding: 10, marginBottom: 4, borderRadius: 10, backgroundColor: '#ffffff' },
  swatch: { width: 30, height: 30, borderRadius: 15, borderWidth: 1, borderColor: '#cbd5e1', alignItems: 'center', justifyContent: 'center' },
  swatchOn: { borderWidth: 3, borderColor: '#4a6382' },
  noColor: { fontSize: 14, color: '#94a3b8' },
  dropdown: { marginHorizontal: 12, marginTop: -2, marginBottom: 6, borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 14, backgroundColor: '#ffffff', overflow: 'hidden' },
  suggestion: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 10, paddingHorizontal: 12, borderBottomWidth: 1, borderBottomColor: '#f1f5f9' },
  suggestionName: { fontSize: 15, color: '#0f172a' },
  suggestionMeta: { fontSize: 12, color: '#64748b', marginLeft: 8 },
  card: { marginHorizontal: 16, marginTop: 16, padding: 16, borderRadius: 18, backgroundColor: '#ffffff', shadowColor: '#0f172a', shadowOpacity: 0.05, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 1 },
  cardTitle: { fontWeight: 'bold', fontSize: 15, marginBottom: 10, color: '#0f172a' },
  formInput: { borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, marginBottom: 8, backgroundColor: '#f8fafc' },
  saveBtn: { backgroundColor: '#e76f51', padding: 13, borderRadius: 10, alignItems: 'center' },
  priceRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#e2e8f0' },
  priceText: { width: 64, textAlign: 'right', fontWeight: 'bold', color: '#0f172a' },
  navBar: { flexDirection: 'row', backgroundColor: '#ffffff', borderTopLeftRadius: 22, borderTopRightRadius: 22, paddingTop: 6, paddingBottom: 4, shadowColor: '#0f172a', shadowOpacity: 0.08, shadowRadius: 12, shadowOffset: { width: 0, height: -2 }, elevation: 8 },
  navPill: { paddingHorizontal: 16, paddingVertical: 4, borderRadius: 999 },
  navPillOn: { backgroundColor: '#fdf0d0' },
  navLabel: { fontSize: 11, color: '#94a3b8', marginTop: 2, fontWeight: '600' },
  navLabelOn: { color: '#1f2937' },
  navBtn: { flex: 1, paddingVertical: 6, alignItems: 'center' },
});
