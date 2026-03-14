import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  Dimensions,
  StatusBar,
  Platform,
  Share,
  Linking,
} from 'react-native';
import Constants from 'expo-constants';
import { initializeAds, showInterstitial } from './utils/AdHelper';
import BannerAdComponent from './components/BannerAdComponent';

import HomeScreen from './screens/HomeScreen';
import GermanyCalculator from './screens/GermanyCalculator';
import IndiaCalculator from './screens/IndiaCalculator';
import USCalculator from './screens/USCalculator';
import FranceCalculator from './screens/FranceCalculator';
import CanadaCalculator from './screens/CanadaCalculator';
import AustraliaCalculator from './screens/AustraliaCalculator';
import NewZealandCalculator from './screens/NewZealandCalculator';
import UKCalculator from './screens/UKCalculator';
import DubaiCalculator from './screens/DubaiCalculator';
import PakistanCalculator from './screens/PakistanCalculator';

const { width } = Dimensions.get('window');
const DRAWER_WIDTH = width * 0.75;
const STATUSBAR_HEIGHT = Constants.statusBarHeight || 0;
const PLAY_STORE_URL = 'https://play.google.com/store/apps/details?id=com.ozon.taxcalculator.worldwide';

const SCREENS = {
  Home: { component: HomeScreen, title: '🌍 Global Tax App' },
  Germany: { component: GermanyCalculator, title: '🇩🇪 Germany Tax' },
  India: { component: IndiaCalculator, title: '🇮🇳 India Tax' },
  US: { component: USCalculator, title: '🇺🇸 US Tax' },
  France: { component: FranceCalculator, title: '🇫🇷 France Tax' },
  Canada: { component: CanadaCalculator, title: '🇨🇦 Canada Tax' },
  Australia: { component: AustraliaCalculator, title: '🇦🇺 Australia Tax' },
  NewZealand: { component: NewZealandCalculator, title: '🇳🇿 New Zealand Tax' },
  UK: { component: UKCalculator, title: '🇬🇧 UK Tax' },
  Dubai: { component: DubaiCalculator, title: '🇦🇪 UAE / Dubai' },
  Pakistan: { component: PakistanCalculator, title: '🇵🇰 Pakistan Tax' },
};

export default function App() {
  const [currentScreen, setCurrentScreen] = useState('Home');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const drawerAnim = useRef(new Animated.Value(-DRAWER_WIDTH)).current;
  const overlayAnim = useRef(new Animated.Value(0)).current;
  const calculateCountRef = useRef(0);

  // Initialize ads on mount
  useEffect(() => {
    initializeAds();
  }, []);

  // Called by calculator screens on every "Calculate" press
  const onCalculate = () => {
    calculateCountRef.current += 1;
    if (calculateCountRef.current % 3 === 0) {
      showInterstitial();
    }
  };

  const handleShare = async () => {
    try {
      await Share.share({
        message: '🌍 Check out TAX Calculator Worldwide — calculate income taxes for 10+ countries!\n\n' + PLAY_STORE_URL,
      });
    } catch (e) {
      // User cancelled
    }
  };

  const handleRate = () => {
    Linking.openURL(PLAY_STORE_URL);
  };

  const openDrawer = () => {
    setDrawerOpen(true);
    Animated.parallel([
      Animated.timing(drawerAnim, {
        toValue: 0,
        duration: 250,
        useNativeDriver: true,
      }),
      Animated.timing(overlayAnim, {
        toValue: 0.5,
        duration: 250,
        useNativeDriver: true,
      }),
    ]).start();
  };

  const closeDrawer = () => {
    Animated.parallel([
      Animated.timing(drawerAnim, {
        toValue: -DRAWER_WIDTH,
        duration: 200,
        useNativeDriver: true,
      }),
      Animated.timing(overlayAnim, {
        toValue: 0,
        duration: 200,
        useNativeDriver: true,
      }),
    ]).start(() => setDrawerOpen(false));
  };

  const navigate = (screenName) => {
    setCurrentScreen(screenName);
    closeDrawer();
  };

  const CurrentComponent = SCREENS[currentScreen].component;
  const currentTitle = SCREENS[currentScreen].title;

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#1E1E2C" />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={openDrawer} style={styles.menuBtn}>
          <Text style={styles.menuIcon}>☰</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle} numberOfLines={1}>{currentTitle}</Text>
        <View style={styles.headerRight}>
          <TouchableOpacity onPress={handleShare} style={styles.headerBtn}>
            <Text style={styles.headerBtnIcon}>📤</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={handleRate} style={styles.headerBtn}>
            <Text style={styles.headerBtnIcon}>⭐</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Main Content */}
      <View style={styles.content}>
        <CurrentComponent navigation={{ navigate }} onCalculate={onCalculate} />
      </View>

      {/* Banner Ad — persistent at bottom of every screen */}
      <BannerAdComponent />

      {/* Overlay */}
      {drawerOpen && (
        <TouchableOpacity
          style={StyleSheet.absoluteFill}
          activeOpacity={1}
          onPress={closeDrawer}
        >
          <Animated.View
            style={[styles.overlay, { opacity: overlayAnim }]}
          />
        </TouchableOpacity>
      )}

      {/* Drawer */}
      <Animated.View
        style={[
          styles.drawer,
          { transform: [{ translateX: drawerAnim }] },
        ]}
      >
        <View style={styles.drawerHeader}>
          <Text style={styles.drawerTitle}>🌐 TAX Calculator</Text>
          <Text style={styles.drawerSubtitle}>Worldwide</Text>
        </View>
        <View style={styles.drawerDivider} />
        {Object.keys(SCREENS).map((key) => (
          <TouchableOpacity
            key={key}
            style={[
              styles.drawerItem,
              currentScreen === key && styles.drawerItemActive,
            ]}
            onPress={() => navigate(key)}
          >
            <Text
              style={[
                styles.drawerItemText,
                currentScreen === key && styles.drawerItemTextActive,
              ]}
            >
              {SCREENS[key].title}
            </Text>
          </TouchableOpacity>
        ))}
        <View style={styles.drawerDivider} />
        <TouchableOpacity style={styles.drawerItem} onPress={() => { handleShare(); closeDrawer(); }}>
          <Text style={styles.drawerItemText}>📤  Share App</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.drawerItem} onPress={() => { handleRate(); closeDrawer(); }}>
          <Text style={styles.drawerItemText}>⭐  Rate on Play Store</Text>
        </TouchableOpacity>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#1E1E2C',
    paddingTop: STATUSBAR_HEIGHT,
  },
  header: {
    height: 56,
    backgroundColor: '#1E1E2C',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#2A2A3C',
    elevation: 4,
  },
  menuBtn: {
    width: 44,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  menuIcon: {
    color: '#FFF',
    fontSize: 24,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerBtn: {
    width: 38,
    height: 38,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerBtnIcon: {
    fontSize: 18,
  },
  headerTitle: {
    color: '#FFF',
    fontSize: 18,
    fontWeight: 'bold',
    flex: 1,
    textAlign: 'center',
  },
  content: {
    flex: 1,
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#000',
  },
  drawer: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    width: DRAWER_WIDTH,
    backgroundColor: '#1E1E2C',
    paddingTop: STATUSBAR_HEIGHT + 20,
    elevation: 10,
    shadowColor: '#000',
    shadowOffset: { width: 2, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 10,
  },
  drawerHeader: {
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  drawerTitle: {
    color: '#00E676',
    fontSize: 22,
    fontWeight: 'bold',
  },
  drawerSubtitle: {
    color: '#A0A0B0',
    fontSize: 14,
    marginTop: 4,
  },
  drawerDivider: {
    height: 1,
    backgroundColor: '#3D3D52',
    marginBottom: 10,
  },
  drawerItem: {
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: 8,
    marginHorizontal: 10,
    marginBottom: 4,
  },
  drawerItemActive: {
    backgroundColor: '#2A2A3C',
  },
  drawerItemText: {
    color: '#A0A0B0',
    fontSize: 16,
  },
  drawerItemTextActive: {
    color: '#00E676',
    fontWeight: 'bold',
  },
});
