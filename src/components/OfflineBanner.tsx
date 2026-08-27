import NetInfo from "@react-native-community/netinfo";
import { useEffect, useState } from "react";
import { StyleSheet, Text } from "react-native";

export function OfflineBanner() {
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    return NetInfo.addEventListener((state) => {
      setOffline(
        state.isConnected === false || state.isInternetReachable === false,
      );
    });
  }, []);

  if (!offline) {
    return null;
  }

  return (
    <Text style={styles.banner}>
      Offline. Recently loaded data is shown; writes need internet.
    </Text>
  );
}

const styles = StyleSheet.create({
  banner: {
    borderRadius: 8,
    backgroundColor: "#fff7ed",
    color: "#9a3412",
    fontSize: 13,
    fontWeight: "700",
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
});
