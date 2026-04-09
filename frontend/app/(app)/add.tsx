import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ScrollView,
  Platform,
} from "react-native";
import * as Clipboard from "expo-clipboard";
import * as DocumentPicker from "expo-document-picker";
import { useRouter } from "expo-router";
import { supabase } from "../../lib/supabase";
import { processReelUrl, processReelFile } from "../../lib/api";
import StatusStepper, { type Step } from "../../components/StatusStepper";

type Mode = "link" | "upload";

const URL_STEPS: Step[] = [
  { label: "Downloading reel...", status: "pending" },
  { label: "Transcribing audio...", status: "pending" },
  { label: "Extracting tips...", status: "pending" },
  { label: "Done!", status: "pending" },
];

const UPLOAD_STEPS: Step[] = [
  { label: "Uploading video...", status: "pending" },
  { label: "Transcribing audio...", status: "pending" },
  { label: "Extracting tips...", status: "pending" },
  { label: "Done!", status: "pending" },
];

function activateStep(steps: Step[], index: number): Step[] {
  return steps.map((s, i) => ({
    ...s,
    status: i < index ? "done" : i === index ? "active" : "pending",
  }));
}

function completeSteps(steps: Step[]): Step[] {
  return steps.map((s) => ({ ...s, status: "done" }));
}

function errorStep(steps: Step[], index: number): Step[] {
  return steps.map((s, i) => ({
    ...s,
    status: i < index ? "done" : i === index ? "error" : "pending",
  }));
}

export default function AddReelScreen() {
  const [mode, setMode] = useState<Mode>("link");
  const [url, setUrl] = useState("");
  const [selectedFile, setSelectedFile] = useState<DocumentPicker.DocumentPickerAsset | null>(null);
  const [processing, setProcessing] = useState(false);
  const [steps, setSteps] = useState<Step[]>(URL_STEPS);
  const router = useRouter();

  // Auto-paste Instagram URL from clipboard
  useEffect(() => {
    (async () => {
      const text = await Clipboard.getStringAsync();
      if (text && (text.includes("instagram.com") || text.includes("instagr.am"))) {
        setUrl(text);
      }
    })();
  }, []);

  useEffect(() => {
    setSteps(mode === "link" ? URL_STEPS : UPLOAD_STEPS);
  }, [mode]);

  async function pickFile() {
    const result = await DocumentPicker.getDocumentAsync({
      type: "video/*",
      copyToCacheDirectory: true,
    });
    if (!result.canceled && result.assets[0]) {
      setSelectedFile(result.assets[0]);
    }
  }

  async function handleExtract() {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    setProcessing(true);
    const baseSteps = mode === "link" ? [...URL_STEPS] : [...UPLOAD_STEPS];

    try {
      setSteps(activateStep(baseSteps, 0));

      let reel;
      if (mode === "link") {
        if (!url.trim()) throw new Error("Please enter a URL.");
        // Step 0: Downloading
        reel = await processReelUrl(url.trim(), user.id);
      } else {
        if (!selectedFile) throw new Error("Please select a video file.");
        // Step 0: Uploading
        setSteps(activateStep(baseSteps, 0));
        reel = await processReelFile(
          selectedFile.uri,
          selectedFile.name,
          selectedFile.mimeType ?? "video/mp4",
          user.id
        );
      }

      setSteps(completeSteps(baseSteps));

      setTimeout(() => {
        router.replace(`/reel/${reel.id}`);
      }, 600);
    } catch (e: any) {
      setSteps(errorStep(steps, 0));
      Alert.alert("Error", e.message ?? "Something went wrong. Please try again.");
      setProcessing(false);
    }
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Segmented control */}
      <View style={styles.segmented}>
        <TouchableOpacity
          style={[styles.segment, mode === "link" && styles.segmentActive]}
          onPress={() => setMode("link")}
        >
          <Text style={[styles.segmentText, mode === "link" && styles.segmentTextActive]}>
            Paste Link
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.segment, mode === "upload" && styles.segmentActive]}
          onPress={() => setMode("upload")}
        >
          <Text style={[styles.segmentText, mode === "upload" && styles.segmentTextActive]}>
            Upload Video
          </Text>
        </TouchableOpacity>
      </View>

      {!processing ? (
        <>
          {mode === "link" ? (
            <TextInput
              style={styles.input}
              placeholder="https://www.instagram.com/reel/..."
              value={url}
              onChangeText={setUrl}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
            />
          ) : (
            <TouchableOpacity style={styles.filePicker} onPress={pickFile}>
              <Text style={styles.filePickerText}>
                {selectedFile ? selectedFile.name : "Tap to select a video file"}
              </Text>
            </TouchableOpacity>
          )}

          <TouchableOpacity
            style={[styles.button, (mode === "link" ? !url.trim() : !selectedFile) && styles.buttonDisabled]}
            onPress={handleExtract}
            disabled={mode === "link" ? !url.trim() : !selectedFile}
          >
            <Text style={styles.buttonText}>Extract</Text>
          </TouchableOpacity>
        </>
      ) : (
        <View style={styles.stepperContainer}>
          <StatusStepper steps={steps} />
          <Text style={styles.processingNote}>This can take 20–40 seconds...</Text>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F9FAFB" },
  content: { padding: 20, gap: 16 },
  segmented: {
    flexDirection: "row",
    backgroundColor: "#E5E7EB",
    borderRadius: 12,
    padding: 3,
  },
  segment: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: "center",
  },
  segmentActive: { backgroundColor: "#fff", shadowColor: "#000", shadowOpacity: 0.08, shadowRadius: 4 },
  segmentText: { fontSize: 14, color: "#6B7280", fontWeight: "500" },
  segmentTextActive: { color: "#111827", fontWeight: "700" },
  input: {
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#E5E7EB",
    borderRadius: 12,
    padding: 14,
    fontSize: 14,
  },
  filePicker: {
    backgroundColor: "#fff",
    borderWidth: 2,
    borderColor: "#E5E7EB",
    borderStyle: "dashed",
    borderRadius: 12,
    padding: 24,
    alignItems: "center",
  },
  filePickerText: { color: "#6B7280", fontSize: 14 },
  button: {
    backgroundColor: "#4F46E5",
    padding: 16,
    borderRadius: 12,
    alignItems: "center",
  },
  buttonDisabled: { backgroundColor: "#C4B5FD" },
  buttonText: { color: "#fff", fontSize: 15, fontWeight: "700" },
  stepperContainer: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 24,
    marginTop: 12,
    gap: 20,
  },
  processingNote: { fontSize: 12, color: "#9CA3AF", textAlign: "center" },
});
