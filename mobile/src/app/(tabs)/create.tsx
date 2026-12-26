import { Ionicons } from "@expo/vector-icons";
import * as Location from "expo-location";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  Image,
} from "react-native";
import MapView, { type MapPressEvent, Marker } from "react-native-maps";

import * as ImagePicker from "expo-image-picker";
import { Colors, Radius, Spacing } from "../../constants/theme";
import { useAuth } from "../../context/AuthContext";
import { api } from "../../services/apiClient";
import type { ReportCategory, ReportSeverity } from "../../types/api";

interface LatLng {
  latitude: number;
  longitude: number;
}

const TIRANA_CENTER: LatLng = {
  latitude: 41.3275,
  longitude: 19.8187,
};

const SEVERITY_OPTIONS: {
  value: ReportSeverity;
  label: string;
  bg: string;
  text: string;
}[] = [
  { value: "LOW", label: "Low", bg: "#E2E8F0", text: "#334155" },
  { value: "MEDIUM", label: "Medium", bg: "#FEF3C7", text: "#B45309" },
  { value: "HIGH", label: "High", bg: "#FFEDD5", text: "#C2410C" },
  { value: "CRITICAL", label: "Critical", bg: "#FEE2E2", text: "#B91C1C" },
];

function formatTtl(minutes: number): string {
  if (minutes < 60) return `${minutes}m`;
  if (minutes % 60 === 0 && minutes < 1440) return `${minutes / 60}h`;
  if (minutes < 1440) return `${Math.round(minutes / 60)}h`;
  return `${Math.round(minutes / 1440)}d`;
}

export default function CreateReportScreen() {
  const router = useRouter();
  const mapRef = useRef<MapView | null>(null);
  const { user, isLoading: authLoading } = useAuth();

  const [categories, setCategories] = useState<ReportCategory[]>([]);
  const [loadingCategories, setLoadingCategories] = useState(true);
  const [categoryError, setCategoryError] = useState<string | null>(null);

  const [coords, setCoords] = useState<LatLng>(TIRANA_CENTER);
  const [locationGranted, setLocationGranted] = useState(false);
  const [locating, setLocating] = useState(false);

  const [selectedCategorySlug, setSelectedCategorySlug] = useState<
    string | null
  >(null);
  const [severity, setSeverity] = useState<ReportSeverity>("MEDIUM");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [addressLabel, setAddressLabel] = useState("");
  const [selectedPhoto, setSelectedPhoto] =
  useState<ImagePicker.ImagePickerAsset | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadCategories = useCallback(async () => {
    setLoadingCategories(true);
    setCategoryError(null);
    try {
      const data = await api.getCategories();
      setCategories(data);
      setSelectedCategorySlug((prev) => prev ?? data[0]?.slug ?? null);
    } catch (err) {
      setCategoryError(
        err instanceof Error ? err.message : "Could not load categories."
      );
    } finally {
      setLoadingCategories(false);
    }
  }, []);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  // If location permission was already granted earlier, pre-center silently without prompting
  useEffect(() => {
    let active = true;
    Location.getForegroundPermissionsAsync()
      .then(async ({ status }) => {
        if (!active || status !== "granted") return;
        setLocationGranted(true);
        const pos = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });
        if (!active) return;
        const next: LatLng = {
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
        };
        setCoords(next);
        mapRef.current?.animateToRegion(
          { ...next, latitudeDelta: 0.012, longitudeDelta: 0.012 },
          350
        );
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, []);

  const handleUseMyGps = async () => {
    setLocating(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        Alert.alert(
          "Location access needed",
          "Enable location permission in iOS Settings to drop the pin at your GPS position, or tap anywhere on the map manually."
        );
        return;
      }

      setLocationGranted(true);
      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      });
      const next: LatLng = {
        latitude: pos.coords.latitude,
        longitude: pos.coords.longitude,
      };
      setCoords(next);
      mapRef.current?.animateToRegion(
        { ...next, latitudeDelta: 0.008, longitudeDelta: 0.008 },
        400
      );
    } catch {
      Alert.alert("GPS unavailable", "Could not read your current location.");
    } finally {
      setLocating(false);
    }
  };

  const handleMapPress = (event: MapPressEvent) => {
    setCoords(event.nativeEvent.coordinate);
  };

  const handlePickFromLibrary = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(
        "Photo access needed",
        "Allow photo library access in iOS Settings to attach an existing photo."
      );
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.7,
    });
    if (!result.canceled && result.assets[0]) {
      setSelectedPhoto(result.assets[0]);
    }
  };

  const handleTakePhoto = async () => {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(
        "Camera access needed",
        "Allow camera access in iOS Settings to snap a live photo of the issue."
      );
      return;
    }

    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ["images"],
      quality: 0.7,
    });
    if (!result.canceled && result.assets[0]) {
      setSelectedPhoto(result.assets[0]);
    }
  };

  const handleSubmit = async () => {
    setError(null);

    if (!selectedCategorySlug) {
      setError("Please select a category.");
      return;
    }

    const trimmedTitle = title.trim();
    if (trimmedTitle.length < 3) {
      setError("Please enter a short title (at least 3 characters).");
      return;
    }

    setSubmitting(true);
    try {
      const created = await api.createReport({
        category_slug: selectedCategorySlug,
        title: trimmedTitle,
        description: description.trim() || undefined,
        address_label: addressLabel.trim() || undefined,
        latitude: Number(coords.latitude.toFixed(6)),
        longitude: Number(coords.longitude.toFixed(6)),
        severity,
      });

    if (selectedPhoto) {
        try {
          await api.uploadReportPhoto(created.id, selectedPhoto);
        } catch (uploadErr) {
          Alert.alert(
            "Report saved without photo",
            uploadErr instanceof Error
              ? uploadErr.message
              : "The photo could not be uploaded, but your report is live."
          );
        }
      }

      setTitle("");
      setDescription("");
      setAddressLabel("");
      setSeverity("MEDIUM");
      setSelectedPhoto(null);

      setTitle("");
      setDescription("");
      setAddressLabel("");
      setSeverity("MEDIUM");

      router.push({
        pathname: "/report/[id]",
        params: { id: created.id },
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not publish report."
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (authLoading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </View>
    );
  }

  if (!user) {
    return (
      <View style={styles.centered}>
        <View style={styles.gateCard}>
          <View style={styles.iconCircle}>
            <Ionicons name="megaphone" size={32} color={Colors.accent} />
          </View>
          <Text style={styles.gateTitle}>Sign in to report an issue</Text>
          <Text style={styles.gateSubtitle}>
            Help Tirana stay updated on road hazards, outages, waste, and live
            transit conditions.
          </Text>
          <Pressable
            style={styles.gateButton}
            onPress={() => router.push("/auth")}
          >
            <Text style={styles.gateButtonText}>Sign In / Create Account</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  const activeCategory = categories.find(
    (c) => c.slug === selectedCategorySlug
  );

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
      >
        {/* 1. Location picker */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.label}>Pin Exact Location</Text>
            <Pressable
              style={styles.gpsButton}
              onPress={handleUseMyGps}
              disabled={locating}
            >
              {locating ? (
                <ActivityIndicator size="small" color={Colors.primary} />
              ) : (
                <Ionicons name="locate" size={14} color={Colors.primary} />
              )}
              <Text style={styles.gpsButtonText}>Use My GPS</Text>
            </Pressable>
          </View>

          <View style={styles.mapWrap}>
            <MapView
              ref={mapRef}
              style={styles.map}
              initialRegion={{
                ...coords,
                latitudeDelta: 0.015,
                longitudeDelta: 0.015,
              }}
              showsUserLocation={locationGranted}
              onPress={handleMapPress}
            >
              <Marker
                coordinate={coords}
                draggable
                pinColor={activeCategory?.color || Colors.accent}
                onDragEnd={(event) => setCoords(event.nativeEvent.coordinate)}
              />
            </MapView>
          </View>

          <View style={styles.coordRow}>
            <Text style={styles.helperText}>
              Tap map or press-hold & drag the pin
            </Text>
            <Text style={styles.coordText}>
              {coords.latitude.toFixed(4)}, {coords.longitude.toFixed(4)}
            </Text>
          </View>
        </View>

        {/* 2. Category selector */}
        <View style={styles.section}>
          <Text style={styles.label}>Category</Text>
          {loadingCategories ? (
            <ActivityIndicator color={Colors.primary} />
          ) : categoryError ? (
            <View style={styles.categoryErrorBox}>
              <Text style={styles.errorText}>{categoryError}</Text>
              <Pressable onPress={loadCategories}>
                <Text style={styles.retryText}>Retry</Text>
              </Pressable>
            </View>
          ) : (
            <View style={styles.chipGrid}>
              {categories.map((cat) => {
                const active = selectedCategorySlug === cat.slug;
                return (
                  <Pressable
                    key={cat.slug}
                    style={[
                      styles.chip,
                      active && {
                        backgroundColor: Colors.primarySoft,
                        borderColor: Colors.primary,
                      },
                    ]}
                    onPress={() => setSelectedCategorySlug(cat.slug)}
                  >
                    <View
                      style={[
                        styles.chipDot,
                        { backgroundColor: cat.color || Colors.primary },
                      ]}
                    />
                    <Text
                      style={[
                        styles.chipText,
                        active && { color: Colors.primary, fontWeight: "700" },
                      ]}
                    >
                      {cat.name}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          )}
          {activeCategory ? (
            <Text style={styles.helperText}>
              Stays live for {formatTtl(activeCategory.default_ttl_minutes)} ·
              Nearest Tirana neighborhood is detected automatically
            </Text>
          ) : null}
        </View>

        {/* 3. Severity picker */}
        <View style={styles.section}>
          <Text style={styles.label}>Severity</Text>
          <View style={styles.severityRow}>
            {SEVERITY_OPTIONS.map((opt) => {
              const active = severity === opt.value;
              return (
                <Pressable
                  key={opt.value}
                  style={[
                    styles.severityPill,
                    active && {
                      backgroundColor: opt.bg,
                      borderColor: opt.text,
                    },
                  ]}
                  onPress={() => setSeverity(opt.value)}
                >
                  <Text
                    style={[
                      styles.severityText,
                      active && { color: opt.text, fontWeight: "700" },
                    ]}
                  >
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* 4. Details */}
        <View style={styles.section}>
          <Text style={styles.label}>Title</Text>
          <TextInput
            style={styles.input}
            value={title}
            onChangeText={setTitle}
            placeholder="e.g. Broken streetlight near Wilson Square"
            placeholderTextColor={Colors.textMuted}
            maxLength={120}
          />
        </View>

        <View style={styles.section}>
          <Text style={styles.label}>Street or Landmark (optional)</Text>
          <TextInput
            style={styles.input}
            value={addressLabel}
            onChangeText={setAddressLabel}
            placeholder="e.g. Rruga Ismail Qemali"
            placeholderTextColor={Colors.textMuted}
            maxLength={160}
          />
        </View>

        <View style={styles.section}>
          <Text style={styles.label}>Description (optional)</Text>
          <TextInput
            style={[styles.input, styles.textArea]}
            value={description}
            onChangeText={setDescription}
            placeholder="Add helpful context for neighbors passing by..."
            placeholderTextColor={Colors.textMuted}
            multiline
            numberOfLines={4}
            textAlignVertical="top"
          />
        </View>

        {/* 5. Optional photo evidence */}
        <View style={styles.section}>
          <Text style={styles.label}>Photo Evidence (optional)</Text>
          {selectedPhoto ? (
            <View style={styles.photoPreviewWrap}>
              <Image
                source={{ uri: selectedPhoto.uri }}
                style={styles.photoPreview}
                resizeMode="cover"
              />
              <Pressable
                style={styles.removePhotoBtn}
                onPress={() => setSelectedPhoto(null)}
                accessibilityLabel="Remove selected photo"
              >
                <Ionicons name="close" size={16} color="#FFFFFF" />
              </Pressable>
            </View>
          ) : (
            <View style={styles.photoButtonsRow}>
              <Pressable style={styles.photoBtn} onPress={handleTakePhoto}>
                <Ionicons name="camera-outline" size={18} color={Colors.primary} />
                <Text style={styles.photoBtnText}>Take Photo</Text>
              </Pressable>
              <Pressable style={styles.photoBtn} onPress={handlePickFromLibrary}>
                <Ionicons name="image-outline" size={18} color={Colors.primary} />
                <Text style={styles.photoBtnText}>Choose Photo</Text>
              </Pressable>
            </View>
          )}
        </View>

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
            <Text style={styles.submitButtonText}>Publish Report</Text>
          )}
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  centered: {
    flex: 1,
    backgroundColor: Colors.background,
    justifyContent: "center",
    padding: Spacing.lg,
  },
  gateCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.xl,
    alignItems: "center",
    gap: Spacing.sm,
  },
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: Radius.pill,
    backgroundColor: "#FFEDD5",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: Spacing.xs,
  },
  gateTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: Colors.text,
    textAlign: "center",
  },
  gateSubtitle: {
    fontSize: 14,
    color: Colors.textMuted,
    textAlign: "center",
    lineHeight: 20,
    marginBottom: Spacing.sm,
  },
  gateButton: {
    width: "100%",
    backgroundColor: Colors.primary,
    borderRadius: Radius.md,
    paddingVertical: 14,
    alignItems: "center",
  },
  gateButtonText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "700",
  },
  container: {
    padding: Spacing.md,
    gap: Spacing.md,
    paddingBottom: Spacing.xl,
  },
  section: {
    gap: Spacing.xs,
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  label: {
    fontSize: 14,
    fontWeight: "700",
    color: Colors.text,
  },
  gpsButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: Colors.primarySoft,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radius.pill,
  },
  gpsButtonText: {
    fontSize: 12,
    fontWeight: "700",
    color: Colors.primary,
  },
  mapWrap: {
    height: 200,
    borderRadius: Radius.md,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: Colors.border,
  },
  map: {
    flex: 1,
  },
  coordRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: Spacing.sm,
  },
  helperText: {
    fontSize: 12,
    color: Colors.textMuted,
    lineHeight: 16,
    flexShrink: 1,
  },
  coordText: {
    fontSize: 11,
    color: Colors.textMuted,
    fontVariant: ["tabular-nums"],
  },
  chipGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: Spacing.xs,
  },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.pill,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  chipDot: {
    width: 8,
    height: 8,
    borderRadius: Radius.pill,
  },
  chipText: {
    fontSize: 13,
    fontWeight: "500",
    color: Colors.text,
  },
  categoryErrorBox: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "#FEE2E2",
    borderRadius: Radius.sm,
    padding: Spacing.sm,
  },
  retryText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#B91C1C",
  },
  severityRow: {
    flexDirection: "row",
    gap: Spacing.xs,
  },
  severityPill: {
    flex: 1,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    paddingVertical: 9,
    alignItems: "center",
  },
  severityText: {
    fontSize: 13,
    fontWeight: "500",
    color: Colors.textMuted,
  },
  input: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: 12,
    fontSize: 15,
    color: Colors.text,
  },
  textArea: {
    minHeight: 96,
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
    backgroundColor: Colors.accent,
    borderRadius: Radius.md,
    paddingVertical: 15,
    alignItems: "center",
    marginTop: Spacing.xs,
  },
  submitButtonDisabled: {
    opacity: 0.7,
  },
  submitButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "700",
  },
  photoNote: {
    fontSize: 12,
    color: Colors.textMuted,
    textAlign: "center",
  },

  photoButtonsRow: {
    flexDirection: "row",
    gap: Spacing.sm,
  },
  photoBtn: {
    flex: 1,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 6,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderStyle: "dashed",
    borderRadius: Radius.md,
    paddingVertical: 14,
  },
  photoBtnText: {
    fontSize: 14,
    fontWeight: "600",
    color: Colors.primary,
  },
  photoPreviewWrap: {
    position: "relative",
    borderRadius: Radius.md,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: Colors.border,
  },
  photoPreview: {
    width: "100%",
    height: 200,
  },
  removePhotoBtn: {
    position: "absolute",
    top: Spacing.sm,
    right: Spacing.sm,
    width: 28,
    height: 28,
    borderRadius: Radius.pill,
    backgroundColor: "rgba(15, 23, 42, 0.72)",
    justifyContent: "center",
    alignItems: "center",
  },
});