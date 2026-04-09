import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  FlatList,
  TextInput,
  Text,
  TouchableOpacity,
  StyleSheet,
  RefreshControl,
  ScrollView,
  Alert,
} from "react-native";
import { useRouter } from "expo-router";
import { supabase } from "../../lib/supabase";
import { getReels, type Reel } from "../../lib/api";
import ReelCard from "../../components/ReelCard";

export default function LibraryScreen() {
  const [reels, setReels] = useState<Reel[]>([]);
  const [query, setQuery] = useState("");
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const router = useRouter();

  async function fetchReels() {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    try {
      const data = await getReels(user.id);
      setReels(data);
    } catch (e: any) {
      Alert.alert("Error", e.message);
    }
  }

  useEffect(() => { fetchReels(); }, []);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchReels();
    setRefreshing(false);
  }, []);

  // Collect all unique tags
  const allTags = Array.from(new Set(reels.flatMap((r) => r.tags ?? [])));

  const filtered = reels.filter((r) => {
    const q = query.toLowerCase();
    const matchesQuery =
      !q ||
      r.title?.toLowerCase().includes(q) ||
      r.summary?.toLowerCase().includes(q) ||
      (r.tags ?? []).some((t) => t.toLowerCase().includes(q));
    const matchesTag = !selectedTag || (r.tags ?? []).includes(selectedTag);
    return matchesQuery && matchesTag;
  });

  async function handleLogout() {
    await supabase.auth.signOut();
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TextInput
          style={styles.search}
          placeholder="Search reels..."
          value={query}
          onChangeText={setQuery}
          clearButtonMode="while-editing"
        />
        <TouchableOpacity onPress={handleLogout}>
          <Text style={styles.logout}>Logout</Text>
        </TouchableOpacity>
      </View>

      {allTags.length > 0 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tagRow}
        >
          <TouchableOpacity
            style={[styles.tagChip, !selectedTag && styles.tagChipActive]}
            onPress={() => setSelectedTag(null)}
          >
            <Text style={[styles.tagChipText, !selectedTag && styles.tagChipTextActive]}>All</Text>
          </TouchableOpacity>
          {allTags.map((tag) => (
            <TouchableOpacity
              key={tag}
              style={[styles.tagChip, selectedTag === tag && styles.tagChipActive]}
              onPress={() => setSelectedTag(selectedTag === tag ? null : tag)}
            >
              <Text style={[styles.tagChipText, selectedTag === tag && styles.tagChipTextActive]}>
                #{tag}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      )}

      {filtered.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>No reels yet</Text>
          <Text style={styles.emptySubtitle}>Paste an Instagram link or upload a video to extract knowledge.</Text>
          <TouchableOpacity style={styles.ctaButton} onPress={() => router.push("/(app)/add")}>
            <Text style={styles.ctaButtonText}>+ Add your first reel</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id}
          numColumns={2}
          contentContainerStyle={styles.grid}
          renderItem={({ item }) => <ReelCard reel={item} />}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        />
      )}

      <TouchableOpacity style={styles.fab} onPress={() => router.push("/(app)/add")}>
        <Text style={styles.fabText}>+</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F9FAFB" },
  header: { flexDirection: "row", alignItems: "center", gap: 8, padding: 12, paddingTop: 56 },
  search: {
    flex: 1,
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#E5E7EB",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
  },
  logout: { color: "#6B7280", fontSize: 13 },
  tagRow: { paddingHorizontal: 12, paddingBottom: 8, gap: 6, flexDirection: "row" },
  tagChip: {
    borderRadius: 100,
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  tagChipActive: { backgroundColor: "#4F46E5", borderColor: "#4F46E5" },
  tagChipText: { fontSize: 12, color: "#374151" },
  tagChipTextActive: { color: "#fff", fontWeight: "600" },
  grid: { padding: 6 },
  empty: { flex: 1, justifyContent: "center", alignItems: "center", padding: 40, gap: 12 },
  emptyTitle: { fontSize: 20, fontWeight: "700", color: "#111827" },
  emptySubtitle: { fontSize: 14, color: "#6B7280", textAlign: "center" },
  ctaButton: {
    backgroundColor: "#4F46E5",
    paddingHorizontal: 24,
    paddingVertical: 14,
    borderRadius: 12,
    marginTop: 8,
  },
  ctaButtonText: { color: "#fff", fontWeight: "700", fontSize: 15 },
  fab: {
    position: "absolute",
    bottom: 30,
    right: 20,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: "#4F46E5",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#4F46E5",
    shadowOpacity: 0.4,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  fabText: { color: "#fff", fontSize: 28, lineHeight: 32 },
});
