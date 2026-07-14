import React, { useState, useRef } from 'react';
import { StyleSheet, Text, View, ScrollView, TouchableOpacity, Animated, Easing, Dimensions } from 'react-native';
import { StackNavigationProp } from '@react-navigation/stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { HomeStackParamList } from '../navigation/types';
import { useAppTheme } from '../theme/ThemeProvider';
import { Header } from '../components/layout/Header';
import { Button } from '../components/ui/Button';
import { MaterialIcons } from '@expo/vector-icons';
import Svg, { Circle, Defs, LinearGradient as SvgGradient, Stop } from 'react-native-svg';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const RING_SIZE = 200;
const RING_STROKE = 12;
const SMALL_RING_SIZE = 100;
const SMALL_RING_STROKE = 8;

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

interface ProgressRingProps {
  value: number;
  maxValue?: number;
  size?: number;
  strokeWidth?: number;
  gradientId: string;
  colors: [string, string];
  icon: keyof typeof MaterialIcons.glyphMap;
  label: string;
  unit?: string;
  animatedValue?: Animated.Value;
  isLarge?: boolean;
}

const ProgressRing: React.FC<ProgressRingProps> = ({
  value,
  maxValue = 500,
  size = SMALL_RING_SIZE,
  strokeWidth = SMALL_RING_STROKE,
  gradientId,
  colors,
  icon,
  label,
  unit = 'Mbps',
  animatedValue,
  isLarge = false,
}) => {
  const theme = useAppTheme();
  const styles = getRingStyles(theme);
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const center = size / 2;

  // If animatedValue is provided, use it for animated dash offset
  const strokeDashoffset = animatedValue
    ? animatedValue.interpolate({
        inputRange: [0, maxValue],
        outputRange: [circumference, 0],
        extrapolate: 'clamp',
      })
    : circumference - (Math.min(value, maxValue) / maxValue) * circumference;

  return (
    <View style={[styles.container, { width: size, height: size }]}>
      <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={styles.svg}>
        <Defs>
          <SvgGradient id={gradientId} x1="0%" y1="100%" x2="100%" y2="0%">
            <Stop offset="0%" stopColor={colors[0]} />
            <Stop offset="100%" stopColor={colors[1]} />
          </SvgGradient>
        </Defs>

        {/* Track */}
        <Circle
          cx={center}
          cy={center}
          r={radius}
          fill="transparent"
          stroke={theme.colors.surfaceContainerHigh}
          strokeWidth={strokeWidth}
          opacity={0.5}
        />

        {/* Progress */}
        {animatedValue ? (
          <AnimatedCircle
            cx={center}
            cy={center}
            r={radius}
            fill="transparent"
            stroke={`url(#${gradientId})`}
            strokeWidth={strokeWidth}
            strokeDasharray={`${circumference} ${circumference}`}
            strokeDashoffset={strokeDashoffset}
            strokeLinecap="round"
          />
        ) : (
          <Circle
            cx={center}
            cy={center}
            r={radius}
            fill="transparent"
            stroke={`url(#${gradientId})`}
            strokeWidth={strokeWidth}
            strokeDasharray={`${circumference} ${circumference}`}
            strokeDashoffset={
              circumference - (Math.min(value, maxValue) / maxValue) * circumference
            }
            strokeLinecap="round"
          />
        )}
      </Svg>

      {/* Center content */}
      <View style={styles.centerContent}>
        <MaterialIcons
          name={icon}
          size={isLarge ? 24 : 16}
          color={colors[0]}
        />
        <Text style={[styles.valueText, isLarge && styles.largeValueText]}>
          {value > 0 ? value.toFixed(1) : '--'}
        </Text>
        <Text style={[styles.labelText, isLarge && styles.largeLabelText]}>
          {label}
        </Text>
        {isLarge && (
          <Text style={styles.unitText}>{unit}</Text>
        )}
      </View>
    </View>
  );
};

const getRingStyles = (theme: any) => StyleSheet.create({
  container: {
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  svg: {
    transform: [{ rotate: '-90deg' }],
  },
  centerContent: {
    position: 'absolute',
    justifyContent: 'center',
    alignItems: 'center',
  },
  valueText: {
    ...theme.typography.titleMd,
    fontSize: 16,
    color: theme.colors.textPrimary,
    fontWeight: '700',
    marginTop: 2,
  },
  largeValueText: {
    fontSize: 36,
    lineHeight: 42,
  },
  labelText: {
    ...theme.typography.labelCaps,
    fontSize: 7,
    color: theme.colors.outline,
    fontWeight: '700',
    marginTop: 1,
  },
  largeLabelText: {
    fontSize: 10,
    marginTop: 4,
  },
  unitText: {
    ...theme.typography.labelCaps,
    fontSize: 9,
    color: theme.colors.textSecondary,
    fontWeight: '600',
  },
});

interface SpeedTestScreenProps {
  navigation: StackNavigationProp<HomeStackParamList, 'SpeedTest'>;
}

export const SpeedTestScreen: React.FC<SpeedTestScreenProps> = ({ navigation }) => {
  const theme = useAppTheme();
  const styles = getStyles(theme);
  const insets = useSafeAreaInsets();
  const [testing, setTesting] = useState(false);
  const [currentSpeed, setCurrentSpeed] = useState(0);
  const [downloadResult, setDownloadResult] = useState(0);
  const [uploadResult, setUploadResult] = useState(0);
  const [pingResult, setPingResult] = useState(0);
  const [jitterResult, setJitterResult] = useState(0);
  const [testPhase, setTestPhase] = useState<'idle' | 'download' | 'upload' | 'done'>('idle');
  const [history, setHistory] = useState<any[]>([]);

  const animValue = useRef(new Animated.Value(0)).current;

  const measureLatency = async () => {
    const samples: number[] = [];
    for (let i = 0; i < 3; i += 1) {
      const start = Date.now();
      await fetch(`https://speed.cloudflare.com/cdn-cgi/trace?m=${Date.now()}-${i}`, { method: 'GET' });
      samples.push(Date.now() - start);
    }
    const avg = samples.reduce((sum, value) => sum + value, 0) / samples.length;
    const jitter = samples.reduce((sum, value) => sum + Math.abs(value - avg), 0) / samples.length;
    const ping = Math.round(avg);
    const jitterMs = Math.round(jitter);
    setPingResult(ping);
    setJitterResult(jitterMs);
    return { ping, jitter: jitterMs };
  };

  const animateMeasuredSpeed = (value: number, duration = 900) => new Promise<void>((resolve) => {
    animValue.setValue(0);
    const listener = animValue.addListener(({ value: animated }) => setCurrentSpeed(animated));
    Animated.timing(animValue, {
      toValue: value,
      duration,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start(() => {
      animValue.removeListener(listener);
      setCurrentSpeed(value);
      resolve();
    });
  });

  const measureDownload = async () => {
    const bytes = 5 * 1024 * 1024;
    const start = Date.now();
    const response = await fetch(`https://speed.cloudflare.com/__down?bytes=${bytes}&m=${Date.now()}`);
    await response.arrayBuffer();
    const elapsedSeconds = Math.max((Date.now() - start) / 1000, 0.1);
    return (bytes * 8) / elapsedSeconds / 1000000;
  };

  const measureUpload = async () => {
    const bytes = 1024 * 1024;
    const payload = '0'.repeat(bytes);
    const start = Date.now();
    await fetch(`https://speed.cloudflare.com/__up?m=${Date.now()}`, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain' },
      body: payload,
    });
    const elapsedSeconds = Math.max((Date.now() - start) / 1000, 0.1);
    return (bytes * 8) / elapsedSeconds / 1000000;
  };

  const runSpeedTest = async () => {
    if (testing) return;

    setTesting(true);
    setTestPhase('download');
    setCurrentSpeed(0);
    setDownloadResult(0);
    setUploadResult(0);
    setPingResult(0);
    setJitterResult(0);
    animValue.setValue(0);

    try {
      const latency = await measureLatency();
      const measuredDownload = await measureDownload();
      await animateMeasuredSpeed(measuredDownload);
      setDownloadResult(measuredDownload);
      setCurrentSpeed(0);
      setTestPhase('upload');
      const measuredUpload = await measureUpload();
      await animateMeasuredSpeed(measuredUpload);
      setUploadResult(measuredUpload);
      setCurrentSpeed(0);
      setTestPhase('done');
      const newResult = {
        id: String(history.length + 1),
        connectionType: 'wifi',
        date: 'Today',
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        downloadSpeed: measuredDownload,
        uploadSpeed: measuredUpload,
        ping: latency.ping,
        jitter: latency.jitter,
        loss: 0,
        rating: measuredDownload > 50 ? 'Excellent' : measuredDownload > 15 ? 'Good' : 'Fair',
      };
      setHistory([newResult, ...history]);
    } catch {
      setTestPhase('idle');
    } finally {
      setTesting(false);
    }
  };

  // Determine what to show in the main ring
  const mainRingValue = testing ? currentSpeed : 0;
  const mainRingLabel = testPhase === 'download' ? 'DOWNLOADING' : testPhase === 'upload' ? 'UPLOADING' : 'READY';
  const mainRingIcon: keyof typeof MaterialIcons.glyphMap =
    testPhase === 'download' ? 'arrow-downward' : testPhase === 'upload' ? 'arrow-upward' : 'speed';
  const mainRingColors: [string, string] =
    testPhase === 'upload'
      ? [theme.colors.secondary, '#047857']
      : [theme.colors.primary, theme.colors.secondary];

  return (
    <View style={[styles.container, { paddingBottom: insets.bottom }]}>
      <Header title="Speed Test" showBack={true} onBackPress={() => navigation.goBack()} />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Main Speed Ring */}
        <View style={styles.mainRingSection}>
          {/* Phase indicator */}
          <View style={styles.phaseIndicator}>
            <View style={[styles.phaseDot, testPhase === 'download' && styles.phaseDotActive]} />
            <Text style={[styles.phaseText, testPhase === 'download' && styles.phaseTextActive]}>
              Download
            </Text>
            <View style={styles.phaseConnector} />
            <View style={[styles.phaseDot, testPhase === 'upload' && styles.phaseDotActiveSecondary]} />
            <Text style={[styles.phaseText, testPhase === 'upload' && styles.phaseTextActive]}>
              Upload
            </Text>
          </View>

          {/* Large Progress Ring */}
          <ProgressRing
            value={testing ? currentSpeed : testPhase === 'done' ? 0 : 0}
            maxValue={500}
            size={RING_SIZE}
            strokeWidth={RING_STROKE}
            gradientId="mainGrad"
            colors={mainRingColors}
            icon={mainRingIcon}
            label={mainRingLabel}
            animatedValue={testing ? animValue : undefined}
            isLarge={true}
          />

          {/* Start button */}
          <Button
            title={testing ? 'Testing Connection...' : testPhase === 'done' ? 'Test Again' : 'Start Speed Test'}
            onPress={runSpeedTest}
            disabled={testing}
            style={styles.startBtn}
          />
        </View>

        {/* Results: Download & Upload rings side by side */}
        <View style={styles.resultsGrid}>
          {/* Download card */}
          <View style={[styles.resultCard, theme.shadows.soft]}>
            <ProgressRing
              value={testPhase === 'download' && testing ? currentSpeed : downloadResult}
              maxValue={500}
              size={SMALL_RING_SIZE}
              strokeWidth={SMALL_RING_STROKE}
              gradientId="dlGrad"
              colors={[theme.colors.primary, theme.colors.secondary]}
              icon="arrow-downward"
              label="DOWNLOAD"
            />
            <Text style={styles.resultValue}>
              {downloadResult > 0 ? downloadResult.toFixed(1) : '--'}
              <Text style={styles.resultUnit}> Mbps</Text>
            </Text>
          </View>

          {/* Upload card */}
          <View style={[styles.resultCard, theme.shadows.soft]}>
            <ProgressRing
              value={testPhase === 'upload' && testing ? currentSpeed : uploadResult}
              maxValue={500}
              size={SMALL_RING_SIZE}
              strokeWidth={SMALL_RING_STROKE}
              gradientId="ulGrad"
              colors={[theme.colors.secondary, '#047857']}
              icon="arrow-upward"
              label="UPLOAD"
            />
            <Text style={styles.resultValue}>
              {uploadResult > 0 ? uploadResult.toFixed(1) : '--'}
              <Text style={styles.resultUnit}> Mbps</Text>
            </Text>
          </View>
        </View>

        {/* Stats Bar */}
        <View style={[styles.statsBar, theme.shadows.soft]}>
          <View style={styles.statCol}>
            <Text style={styles.statLabel}>PING</Text>
            <Text style={styles.statValue}>{pingResult || '--'} ms</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statCol}>
            <Text style={styles.statLabel}>JITTER</Text>
            <Text style={[styles.statValue, { color: theme.colors.secondary }]}>{jitterResult || '--'} ms</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statCol}>
            <Text style={styles.statLabel}>LOSS</Text>
            <Text style={styles.statValue}>{testPhase === 'done' ? '0.0%' : '--'}</Text>
          </View>
        </View>

        {/* History Section */}
        <View style={styles.historySection}>
          <View style={styles.historyHeader}>
            <Text style={styles.historyTitle}>Recent History</Text>
            <TouchableOpacity>
              <Text style={styles.viewAllText}>VIEW ALL</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.historyList}>
            {history.map((item) => (
              <View key={item.id} style={[styles.historyItem, theme.shadows.soft]}>
                <View style={styles.historyLeft}>
                  <View
                    style={[
                      styles.historyIconBg,
                      {
                        backgroundColor:
                          item.connectionType === 'wifi'
                            ? 'rgba(16, 185, 129, 0.1)'
                            : 'rgba(59, 130, 246, 0.1)',
                      },
                    ]}
                  >
                    <MaterialIcons
                      name={item.connectionType === 'wifi' ? 'wifi' : 'signal-cellular-alt'}
                      size={20}
                      color={item.connectionType === 'wifi' ? theme.colors.primary : '#3B82F6'}
                    />
                  </View>
                  <View>
                    <Text style={styles.historyName}>
                      {item.connectionType === 'wifi' ? 'Home Wi-Fi' : '5G Cellular'}
                    </Text>
                    <Text style={styles.historyDate}>
                      {item.date} • {item.time}
                    </Text>
                  </View>
                </View>

                <View style={styles.historyRight}>
                  <Text style={styles.historySpeedVal}>
                    {item.downloadSpeed.toFixed(1)} <Text style={styles.historySpeedUnit}>Mbps</Text>
                  </Text>
                  <Text style={styles.historyRating}>{item.rating}</Text>
                </View>
              </View>
            ))}
          </View>
        </View>
      </ScrollView>
    </View>
  );
};

const getStyles = (theme: any) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  scrollContent: {
    paddingHorizontal: theme.spacing.containerPadding,
    paddingBottom: 140,
  },
  // Main ring section
  mainRingSection: {
    alignItems: 'center',
    marginVertical: 16,
    gap: 20,
  },
  phaseIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  phaseDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: theme.colors.surfaceContainerHigh,
  },
  phaseDotActive: {
    backgroundColor: theme.colors.primary,
    shadowColor: theme.colors.primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.5,
    shadowRadius: 4,
    elevation: 3,
  },
  phaseDotActiveSecondary: {
    backgroundColor: theme.colors.secondary,
    shadowColor: theme.colors.secondary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.5,
    shadowRadius: 4,
    elevation: 3,
  },
  phaseConnector: {
    width: 40,
    height: 2,
    backgroundColor: theme.colors.surfaceContainerHigh,
    borderRadius: 1,
  },
  phaseText: {
    ...theme.typography.labelCaps,
    fontSize: 10,
    color: theme.colors.outline,
  },
  phaseTextActive: {
    color: theme.colors.textPrimary,
    fontWeight: '700',
  },
  startBtn: {
    maxWidth: 280,
  },
  // Results grid
  resultsGrid: {
    flexDirection: 'row',
    gap: 16,
    marginBottom: theme.spacing.gutter,
  },
  resultCard: {
    flex: 1,
    backgroundColor: theme.colors.card,
    borderRadius: theme.radius.xxl,
    padding: 16,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: theme.isDark ? theme.colors.outlineVariant : 'rgba(255, 255, 255, 0.4)',
  },
  resultValue: {
    ...theme.typography.titleMd,
    fontSize: 16,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  resultUnit: {
    fontSize: 11,
    fontWeight: '600',
    color: theme.colors.outline,
  },
  // Stats bar
  statsBar: {
    flexDirection: 'row',
    backgroundColor: theme.colors.card,
    borderRadius: theme.radius.xxl,
    padding: 16,
    borderWidth: 1,
    borderColor: theme.isDark ? theme.colors.outlineVariant : 'rgba(255, 255, 255, 0.4)',
    marginBottom: theme.spacing.gutter,
    alignItems: 'center',
  },
  statCol: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
  },
  statDivider: {
    width: 1,
    height: 28,
    backgroundColor: theme.colors.surfaceContainerHigh,
  },
  statLabel: {
    ...theme.typography.labelCaps,
    fontSize: 9,
    color: theme.colors.outline,
  },
  statValue: {
    ...theme.typography.monoData,
    fontSize: 14,
    color: theme.colors.primary,
    fontWeight: '700',
  },
  // History
  historySection: {
    marginTop: 8,
  },
  historyHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  historyTitle: {
    ...theme.typography.titleMd,
    color: theme.colors.textPrimary,
    fontSize: 18,
    fontWeight: '600',
  },
  viewAllText: {
    ...theme.typography.labelCaps,
    color: theme.colors.primary,
    fontWeight: '700',
  },
  historyList: {
    gap: 12,
  },
  historyItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: theme.colors.card,
    padding: 16,
    borderRadius: theme.radius.xl,
    borderWidth: 1,
    borderColor: theme.isDark ? theme.colors.outlineVariant : 'rgba(255, 255, 255, 0.4)',
  },
  historyLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  historyIconBg: {
    width: 40,
    height: 40,
    borderRadius: theme.radius.xl,
    alignItems: 'center',
    justifyContent: 'center',
  },
  historyName: {
    ...theme.typography.bodyLg,
    fontSize: 14,
    fontWeight: '600',
    color: theme.colors.textPrimary,
  },
  historyDate: {
    ...theme.typography.bodySm,
    fontSize: 11,
    color: theme.colors.outline,
    marginTop: 2,
  },
  historyRight: {
    alignItems: 'flex-end',
    gap: 2,
  },
  historySpeedVal: {
    ...theme.typography.monoData,
    color: theme.colors.textPrimary,
    fontWeight: '700',
  },
  historySpeedUnit: {
    fontSize: 10,
    color: theme.colors.outline,
  },
  historyRating: {
    ...theme.typography.labelCaps,
    fontSize: 8,
    color: theme.colors.primary,
    fontWeight: '800',
  },
});
