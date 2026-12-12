import React, { useState, useRef } from 'react';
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
  Keyboard,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { StatusBar } from 'expo-status-bar';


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
  title: { fontSize: 24, fontWeight: 'bold', marginBottom: 20, textAlign: 'center', color: '#0f172a' },
  input: { borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 8, padding: 12, marginBottom: 12 },
  btn: { backgroundColor: '#0284c7', padding: 14, borderRadius: 8, alignItems: 'center' },
  btnText: { color: '#fff', fontWeight: 'bold', fontSize: 16 },
  toggleText: { marginTop: 16, textAlign: 'center', color: '#0284c7' },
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
    backgroundColor: '#0284c7',
    padding: 16,
    borderRadius: 8,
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
  resetText: { color: '#0284c7', fontSize: 14 },
});
// ===== TOOLS =====
// Birthday wish generator + text/CSV export of the task list.
// `items` is the app's task list (each task has `text` or `title`).
const ToolsModule = ({ items = [] }) => {
  const [recipient, setRecipient] = useState('');
  const [message, setMessage] = useState('');
  const [report, setReport] = useState('');

  const generateBirthdayWish = () => {
    const name = recipient.trim() || 'friend';
    const wishes = [
      `Happy Birthday, ${name}! Hope your day is filled with joy.`,
      `Wishing a fantastic Birthday to ${name}! Have a great year ahead.`,
    ];
    const pick = wishes[Math.floor(Math.random() * wishes.length)];
    setMessage(pick);
  };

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
      {/* Birthday Generator */}
      <Text style={toolStyles.heading}>Birthday wish</Text>
      <TextInput
        style={toolStyles.input}
        placeholder="Name"
        value={recipient}
        onChangeText={setRecipient}
      />
      <Button title="Generate Birthday Wish" onPress={generateBirthdayWish} />
      {message ? <Text style={toolStyles.output} selectable>{message}</Text> : null}

      {/* Export Options */}
      <Text style={[toolStyles.heading, { marginTop: 24 }]}>Export tasks</Text>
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
  input: { borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 6, padding: 10, marginBottom: 10 },
  buttonRow: { flexDirection: 'row', gap: 10 },
  output: { marginTop: 12, padding: 12, backgroundColor: '#f8fafc', borderRadius: 6, fontFamily: 'monospace' },
});

// Pull a time like "9:00 AM" or "2 pm" off the front of a task, so the
// timeline can place it. Falls back to 11 AM when no time is written.
const parseHour = (text) => {
  const match = text.match(/^\s*(\d{1,2})(?::\d{2})?\s*(am|pm)?/i);
  if (!match) return 11;
  let hour = parseInt(match[1], 10);
  const ampm = (match[2] || '').toLowerCase();
  if (ampm === 'pm' && hour < 12) hour += 12;
  if (ampm === 'am' && hour === 12) hour = 0;
  return hour >= 0 && hour <= 23 ? hour : 11;
};

// --- TODAY / TASK LIST SCREEN ---
const TaskScreen = ({ tasks, setTasks }) => {
  const [viewMode, setViewMode] = useState('list'); // 'list' | 'timeline'
  const [inputText, setInputText] = useState('');
  const listRef = useRef(null);

  const addTask = () => {
    if (!inputText.trim()) return;
    setTasks(prev => [
      ...prev,
      {
        id: Date.now().toString(),
        text: inputText.trim(),
        completed: false,
        color: '#1e293b',
        isBold: false,
        hour: parseHour(inputText),
        type: 'task',
      },
    ]);
    setInputText('');
    Keyboard.dismiss();
    // Show the new task: switch to the list and scroll to the bottom
    setViewMode('list');
    setTimeout(() => listRef.current && listRef.current.scrollToEnd({ animated: true }), 150);
  };

  const toggleComplete = (id) => {
    setTasks(prev =>
      prev.map(t => (t.id === id ? { ...t, completed: !t.completed } : t))
    );
  };

  const deleteTask = (id) => {
    setTasks(prev => prev.filter(t => t.id !== id));
  };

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

      {/* Input */}
      <View style={styles.inputRow}>
        <TextInput
          style={styles.input}
          placeholder="Add task... (e.g. 3 PM Call mum)"
          value={inputText}
          onChangeText={setInputText}
          onSubmitEditing={addTask}
        />
        <TouchableOpacity style={styles.addBtn} onPress={addTask}>
          <Text style={styles.activeText}>Add</Text>
        </TouchableOpacity>
      </View>

      {/* Content */}
      {viewMode === 'list' ? (
        <View style={styles.paperSheet}>
          <FlatList
            ref={listRef}
            data={tasks}
            keyExtractor={item => item.id}
            ListEmptyComponent={<Text style={styles.empty}>No tasks yet. Add one above.</Text>}
            renderItem={({ item }) => (
              <TouchableOpacity
                style={styles.row}
                onPress={() => toggleComplete(item.id)}
                onLongPress={() => deleteTask(item.id)}
              >
                <Text style={styles.checkbox}>{item.completed ? '☑' : '☐'}</Text>
                <Text
                  style={[
                    styles.taskText,
                    { color: item.color, fontWeight: item.isBold ? 'bold' : 'normal' },
                    item.completed && styles.completed,
                  ]}
                >
                  {item.text}
                </Text>
              </TouchableOpacity>
            )}
          />
          <Text style={styles.hint}>Tap to tick off · Long-press to delete</Text>
        </View>
      ) : (
        <FlatList
          data={[6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22]}
          keyExtractor={h => String(h)}
          renderItem={({ item: hour }) => {
            const shown = hour % 12 === 0 ? 12 : hour % 12;
            const label = `${shown}:00 ${hour >= 12 ? 'PM' : 'AM'}`;
            const scheduled = tasks.filter(t => t.hour === hour);
            return (
              <View style={styles.timeRow}>
                <Text style={styles.timeLabel}>{label}</Text>
                <View style={styles.slot}>
                  {scheduled.map(t => (
                    <View
                      key={t.id}
                      style={[styles.chip, { backgroundColor: t.completed ? '#94a3b8' : t.color }]}
                    >
                      <Text style={styles.chipText}>{t.text}</Text>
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

// --- SHOPPING LIST SCREEN ---
const ShoppingScreen = ({ items, setItems }) => {
  const [name, setName] = useState('');

  const addItem = () => {
    if (!name.trim()) return;
    setItems(prev => [
      ...prev,
      { id: Date.now().toString(), name: name.trim(), category: 'Other', bought: false, price: 0 },
    ]);
    setName('');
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
          placeholder="Add item..."
          value={name}
          onChangeText={setName}
          onSubmitEditing={addItem}
        />
        <TouchableOpacity style={styles.addBtn} onPress={addItem}>
          <Text style={styles.activeText}>Add</Text>
        </TouchableOpacity>
      </View>
      <FlatList
        data={items}
        keyExtractor={item => item.id}
        contentContainerStyle={{ paddingHorizontal: 14 }}
        ListEmptyComponent={<Text style={styles.empty}>Your list is empty.</Text>}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={styles.row}
            onPress={() => toggleBought(item.id)}
            onLongPress={() => deleteItem(item.id)}
          >
            <Text style={styles.checkbox}>{item.bought ? '☑' : '☐'}</Text>
            <View style={{ flex: 1 }}>
              <Text style={[styles.taskText, item.bought && styles.completed]}>{item.name}</Text>
              <Text style={{ fontSize: 12, color: '#64748b' }}>
                {item.category} • ${(item.price || 0).toFixed(2)}
              </Text>
            </View>
          </TouchableOpacity>
        )}
      />
    </View>
  );
};

// --- RECEIPT SCANNER SCREEN ---
const ScannerScreen = ({ onReceiptScanned }) => {
  const [compareNote, setCompareNote] = useState('');

  return (
    <View style={styles.screen}>
      <View style={styles.topBar}>
        <Text style={styles.title}>Receipt Scanner</Text>
      </View>
      <ReceiptScanner
        onReceiptScanned={onReceiptScanned}
        onComparePrices={(itemName) =>
          // Price comparison is still a simulation (no real store data yet)
          setCompareNote(`QuickMart is currently $0.40 cheaper for ${itemName}.`)
        }
      />
      {compareNote ? (
        <View style={styles.note}>
          <Text style={{ fontWeight: 'bold' }}>{compareNote}</Text>
        </View>
      ) : null}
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
  { key: 'today', label: 'Today' },
  { key: 'shopping', label: 'Shopping' },
  { key: 'scanner', label: 'Receipts' },
  { key: 'tools', label: 'Tools' },
];

function MainApp() {
  const [userEmail, setUserEmail] = useState(null);
  const [activeTab, setActiveTab] = useState('today');
  const [tasks, setTasks] = useState([
    { id: '1', text: '9:00 AM Team Sync', completed: false, color: '#0284c7', isBold: true, hour: 9, type: 'task' },
    { id: '2', text: 'Buy cosmetics & essentials', completed: false, color: '#0f766e', isBold: false, hour: 14, type: 'task' },
  ]);
  const [items, setItems] = useState([
    { id: '1', name: 'Organic Milk', category: 'Dairy', bought: false, price: 3.49 },
    { id: '2', name: 'Whole Wheat Bread', category: 'Bakery', bought: true, price: 2.89 },
  ]);

  // Sign-in is local only for now: any email + password gets you in.
  // A real account system (e.g. Firebase) can plug in here later.
  const handleLogin = (email) => setUserEmail(email);

  // Items read off a receipt are added to the shopping list as bought.
  const handleReceiptScanned = (receipt) => {
    const stamp = Date.now();
    setItems(prev => [
      ...prev,
      ...receipt.items.map((it, idx) => ({
        id: `${stamp}-${idx}`,
        name: it.name,
        category: it.category,
        price: it.price,
        bought: true,
      })),
    ]);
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
        {activeTab === 'shopping' && <ShoppingScreen items={items} setItems={setItems} />}
        {activeTab === 'scanner' && <ScannerScreen onReceiptScanned={handleReceiptScanned} />}
        {activeTab === 'tools' && (
          <ToolsScreen tasks={tasks} userEmail={userEmail} onLogout={() => setUserEmail(null)} />
        )}
      </KeyboardAvoidingView>

      {/* Bottom Nav */}
      <View style={styles.navBar}>
        {TABS.map(tab => (
          <TouchableOpacity key={tab.key} style={styles.navBtn} onPress={() => setActiveTab(tab.key)}>
            <Text style={{ color: activeTab === tab.key ? '#0284c7' : '#64748b', fontWeight: 'bold' }}>
              {tab.label}
            </Text>
          </TouchableOpacity>
        ))}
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
  container: { flex: 1, backgroundColor: '#ffffff' },
  screen: { flex: 1 },
  topBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 14, borderBottomWidth: 1, borderBottomColor: '#e2e8f0', backgroundColor: '#f8fafc' },
  title: { fontSize: 18, fontWeight: 'bold', color: '#0f172a' },
  toggleRow: { flexDirection: 'row', gap: 6 },
  toggleBtn: { paddingVertical: 4, paddingHorizontal: 10, borderRadius: 6, backgroundColor: '#e2e8f0' },
  activeBtn: { backgroundColor: '#0284c7' },
  btnText: { fontSize: 12, color: '#334155' },
  activeText: { fontSize: 12, color: '#ffffff', fontWeight: 'bold' },
  inputRow: { flexDirection: 'row', padding: 10, gap: 8, backgroundColor: '#ffffff' },
  input: { flex: 1, borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 6, paddingHorizontal: 10, paddingVertical: 6 },
  addBtn: { backgroundColor: '#0284c7', justifyContent: 'center', paddingHorizontal: 16, borderRadius: 6 },
  paperSheet: { flex: 1, margin: 10, backgroundColor: '#F7F4EB', borderLeftWidth: 3, borderLeftColor: '#E6C5A8', paddingHorizontal: 10 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#E5D6C5' },
  checkbox: { fontSize: 18, marginRight: 10 },
  taskText: { fontSize: 16, flex: 1 },
  completed: { textDecorationLine: 'line-through', color: '#94a3b8' },
  empty: { textAlign: 'center', color: '#94a3b8', marginTop: 24 },
  hint: { textAlign: 'center', color: '#a8a29e', fontSize: 11, paddingVertical: 8 },
  timeRow: { flexDirection: 'row', minHeight: 50, alignItems: 'center', paddingHorizontal: 15 },
  timeLabel: { width: 70, fontSize: 12, color: '#64748b' },
  slot: { flex: 1, minHeight: 50, borderBottomWidth: 1, borderBottomColor: '#e2e8f0', justifyContent: 'center', paddingVertical: 4, gap: 4 },
  chip: { paddingVertical: 4, paddingHorizontal: 8, borderRadius: 6, alignSelf: 'flex-start' },
  chipText: { color: '#fff', fontSize: 12, fontWeight: 'bold' },
  note: { marginHorizontal: 20, padding: 15, backgroundColor: '#f0fdf4', borderRadius: 6 },
  signedIn: { paddingHorizontal: 20, paddingTop: 14, color: '#64748b', fontSize: 12 },
  logout: { color: '#dc2626', fontWeight: 'bold', fontSize: 13 },
  navBar: { flexDirection: 'row', borderTopWidth: 1, borderTopColor: '#e2e8f0', backgroundColor: '#ffffff' },
  navBtn: { flex: 1, paddingVertical: 14, alignItems: 'center' },
});
