import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { API_BASE_URL } from "../../config/env";
import { Colors, Radius, Spacing } from "../../constants/theme";
import { api } from "../../services/apiClient";
import type { ReportCategory } from "../../types/api";

function formatTtl(minutes: number): string {
  if (minutes < 60) return `${minutes}m TTL`;
  const hours = Math.round(minutes / 60);
  return `${hours}h TTL`;
}

export default function FeedScreen() {
  const [categories, setCategories] = useState<ReportCategory[]>([]);
  const [isHealthy, setIsHealthy] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async (isPullRefresh = false) => {
    if (isPullRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError(null);

    try {
      const [, categoryData] = await Promise.all([
        api.getHealth(),
        api.getCategories(),
      ]);
      setIsHealthy(true);
      setCategories(categoryData);
    } catch (err) {
      setIsHealthy(false);
      setError(
        err instanceof Error ? err.message : "Failed to load Tiradar API data."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  return (
    <View style={styles.container}>
      <FlatList
        data={categories}
        keyExtractor={(item) => String(item.slug)}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadData(true)}
            tintColor={Colors.primary}
          />
        }
        ListHeaderComponent={
          <View style={styles.statusCard}>
            <View style={styles.statusRow}>
              <View
                style={[
                  styles.statusDot,
                  {
                    backgroundColor:
                      isHealthy === true
                        ? "#10B981"
                        : isHealthy === false
                          ? "#EF4444"
                          : Colors.textMuted,
                  },
                ]}
              />
              <Text style={styles.statusTitle}>
                {isHealthy === true
                  ? `Connected · ${categories.length} Tirana Categories`
                  : isHealthy === false
                    ? "Backend Unreachable"
                    : "Connecting to Django..."}
              </Text>
            </View>
            <Text style={styles.statusUrl}>{API_BASE_URL}</Text>

            {error ? (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{error}</Text>
                <Pressable
                  style={styles.retryButton}
                  onPress={() => loadData()}
                >
                  <Text style={styles.retryButtonText}>Retry Connection</Text>
                </Pressable>
              </View>
            ) : null}
          </View>
        }
        ListEmptyComponent={
          loading ? (
            <ActivityIndicator
              size="large"
              color={Colors.primary}
              style={styles.loader}
            />
          ) : null
        }
        renderItem={({ item }) => (
          <View style={styles.categoryCard}>
            <View
              style={[
                styles.colorStripe,
                { backgroundColor: item.color || Colors.primary },
              ]}
            />
            <View style={styles.cardBody}>
              <View style={styles.cardTopRow}>
                <Text style={styles.categoryName}>{item.name}</Text>
                <View style={styles.ttlBadge}>
                  <Text style={styles.ttlText}>
                    {formatTtl(item.default_ttl_minutes)}
                  </Text>
                </View>
              </View>
              <Text style={styles.categoryDescription}>
                {item.description || item.verification_prompt}
              </Text>
              <Text style={styles.metaText}>
                Verify radius: {item.verification_radius_meters}m · slug:{" "}
                {item.slug}
              </Text>
            </View>
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  listContent: {
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  statusCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
    marginBottom: Spacing.sm,
  },
  statusRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
  },
  statusDot: {
    width: 10,
    height: 10,
    borderRadius: Radius.pill,
  },
  statusTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: Colors.text,
  },
  statusUrl: {
    fontSize: 12,
    color: Colors.textMuted,
    marginTop: Spacing.xs,
  },
  errorBox: {
    marginTop: Spacing.md,
    paddingTop: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    gap: Spacing.sm,
  },
  errorText: {
    fontSize: 13,
    color: "#B91C1C",
    lineHeight: 18,
  },
  retryButton: {
    alignSelf: "flex-start",
    backgroundColor: Colors.primary,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.sm,
  },
  retryButtonText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "600",
  },
  loader: {
    marginTop: Spacing.xl,
  },
  categoryCard: {
    flexDirection: "row",
    backgroundColor: Colors.surface,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: "hidden",
  },
  colorStripe: {
    width: 6,
  },
  cardBody: {
    flex: 1,
    padding: Spacing.md,
    gap: Spacing.xs,
  },
  cardTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: Spacing.sm,
  },
  categoryName: {
    fontSize: 16,
    fontWeight: "700",
    color: Colors.text,
    flexShrink: 1,
  },
  ttlBadge: {
    backgroundColor: Colors.primarySoft,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
    borderRadius: Radius.pill,
  },
  ttlText: {
    fontSize: 11,
    fontWeight: "600",
    color: Colors.primary,
  },
  categoryDescription: {
    fontSize: 13,
    color: Colors.textMuted,
    lineHeight: 18,
  },
  metaText: {
    fontSize: 11,
    color: Colors.textMuted,
    marginTop: 2,
  },
});