import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { VideoView, useVideoPlayer } from 'expo-video';
import { Ionicons } from '@expo/vector-icons';
import { colors, radii, typography } from '../theme';

/**
 * IncidentVideoPlayer — Full-duration evidence video playback using expo-video.
 * Preserves original aspect ratio, actual playback position & duration, seek controls,
 * and clean native player release on unmount.
 */

export const formatPlaybackClock = (seconds) => {
  if (typeof seconds !== 'number' || !Number.isFinite(seconds) || seconds < 0) {
    return '00:00';
  }
  const totalSec = Math.floor(seconds);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
};

export default function IncidentVideoPlayer({
  sourceUri,
  height = 220,
  onDurationLoaded,
  label,
}) {
  const [status, setStatus] = useState('loading');
  const [errorMessage, setErrorMessage] = useState('');
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [barWidth, setBarWidth] = useState(0);

  const reportedDurationRef = useRef(0);
  const onDurationLoadedRef = useRef(onDurationLoaded);
  onDurationLoadedRef.current = onDurationLoaded;

  const player = useVideoPlayer(sourceUri || null, (p) => {
    p.loop = false;
    p.timeUpdateEventInterval = 0.25;
    try {
      p.currentTime = 0;
    } catch {
      // Ignore before source is ready
    }
  });

  useEffect(() => {
    reportedDurationRef.current = 0;
    setCurrentTime(0);
    setDuration(0);
    setIsPlaying(false);
    setErrorMessage('');
    setStatus(sourceUri ? 'loading' : 'idle');
  }, [sourceUri]);

  useEffect(() => {
    if (!player) return undefined;

    const reportDuration = (dur) => {
      if (typeof dur === 'number' && Number.isFinite(dur) && dur > 0) {
        setDuration(dur);
        if (Math.abs(dur - reportedDurationRef.current) > 0.1) {
          reportedDurationRef.current = dur;
          onDurationLoadedRef.current && onDurationLoadedRef.current(Number(dur.toFixed(2)));
        }
      }
    };

    const statusSub = player.addListener('statusChange', (payload) => {
      const nextStatus = payload?.status || 'idle';
      setStatus(nextStatus);
      if (nextStatus === 'error') {
        setErrorMessage(payload?.error?.message || 'Unable to load or play this video file.');
        setIsPlaying(false);
      } else if (nextStatus === 'readyToPlay') {
        setErrorMessage('');
        reportDuration(player.duration);
      }
    });

    const sourceLoadSub = player.addListener('sourceLoad', (payload) => {
      reportDuration(payload?.duration ?? player.duration);
    });

    const playingSub = player.addListener('playingChange', (payload) => {
      setIsPlaying(Boolean(payload?.isPlaying));
    });

    const timeSub = player.addListener('timeUpdate', (payload) => {
      const pos = typeof payload?.currentTime === 'number' ? payload.currentTime : player.currentTime;
      if (typeof pos === 'number' && Number.isFinite(pos)) {
        setCurrentTime(pos);
      }
      reportDuration(player.duration);
    });

    const endSub = player.addListener('playToEnd', () => {
      setIsPlaying(false);
      if (player.duration > 0) {
        setCurrentTime(player.duration);
      }
    });

    if (player.duration > 0) {
      reportDuration(player.duration);
      setStatus('readyToPlay');
    }

    return () => {
      try {
        player.pause();
      } catch {
        // Ignore on unmount
      }
      statusSub?.remove?.();
      sourceLoadSub?.remove?.();
      playingSub?.remove?.();
      timeSub?.remove?.();
      endSub?.remove?.();
    };
  }, [player]);

  const handleTogglePlay = () => {
    if (!player || status === 'error') return;
    try {
      if (isPlaying) {
        player.pause();
      } else {
        if (duration > 0 && currentTime >= duration - 0.3) {
          player.currentTime = 0;
          setCurrentTime(0);
        }
        player.play();
      }
    } catch (e) {
      setErrorMessage(e?.message || 'Playback control error.');
    }
  };

  const handleRestart = () => {
    if (!player || status === 'error') return;
    try {
      player.currentTime = 0;
      setCurrentTime(0);
      player.play();
    } catch {
      // ignore
    }
  };

  const handleSeekOffset = (deltaSec) => {
    if (!player || duration <= 0 || status === 'error') return;
    const target = Math.max(0, Math.min(duration, currentTime + deltaSec));
    try {
      player.currentTime = target;
      setCurrentTime(target);
    } catch {
      // ignore
    }
  };

  const handleScrubPress = (evt) => {
    if (!player || duration <= 0 || barWidth <= 0 || status === 'error') return;
    const x = evt.nativeEvent?.locationX ?? 0;
    const ratio = Math.max(0, Math.min(1, x / barWidth));
    const target = ratio * duration;
    try {
      player.currentTime = target;
      setCurrentTime(target);
    } catch {
      // ignore
    }
  };

  if (!sourceUri) {
    return (
      <View style={[styles.emptyWrap, { height }]}>
        <Ionicons name="videocam-off-outline" size={28} color={colors.textMuted} />
        <Text style={styles.emptyText}>No video source available</Text>
      </View>
    );
  }

  const progressPct = duration > 0 ? Math.min(100, Math.max(0, (currentTime / duration) * 100)) : 0;

  return (
    <View style={styles.wrapper}>
      {label ? (
        <View style={styles.topLabelBar}>
          <Ionicons name="film-outline" size={14} color="#CBD2D9" />
          <Text style={styles.topLabelText} numberOfLines={1}>{label}</Text>
          {duration > 0 ? (
            <Text style={styles.topDurationBadge}>{formatPlaybackClock(duration)}</Text>
          ) : null}
        </View>
      ) : null}

      <TouchableOpacity
        style={[styles.videoFrame, { height }]}
        activeOpacity={0.95}
        onPress={handleTogglePlay}
        accessibilityRole="button"
        accessibilityLabel={isPlaying ? 'Pause video' : 'Play video'}
      >
        <VideoView
          player={player}
          style={StyleSheet.absoluteFill}
          contentFit="contain"
          nativeControls={false}
          allowsFullscreen
        />

        {status === 'readyToPlay' && !isPlaying ? (
          <View style={styles.centerPlayOverlay} pointerEvents="none">
            <View style={styles.centerPlayCircle}>
              <Ionicons name="play" size={26} color="#FFFFFF" style={{ marginLeft: 3 }} />
            </View>
          </View>
        ) : null}

        {status === 'loading' ? (
          <View style={styles.overlayState} pointerEvents="none">
            <ActivityIndicator size="small" color="#FFFFFF" />
            <Text style={styles.overlayStateText}>Loading video</Text>
          </View>
        ) : null}

        {status === 'error' ? (
          <View style={styles.overlayState}>
            <Ionicons name="alert-circle-outline" size={28} color="#F5B5B5" />
            <Text style={styles.overlayErrorTitle}>Playback unavailable</Text>
            <Text style={styles.overlayErrorMsg}>{errorMessage}</Text>
          </View>
        ) : null}
      </TouchableOpacity>

      <View style={styles.controlsBar}>
        <TouchableOpacity
          style={styles.scrubberTouch}
          activeOpacity={1}
          onPress={handleScrubPress}
          onLayout={(e) => setBarWidth(e.nativeEvent.layout.width)}
          accessibilityLabel="Video timeline scrubber"
        >
          <View style={styles.scrubberTrack}>
            <View style={[styles.scrubberFill, { width: `${progressPct}%` }]} />
          </View>
        </TouchableOpacity>

        <View style={styles.buttonsRow}>
          <Text style={styles.timeReadout}>
            {formatPlaybackClock(currentTime)} / {duration > 0 ? formatPlaybackClock(duration) : '--:--'}
          </Text>

          <View style={styles.transportGroup}>
            <TouchableOpacity
              style={styles.ctrlBtn}
              onPress={handleRestart}
              accessibilityRole="button"
              accessibilityLabel="Restart video from beginning"
            >
              <Ionicons name="play-skip-back-outline" size={17} color="#FFFFFF" />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.ctrlBtn}
              onPress={() => handleSeekOffset(-5)}
              accessibilityRole="button"
              accessibilityLabel="Seek back 5 seconds"
            >
              <Ionicons name="play-back-outline" size={17} color="#FFFFFF" />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.playPauseBtn}
              onPress={handleTogglePlay}
              accessibilityRole="button"
              accessibilityLabel={isPlaying ? 'Pause video' : 'Play video'}
            >
              <Ionicons name={isPlaying ? 'pause' : 'play'} size={18} color="#FFFFFF" />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.ctrlBtn}
              onPress={() => handleSeekOffset(5)}
              accessibilityRole="button"
              accessibilityLabel="Seek forward 5 seconds"
            >
              <Ionicons name="play-forward-outline" size={17} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    borderRadius: radii.card,
    overflow: 'hidden',
    backgroundColor: colors.videoBg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  topLabelBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: '#161C22',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.08)',
  },
  topLabelText: {
    ...typography.meta,
    color: '#E1E5E9',
    flex: 1,
  },
  topDurationBadge: {
    ...typography.mono,
    color: '#CBD2D9',
  },
  videoFrame: {
    width: '100%',
    backgroundColor: colors.videoBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerPlayOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(13, 17, 21, 0.28)',
  },
  centerPlayCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: 'rgba(23, 33, 43, 0.88)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.7)',
  },
  overlayState: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(13, 17, 21, 0.78)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    gap: 6,
  },
  overlayStateText: {
    ...typography.supporting,
    color: '#FFFFFF',
  },
  overlayErrorTitle: {
    ...typography.formLabel,
    color: '#F5B5B5',
  },
  overlayErrorMsg: {
    ...typography.meta,
    color: '#E1E5E9',
    textAlign: 'center',
  },
  controlsBar: {
    backgroundColor: '#161C22',
    paddingHorizontal: 12,
    paddingTop: 8,
    paddingBottom: 10,
  },
  scrubberTouch: { paddingVertical: 8 },
  scrubberTrack: {
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.22)',
    overflow: 'hidden',
  },
  scrubberFill: {
    height: 4,
    borderRadius: 2,
    backgroundColor: '#FFFFFF',
  },
  buttonsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  timeReadout: {
    ...typography.mono,
    color: '#E1E5E9',
  },
  transportGroup: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  ctrlBtn: {
    width: 36,
    height: 36,
    borderRadius: 8,
    backgroundColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  playPauseBtn: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: colors.authority,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyWrap: {
    borderRadius: radii.card,
    backgroundColor: colors.surfaceSecondary,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  emptyText: {
    ...typography.supporting,
    color: colors.textMuted,
  },
});
