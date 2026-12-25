import React, { useState, useCallback } from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  RefreshControl,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { colors, spacing, radii } from '../theme';
import { APP_CONFIG, REPORT_STATUS } from '../constants';
import { useSession } from '../context/SessionContext';
import { getDashboardStats } from '../services/storageService';
import {
  AppScreen,
  AppHeader,
  AppCard,
  AppText,
  StatusBadge,
  SectionHeader,
  ListRow,
  Divider,
  EmptyState,
  PrimaryButton,
  SecondaryButton,
} from '../components/ui';

function formatStatusLabel(status) {
  switch (status) {
    case REPORT_STATUS.REVIEWED:
      return 'Reviewed';
    case REPORT_STATUS.PENDING_POLICE_REVIEW:
      return 'Police review pending';
    case REPORT_STATUS.GENERATED:
      return 'Generated';
    case REPORT_STATUS.DRAFT:
      return 'Draft';
    default:
      return status || 'Recorded';
  }
}

function MetricTile({ label, value, icon, accent = colors.textPrimary, onPress }) {
  return (
    <TouchableOpacity
      style={styles.metricTile}
      onPress={onPress}
      disabled={!onPress}
      activeOpacity={0.75}
      accessibilityRole={onPress ? 'button' : 'text'}
      accessibilityLabel={`${label}: ${value}`}
    >
      <View style={styles.metricTop}>
        <Ionicons name={icon} size={18} color={colors.textSecondary} />
      </View>
      <AppText variant="screenTitle" color={accent} tabular style={styles.metricValue}>
        {value}
      </AppText>
      <AppText variant="meta" style={styles.metricLabel}>
        {label}
      </AppText>
    </TouchableOpacity>
  );
}

export default function DashboardScreen({ navigation }) {
  const { session, isPolice } = useSession();
  const [stats, setStats] = useState(null);
  const [filter, setFilter] = useState('all'); // 'all' | 'police' | 'citizen'
  const [refreshing, setRefreshing] = useState(false);

  const loadStats = async () => {
    const s = await getDashboardStats();
    setStats(s);
  };

  useFocusEffect(
    useCallback(() => {
      loadStats();
    }, [])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await loadStats();
    setRefreshing(false);
  };

  const s = stats || {
    totalReports: 0,
    integrityVerified: 0,
    pendingReview: 0,
    insuranceClaims: 0,
    reports: [],
  };

  const filteredReports = (s.reports || []).filter((r) => {
    if (filter === 'police') return r.reportingMode === 'police';
    if (filter === 'citizen') return r.reportingMode !== 'police';
    return true;
  });

  return (
    <AppScreen
      scroll
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={onRefresh}
          tintColor={colors.authority}
          colors={[colors.authority]}
        />
      }
      header={
        <AppHeader
          title="Incident dashboard"
          subtitle="Local device records"
          onBack={() => navigation.goBack()}
        />
      }
    >
      {/* Active Session Summary */}
      <AppCard style={styles.sectionGap}>
        <View style={styles.sessionRow}>
          <StatusBadge
            label={isPolice ? 'Police authority · Demo mode' : 'Citizen mode'}
            tone={isPolice ? 'authority' : 'neutral'}
            icon={isPolice ? 'shield-outline' : 'person-outline'}
          />
        </View>
        <AppText variant="cardTitle" style={styles.sessionTitle}>
          {isPolice
            ? `Badge ${session?.badgeNumber || 'admin'} · ${session?.officerDisplayName || 'Demo officer'}`
            : 'Local incident overview'}
        </AppText>
        <AppText variant="supporting" style={styles.sessionMeta}>
          Records below are stored locally on this device. Pull down to refresh counts.
        </AppText>
      </AppCard>

      {/* Real Local Metric Tiles (2x2) */}
      <View style={styles.sectionGap}>
        <SectionHeader title="Local summary" meta="Stored on device" />
        <View style={styles.metricGrid}>
          <MetricTile
            label="Total reports"
            value={s.totalReports}
            icon="document-text-outline"
            accent={colors.textPrimary}
            onPress={() => setFilter('all')}
          />
          <MetricTile
            label="Integrity verified"
            value={s.integrityVerified}
            icon="shield-checkmark-outline"
            accent={colors.success}
            onPress={() => navigation.navigate('EvidenceIntegrity')}
          />
          <MetricTile
            label="Pending review"
            value={s.pendingReview}
            icon="time-outline"
            accent={s.pendingReview > 0 ? colors.warning : colors.textPrimary}
            onPress={() => setFilter('all')}
          />
          <MetricTile
            label="Insurance drafts"
            value={s.insuranceClaims}
            icon="medkit-outline"
            accent={colors.authority}
            onPress={() => navigation.navigate('InsuranceClaim')}
          />
        </View>
      </View>

      {/* Quick Operational Links */}
      <View style={styles.sectionGap}>
        <SectionHeader title="Operations" />
        <AppCard padding={0}>
          <ListRow
            icon="videocam-outline"
            iconColor={colors.authority}
            title="Record incident"
            subtitle="Start video capture and GPS logging"
            onPress={() => navigation.navigate('Capture')}
          />
          <ListRow
            icon="shield-checkmark-outline"
            iconColor={colors.success}
            title="Evidence integrity"
            subtitle="Recalculate local SHA-256 hashes"
            onPress={() => navigation.navigate('EvidenceIntegrity')}
          />
          <ListRow
            icon="document-outline"
            iconColor={colors.textSecondary}
            title="Insurance drafts"
            subtitle="Prepare local demonstration claim drafts"
            onPress={() => navigation.navigate('InsuranceClaim')}
            last
          />
        </AppCard>
      </View>

      {/* Incident List & Role Filter */}
      <View style={styles.sectionGap}>
        <SectionHeader title="Incident reports" meta={`${filteredReports.length} shown`} />

        <View style={styles.filterBar} accessibilityRole="tablist">
          {[
            { id: 'all', label: 'All' },
            { id: 'police', label: 'Police' },
            { id: 'citizen', label: 'Citizen' },
          ].map((f) => {
            const active = filter === f.id;
            return (
              <TouchableOpacity
                key={f.id}
                style={[styles.filterTab, active && styles.filterTabActive]}
                onPress={() => setFilter(f.id)}
                activeOpacity={0.75}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
              >
                <AppText
                  variant="meta"
                  color={active ? colors.authority : colors.textSecondary}
                  style={active ? styles.filterLabelActive : undefined}
                >
                  {f.label}
                </AppText>
              </TouchableOpacity>
            );
          })}
        </View>

        {filteredReports.length === 0 ? (
          <EmptyState
            icon="document-text-outline"
            title="No incident reports found"
            message={
              filter === 'all'
                ? 'Record a road incident to view reports, SHA-256 hashes, and audit timelines here.'
                : `No ${filter} mode incident reports are stored on this device yet.`
            }
            action={
              <PrimaryButton
                title="Record incident"
                icon="videocam-outline"
                onPress={() => navigation.navigate('Capture')}
              />
            }
          />
        ) : (
          <View style={styles.reportList}>
            {filteredReports.map((report) => {
              const repPolice = report.reportingMode === 'police';
              return (
                <AppCard key={report.referenceNumber}>
                  <TouchableOpacity
                    onPress={() => navigation.navigate('FIR', { fir: report })}
                    activeOpacity={0.75}
                  >
                    <View style={styles.reportTop}>
                      <AppText variant="monoStrong" tabular>
                        {report.referenceNumber}
                      </AppText>
                      <StatusBadge
                        label={
                          repPolice
                            ? `Police · ${report.officerBadgeNumber || 'Demo'}`
                            : 'Citizen'
                        }
                        tone={repPolice ? 'authority' : 'neutral'}
                      />
                    </View>

                    <AppText variant="cardTitle" style={styles.reportTitle}>
                      {report.incidentType || 'Road incident'}
                    </AppText>
                    <AppText variant="supporting" numberOfLines={1} style={styles.reportSub}>
                      {report.severity || 'Medium'} priority · {formatStatusLabel(report.status)}
                    </AppText>
                    <AppText variant="meta" numberOfLines={1} style={styles.reportAddr}>
                      {report.location?.address || 'Location recorded'}
                    </AppText>
                  </TouchableOpacity>

                  <Divider style={styles.reportDivider} />

                  <View style={styles.reportActions}>
                    <PrimaryButton
                      title="Open report"
                      compact
                      style={styles.reportBtn}
                      onPress={() => navigation.navigate('FIR', { fir: report })}
                    />
                    <SecondaryButton
                      title="Timeline"
                      compact
                      style={styles.reportBtn}
                      onPress={() => navigation.navigate('Timeline', { fir: report })}
                    />
                  </View>
                </AppCard>
              );
            })}
          </View>
        )}
      </View>

      <AppText variant="meta" style={styles.footerText}>
        SAHAAS v{APP_CONFIG.version} · Local device storage
      </AppText>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  sectionGap: {
    marginBottom: spacing[24],
  },
  sessionRow: {
    marginBottom: spacing[8],
  },
  sessionTitle: {
    marginBottom: spacing[4],
  },
  sessionMeta: {
    marginTop: 2,
  },
  metricGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing[12],
  },
  metricTile: {
    width: '48%',
    flexGrow: 1,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.card,
    padding: spacing[16],
  },
  metricTop: {
    marginBottom: spacing[8],
  },
  metricValue: {
    fontSize: 28,
    lineHeight: 34,
  },
  metricLabel: {
    marginTop: spacing[4],
  },
  filterBar: {
    flexDirection: 'row',
    backgroundColor: colors.surfaceSecondary,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.input,
    padding: 4,
    marginBottom: spacing[12],
  },
  filterTab: {
    flex: 1,
    minHeight: 38,
    borderRadius: radii.badge,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterTabActive: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  filterLabelActive: {
    fontWeight: '600',
  },
  reportList: {
    gap: spacing[12],
  },
  reportTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing[8],
  },
  reportTitle: {
    marginTop: spacing[8],
  },
  reportSub: {
    marginTop: 2,
  },
  reportAddr: {
    marginTop: 2,
  },
  reportDivider: {
    marginVertical: spacing[12],
  },
  reportActions: {
    flexDirection: 'row',
    gap: spacing[8],
  },
  reportBtn: {
    flex: 1,
  },
  footerText: {
    textAlign: 'center',
    marginTop: spacing[4],
  },
});
