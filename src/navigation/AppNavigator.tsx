import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme';
import { KeylineIcon } from '../components/icons/KeylineIcon';
import { HomeStoreScreen } from '../screens/HomeStoreScreen';
import { ChatsListScreen } from '../screens/ChatsListScreen';
import { ChatScreen } from '../screens/ChatScreen';
import { ImageStudioScreen } from '../screens/ImageStudioScreen';
import { SettingsScreen } from '../screens/SettingsScreen';
import { VisionScreen } from '../screens/VisionScreen';
import { VoiceCallScreen } from '../screens/VoiceCallScreen';
import { DownloadsLibraryScreen } from '../screens/DownloadsLibraryScreen';
import { ProviderKeysScreen } from '../screens/ProviderKeysScreen';
import { LicencesScreen } from '../screens/LicencesScreen';

export type RootStackParamList = {
  Main: undefined;
  Chat: { modelId: string; sessionId?: string };
  Vision: undefined;
  VoiceCall: undefined;
  DownloadsLibrary: undefined;
  ProviderKeys: undefined;
  Licences: undefined;
};

export type MainTabParamList = {
  StoreTab: undefined;
  ChatsTab: undefined;
  ImageStudioTab: undefined;
  SettingsTab: undefined;
};

const Stack = createNativeStackNavigator<RootStackParamList>();
const Tab = createBottomTabNavigator<MainTabParamList>();

const MainTabs: React.FC = () => {
  const { colors, type } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarShowLabel: true,
        tabBarLabelStyle: {
          fontSize: 11,
          fontFamily: type.caption.fontFamily,
          fontWeight: '500',
          marginBottom: 2,
        },
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          borderTopWidth: 1,
          height: 58 + Math.max(insets.bottom, 8),
          paddingTop: 6,
          paddingBottom: Math.max(insets.bottom, 8),
        },
        tabBarIcon: ({ color }) => {
          const name =
            route.name === 'StoreTab'
              ? 'store'
              : route.name === 'ChatsTab'
              ? 'chat'
              : route.name === 'ImageStudioTab'
              ? 'image'
              : 'settings';
          return <KeylineIcon name={name} size={22} color={color} />;
        },
      })}
    >
      <Tab.Screen
        name="StoreTab"
        component={HomeStoreScreen}
        options={{ title: 'Store' }}
      />
      <Tab.Screen
        name="ChatsTab"
        component={ChatsListScreen}
        options={{ title: 'Chats' }}
      />
      <Tab.Screen
        name="ImageStudioTab"
        component={ImageStudioScreen}
        options={{ title: 'Image Studio' }}
      />
      <Tab.Screen
        name="SettingsTab"
        component={SettingsScreen}
        options={{ title: 'Settings' }}
      />
    </Tab.Navigator>
  );
};

export const AppNavigator: React.FC = () => {
  return (
    <NavigationContainer>
      <Stack.Navigator
        screenOptions={{
          headerShown: false,
          animation: 'fade_from_bottom',
        }}
      >
        <Stack.Screen name="Main" component={MainTabs} />
        <Stack.Screen name="Chat" component={ChatScreen} />
        <Stack.Screen name="Vision" component={VisionScreen} />
        <Stack.Screen name="VoiceCall" component={VoiceCallScreen} />
        <Stack.Screen name="DownloadsLibrary" component={DownloadsLibraryScreen} />
        <Stack.Screen name="ProviderKeys" component={ProviderKeysScreen} />
        <Stack.Screen name="Licences" component={LicencesScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
};
