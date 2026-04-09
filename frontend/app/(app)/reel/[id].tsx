import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  Image,
  ScrollView,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  Linking,
  ActivityIndicator,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { getReels, updateReel, deleteReel, type Reel } from "../../../lib/api";
import { supabase } from "../../../lib/supabase";
import TagPill from "../../../components/TagPill";

export default function ReelDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [reel, setReel] = useState<Reel | null>(null);
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState("");
  const [newTag, setNewTag] = useState("");
  const [transcriptExpanded, setTranscriptExpanded] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    loadReel();
  }, [id]);

  async function loadReel() {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const reels = await getReels(user.id);
    const found = reels.find((r) => r.id === id);
    if (found) {
      setReel(found);
      setTitleDraft(found.title);
    }
  }

  async function saveTitle() {
    if (!reel || titleDraft === reel.title) { setEditingTitle(false); return; }
    setSaving(true);
    try {
      const updated = await updateReel(reel.id, { title: titleDraft });
      setReel(updated);
    } catch (e: any) {
      Alert.alert("Error", e.message);
    }
    setSaving(false);
    setEditingTitle(false);
  }

  async function removeTag(tag: string) {
    if (!reel) return;
    const newTags = reel.tags.filter((t) => t !== tag);
    const updated = await updateReel(reel.id, { tags: newTags });
    setReel(updated);
  }

  async function addTag() {
    if (!reel || !newTag.trim()) return;
    const tag = newTag.trim().toLowerCase().replace(/\s+/g, "-");
    if (reel.tags.includes(tag)) { setNewTag(""); return; }
    const updated = await updateReel(reel.id, { tags: [...reel.tags, tag] });
    setReel(updated);
    setNewTag("");
  }

  async function handleDelete() {
    Alert.alert("Delete reel", "Are you sure? This cannot be undone.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          await deleteReel(id);
          router.back();
        },
      },
    ]);
  }

  if (!reel) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color="#4F46E5" />
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Thumbnail */}
      {reel.thumbnail_url ? (
        <Image source={{ uri: reel.thumbnail_url }} style={styles.thumbnail} />
      ) : (
        <View style={[styles.thumbnail, styles.thumbnailPlaceholder]} />
      )}

      {/* Title */}
      <View style={styles.titleRow}>
        {editingTitle ? (
          <TextInput
            style={styles.titleInput}
            value={titleDraft}
            onChangeText={setTitleDraft}
            onSubmitEditing={saveTitle}
            onBlur={saveTitle}
            autoFocus
          />
        ) : (
          <TouchableOpacity onPress={() => setEditingTitle(true)} style={{ flex: 1 }}>
            <Text style={styles.title}>{reel.title}</Text>
          </TouchableOpacity>
        )}
        {saving && <ActivityIndicator size="small" color="#4F46E5" />}
      </View>

      {/* Date */}
      <Text style={styles.date}>
        Saved {new Date(reel.created_at).toLocaleDateString(undefined, { dateStyle: "medium" })}
      </Text>

      {/* Tags */}
      <View style={styles.tagsRow}>
        {reel.tags.map((tag) => (
          <TagPill key={tag} tag={tag} onRemove={() => removeTag(tag)} />
        ))}
      </View>
      <View style={styles.addTagRow}>
        <TextInput
          style={styles.tagInput}
          placeholder="Add tag..."
          value={newTag}
          onChangeText={setNewTag}
          onSubmitEditing={addTag}
          returnKeyType="done"
          autoCapitalize="none"
        />
        <TouchableOpacity style={styles.addTagButton} onPress={addTag}>
          <Text style={styles.addTagButtonText}>Add</Text>
        </TouchableOpacity>
      </View>

      {/* Key Tips */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Key Tips</Text>
        {(reel.tips ?? []).map((tip, i) => (
          <View key={i} style={styles.tipRow}>
            <Text style={styles.tipBullet}>•</Text>
            <Text style={styles.tipText}>{tip}</Text>
          </View>
        ))}
      </View>

      {/* Full Transcript */}
      <View style={styles.section}>
        <TouchableOpacity onPress={() => setTranscriptExpanded(!transcriptExpanded)} style={styles.transcriptHeader}>
          <Text style={styles.sectionTitle}>Full Transcript</Text>
          <Text style={styles.chevron}>{transcriptExpanded ? "▲" : "▼"}</Text>
        </TouchableOpacity>
        {transcriptExpanded && (
          <Text style={styles.transcript}>{reel.transcript}</Text>
        )}
      </View>

      {/* Open in Instagram */}
      {reel.url && (
        <TouchableOpacity
          style={styles.igButton}
          onPress={() => Linking.openURL(reel.url!)}
        >
          <Text style={styles.igButtonText}>Open in Instagram</Text>
        </TouchableOpacity>
      )}

      {/* Delete */}
      <TouchableOpacity style={styles.deleteButton} onPress={handleDelete}>
        <Text style={styles.deleteButtonText}>Delete Reel</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  loading: { flex: 1, alignItems: "center", justifyContent: "center" },
  container: { flex: 1, backgroundColor: "#F9FAFB" },
  content: { paddingBottom: 60 },
  thumbnail: { width: "100%", aspectRatio: 16 / 9 },
  thumbnailPlaceholder: { backgroundColor: "#D1D5DB" },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingTop: 20,
    gap: 8,
  },
  title: { flex: 1, fontSize: 22, fontWeight: "800", color: "#111827" },
  titleInput: {
    flex: 1,
    fontSize: 22,
    fontWeight: "800",
    color: "#111827",
    borderBottomWidth: 2,
    borderBottomColor: "#4F46E5",
    paddingBottom: 2,
  },
  date: { paddingHorizontal: 20, fontSize: 12, color: "#9CA3AF", marginTop: 4, marginBottom: 14 },
  tagsRow: { flexDirection: "row", flexWrap: "wrap", paddingHorizontal: 20 },
  addTagRow: { flexDirection: "row", paddingHorizontal: 20, gap: 8, marginTop: 4, marginBottom: 20 },
  tagInput: {
    flex: 1,
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#E5E7EB",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 13,
  },
  addTagButton: {
    backgroundColor: "#EEF2FF",
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 8,
    justifyContent: "center",
  },
  addTagButtonText: { color: "#4F46E5", fontWeight: "700", fontSize: 13 },
  section: {
    backgroundColor: "#fff",
    marginHorizontal: 16,
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
  },
  sectionTitle: { fontSize: 16, fontWeight: "700", color: "#111827", marginBottom: 12 },
  tipRow: { flexDirection: "row", gap: 8, marginBottom: 8 },
  tipBullet: { fontSize: 15, color: "#4F46E5", marginTop: 1 },
  tipText: { flex: 1, fontSize: 14, color: "#374151", lineHeight: 21 },
  transcriptHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  chevron: { color: "#6B7280", fontSize: 13 },
  transcript: { fontSize: 13, color: "#6B7280", lineHeight: 20, marginTop: 8 },
  igButton: {
    marginHorizontal: 16,
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#E5E7EB",
    padding: 14,
    borderRadius: 12,
    alignItems: "center",
    marginBottom: 12,
  },
  igButtonText: { color: "#374151", fontWeight: "600", fontSize: 14 },
  deleteButton: {
    marginHorizontal: 16,
    padding: 14,
    borderRadius: 12,
    alignItems: "center",
    marginBottom: 12,
  },
  deleteButtonText: { color: "#EF4444", fontWeight: "600", fontSize: 14 },
});
