import { StyleSheet, Text, View } from "react-native";

export function LoadingState({ label = "Loading" }: { label?: string }) {
  return (
    <View style={styles.center}>
      <Text style={styles.title}>{label}</Text>
    </View>
  );
}

export function EmptyState({ title, body }: { title: string; body?: string }) {
  return (
    <View style={styles.empty}>
      <Text style={styles.title}>{title}</Text>
      {body ? <Text style={styles.body}>{body}</Text> : null}
    </View>
  );
}

export function ErrorState({ message }: { message: string }) {
  return (
    <View style={styles.errorBox}>
      <Text style={styles.errorText}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  empty: {
    gap: 8,
    borderRadius: 8,
    borderColor: "#d9e1d9",
    borderWidth: 1,
    backgroundColor: "#ffffff",
    padding: 18,
  },
  title: {
    color: "#18221d",
    fontSize: 18,
    fontWeight: "800",
  },
  body: {
    color: "#58645d",
    fontSize: 15,
    lineHeight: 21,
  },
  errorBox: {
    borderRadius: 8,
    borderColor: "#fecaca",
    borderWidth: 1,
    backgroundColor: "#fef2f2",
    padding: 14,
  },
  errorText: {
    color: "#991b1b",
    fontSize: 14,
    fontWeight: "600",
  },
});
