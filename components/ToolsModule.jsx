import React, { useState } from 'react';
import { View, Text, TextInput, Button, StyleSheet } from 'react-native';

// Birthday wish generator + text/CSV export of the task list.
// `items` is the app's task list (each task has `text` or `title`).
export const ToolsModule = ({ items = [] }) => {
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
    <View style={styles.container}>
      {/* Birthday Generator */}
      <Text style={styles.heading}>Birthday wish</Text>
      <TextInput
        style={styles.input}
        placeholder="Name"
        value={recipient}
        onChangeText={setRecipient}
      />
      <Button title="Generate Birthday Wish" onPress={generateBirthdayWish} />
      {message ? <Text style={styles.output} selectable>{message}</Text> : null}

      {/* Export Options */}
      <Text style={[styles.heading, { marginTop: 24 }]}>Export tasks</Text>
      <View style={styles.buttonRow}>
        <View style={{ flex: 1 }}>
          <Button title="As Text" onPress={() => exportList('text')} />
        </View>
        <View style={{ flex: 1 }}>
          <Button title="As CSV/Excel" onPress={() => exportList('csv')} />
        </View>
      </View>
      {report ? <Text style={styles.output} selectable>{report}</Text> : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { padding: 20 },
  heading: { fontWeight: 'bold', fontSize: 16, marginBottom: 8, color: '#0f172a' },
  input: { borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 6, padding: 10, marginBottom: 10 },
  buttonRow: { flexDirection: 'row', gap: 10 },
  output: { marginTop: 12, padding: 12, backgroundColor: '#f8fafc', borderRadius: 6, fontFamily: 'monospace' },
});
