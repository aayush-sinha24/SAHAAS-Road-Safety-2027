import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  StatusBar,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { CameraView, useCameraPermissions, useMicrophonePermissions } from 'expo-camera';
import * as Location from 'expo-location';
import * as VideoThumbnails from 'expo-video-thumbnails';
import { Ionicons } from '@expo/vector-icons';
import { STRINGS } from '../constants';
import { useSession } from '../context/SessionContext';
import IncidentVideoPlayer, { formatPlaybackClock } from '../components/IncidentVideoPlayer';
import {
  uploadVideoToCloudinary,
  cancelActiveUpload,
  getCloudinaryConfig,
  inspectLocalVideoFile,
} from '../services/videoUploadService';
import { colors, radii, typography } from '../theme';
import {
  AppScreen,
  AppHeader,
  AppCard,
  AppText,
  PrimaryButton,
  SecondaryButton,
  TextButton,
  Notice,
  MetadataRow,
  useSafeInsets,
} from '../components/ui';

const MIN_DURATION = 10;
const MAX_DURATION = 30;

const formatBytes = (bytes) => {
  if (typeof bytes !== 'number' || bytes <= 0) return null;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

export default function CaptureScreen({ navigation, route }) {
  const insets = useSafeInsets();
  const language = route?.params?.language || 'en';
  const { session } = useSession();
  const t = STRINGS[language] || STRINGS.en;

  const [cameraPermission, requestCameraPermission] = useCameraPermissions();
  const [micPermission, requestMicPermission] = useMicrophonePermissions();
  const [location, setLocation] = useState(null);
  const [gpsStatus, setGpsStatus] = useState('acquiring'); // acquiring | ready | unavailable
  const [address, setAddress] = useState('Acquiring location');

  const [isRecording, setIsRecording] = useState(false);
  const [stopping, setStopping] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [facing, setFacing] = useState('back');
  const [showPreview, setShowPreview] = useState(false);
  const [capturedAtIso, setCapturedAtIso] = useState(null);

  // Durable video metadata preserved untouched across retries and navigation
  const [videoUri, setVideoUri] = useState(null);
  const [localFileSize, setLocalFileSize] = useState(null);
  const [localFileName, setLocalFileName] = useState(null);
  const [actualDuration, setActualDuration] = useState(null);
  const [localThumbnailUri, setLocalThumbnailUri] = useState(null);

  // Cloudinary upload state: idle | uploading | done | failed | unconfigured | cancelled
  const [uploadStatus, setUploadStatus] = useState('idle');
  const [uploadProgress, setUploadProgress] = useState(null);
  const [uploadError, setUploadError] = useState('');
  const [cloudinaryResult, setCloudinaryResult] = useState(null);

  const cameraRef = useRef(null);
  const timerRef = useRef(null);
  const isRecordingRef = useRef(false);
  const stopRequestedRef = useRef(false);
  const recordingPromiseRef = useRef(null);
  const uploadingRef = useRef(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    setupPermissionsAndLocation();

    return () => {
      mountedRef.current = false;
      clearInterval(timerRef.current);
      if (isRecordingRef.current) {
        try {
          cameraRef.current?.stopRecording();
        } catch {
          // ignore on unmount
        }
      }
    };
  }, []);

  const setupPermissionsAndLocation = async () => {
    try {
      if (!cameraPermission?.granted) await requestCameraPermission();
      if (!micPermission?.granted) await requestMicPermission();
    } catch {
      // Handled via permission screen
    }

    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        if (mountedRef.current) {
          setGpsStatus('unavailable');
          setAddress('Location permission denied');
          setLocation(null);
        }
        return;
      }

      const loc = await Promise.race([
        Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
        new Promise((_, reject) => setTimeout(() => reject(new Error('GPS timeout')), 10000)),
      ]);

      if (loc?.coords && mountedRef.current) {
        setLocation({
          latitude: loc.coords.latitude,
          longitude: loc.coords.longitude,
          accuracy: loc.coords.accuracy,
        });
        setGpsStatus('ready');

        try {
          const geocoded = await Location.reverseGeocodeAsync({
            latitude: loc.coords.latitude,
            longitude: loc.coords.longitude,
          });
          if (geocoded?.length > 0 && mountedRef.current) {
            const g = geocoded[0];
            const parts = [g.street || g.name, g.district || g.subregion, g.city || g.region].filter(Boolean);
            setAddress(
              parts.length > 0
                ? parts.join(', ')
                : `${loc.coords.latitude.toFixed(5)}, ${loc.coords.longitude.toFixed(5)}`
            );
          } else if (mountedRef.current) {
            setAddress(`${loc.coords.latitude.toFixed(5)}, ${loc.coords.longitude.toFixed(5)}`);
          }
        } catch {
          if (mountedRef.current) {
            setAddress(`${loc.coords.latitude.toFixed(5)}, ${loc.coords.longitude.toFixed(5)}`);
          }
        }
      }
    } catch {
      if (mountedRef.current) {
        setGpsStatus('unavailable');
        setLocation(null);
        setAddress('Location unavailable');
      }
    }
  };

  const finalizeRecording = async (uri) => {
    clearInterval(timerRef.current);
    isRecordingRef.current = false;
    stopRequestedRef.current = false;
    recordingPromiseRef.current = null;

    if (!mountedRef.current) return;
    setIsRecording(false);
    setStopping(false);

    if (!uri) {
      Alert.alert(
        'Recording not saved',
        'Camera did not return a video file. Record again or continue without video.'
      );
      return;
    }

    const meta = inspectLocalVideoFile(uri);
    if (!meta.exists || meta.size === 0) {
      Alert.alert(
        'Incomplete recording',
        meta.error || 'The recorded video file is empty or missing. Try recording again.'
      );
      return;
    }

    const nowIso = new Date().toISOString();
    setCapturedAtIso(nowIso);
    setVideoUri(uri);
    setLocalFileSize(meta.size);
    setLocalFileName(meta.name);
    setActualDuration(null);
    setCloudinaryResult(null);
    setUploadStatus('idle');
    setUploadProgress(null);
    setUploadError('');
    setShowPreview(true);

    try {
      const thumb = await VideoThumbnails.getThumbnailAsync(uri, { time: 500, quality: 0.7 });
      if (thumb?.uri && mountedRef.current) {
        setLocalThumbnailUri(thumb.uri);
      }
    } catch {
      // Optional thumbnail
    }

    startUpload(uri);
  };

  const startRecording = async () => {
    if (!cameraRef.current || isRecordingRef.current || stopping) return;

    if (!micPermission?.granted) {
      const micRes = await requestMicPermission();
      if (!micRes?.granted) {
        Alert.alert(
          'Microphone permission required',
          'Microphone access is needed to record video with audio. You can also continue without video.'
        );
        return;
      }
    }

    isRecordingRef.current = true;
    stopRequestedRef.current = false;
    setIsRecording(true);
    setStopping(false);
    setElapsed(0);
    setVideoUri(null);
    setLocalThumbnailUri(null);
    setCloudinaryResult(null);
    setActualDuration(null);
    setUploadStatus('idle');
    setUploadProgress(null);
    setUploadError('');

    timerRef.current = setInterval(() => {
      setElapsed((prev) => prev + 1);
    }, 1000);

    try {
      const promise = cameraRef.current.recordAsync({ maxDuration: MAX_DURATION });
      recordingPromiseRef.current = promise;
      const recorded = await promise;
      await finalizeRecording(recorded?.uri || null);
    } catch (e) {
      clearInterval(timerRef.current);
      isRecordingRef.current = false;
      stopRequestedRef.current = false;
      recordingPromiseRef.current = null;
      if (!mountedRef.current) return;
      setIsRecording(false);
      setStopping(false);
      Alert.alert(
        'Recording error',
        `Unable to record video on this device (${e?.message || 'camera error'}). Try again or continue without video.`
      );
    }
  };

  const stopRecording = () => {
    if (!isRecordingRef.current || stopRequestedRef.current) return;
    stopRequestedRef.current = true;
    setStopping(true);
    clearInterval(timerRef.current);
    try {
      cameraRef.current?.stopRecording();
    } catch {
      stopRequestedRef.current = false;
      setStopping(false);
    }
  };

  const startUpload = async (uri) => {
    if (!uri || uploadingRef.current) return;
    if (cloudinaryResult?.secureUrl) return;

    const cfg = getCloudinaryConfig();
    if (!cfg.configured) {
      setUploadStatus('unconfigured');
      setUploadProgress(null);
      setUploadError('Cloud upload is not configured. Video is stored on this device.');
      return;
    }

    uploadingRef.current = true;
    setUploadStatus('uploading');
    setUploadProgress(null);
    setUploadError('');

    try {
      const result = await uploadVideoToCloudinary(uri, {
        reportingMode: session?.role || 'citizen',
        onProgress: ({ percent }) => {
          if (mountedRef.current) setUploadProgress(percent);
        },
      });
      if (!mountedRef.current) return;
      setCloudinaryResult(result);
      setUploadStatus('done');
      setUploadProgress(100);
    } catch (err) {
      if (!mountedRef.current) return;
      if (__DEV__) {
        console.warn('[CaptureScreen] Video upload status:', err?.code || err?.message);
      }
      setCloudinaryResult(null);
      if (err?.code === 'CLOUDINARY_NOT_CONFIGURED') {
        setUploadStatus('unconfigured');
      } else if (err?.code === 'UPLOAD_CANCELLED') {
        setUploadStatus('cancelled');
      } else {
        setUploadStatus('failed');
      }
      setUploadProgress(null);
      setUploadError(
        err?.message || 'Upload failed. Original video remains stored on this device.'
      );
    } finally {
      uploadingRef.current = false;
    }
  };

  const handleCancelUpload = () => {
    if (!videoUri) return;
    cancelActiveUpload(videoUri);
  };

  const handleRerecord = () => {
    if (uploadStatus === 'uploading') return;
    setShowPreview(false);
    setVideoUri(null);
    setLocalThumbnailUri(null);
    setCloudinaryResult(null);
    setActualDuration(null);
    setLocalFileSize(null);
    setLocalFileName(null);
    setElapsed(0);
    setUploadStatus('idle');
    setUploadProgress(null);
    setUploadError('');
  };

  const goToQuestionnaire = (includeVideo = true) => {
    if (uploadStatus === 'uploading') return;

    const refDate = capturedAtIso ? new Date(capturedAtIso) : new Date();
    const formattedTimestamp = refDate.toLocaleString('en-IN', {
      dateStyle: 'full',
      timeStyle: 'medium',
      timeZone: 'Asia/Kolkata',
    });

    const resolvedDuration = includeVideo
      ? (cloudinaryResult?.duration || actualDuration || (elapsed > 0 ? elapsed : null))
      : null;

    const videoMetadata = includeVideo && videoUri
      ? {
          videoUri,
          videoUrl: cloudinaryResult?.secureUrl || null,
          cloudinarySecureUrl: cloudinaryResult?.secureUrl || null,
          cloudinaryPublicId: cloudinaryResult?.publicId || null,
          videoThumbnailUrl: cloudinaryResult?.thumbnailUrl || null,
          localThumbnailUri: localThumbnailUri || null,
          videoDuration: resolvedDuration,
          videoLocalDuration: actualDuration,
          videoCloudDuration: cloudinaryResult?.duration || null,
          videoFileSize: cloudinaryResult?.bytes || localFileSize || null,
          videoFormat: cloudinaryResult?.format || 'mp4',
          videoFileName: cloudinaryResult?.fileName || localFileName || 'sahaas_incident.mp4',
          videoUploadStatus: cloudinaryResult?.secureUrl
            ? 'uploaded'
            : uploadStatus === 'unconfigured'
              ? 'unconfigured'
              : uploadStatus === 'failed' || uploadStatus === 'cancelled'
                ? 'failed'
                : 'local_only',
        }
      : {
          videoUri: null,
          videoUrl: null,
          cloudinarySecureUrl: null,
          cloudinaryPublicId: null,
          videoThumbnailUrl: null,
          localThumbnailUri: null,
          videoDuration: null,
          videoLocalDuration: null,
          videoCloudDuration: null,
          videoFileSize: null,
          videoFormat: null,
          videoFileName: null,
          videoUploadStatus: 'none',
        };

    navigation.navigate('Questionnaire', {
      language,
      videoUri: videoMetadata.videoUri,
      videoUrl: videoMetadata.videoUrl,
      videoMetadata,
      location: location
        ? { ...location, address }
        : { latitude: null, longitude: null, address },
      timestamp: formattedTimestamp,
      capturedAtIso: refDate.toISOString(),
      duration: resolvedDuration || 0,
    });
  };

  const formatTimer = (s) =>
    `${Math.floor(s / 60).toString().padStart(2, '0')}:${(s % 60).toString().padStart(2, '0')}`;

  // Permission Checking State
  if (!cameraPermission) {
    return (
      <AppScreen header={<AppHeader title="Record incident" onBack={() => navigation.goBack()} />}>
        <View style={styles.permCenter}>
          <ActivityIndicator size="small" color={colors.authority} />
          <AppText variant="supporting" style={{ marginTop: 12 }}>
            Checking camera permission
          </AppText>
        </View>
      </AppScreen>
    );
  }

  // Permission Denied / Request State
  if (!cameraPermission.granted) {
    return (
      <AppScreen
        scroll
        paddingHorizontal={24}
        header={<AppHeader title="Record incident" onBack={() => navigation.goBack()} />}
      >
        <AppCard padding={20} style={styles.permCard}>
          <Ionicons name="camera-outline" size={28} color={colors.authority} />
          <AppText variant="sectionHeading" style={{ marginTop: 12 }}>
            Camera access required
          </AppText>
          <AppText variant="body" color={colors.textSecondary} style={{ marginTop: 6 }}>
            Allow camera access to record geo-tagged incident video, or continue directly to the incident details form.
          </AppText>

          <PrimaryButton
            title="Allow camera access"
            onPress={requestCameraPermission}
            style={{ marginTop: 20 }}
          />
          <SecondaryButton
            title="Continue without video"
            onPress={() => goToQuestionnaire(false)}
            style={{ marginTop: 10 }}
          />
        </AppCard>
      </AppScreen>
    );
  }

  // 12.6 Recorded Video Preview (Light Evidence Review Interface)
  if (showPreview) {
    const durationDisplay = actualDuration
      ? formatPlaybackClock(actualDuration)
      : elapsed > 0
        ? formatTimer(elapsed)
        : 'Checking';
    const sizeDisplay = formatBytes(cloudinaryResult?.bytes || localFileSize) || 'Unavailable';
    const formatDisplay = (cloudinaryResult?.format || 'MP4').toUpperCase();

    return (
      <AppScreen
        scroll
        paddingHorizontal={20}
        header={
          <AppHeader
            title="Incident video"
            subtitle={`${durationDisplay} · ${sizeDisplay} · ${formatDisplay}`}
            onBack={handleRerecord}
            backLabel="Return to camera"
          />
        }
        footer={
          <View style={styles.previewFooter}>
            <PrimaryButton
              title={
                uploadStatus === 'uploading'
                  ? 'Uploading video'
                  : 'Continue'
              }
              onPress={() => goToQuestionnaire(true)}
              disabled={uploadStatus === 'uploading'}
              loading={uploadStatus === 'uploading'}
            />
            <SecondaryButton
              title="Re-record"
              onPress={handleRerecord}
              disabled={uploadStatus === 'uploading'}
              style={{ marginTop: 10 }}
            />
          </View>
        }
      >
        {/* Functional Evidence Video Player (expo-video) */}
        <IncidentVideoPlayer
          sourceUri={videoUri}
          height={230}
          label={localFileName || 'Recorded incident video'}
          onDurationLoaded={(dur) => setActualDuration(dur)}
        />

        {/* Upload Status Notice */}
        <View style={styles.uploadBlock}>
          {uploadStatus === 'uploading' ? (
            <Notice
              tone="info"
              icon="cloud-upload-outline"
              title={
                typeof uploadProgress === 'number'
                  ? `Uploading video (${uploadProgress}%)`
                  : 'Uploading video'
              }
              message="Transferring recorded video to configured cloud storage."
            >
              <View style={styles.progressTrack}>
                <View
                  style={[
                    styles.progressFill,
                    { width: typeof uploadProgress === 'number' ? `${uploadProgress}%` : '40%' },
                  ]}
                />
              </View>
              <View style={styles.noticeAction}>
                <TextButton
                  title="Cancel upload"
                  color={colors.textSecondary}
                  onPress={handleCancelUpload}
                  style={{ minHeight: 36, paddingHorizontal: 0 }}
                />
              </View>
            </Notice>
          ) : null}

          {uploadStatus === 'done' && cloudinaryResult?.secureUrl ? (
            <Notice
              tone="success"
              icon="cloud-done-outline"
              title="Upload complete"
              message="Original video is uploaded and linked to this incident record."
            />
          ) : null}

          {uploadStatus === 'unconfigured' ? (
            <Notice
              tone="neutral"
              icon="phone-portrait-outline"
              title="Video stored on this device"
              message="Cloud upload unavailable because Cloudinary is not configured. The original video remains saved locally."
            />
          ) : null}

          {(uploadStatus === 'failed' || uploadStatus === 'cancelled') ? (
            <Notice
              tone="warning"
              icon="cloud-offline-outline"
              title={uploadStatus === 'cancelled' ? 'Upload cancelled' : 'Cloud upload unavailable'}
              message={`${uploadError || 'Could not upload video.'} Video remains stored on this device.`}
            >
              <View style={styles.noticeAction}>
                <TextButton
                  title="Retry upload"
                  onPress={() => startUpload(videoUri)}
                  style={{ minHeight: 36, paddingHorizontal: 0 }}
                />
              </View>
            </Notice>
          ) : null}
        </View>

        {/* Evidence Metadata Card */}
        <AppCard padding={16} style={styles.metaCard}>
          <MetadataRow label="Duration" value={durationDisplay} />
          <MetadataRow label="File size" value={sizeDisplay} />
          <MetadataRow label="Format" value={formatDisplay} />
          <MetadataRow label="Location" value={address} last />
        </AppCard>
      </AppScreen>
    );
  }

  // 12.5 Live Camera Capture Screen (Near-Black Functional Viewport)
  const canStop = elapsed >= MIN_DURATION && !stopping;

  return (
    <View style={styles.cameraRoot}>
      <StatusBar barStyle="light-content" />

      <CameraView
        ref={cameraRef}
        style={StyleSheet.absoluteFill}
        facing={facing}
        mode="video"
        videoQuality="720p"
        videoBitrate={2500000}
      />

      {/* Functional Top Status Bar */}
      <View style={[styles.cameraTopBar, { paddingTop: Math.max(insets.top, 12) + 8 }]}>
        <TouchableOpacity
          style={styles.cameraIconBtn}
          onPress={() => navigation.goBack()}
          disabled={isRecording}
          accessibilityRole="button"
          accessibilityLabel="Close camera"
        >
          <Ionicons name="arrow-back-outline" size={22} color="#FFFFFF" />
        </TouchableOpacity>

        <View style={styles.cameraStatusPill}>
          <View style={styles.cameraStatusRow}>
            <Ionicons
              name={gpsStatus === 'ready' ? 'location-outline' : 'alert-circle-outline'}
              size={14}
              color={gpsStatus === 'ready' ? '#A7E3C5' : '#F6D394'}
            />
            <Text style={styles.cameraAddressText} numberOfLines={1}>
              {address}
            </Text>
          </View>
          {location ? (
            <Text style={styles.cameraCoordText}>
              {location.latitude.toFixed(5)}, {location.longitude.toFixed(5)}
            </Text>
          ) : null}
        </View>

        <TouchableOpacity
          style={styles.cameraIconBtn}
          onPress={() => setFacing((f) => (f === 'back' ? 'front' : 'back'))}
          disabled={isRecording}
          accessibilityRole="button"
          accessibilityLabel="Switch camera"
        >
          <Ionicons name="camera-reverse-outline" size={22} color="#FFFFFF" />
        </TouchableOpacity>
      </View>

      {/* Functional Bottom Controls */}
      <View style={[styles.cameraBottomBar, { paddingBottom: Math.max(insets.bottom, 16) + 12 }]}>
        {isRecording ? (
          <View style={styles.recStatusPill}>
            <View style={styles.recDot} />
            <Text style={styles.recClock}>
              {formatTimer(elapsed)} / {formatTimer(MAX_DURATION)}
            </Text>
            {stopping ? (
              <Text style={styles.recSubNote}>Saving</Text>
            ) : elapsed < MIN_DURATION ? (
              <Text style={styles.recSubNote}>Min {MIN_DURATION}s</Text>
            ) : null}
          </View>
        ) : (
          <Text style={styles.cameraHintText}>
            Record {MIN_DURATION}–{MAX_DURATION} seconds of scene evidence
          </Text>
        )}

        <View style={styles.shutterRow}>
          {!isRecording ? (
            <TouchableOpacity
              style={styles.shutterOuter}
              onPress={startRecording}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel="Start recording"
            >
              <View style={styles.shutterRecordInner} />
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={[styles.shutterOuter, !canStop && { opacity: 0.55 }]}
              onPress={canStop ? stopRecording : undefined}
              disabled={!canStop}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel="Stop recording"
            >
              {stopping ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <View style={styles.shutterStopInner} />
              )}
            </TouchableOpacity>
          )}
        </View>

        {!isRecording ? (
          <TouchableOpacity
            style={styles.skipVideoBtn}
            onPress={() => goToQuestionnaire(false)}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel="Continue without video"
          >
            <Text style={styles.skipVideoText}>Continue without video</Text>
          </TouchableOpacity>
        ) : (
          <View style={{ height: 40 }} />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  permCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  permCard: {
    marginTop: 12,
  },
  uploadBlock: {
    marginTop: 16,
  },
  progressTrack: {
    height: 4,
    backgroundColor: colors.authorityBorder,
    borderRadius: 2,
    overflow: 'hidden',
    marginTop: 10,
  },
  progressFill: {
    height: 4,
    backgroundColor: colors.authority,
    borderRadius: 2,
  },
  noticeAction: {
    marginTop: 4,
    alignItems: 'flex-start',
  },
  metaCard: {
    marginTop: 16,
  },
  previewFooter: {
    width: '100%',
  },

  // Live Camera Viewport (strictly functional controls)
  cameraRoot: {
    flex: 1,
    backgroundColor: colors.cameraBg,
    justifyContent: 'space-between',
  },
  cameraTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    gap: 10,
  },
  cameraIconBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: colors.mediaControlSurface,
    borderWidth: 1,
    borderColor: colors.mediaBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cameraStatusPill: {
    flex: 1,
    backgroundColor: colors.mediaControlSurface,
    borderWidth: 1,
    borderColor: colors.mediaBorder,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  cameraStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  cameraAddressText: {
    ...typography.meta,
    color: '#FFFFFF',
    flex: 1,
  },
  cameraCoordText: {
    ...typography.mono,
    fontSize: 11,
    color: '#CBD2D9',
    marginTop: 2,
  },
  cameraBottomBar: {
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 16,
    backgroundColor: colors.mediaOverlay,
    gap: 14,
  },
  recStatusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(16, 20, 24, 0.9)',
    borderWidth: 1,
    borderColor: colors.mediaBorder,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  recDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.emergency,
  },
  recClock: {
    ...typography.monoStrong,
    color: '#FFFFFF',
  },
  recSubNote: {
    ...typography.meta,
    color: '#CBD2D9',
  },
  cameraHintText: {
    ...typography.meta,
    color: '#E1E5E9',
    textAlign: 'center',
  },
  shutterRow: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  shutterOuter: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 3,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  shutterRecordInner: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.emergency,
  },
  shutterStopInner: {
    width: 26,
    height: 26,
    borderRadius: 4,
    backgroundColor: colors.emergency,
  },
  skipVideoBtn: {
    minHeight: 40,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    borderWidth: 1,
    borderColor: colors.mediaBorder,
    justifyContent: 'center',
  },
  skipVideoText: {
    ...typography.meta,
    color: '#FFFFFF',
  },
});
