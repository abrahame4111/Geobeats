import React from "react";
import { StatusBar } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { NavigationContainer, DefaultTheme } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import LoginScreen from "./src/screens/LoginScreen";
import AuthSuccessScreen from "./src/screens/AuthSuccessScreen";
import MapScreen from "./src/screens/MapScreen";
import RadioScreen from "./src/screens/RadioScreen";
import CreateStationScreen from "./src/screens/CreateStationScreen";
import StudioScreen from "./src/screens/StudioScreen";
import StationScreen from "./src/screens/StationScreen";

const Stack = createNativeStackNavigator();

const theme = {
  ...DefaultTheme,
  dark: true,
  colors: { ...DefaultTheme.colors, background: "#05050A", card: "#05050A", primary: "#B026FF" },
};

// geobeats://auth-success?access_token=... is the Spotify login redirect (see LoginScreen).
const linking = {
  prefixes: ["geobeats://"],
  config: {
    screens: {
      Login: "",
      AuthSuccess: "auth-success",
      Map: "map",
    },
  },
};

export default function App() {
  return (
    <SafeAreaProvider>
      <StatusBar barStyle="light-content" backgroundColor="#05050A" />
      <NavigationContainer theme={theme} linking={linking}>
        <Stack.Navigator
          initialRouteName="Login"
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: "#05050A" },
            animation: "fade",
          }}
        >
          <Stack.Screen name="Login" component={LoginScreen} />
          <Stack.Screen name="AuthSuccess" component={AuthSuccessScreen} />
          <Stack.Screen name="Map" component={MapScreen} />
          <Stack.Screen name="Radio" component={RadioScreen} options={{ animation: "slide_from_right" }} />
          <Stack.Screen name="CreateStation" component={CreateStationScreen} options={{ animation: "slide_from_bottom" }} />
          <Stack.Screen name="Studio" component={StudioScreen} options={{ animation: "slide_from_right" }} />
          <Stack.Screen name="Station" component={StationScreen} options={{ animation: "slide_from_right" }} />
        </Stack.Navigator>
      </NavigationContainer>
    </SafeAreaProvider>
  );
}
