import { NavigatorScreenParams } from '@react-navigation/native';

export type RootStackParamList = {
  Splash: undefined;
  Login: undefined;
  OTP: { mobile?: string };
  ForgotPassword: undefined;
  AppTabs: NavigatorScreenParams<AppTabParamList>;
};

export type AppTabParamList = {
  HomeTab: undefined | NavigatorScreenParams<HomeStackParamList>;
  UsageTab: undefined;
  RouterTab: undefined | NavigatorScreenParams<RouterStackParamList>;
  BillingTab: undefined;
  ProfileTab: undefined;
};

export type HomeStackParamList = {
  HomeScreen: undefined;
  Notifications: undefined;
  ReferFriend: undefined;
  SpeedTest: undefined;
  Support: undefined;
  Chat: undefined;
  TicketDetails: { ticketId: string };
};

export type RouterStackParamList = {
  RouterHome: undefined;
  WiFiSettings: undefined;
  ConnectedDevices: undefined;
  AboutRouter: undefined;
  DeviceFiltering: undefined;
};
