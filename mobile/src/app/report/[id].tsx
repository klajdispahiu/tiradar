import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  Image,
} from "react-native";
import MapView, { Marker } from "react-native-maps";

import { Colors, Radius, Spacing } from "../../constants/theme";
import { useAuth } from "../../context/AuthContext";
import { api } from "../../services/apiClient";
import type { ReportDetail } from "../../types/api";
import { API_BASE_URL } from "../../config/env"; 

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

function getSeverityColors(severity: string): { bg: string; text: string } {
  switch (severity.toUpperCase()) {
    case "CRITICAL":
      return { bg: "#FEE2E2", text: "#B91C1C" };
    case "HIGH":
      return { bg: "#FFEDD5", text: "#C2410C" };
    case "MEDIUM":
      return { bg: "#FEF3C7", text: "#B45309" };
    default:
      return { bg: "#E2E8F0", text: "#334155" };
  }
}

function formatExpiry(isoDate: string): string {
  const diffMs = new Date(isoDate).getTime() - Date.now();
  if (diffMs <= 0) return "Expired";
  const totalMinutes = Math.floor(diffMs / 60000);
  if (totalMinutes < 60) return `Expires in ${totalMinutes}m`;
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (hours < 24) return mins > 0 ? `Expires in ${hours}h ${mins}m` : `Expires in ${hours}h`;
  return `Expires in ${Math.floor(hours / 24)}d`;
}

function formatTimestamp(isoDate: string): string {
  return new Date(isoDate).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function resolveMediaUrl(rawUrl?: string | null): string | null {
  if (!rawUrl || typeof rawUrl !== "string") {
    return null;
  }

  const base = API_BASE_URL.replace(/\/+$/, "");

  // Relative path like /media/reports/...
  if (rawUrl.startsWith("/")) {
    return `${base}${rawUrl}`;
  }

  // Full URL pointing to a local host or http:// behind an https:// tunnel
  const mediaIndex = rawUrl.indexOf("/media/");
  if (mediaIndex !== -1) {
    return `${base}${rawUrl.slice(mediaIndex)}`;
  }

  return rawUrl;
}

export default function ReportDetailScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { id } = useLocalSearchParams<{ id: string }>();
  const reportId = Array.isArray(id) ? id[0] : id;

  const [report, setReport] = useState<ReportDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadReport = useCallback(async () => {
    if (!reportId) {
      setError("Missing report ID.");
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await api.getReportDetail(reportId);
      setReport(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load report.");
    } finally {
      setLoading(false);
    }
  }, [reportId]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  const handleOpenInMaps = () => {
    if (!report) return;
    const url = Platform.select({
      ios: `https://maps.apple.com/?ll=${report.latitude},${report.longitude}&q=${encodeURIComponent(report.title)}`,
      default: `https://www.google.com/maps/search/?api=1&query=${report.latitude},${report.longitude}`,
    });
    if (url) {
      Linking.openURL(url).catch(() => {
        Alert.alert("Error", "Could not open the Maps app.");
      });
    }
  };

  const handleDelete = () => {
    if (!report) return;
    Alert.alert(
      "Delete Report?",
      "This removes the report permanently from Tiradar.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            setDeleting(true);
            try {
              await api.deleteReport(report.id);
              router.back();
            } catch (err) {
              Alert.alert(
                "Could not delete",
                err instanceof Error ? err.message : "Please try again."
              );
              setDeleting(false);
            }
          },
        },
      ]
    );
  };

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </View>
    );
  }

  if (error || !report) {
    return (
      <View style={styles.centered}>
        <Ionicons name="alert-circle-outline" size={40} color="#B91C1C" />
        <Text style={styles.errorTitle}>Could not load report</Text>
        <Text style={styles.errorText}>{error ?? "Report not found."}</Text>
        <Pressable style={styles.primaryButton} onPress={loadReport}>
          <Text style={styles.primaryButtonText}>Try Again</Text>
        </Pressable>
      </View>
    );
  }

  const statusColors = getStatusColors(report.status);
  const severityColors = getSeverityColors(report.severity);
  const canDelete = Boolean(
    user && (user.username === report.reporter_username || user.is_staff)
  );
  const confidencePct = Math.round(
    report.confidence_score <= 1
      ? report.confidence_score * 100
      : report.confidence_score
  );

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
    >
      {/* Header Card */}
      <View style={styles.card}>
        <View style={styles.badgeRow}>
          <View style={[styles.pill, { backgroundColor: statusColors.bg }]}>
            <Text style={[styles.pillText, { color: statusColors.text }]}>
              {report.status}
            </Text>
          </View>
          <View style={[styles.pill, { backgroundColor: severityColors.bg }]}>
            <Text style={[styles.pillText, { color: severityColors.text }]}>
              {report.severity}
            </Text>
          </View>
          <View style={styles.freshPill}>
            <View
              style={[
                styles.freshDot,
                { backgroundColor: report.is_fresh ? "#10B981" : "#94A3B8" },
              ]}
            />
            <Text style={styles.freshText}>
              {formatExpiry(report.expires_at)}
            </Text>
          </View>
        </View>

        {/* Photo Gallery */}
      {report.photos && report.photos.length > 0 ? (
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>
            {report.photos.length === 1
              ? "Photo Evidence"
              : `Photos (${report.photos.length})`}
          </Text>
          {report.photos.length === 1 ? (
            report.photos.map((photo) => {
              const resolvedUrl = resolveMediaUrl(photo?.url);
              if (!resolvedUrl) {
                console.warn("[Photo Missing URL]", photo);
                return (
                  <Text key={photo.id} style={styles.promptNote}>
                    Photo record exists, but no image URL was returned.
                  </Text>
                );
              }
              return (
                <Image
                  key={photo.id}
                  source={{ uri: resolvedUrl }}
                  style={styles.singlePhoto}
                  resizeMode="cover"
                  onError={(e) =>
                    console.warn("[Photo Load Error]", {
                      rawUrl: photo.url,
                      resolvedUrl,
                      error: e.nativeEvent.error,
                    })
                  }
                />
              );
            })
          ) : (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.photoGalleryRow}
            >
              {report.photos.map((photo) => {
                const resolvedUrl = resolveMediaUrl(photo?.url);
                if (!resolvedUrl) {
                  console.warn("[Photo Missing URL]", photo);
                  return null;
                }
                return (
                  <Image
                    key={photo.id}
                    source={{ uri: resolvedUrl }}
                    style={styles.galleryPhoto}
                    resizeMode="cover"
                    onError={(e) =>
                      console.warn("[Photo Load Error]", {
                        rawUrl: photo.url,
                        resolvedUrl,
                        error: e.nativeEvent.error,
                      })
                    }
                  />
                );
              })}
            </ScrollView>
          )}
        </View>
      ) : null}

        <Text style={styles.title}>{report.title}</Text>

        <View style={styles.categoryRow}>
          <View
            style={[
              styles.categoryDot,
              { backgroundColor: report.category.color || Colors.primary },
            ]}
          />
          <Text style={styles.categoryText}>
            {report.category.name}
            {report.neighborhood ? ` · ${report.neighborhood.name}` : ""}
          </Text>
        </View>

        {report.description ? (
          <Text style={styles.description}>{report.description}</Text>
        ) : null}

        <View style={styles.metaGrid}>
          <View style={styles.metaLine}>
            <Ionicons name="person-outline" size={15} color={Colors.textMuted} />
            <Text style={styles.metaText}>
              Reported by <Text style={styles.metaBold}>{report.reporter_username}</Text>
            </Text>
          </View>
          <View style={styles.metaLine}>
            <Ionicons name="time-outline" size={15} color={Colors.textMuted} />
            <Text style={styles.metaText}>
              {formatTimestamp(report.created_at)}
            </Text>
          </View>
          {report.address_label ? (
            <View style={styles.metaLine}>
              <Ionicons name="location-outline" size={15} color={Colors.textMuted} />
              <Text style={styles.metaText}>{report.address_label}</Text>
            </View>
          ) : null}
        </View>
      </View>

      {/* Community Verification Stats */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Community Verification</Text>
        <View style={styles.statsRow}>
          <View style={styles.statBox}>
            <Text style={styles.statValue}>{report.confirmation_count}</Text>
            <Text style={styles.statLabel}>Confirmed</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statValue}>{report.dispute_count}</Text>
            <Text style={styles.statLabel}>Disputed</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statValue}>{confidencePct}%</Text>
            <Text style={styles.statLabel}>Confidence</Text>
          </View>
        </View>
        <Text style={styles.promptNote}>
          {report.category.verification_prompt ||
            "On-site proximity confirm / dispute buttons arrive in Phase 5."}
        </Text>
      </View>

      {/* Embedded Mini-Map */}
      <View style={styles.card}>
        <View style={styles.mapHeader}>
          <Text style={styles.sectionTitle}>Exact Location</Text>
          <Text style={styles.coordsText}>
            {report.latitude.toFixed(4)}, {report.longitude.toFixed(4)}
          </Text>
        </View>
        <View style={styles.miniMapWrap}>
          <MapView
            style={styles.miniMap}
            region={{
              latitude: report.latitude,
              longitude: report.longitude,
              latitudeDelta: 0.006,
              longitudeDelta: 0.006,
            }}
            scrollEnabled={false}
            zoomEnabled={false}
            rotateEnabled={false}
            pitchEnabled={false}
          >
            <Marker
              coordinate={{
                latitude: report.latitude,
                longitude: report.longitude,
              }}
              pinColor={report.category.color || Colors.primary}
            />
          </MapView>
        </View>
        <Pressable style={styles.secondaryButton} onPress={handleOpenInMaps}>
          <Ionicons name="navigate-outline" size={16} color={Colors.primary} />
          <Text style={styles.secondaryButtonText}>Open in Maps</Text>
        </Pressable>
      </View>

      {/* Owner-only delete action */}
      {canDelete ? (
        <Pressable
          style={[styles.deleteButton, deleting && styles.buttonDisabled]}
          onPress={handleDelete}
          disabled={deleting}
        >
          {deleting ? (
            <ActivityIndicator color="#B91C1C" />
          ) : (
            <>
              <Ionicons name="trash-outline" size={16} color="#B91C1C" />
              <Text style={styles.deleteButtonText}>Delete Report</Text>
            </>
          )}
        </Pressable>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  centered: {
    flex: 1,
    backgroundColor: Colors.background,
    justifyContent: "center",
    alignItems: "center",
    padding: Spacing.lg,
    gap: Spacing.sm,
  },
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  content: {
    padding: Spacing.md,
    gap: Spacing.md,
    paddingBottom: Spacing.xl,
  },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  badgeRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: Spacing.xs,
  },
  pill: {
    borderRadius: Radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  pillText: {
    fontSize: 11,
    fontWeight: "700",
  },
  freshPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: Colors.background,
    borderRadius: Radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  freshDot: {
    width: 7,
    height: 7,
    borderRadius: Radius.pill,
  },
  freshText: {
    fontSize: 11,
    fontWeight: "600",
    color: Colors.textMuted,
  },
  title: {
    fontSize: 22,
    fontWeight: "700",
    color: Colors.text,
    lineHeight: 28,
  },
  categoryRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  categoryDot: {
    width: 9,
    height: 9,
    borderRadius: Radius.pill,
  },
  categoryText: {
    fontSize: 14,
    fontWeight: "600",
    color: Colors.textMuted,
  },
  description: {
    fontSize: 15,
    color: Colors.text,
    lineHeight: 22,
    marginTop: 2,
  },
  metaGrid: {
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    paddingTop: Spacing.sm,
    marginTop: 2,
    gap: 6,
  },
  metaLine: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  metaText: {
    fontSize: 13,
    color: Colors.textMuted,
  },
  metaBold: {
    fontWeight: "600",
    color: Colors.text,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: Colors.text,
  },
  statsRow: {
    flexDirection: "row",
    gap: Spacing.sm,
  },
  statBox: {
    flex: 1,
    backgroundColor: Colors.background,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingVertical: Spacing.sm,
    alignItems: "center",
  },
  statValue: {
    fontSize: 20,
    fontWeight: "700",
    color: Colors.text,
  },
  statLabel: {
    fontSize: 12,
    color: Colors.textMuted,
    marginTop: 2,
  },
  promptNote: {
    fontSize: 12,
    color: Colors.textMuted,
    lineHeight: 18,
  },
  mapHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  coordsText: {
    fontSize: 12,
    color: Colors.textMuted,
  },
  miniMapWrap: {
    height: 180,
    borderRadius: Radius.md,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: Colors.border,
  },
  miniMap: {
    flex: 1,
  },
  secondaryButton: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 6,
    backgroundColor: Colors.primarySoft,
    borderRadius: Radius.md,
    paddingVertical: 11,
  },
  secondaryButtonText: {
    fontSize: 14,
    fontWeight: "700",
    color: Colors.primary,
  },
  deleteButton: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#FEE2E2",
    borderRadius: Radius.md,
    paddingVertical: 13,
  },
  deleteButtonText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#B91C1C",
  },
  buttonDisabled: {
    opacity: 0.65,
  },
  errorTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: Colors.text,
  },
  errorText: {
    fontSize: 14,
    color: Colors.textMuted,
    textAlign: "center",
  },
  primaryButton: {
    backgroundColor: Colors.primary,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: 12,
    marginTop: Spacing.xs,
  },
  primaryButtonText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "700",
  },
  singlePhoto: {
    width: "100%",
    height: 220,
    borderRadius: Radius.md,
    backgroundColor: Colors.background,
  },
  photoGalleryRow: {
    gap: Spacing.sm,
  },
  galleryPhoto: {
    width: 240,
    height: 190,
    borderRadius: Radius.md,
    backgroundColor: Colors.background,
  },
});