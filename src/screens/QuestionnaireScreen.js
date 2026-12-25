import React, { useState } from 'react';
import { View, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { STRINGS } from '../constants';
import { colors, radii } from '../theme';
import {
  AppScreen,
  AppHeader,
  AppCard,
  AppText,
  FormField,
  PrimaryButton,
  Notice,
  MetadataRow,
} from '../components/ui';

/**
 * QuestionnaireScreen — Clean Structured Field Form (Section 12.7).
 * Preserves all 4 questions, validation, state, and exact navigation payload.
 */
export default function QuestionnaireScreen({ navigation, route }) {
  const { language, videoUri, videoUrl, videoMetadata, location, timestamp, capturedAtIso, duration } =
    route.params || {};
  const t = STRINGS[language] || STRINGS.en;

  const [injured, setInjured] = useState(null);
  const [vehicleNumber, setVehicleNumber] = useState('');
  const [peopleCount, setPeopleCount] = useState(1);
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const isReady = injured !== null && description.trim().length > 5;
  const answeredCount = [
    injured !== null,
    vehicleNumber.trim().length > 0,
    peopleCount >= 1,
    description.trim().length > 5,
  ].filter(Boolean).length;

  const handleAnalyze = () => {
    if (!isReady || submitting) return;
    setSubmitting(true);
    navigation.navigate('Analysis', {
      language,
      videoUri,
      videoUrl,
      videoMetadata,
      location,
      timestamp,
      capturedAtIso,
      duration,
      answers: {
        injured,
        vehicleNumber: vehicleNumber.trim().toUpperCase(),
        peopleCount,
        description: description.trim(),
      },
    });
    setTimeout(() => setSubmitting(false), 600);
  };

  return (
    <AppScreen
      scroll
      keyboard
      paddingHorizontal={20}
      header={
        <AppHeader
          title="Incident details"
          subtitle={`${answeredCount} of 4 fields entered`}
          onBack={() => navigation.goBack()}
        />
      }
      footer={
        <View>
          <PrimaryButton
            title={language !== 'en' && t.analyzeAI ? t.analyzeAI : 'Analyse incident'}
            onPress={handleAnalyze}
            disabled={!isReady || submitting}
            loading={submitting}
          />
          {!isReady ? (
            <AppText variant="meta" style={styles.footerHint}>
              Answer the injury question and enter a brief description to continue.
            </AppText>
          ) : null}
        </View>
      }
    >
      {/* Question 1 — Injuries (Accessible Radio Selection Rows) */}
      <AppCard style={styles.card}>
        <AppText variant="formLabel" style={styles.questionTitle}>
          1. {t.question1 || 'Is anyone injured?'}
        </AppText>
        <AppText variant="meta" style={styles.questionMeta}>
          Required
        </AppText>

        <View style={styles.radioGroup}>
          <TouchableOpacity
            style={[styles.radioRow, injured === true && styles.radioRowSelected]}
            onPress={() => setInjured(true)}
            activeOpacity={0.75}
            accessibilityRole="radio"
            accessibilityState={{ selected: injured === true }}
          >
            <View style={[styles.radioOuter, injured === true && styles.radioOuterSelected]}>
              {injured === true ? <View style={styles.radioInner} /> : null}
            </View>
            <View style={{ flex: 1 }}>
              <AppText variant="bodyMedium">{t.yes || 'Yes'}</AppText>
              <AppText variant="meta">Injuries reported or medical help needed</AppText>
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.radioRow, injured === false && styles.radioRowSelected]}
            onPress={() => setInjured(false)}
            activeOpacity={0.75}
            accessibilityRole="radio"
            accessibilityState={{ selected: injured === false }}
          >
            <View style={[styles.radioOuter, injured === false && styles.radioOuterSelected]}>
              {injured === false ? <View style={styles.radioInner} /> : null}
            </View>
            <View style={{ flex: 1 }}>
              <AppText variant="bodyMedium">{t.no || 'No'}</AppText>
              <AppText variant="meta">No visible injuries reported</AppText>
            </View>
          </TouchableOpacity>
        </View>

        {injured === true ? (
          <Notice
            tone="warning"
            message="SoteAI will prioritise medical guidance. For immediate emergency medical care, call 108 or 112."
            style={{ marginTop: 12 }}
          />
        ) : null}
      </AppCard>

      {/* Question 2 — Vehicle Number */}
      <AppCard style={styles.card}>
        <FormField
          label={`2. ${t.question2 || 'Vehicle registration number (optional)'}`}
          value={vehicleNumber}
          onChangeText={setVehicleNumber}
          placeholder={t.enterVehicle || 'e.g. TS 09 AB 1234'}
          autoCapitalize="characters"
          autoCorrect={false}
          returnKeyType="done"
          helperText="Leave blank if no vehicle registration is visible."
        />
      </AppCard>

      {/* Question 3 — People Involved */}
      <AppCard style={styles.card}>
        <AppText variant="formLabel">
          3. {t.question3 || 'Number of people involved'}
        </AppText>
        <View style={styles.counterRow}>
          <TouchableOpacity
            style={styles.counterBtn}
            onPress={() => setPeopleCount((p) => Math.max(1, p - 1))}
            activeOpacity={0.75}
            accessibilityRole="button"
            accessibilityLabel="Decrease people count"
          >
            <Ionicons name="remove-outline" size={22} color={colors.textPrimary} />
          </TouchableOpacity>

          <View style={styles.counterDisplay}>
            <AppText variant="screenTitle" tabular>
              {peopleCount}
            </AppText>
            <AppText variant="meta">
              {peopleCount === 1 ? 'person' : 'people'}
            </AppText>
          </View>

          <TouchableOpacity
            style={styles.counterBtn}
            onPress={() => setPeopleCount((p) => Math.min(99, p + 1))}
            activeOpacity={0.75}
            accessibilityRole="button"
            accessibilityLabel="Increase people count"
          >
            <Ionicons name="add-outline" size={22} color={colors.textPrimary} />
          </TouchableOpacity>
        </View>
      </AppCard>

      {/* Question 4 — Incident Description */}
      <AppCard style={styles.card}>
        <FormField
          label={`4. ${t.question4 || 'Describe what happened'}`}
          value={description}
          onChangeText={setDescription}
          placeholder={t.enterDescription || 'Describe the road incident clearly'}
          multiline
          numberOfLines={4}
          helperText={
            description.trim().length <= 5
              ? `Enter at least 6 characters (${description.trim().length} entered).`
              : `${description.trim().length} characters entered.`
          }
        />
      </AppCard>

      {/* Captured Metadata Summary */}
      <AppCard style={styles.card}>
        <AppText variant="formLabel" style={{ marginBottom: 4 }}>
          Captured metadata
        </AppText>
        <MetadataRow label="Location" value={location?.address || 'Location unavailable'} />
        <MetadataRow label="Timestamp" value={timestamp || 'Recorded on submit'} />
        <MetadataRow
          label="Video"
          value={
            videoUrl
              ? `Uploaded (${duration || 0} s)`
              : videoUri
                ? `Stored on this device (${duration || 0} s)`
                : 'No video attached'
          }
          last
        />
      </AppCard>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  card: {
    marginBottom: 16,
  },
  questionTitle: {
    marginBottom: 2,
  },
  questionMeta: {
    marginBottom: 12,
  },
  radioGroup: {
    gap: 10,
  },
  radioRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radii.input,
    padding: 12,
    minHeight: 54,
    backgroundColor: colors.surface,
  },
  radioRowSelected: {
    borderColor: colors.authority,
    backgroundColor: colors.authoritySoft,
  },
  radioOuter: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOuterSelected: {
    borderColor: colors.authority,
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.authority,
  },
  counterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 14,
  },
  counterBtn: {
    width: 48,
    height: 48,
    borderRadius: radii.input,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surfaceSecondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  counterDisplay: {
    alignItems: 'center',
    minWidth: 88,
  },
  footerHint: {
    marginTop: 8,
    textAlign: 'center',
  },
});
