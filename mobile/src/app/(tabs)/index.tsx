import { Ionicons } from "@expo/vector-icons";
import { ComponentProps, useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import MapView, {
  Circle,
  type MapPressEvent,
  Marker,
  type Region,
} from "react-native-maps";

import { Colors, Radius, Spacing } from "../../constants/theme";
import { api } from "../../services/apiClient";
import type { MapReportPin, ReportCategory } from "../../types/api";

type IoniconName = ComponentProps<typeof Ionicons>["name"];

// Skanderbeg Square, Tirana
const TIRANA_CENTER = {
  latitude: 41.3275,
  longitude: 19.8187,
};

const INITIAL_REGION: Region = {
  ...TIRANA_CENTER,
  latitudeDelta: 0.055,
  longitudeDelta: 0.055,
};

const RADIUS_OPTIONS = [1000, 3000, 5000, 10000] as const;

function getCategoryIcon(slug: string): IoniconName {
  if (slug.includes("road") || slug.includes("hazard")) return "warning";
  if (slug.includes("transit") || slug.includes("bus")) return "bus";
  if (slug.includes("waste") || slug.includes("trash")) return "trash";
  if (slug.includes("traffic")) return "car";
  if (slug.includes("water") || slug.includes("utilit")) return "water";
  if (slug.includes("light") || slug.includes("electric")) return "bulb";
  return "alert-circle";
}

function formatDistance(meters: number | null): string {
  if (meters === null) return "Nearby";
  if (meters < 1000) return `${Math.round(meters)} m away`;
  return `${(meters / 1000).toFixed(1)} km away`;
}

function formatRelativeTime(isoDate: string): string {
  const diffMinutes = Math.max(
    0,
    Math.floor((Date.now() - new Date(isoDate).getTime()) / 60000)
  );
  if (diffMinutes < 1) return "Just now";
  if (diffMinutes < 60) return `${diffMinutes}m ago`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  return `${Math.floor(diffHours / 24)}d ago`;
}

function getStatusColors(status: string): { bg: string; text: string } {
  switch (status) {
    case "CONFIRMED":
      return { bg: "#D1FAE5", text: "#047857" };
    case "DISPUTED":
      return { bg: "#FEF3C7", text: "#B45309" };
    case "RESOLVED":
      return { bg: "#E2E8F0", text: "#334155" };
    default:
      return { bg: Colors.primarySoft, text: Colors.primary };
  }
}

export default function MapScreen() {
  const mapRef = useRef<MapView | null>(null);

  const [categories, setCategories] = useState<ReportCategory[]>([]);
  const [pins, setPins] = useState<MapReportPin[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [radiusMeters, setRadiusMeters] = useState<number>(5000);
  const [selectedPin, setSelectedPin] = useState<MapReportPin | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .getCategories()
      .then(setCategories)
      .catch(() => {
        // Non-blocking: pins query below surfaces connectivity errors clearly
      });
  }, []);

  const fetchPins = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.getMapReports({
        lat: TIRANA_CENTER.latitude,
        lon: TIRANA_CENTER.longitude,
        radius: radiusMeters,
        category: selectedCategory ?? undefined,
      });
      setPins(data);
      setSelectedPin((prev) =>
        prev ? (data.find((p) => p.id === prev.id) ?? null) : null
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not load Tirana map pins."
      );
    } finally {
      setLoading(false);
    }
  }, [radiusMeters, selectedCategory]);

  useEffect(() => {
    fetchPins();
  }, [fetchPins]);

  const handleMapPress = (event: MapPressEvent) => {
    if (event.nativeEvent.action !== "marker-press") {
      setSelectedPin(null);
    }
  };

  const handleRecenter = () => {
    mapRef.current?.animateToRegion(INITIAL_REGION, 450);
  };

  const statusColors = selectedPin
    ? getStatusColors(selectedPin.status)
    : null;

  return (
    <View style={styles.container}>
      <MapView
        ref={mapRef}
        style={StyleSheet.absoluteFill}
        initialRegion={INITIAL_REGION}
        showsCompass
        showsScale
        onPress={handleMapPress}
      >
        <Circle
          center={TIRANA_CENTER}
          radius={radiusMeters}
          fillColor="rgba(15, 118, 110, 0.07)"
          strokeColor="rgba(15, 118, 110, 0.45)"
          strokeWidth={1.5}
        />

        {pins.map((pin) => {
          const isSelected = selectedPin?.id === pin.id;
          return (
            <Marker
              key={pin.id}
              coordinate={{
                latitude: pin.latitude,
                longitude: pin.longitude,
              }}
              zIndex={isSelected ? 10 : 1}
              onPress={(event) => {
                event.stopPropagation();
                setSelectedPin(pin);
              }}
            >
              <View
                style={[
                  styles.pinBubble,
                  {
                    backgroundColor: pin.category_color || Colors.primary,
                    transform: [{ scale: isSelected ? 1.2 : 1 }],
                    borderColor: isSelected ? Colors.text : "#FFFFFF",
                  },
                ]}
              >
                <Ionicons
                  name={getCategoryIcon(pin.category_slug)}
                  size={16}
                  color="#FFFFFF"
                />
              </View>
            </Marker>
          );
        })}
      </MapView>

      {/* Top overlay: category filter chips + radius controls */}
      <View style={styles.topOverlay} pointerEvents="box-none">
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipRow}
        >
          <Pressable
            style={[
              styles.chip,
              selectedCategory === null && styles.chipActive,
            ]}
            onPress={() => setSelectedCategory(null)}
          >
            <Text
              style={[
                styles.chipText,
                selectedCategory === null && styles.chipTextActive,
              ]}
            >
              All
            </Text>
          </Pressable>
          {categories.map((cat) => {
            const active = selectedCategory === cat.slug;
            return (
              <Pressable
                key={cat.slug}
                style={[styles.chip, active && styles.chipActive]}
                onPress={() => setSelectedCategory(active ? null : cat.slug)}
              >
                <View
                  style={[
                    styles.chipDot,
                    { backgroundColor: cat.color || Colors.primary },
                  ]}
                />
                <Text
                  style={[styles.chipText, active && styles.chipTextActive]}
                >
                  {cat.name}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <View style={styles.statusStrip} pointerEvents="box-none">
          <View style={styles.countPill}>
            {loading ? (
              <ActivityIndicator size="small" color={Colors.primary} />
            ) : (
              <View style={styles.liveDot} />
            )}
            <Text style={styles.countText}>
              {pins.length} {pins.length === 1 ? "report" : "reports"} ·{" "}
              {radiusMeters / 1000} km
            </Text>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.radiusRow}
          >
            {RADIUS_OPTIONS.map((r) => {
              const active = radiusMeters === r;
              return (
                <Pressable
                  key={r}
                  style={[styles.radiusPill, active && styles.radiusPillActive]}
                  onPress={() => setRadiusMeters(r)}
                >
                  <Text
                    style={[
                      styles.radiusText,
                      active && styles.radiusTextActive,
                    ]}
                  >
                    {r / 1000}km
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        {error ? (
          <View style={styles.errorBanner}>
            <Text style={styles.errorText} numberOfLines={2}>
              {error}
            </Text>
            <Pressable onPress={fetchPins} style={styles.retryLink}>
              <Text style={styles.retryLinkText}>Retry</Text>
            </Pressable>
          </View>
        ) : null}
      </View>

      {/* Right-side floating controls */}
      <View
        style={[
          styles.fabStack,
          { bottom: selectedPin ? 210 : Spacing.lg },
        ]}
      >
        <Pressable
          style={styles.fab}
          onPress={fetchPins}
          accessibilityLabel="Refresh map reports"
        >
          <Ionicons name="refresh" size={20} color={Colors.text} />
        </Pressable>
        <Pressable
          style={styles.fab}
          onPress={handleRecenter}
          accessibilityLabel="Recenter on Skanderbeg Square"
        >
          <Ionicons name="locate" size={20} color={Colors.primary} />
        </Pressable>
      </View>

      {/* Bottom preview card when a pin is tapped */}
      {selectedPin && statusColors ? (
        <View style={styles.previewCard}>
          <View style={styles.previewHeader}>
            <View style={styles.previewTitleWrap}>
              <View style={styles.categoryLine}>
                <View
                  style={[
                    styles.categoryDot,
                    {
                      backgroundColor:
                        selectedPin.category_color || Colors.primary,
                    },
                  ]}
                />
                <Text style={styles.categoryLabel} numberOfLines={1}>
                  {selectedPin.category_name}
                  {selectedPin.neighborhood_name
                    ? ` · ${selectedPin.neighborhood_name}`
                    : ""}
                </Text>
              </View>
              <Text style={styles.previewTitle} numberOfLines={2}>
                {selectedPin.title}
              </Text>
            </View>
            <Pressable
              onPress={() => setSelectedPin(null)}
              hitSlop={10}
              style={styles.closeBtn}
            >
              <Ionicons name="close" size={18} color={Colors.textMuted} />
            </Pressable>
          </View>

          <View style={styles.metaRow}>
            <View
              style={[styles.statusBadge, { backgroundColor: statusColors.bg }]}
            >
              <Text style={[styles.statusText, { color: statusColors.text }]}>
                {selectedPin.status}
              </Text>
            </View>
            <View style={styles.metaItem}>
              <Ionicons
                name="navigate-outline"
                size={13}
                color={Colors.textMuted}
              />
              <Text style={styles.metaItemText}>
                {formatDistance(selectedPin.distance_meters)}
              </Text>
            </View>
            <View style={styles.metaItem}>
              <Ionicons
                name="time-outline"
                size={13}
                color={Colors.textMuted}
              />
              <Text style={styles.metaItemText}>
                {formatRelativeTime(selectedPin.created_at)}
              </Text>
            </View>
            <View style={styles.metaItem}>
              <Ionicons
                name="checkmark-circle-outline"
                size={13}
                color={Colors.textMuted}
              />
              <Text style={styles.metaItemText}>
                {selectedPin.confirmation_count}
              </Text>
            </View>
          </View>

          <Pressable
            style={styles.detailsButton}
            onPress={() =>
              Alert.alert(
                selectedPin.title,
                "Full report detail & verification screen is coming next in Milestone 3.2!"
              )
            }
          >
            <Text style={styles.detailsButtonText}>View Details</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  pinBubble: {
    width: 34,
    height: 34,
    borderRadius: Radius.pill,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 2.5,
    shadowColor: "#000",
    shadowOpacity: 0.25,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
  },
  topOverlay: {
    position: "absolute",
    top: Spacing.sm,
    left: 0,
    right: 0,
    gap: Spacing.sm,
  },
  chipRow: {
    paddingHorizontal: Spacing.md,
    gap: Spacing.sm,
  },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: Colors.surface,
    borderRadius: Radius.pill,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: Colors.border,
    shadowColor: "#000",
    shadowOpacity: 0.08,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
  },
  chipActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  chipDot: {
    width: 8,
    height: 8,
    borderRadius: Radius.pill,
  },
  chipText: {
    fontSize: 13,
    fontWeight: "600",
    color: Colors.text,
  },
  chipTextActive: {
    color: "#FFFFFF",
  },
  statusStrip: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: Spacing.md,
    gap: Spacing.sm,
  },
  countPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(255, 255, 255, 0.94)",
    borderRadius: Radius.pill,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  liveDot: {
    width: 8,
    height: 8,
    borderRadius: Radius.pill,
    backgroundColor: "#10B981",
  },
  countText: {
    fontSize: 12,
    fontWeight: "600",
    color: Colors.text,
  },
  radiusRow: {
    gap: 6,
  },
  radiusPill: {
    backgroundColor: "rgba(255, 255, 255, 0.92)",
    borderRadius: Radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  radiusPillActive: {
    backgroundColor: Colors.text,
    borderColor: Colors.text,
  },
  radiusText: {
    fontSize: 12,
    fontWeight: "600",
    color: Colors.textMuted,
  },
  radiusTextActive: {
    color: "#FFFFFF",
  },
  errorBanner: {
    marginHorizontal: Spacing.md,
    backgroundColor: "#FEE2E2",
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: Spacing.sm,
  },
  errorText: {
    flex: 1,
    fontSize: 12,
    color: "#B91C1C",
  },
  retryLink: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
  },
  retryLinkText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#B91C1C",
  },
  fabStack: {
    position: "absolute",
    right: Spacing.md,
    gap: Spacing.sm,
  },
  fab: {
    width: 44,
    height: 44,
    borderRadius: Radius.pill,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#000",
    shadowOpacity: 0.14,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
  },
  previewCard: {
    position: "absolute",
    left: Spacing.md,
    right: Spacing.md,
    bottom: Spacing.md,
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
    gap: Spacing.sm,
    shadowColor: "#000",
    shadowOpacity: 0.16,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
  },
  previewHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: Spacing.sm,
  },
  previewTitleWrap: {
    flex: 1,
    gap: 2,
  },
  categoryLine: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  categoryDot: {
    width: 8,
    height: 8,
    borderRadius: Radius.pill,
  },
  categoryLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: Colors.textMuted,
    flexShrink: 1,
  },
  previewTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: Colors.text,
  },
  closeBtn: {
    width: 28,
    height: 28,
    borderRadius: Radius.pill,
    backgroundColor: Colors.background,
    justifyContent: "center",
    alignItems: "center",
  },
  metaRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: Spacing.sm,
  },
  statusBadge: {
    borderRadius: Radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  statusText: {
    fontSize: 11,
    fontWeight: "700",
  },
  metaItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
  },
  metaItemText: {
    fontSize: 12,
    color: Colors.textMuted,
  },
  detailsButton: {
    backgroundColor: Colors.primary,
    borderRadius: Radius.md,
    paddingVertical: 11,
    alignItems: "center",
    marginTop: 2,
  },
  detailsButtonText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "700",
  },
});