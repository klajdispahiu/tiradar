import { useRouter } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { Colors, Radius, Spacing } from "../constants/theme";
import { useAuth } from "../context/AuthContext";

type AuthMode = "login" | "register";

export default function AuthScreen() {
  const router = useRouter();
  const { login, register } = useAuth();

  const [mode, setMode] = useState<AuthMode>("login");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isRegister = mode === "register";

  const handleSubmit = async () => {
    setError(null);

    const trimmedUsername = username.trim();
    const trimmedEmail = email.trim();

    if (!trimmedUsername || !password) {
      setError("Please enter your username and password.");
      return;
    }

    if (isRegister) {
      if (!trimmedEmail) {
        setError("Please enter your email address.");
        return;
      }
      if (password !== confirmPassword) {
        setError("Passwords do not match.");
        return;
      }
    }

    setSubmitting(true);
    try {
      if (isRegister) {
        await register({
            username: trimmedUsername,
            email: trimmedEmail,
            password,
            password_confirm: confirmPassword,
});
      } else {
        await login({
          username: trimmedUsername,
          password,
        });
      }
      router.back();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Authentication failed."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.modeSwitch}>
          <Pressable
            style={[styles.modeTab, !isRegister && styles.modeTabActive]}
            onPress={() => {
              setMode("login");
              setError(null);
            }}
          >
            <Text
              style={[
                styles.modeTabText,
                !isRegister && styles.modeTabTextActive,
              ]}
            >
              Sign In
            </Text>
          </Pressable>
          <Pressable
            style={[styles.modeTab, isRegister && styles.modeTabActive]}
            onPress={() => {
              setMode("register");
              setError(null);
            }}
          >
            <Text
              style={[
                styles.modeTabText,
                isRegister && styles.modeTabTextActive,
              ]}
            >
              Create Account
            </Text>
          </Pressable>
        </View>

        <View style={styles.card}>
          <Text style={styles.heading}>
            {isRegister ? "Join Tiradar Tirana" : "Welcome back"}
          </Text>
          <Text style={styles.subheading}>
            {isRegister
              ? "Report civic issues and help verify updates in your neighborhood."
              : "Sign in to submit reports and manage your account."}
          </Text>

          <View style={styles.field}>
            <Text style={styles.label}>Username</Text>
            <TextInput
              style={styles.input}
              value={username}
              onChangeText={setUsername}
              placeholder="e.g. klajdi_tiran"
              placeholderTextColor={Colors.textMuted}
              autoCapitalize="none"
              autoCorrect={false}
              textContentType="username"
            />
          </View>

          {isRegister ? (
            <View style={styles.field}>
              <Text style={styles.label}>Email</Text>
              <TextInput
                style={styles.input}
                value={email}
                onChangeText={setEmail}
                placeholder="you@example.com"
                placeholderTextColor={Colors.textMuted}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="email-address"
                textContentType="emailAddress"
              />
            </View>
          ) : null}

          <View style={styles.field}>
            <Text style={styles.label}>Password</Text>
            <TextInput
              style={styles.input}
              value={password}
              onChangeText={setPassword}
              placeholder="Enter password"
              placeholderTextColor={Colors.textMuted}
              secureTextEntry
              autoCapitalize="none"
              textContentType={isRegister ? "newPassword" : "password"}
            />
          </View>

          {isRegister ? (
            <View style={styles.field}>
              <Text style={styles.label}>Confirm Password</Text>
              <TextInput
                style={styles.input}
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                placeholder="Re-enter password"
                placeholderTextColor={Colors.textMuted}
                secureTextEntry
                autoCapitalize="none"
                textContentType="newPassword"
              />
            </View>
          ) : null}

          {error ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : null}

          <Pressable
            style={[
              styles.submitButton,
              submitting && styles.submitButtonDisabled,
            ]}
            onPress={handleSubmit}
            disabled={submitting}
          >
            {submitting ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.submitText}>
                {isRegister ? "Create Account" : "Sign In"}
              </Text>
            )}
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  container: {
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  modeSwitch: {
    flexDirection: "row",
    backgroundColor: Colors.border,
    borderRadius: Radius.md,
    padding: 4,
  },
  modeTab: {
    flex: 1,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.sm,
    alignItems: "center",
  },
  modeTabActive: {
    backgroundColor: Colors.surface,
  },
  modeTabText: {
    fontSize: 14,
    fontWeight: "600",
    color: Colors.textMuted,
  },
  modeTabTextActive: {
    color: Colors.text,
  },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  heading: {
    fontSize: 22,
    fontWeight: "700",
    color: Colors.text,
  },
  subheading: {
    fontSize: 14,
    color: Colors.textMuted,
    lineHeight: 20,
    marginTop: -Spacing.xs,
  },
  field: {
    gap: Spacing.xs,
  },
  label: {
    fontSize: 13,
    fontWeight: "600",
    color: Colors.text,
  },
  input: {
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: 12,
    fontSize: 15,
    color: Colors.text,
  },
  errorBox: {
    backgroundColor: "#FEE2E2",
    borderRadius: Radius.sm,
    padding: Spacing.sm,
  },
  errorText: {
    fontSize: 13,
    color: "#B91C1C",
    lineHeight: 18,
  },
  submitButton: {
    backgroundColor: Colors.primary,
    borderRadius: Radius.md,
    paddingVertical: 14,
    alignItems: "center",
    marginTop: Spacing.xs,
  },
  submitButtonDisabled: {
    opacity: 0.7,
  },
  submitText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "700",
  },
});