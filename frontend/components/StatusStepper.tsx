import React from "react";
import { View, Text, StyleSheet } from "react-native";

export type StepStatus = "pending" | "active" | "done" | "error";

export interface Step {
  label: string;
  status: StepStatus;
}

const ICONS: Record<StepStatus, string> = {
  pending: "○",
  active: "⏳",
  done: "✅",
  error: "❌",
};

interface StatusStepperProps {
  steps: Step[];
}

export default function StatusStepper({ steps }: StatusStepperProps) {
  return (
    <View style={styles.container}>
      {steps.map((step, i) => (
        <View key={i} style={styles.row}>
          <Text style={styles.icon}>{ICONS[step.status]}</Text>
          <Text style={[styles.label, step.status === "active" && styles.active]}>
            {step.label}
          </Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 12 },
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  icon: { fontSize: 18, width: 26 },
  label: { fontSize: 15, color: "#374151" },
  active: { color: "#4F46E5", fontWeight: "600" },
});
