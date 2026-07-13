import React, { useState, useEffect } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createStackNavigator }     from '@react-navigation/stack';
import { Ionicons }                 from '@expo/vector-icons';

import HomeScreen             from './screens/HomeScreen';
import FaultDetailScreen      from './screens/FaultDetailScreen';
import RankingsScreen         from './screens/RankingsScreen';
import AlertsScreen           from './screens/AlertsScreen';
import MapScreen              from './screens/MapScreen';
import ProScreen              from './screens/ProScreen';
import GlobalConditionsScreen from './screens/GlobalConditionsScreen';
import WatchlistScreen        from './screens/WatchlistScreen';
import TimeLapseScreen        from './screens/TimeLapseScreen';
import { registerForPushNotifications, startWatchlistPolling } from './utils/notifications';
import { initPurchases, checkProStatus } from './utils/purchases';

const Tab   = createBottomTabNavigator();
const Stack = createStackNavigator();

const NAV_THEME = {
  dark:   true,
  colors: {
    primary:      '#58a6ff',
    background:   '#07090f',
    card:         '#0d1117',
    text:         '#e2e8f0',
    border:       '#21262d',
    notification: '#ef4444',
  },
};

function HomeStack({ isPro }) {
  return (
    <Stack.Navigator screenOptions={{ headerStyle: { backgroundColor: '#0d1117' }, headerTintColor: '#e2e8f0', headerTitleStyle: { fontFamily: 'monospace', fontSize: 13, letterSpacing: 1 } }}>
      <Stack.Screen name="Home" options={{ title: 'FAULT TRACKER PRO' }}>
        {props => <HomeScreen {...props} isPro={isPro} />}
      </Stack.Screen>
      <Stack.Screen name="FaultDetail" options={{ title: 'FAULT ANALYSIS' }}>
        {props => <FaultDetailScreen {...props} isPro={isPro} />}
      </Stack.Screen>
      <Stack.Screen name="Rankings" options={{ title: 'ALL FAULTS' }}>
        {props => <RankingsScreen {...props} />}
      </Stack.Screen>
      <Stack.Screen name="GlobalConditions" options={{ title: 'GLOBAL CONDITIONS' }}>
        {props => <GlobalConditionsScreen {...props} />}
      </Stack.Screen>
      <Stack.Screen name="Watchlist" options={{ title: 'MY WATCHLIST' }}>
        {props => <WatchlistScreen {...props} isPro={isPro} />}
      </Stack.Screen>
      <Stack.Screen name="TimeLapse" options={{ title: 'TIME-LAPSE' }}>
        {props => <TimeLapseScreen {...props} />}
      </Stack.Screen>
    </Stack.Navigator>
  );
}

export default function App() {
  const [isPro, setIsPro] = useState(false);

  // Real RevenueCat entitlement check, not a mock toggle. initPurchases()
  // configures the SDK with the real API key (see utils/purchases.js);
  // checkProStatus() reads the actual "pro" entitlement for this device/
  // account, so isPro reflects a real purchase, not a UI-only flag.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        await initPurchases();
        const active = await checkProStatus();
        if (!cancelled) setIsPro(active);
      } catch (e) {
        console.log('RevenueCat init error (expected until real API keys are set):', e.message);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  // Foreground-only watchlist activity monitoring. True background
  // monitoring (checking with the app fully closed) would need a backend
  // server or unreliable OS background-fetch APIs — see notes in
  // utils/notifications.js. This checks every 5 minutes while the app is
  // open and notifies on a real transition into elevated/high activity.
  useEffect(() => {
    let cleanup;
    registerForPushNotifications().then(() => {
      cleanup = startWatchlistPolling();
    });
    return () => cleanup?.();
  }, []);

  return (
    <NavigationContainer theme={NAV_THEME}>
      <Tab.Navigator
        screenOptions={({ route }) => ({
          headerShown: false,
          tabBarStyle:      { backgroundColor: '#0d1117', borderTopColor: '#21262d', height: 60 },
          tabBarLabelStyle: { fontFamily: 'monospace', fontSize: 9, letterSpacing: 0.5 },
          tabBarActiveTintColor:   '#58a6ff',
          tabBarInactiveTintColor: '#6e7681',
          tabBarIcon: ({ focused, color, size }) => {
            const icons = {
              HomeTab:     focused ? 'home'              : 'home-outline',
              MapTab:      focused ? 'map'               : 'map-outline',
              AlertsTab:   focused ? 'notifications'    : 'notifications-outline',
              ProTab:      focused ? 'star'              : 'star-outline',
            };
            return <Ionicons name={icons[route.name]} size={size} color={color} />;
          },
        })}
      >
        <Tab.Screen name="HomeTab" options={{ title: 'HOME' }}>
          {props => <HomeStack {...props} isPro={isPro} />}
        </Tab.Screen>
        <Tab.Screen name="MapTab" options={{ title: 'MAP' }}>
          {props => <MapScreen {...props} />}
        </Tab.Screen>
        <Tab.Screen name="AlertsTab" options={{ title: 'ALERTS' }}>
          {props => <AlertsScreen {...props} isPro={isPro} onUpgrade={() => props.navigation.navigate('ProTab')} />}
        </Tab.Screen>
        <Tab.Screen name="ProTab" options={{ title: isPro ? 'PRO ✓' : 'UPGRADE' }}>
          {props => <ProScreen {...props} isPro={isPro} onProActivated={() => setIsPro(true)} />}
        </Tab.Screen>
      </Tab.Navigator>
    </NavigationContainer>
  );
}
