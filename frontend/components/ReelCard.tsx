import React from "react";
import { View, Text, Image, TouchableOpacity, StyleSheet } from "react-native";
import { useRouter } from "expo-router";
import type { Reel } from "../lib/api";
import TagPill from "./TagPill";

interface ReelCardProps {
  reel: Reel;
}

export default function ReelCard({ reel }: ReelCardProps) {
  const router = useRouter();

  return (
    <TouchableOpacity
      style={styles.card}
      onPress={() => router.push(`/reel/${reel.id}`)}
      activeOpacity={0.85}
    >
      {reel.thumbnail_url ? (
        <Image source={{ uri: reel.thumbnail_url }} style={styles.thumbnail} />
      ) : (
        <View style={[styles.thumbnail, styles.placeholder]} />
      )}
      <View style={styles.body}>
        <Text style={styles.title} numberOfLines={2}>{reel.title}</Text>
        <Text style={styles.summary} numberOfLines={2}>{reel.summary}</Text>
        <View style={styles.tags}>
          {(reel.tags ?? []).slice(0, 3).map((tag) => (
            <TagPill key={tag} tag={tag} />
          ))}
        </View>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    backgroundColor: "#fff",
    borderRadius: 14,
    overflow: "hidden",
    margin: 6,
    shadowColor: "#000",
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  thumbnail: {
    width: "100%",
    aspectRatio: 9 / 16,
    backgroundColor: "#E5E7EB",
  },
  placeholder: {
    backgroundColor: "#D1D5DB",
  },
  body: { padding: 10 },
  title: { fontSize: 13, fontWeight: "700", color: "#111827", marginBottom: 4 },
  summary: { fontSize: 12, color: "#6B7280", marginBottom: 8 },
  tags: { flexDirection: "row", flexWrap: "wrap" },
});
