import React from "react";
import { TouchableOpacity, Text, StyleSheet } from "react-native";

interface TagPillProps {
  tag: string;
  onRemove?: () => void;
}

export default function TagPill({ tag, onRemove }: TagPillProps) {
  return (
    <TouchableOpacity
      style={styles.pill}
      onPress={onRemove}
      disabled={!onRemove}
      activeOpacity={onRemove ? 0.7 : 1}
    >
      <Text style={styles.text}>#{tag}{onRemove ? "  ×" : ""}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  pill: {
    backgroundColor: "#EEF2FF",
    borderRadius: 100,
    paddingHorizontal: 12,
    paddingVertical: 5,
    marginRight: 6,
    marginBottom: 6,
  },
  text: {
    color: "#4F46E5",
    fontSize: 12,
    fontWeight: "600",
  },
});
