import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createStackNavigator } from '@react-navigation/stack';

import { NotebookTaskList, TimelineView } from './NotebookTaskList';
import { ShoppingList } from './ShoppingList';
import { ReceiptScanner } from './components/ReceiptScanner';

const Tab = createBottomTabNavigator();
const Stack = createStackNavigator();

function TodayStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="TodayMain" component={NotebookTaskList} />
      <Stack.Screen name="Timeline" component={TimelineView} />
    </Stack.Navigator>
  );
}

export default function AppNavigation() {
  return (
    <NavigationContainer>
      <Tab.Navigator
        screenOptions={{
          tabBarStyle: { backgroundColor: '#ffffff' },
          tabBarActiveTintColor: '#0284c7',
        }}
      >
        <Tab.Screen name="Today" component={TodayStack} />
        <Tab.Screen name="Shopping" component={ShoppingList} />
        <Tab.Screen name="Receipts" component={ReceiptScanner} />
      </Tab.Navigator>
    </NavigationContainer>
  );
}
