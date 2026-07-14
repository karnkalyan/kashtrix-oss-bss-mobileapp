import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, View, Text, TouchableOpacity, Platform } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import { createBottomTabNavigator, BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialIcons } from '@expo/vector-icons';

import { useAppTheme } from '../theme/ThemeProvider';
import { RootStackParamList, AppTabParamList, HomeStackParamList, RouterStackParamList } from './types';

// Screens
import { SplashScreen } from '../screens/SplashScreen';
import { LoginScreen } from '../screens/LoginScreen';
import { OTPScreen } from '../screens/OTPScreen';
import { ForgotPasswordScreen } from '../screens/ForgotPasswordScreen';
import { HomeScreen } from '../screens/HomeScreen';
import { UsageScreen } from '../screens/UsageScreen';
import { RouterScreen } from '../screens/RouterScreen';
import { BillingScreen } from '../screens/BillingScreen';
import { ProfileScreen } from '../screens/ProfileScreen';
import { NotificationsScreen } from '../screens/NotificationsScreen';
import { ReferFriendScreen } from '../screens/ReferFriendScreen';
import { ConnectedDevicesScreen } from '../screens/ConnectedDevicesScreen';
import { WiFiSettingsScreen } from '../screens/WiFiSettingsScreen';
import { SpeedTestScreen } from '../screens/SpeedTestScreen';
import { SupportScreen } from '../screens/SupportScreen';
import { TicketDetailsScreen } from '../screens/TicketDetailsScreen';
import { ChatScreen } from '../screens/ChatScreen';
import { AboutRouterScreen } from '../screens/AboutRouterScreen';
import { DeviceFilteringScreen } from '../screens/DeviceFilteringScreen';

const RootStack = createStackNavigator<RootStackParamList>();
const HomeStack = createStackNavigator<HomeStackParamList>();
const RouterStack = createStackNavigator<RouterStackParamList>();
const Tab = createBottomTabNavigator<AppTabParamList>();

const TAB_BAR_H_PADDING = 8;
const ACTIVE_SIZE = 64;

// Nested Home Stack Navigator
const HomeStackNavigator = () => {
  const theme = useAppTheme();
  return (
    <HomeStack.Navigator
      screenOptions={{
        headerShown: false,
        cardStyle: { backgroundColor: theme.colors.background },
      }}
    >
      <HomeStack.Screen name="HomeScreen" component={HomeScreen} />
      <HomeStack.Screen name="Notifications" component={NotificationsScreen} />
      <HomeStack.Screen name="ReferFriend" component={ReferFriendScreen} />
      <HomeStack.Screen name="SpeedTest" component={SpeedTestScreen} />
      <HomeStack.Screen name="Support" component={SupportScreen} />
      <HomeStack.Screen name="Chat" component={ChatScreen} />
      <HomeStack.Screen name="TicketDetails" component={TicketDetailsScreen} />
    </HomeStack.Navigator>
  );
};

const RouterStackNavigator = () => {
  const theme = useAppTheme();
  return (
    <RouterStack.Navigator
      screenOptions={{
        headerShown: false,
        cardStyle: { backgroundColor: theme.colors.background },
      }}
    >
      <RouterStack.Screen name="RouterHome" component={RouterScreen} />
      <RouterStack.Screen name="WiFiSettings" component={WiFiSettingsScreen} />
      <RouterStack.Screen name="ConnectedDevices" component={ConnectedDevicesScreen} />
      <RouterStack.Screen name="AboutRouter" component={AboutRouterScreen} />
      <RouterStack.Screen name="DeviceFiltering" component={DeviceFilteringScreen} />
    </RouterStack.Navigator>
  );
};

// Tab icon mapping
const TAB_ICONS: Record<string, keyof typeof MaterialIcons.glyphMap> = {
  HomeTab: 'home',
  UsageTab: 'bar-chart',
  RouterTab: 'router',
  BillingTab: 'payments',
  ProfileTab: 'person-outline',
};

const TabButton: React.FC<{
  isFocused: boolean;
  iconName: keyof typeof MaterialIcons.glyphMap;
  label: string;
  onPress: () => void;
  onLongPress: () => void;
  options: BottomTabBarProps['descriptors'][string]['options'];
  routeKey: string;
  styles: ReturnType<typeof getStyles>;
  theme: any;
}> = ({ isFocused, iconName, label, onPress, onLongPress, options, routeKey, styles, theme }) => {
  const focusAnim = useRef(new Animated.Value(isFocused ? 1 : 0)).current;

  useEffect(() => {
    Animated.spring(focusAnim, {
      toValue: isFocused ? 1 : 0,
      useNativeDriver: true,
      tension: 90,
      friction: 10,
    }).start();
  }, [focusAnim, isFocused]);

  const activeScale = focusAnim.interpolate({ inputRange: [0, 1], outputRange: [0.86, 1] });
  const inactiveScale = focusAnim.interpolate({ inputRange: [0, 1], outputRange: [1, 0.92] });
  const inactiveTranslateY = focusAnim.interpolate({ inputRange: [0, 1], outputRange: [0, 6] });

  return (
    <TouchableOpacity
      key={routeKey}
      accessibilityRole="button"
      accessibilityState={isFocused ? { selected: true } : {}}
      accessibilityLabel={options.tabBarAccessibilityLabel}
      testID={(options as any).tabBarButtonTestID || (options as any).tabBarTestID}
      onPress={onPress}
      onLongPress={onLongPress}
      style={styles.tabItem}
      activeOpacity={0.82}
    >
      {isFocused ? (
        <Animated.View style={[styles.activeTabContent, { transform: [{ translateY: -22 }, { scale: activeScale }] }]}>
          <MaterialIcons name={iconName} size={24} color={theme.colors.white} />
          <Text style={styles.activeTabText} numberOfLines={1} adjustsFontSizeToFit>
            {label}
          </Text>
        </Animated.View>
      ) : (
        <Animated.View
          style={[
            styles.inactiveTabContent,
            { transform: [{ translateY: inactiveTranslateY }, { scale: inactiveScale }] },
          ]}
        >
          <MaterialIcons name={iconName} size={28} color={theme.colors.navIcon} />
          <Text style={styles.inactiveTabText} numberOfLines={1} adjustsFontSizeToFit>
            {label}
          </Text>
        </Animated.View>
      )}
    </TouchableOpacity>
  );
};

// Custom Bottom Tab Bar
const CustomTabBar: React.FC<BottomTabBarProps> = ({ state, descriptors, navigation }) => {
  const theme = useAppTheme();
  const styles = getStyles(theme);

  return (
    <View style={styles.tabBarContainer}>
      <View style={styles.tabBarBackground}>
        <LinearGradient
          colors={
            theme.isDark
              ? ['rgba(26, 30, 34, 0.98)', 'rgba(20, 24, 25, 0.95)']
              : ['rgba(255, 255, 255, 0.98)', 'rgba(255, 255, 255, 0.95)']
          }
          style={styles.tabBarGradient}
        >
          {state.routes.map((route, index) => {
            const { options } = descriptors[route.key];
            const label =
              options.tabBarLabel !== undefined
                ? options.tabBarLabel
                : options.title !== undefined
                ? options.title
                : route.name;

            const isFocused = state.index === index;
            const iconName = TAB_ICONS[route.name] || 'circle';
            const labelStr = typeof label === 'string' ? label : route.name;

            const onPress = () => {
              const event = navigation.emit({
                type: 'tabPress',
                target: route.key,
                canPreventDefault: true,
              });

              if (!isFocused && !event.defaultPrevented) {
                navigation.navigate(route.name);
              }
            };

            const onLongPress = () => {
              navigation.emit({
                type: 'tabLongPress',
                target: route.key,
              });
            };

            return (
              <TabButton
                key={route.key}
                routeKey={route.key}
                isFocused={isFocused}
                iconName={iconName}
                label={labelStr}
                onPress={onPress}
                onLongPress={onLongPress}
                options={options}
                styles={styles}
                theme={theme}
              />
            );
          })}
        </LinearGradient>
      </View>
    </View>
  );
};

const AppTabs = () => {
  return (
    <Tab.Navigator
      tabBar={(props) => <CustomTabBar {...props} />}
      screenOptions={{
        headerShown: false,
      }}
    >
      <Tab.Screen
        name="HomeTab"
        component={HomeStackNavigator}
        options={{ tabBarLabel: 'HOME' }}
      />
      <Tab.Screen
        name="UsageTab"
        component={UsageScreen}
        options={{ tabBarLabel: 'USAGE' }}
      />
      <Tab.Screen
        name="RouterTab"
        component={RouterStackNavigator}
        options={{ tabBarLabel: 'ROUTER' }}
      />
      <Tab.Screen
        name="BillingTab"
        component={BillingScreen}
        options={{ tabBarLabel: 'BILLING' }}
      />
      <Tab.Screen
        name="ProfileTab"
        component={ProfileScreen}
        options={{ tabBarLabel: 'PROFILE' }}
      />
    </Tab.Navigator>
  );
};

export const AppNavigator = () => {
  const theme = useAppTheme();
  return (
    <NavigationContainer>
      <RootStack.Navigator
        initialRouteName="Splash"
        screenOptions={{
          headerShown: false,
          cardStyle: { backgroundColor: theme.colors.background },
        }}
      >
        <RootStack.Screen name="Splash" component={SplashScreen} />
        <RootStack.Screen name="Login" component={LoginScreen} />
        <RootStack.Screen name="OTP" component={OTPScreen} />
        <RootStack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
        <RootStack.Screen name="AppTabs" component={AppTabs} />
      </RootStack.Navigator>
    </NavigationContainer>
  );
};

const getStyles = (theme: any) => StyleSheet.create({
  tabBarContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'transparent',
    overflow: 'visible',
  },
  tabBarBackground: {
    marginHorizontal: 0,
    borderTopLeftRadius: 34,
    borderTopRightRadius: 34,
    overflow: 'visible',
    // Shadow
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: -6 },
    shadowOpacity: theme.isDark ? 0.24 : 0.1,
    shadowRadius: 24,
    elevation: 12,
  },
  tabBarGradient: {
    flexDirection: 'row',
    minHeight: Platform.OS === 'ios' ? 98 : 90,
    paddingBottom: Platform.OS === 'ios' ? 22 : 14,
    paddingTop: 12,
    justifyContent: 'space-around',
    alignItems: 'flex-end',
    paddingHorizontal: TAB_BAR_H_PADDING,
    borderTopLeftRadius: 34,
    borderTopRightRadius: 34,
    borderTopWidth: 1,
    borderTopColor: theme.isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(230, 232, 234, 0.9)',
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    height: 72,
    minWidth: 0,
    overflow: 'visible',
  },
  activeTabContent: {
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: theme.colors.primary,
    borderRadius: ACTIVE_SIZE / 2,
    zIndex: 10,
    width: ACTIVE_SIZE,
    height: ACTIVE_SIZE,
    shadowColor: theme.colors.primary,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: theme.isDark ? 0.28 : 0.24,
    shadowRadius: 18,
    elevation: 12,
  },
  activeTabText: {
    ...theme.typography.labelCaps,
    fontSize: 9,
    lineHeight: 12,
    color: theme.colors.white,
    marginTop: 1,
    fontWeight: '800',
    textAlign: 'center',
    width: ACTIVE_SIZE - 10,
    includeFontPadding: false,
  },
  inactiveTabContent: {
    justifyContent: 'center',
    alignItems: 'center',
    height: 54,
    width: '100%',
  },
  inactiveTabText: {
    ...theme.typography.labelCaps,
    fontSize: 10,
    lineHeight: 13,
    color: theme.colors.navIcon,
    marginTop: 8,
    fontWeight: '700',
    textAlign: 'center',
    includeFontPadding: false,
    width: '100%',
  },
});
