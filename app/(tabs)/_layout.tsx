import { Tabs, Redirect } from "expo-router";
import { useAuth } from "../../context/AuthContext";
import { FontAwesome5, MaterialIcons, Ionicons } from "@expo/vector-icons";
import { ActivityIndicator, View } from "react-native";

export default function TabLayout() {
  const { session, profile, isLoading } = useAuth();

  // If loading session, show loading
  if (isLoading) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
        <ActivityIndicator size="large" color="#ff80b7" />
      </View>
    );
  }

  // Not logged in -> go to login
  if (!session) {
    return <Redirect href="/login" />;
  }

  // Logged in but no family -> go to connect
  if (!profile?.family_id) {
    return <Redirect href="/connect" />;
  }

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: "#ff80b7",
        tabBarInactiveTintColor: "#B0B0B0",
        tabBarStyle: {
          borderTopLeftRadius: 20,
          borderTopRightRadius: 20,
          height: 60,
          paddingBottom: 5,
        },
        headerStyle: { backgroundColor: "#fff" },
        headerTitleStyle: {
          color: "#000",
          fontFamily: "Kanit_700Bold",
        },
        headerShadowVisible: false,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "รายการ",
          headerTitle: "รายการซื้อของ",
          tabBarIcon: ({ color, size }) => (
            <FontAwesome5 name="shopping-basket" size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="history"
        options={{
          title: "ประวัติ",
          headerTitle: "ประวัติ",
          tabBarIcon: ({ color, size }) => (
            <MaterialIcons name="history" size={size + 4} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="familysetting"
        options={{
          title: "ครอบครัว",
          headerTitle: "เมนูครอบครัว",
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="people" size={size} color={color} />
          ),
        }}
      />
    </Tabs>
  );
}
