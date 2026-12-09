import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { ASTRYX_RADIUS, ASTRYX_SPACING, useTheme } from '../theme';
import { PROVIDER_CATALOG, useProviderStore } from '../stores/providerStore';
import { useModelStore } from '../stores/modelStore';
import { localChatEngine } from '../services/localChatEngine';
import { audioRecorderService } from '../services/audioRecorderService';
import {
  generateProviderReply,
  transcribeWithProviderFallback,
} from '../services/providerChatService';
import { ttsService } from '../services/ttsService';
import {
  liveVoiceService,
  type LiveCallState,
  type LiveTranscriptItem,
} from '../services/liveVoiceService';
import type { ChatMessage, VoiceProviderId } from '../types';
import { ScreenHeader } from '../components/ui/ScreenHeader';
import { AstryxButton } from '../components/ui/AstryxButton';
import { StatusBanner } from '../components/ui/StatusBanner';
import { KeylineIcon } from '../components/icons/KeylineIcon';
import { PressableScale } from '../components/ui/PressableScale';

const BAR_WEIGHTS = [0.4, 0.7, 1.0, 0.85, 0.55, 0.9, 0.65, 0.45];

export const VoiceCallScreen: React.FC = () => {
  const insets = useSafeAreaInsets();
  const { colors, type } = useTheme();
  const navigation = useNavigation<any>();

  const activeProvider = useProviderStore(s => s.activeProvider);
  const modelsByProvider = useProviderStore(s => s.modelsByProvider);
  const hasKeyByProvider = useProviderStore(s => s.hasKeyByProvider);
  const setActiveProvider = useProviderStore(s => s.setActiveProvider);
  const activeChatModelId = useModelStore(s => s.activeChatModelId);

  const providerMeta = PROVIDER_CATALOG[activeProvider];
  const supportsLiveCall = providerMeta.supportsRealtimeLiveCall;

  // Mode: 'live' when provider supports WebSocket realtime AND user chooses it; else 'ptt'
  const [mode, setMode] = useState<'live' | 'ptt'>(
    supportsLiveCall ? 'live' : 'ptt',
  );
  const [liveState, setLiveState] = useState<LiveCallState>('idle');
  const [liveDetail, setLiveDetail] = useState('');
  const [muted, setMuted] = useState(false);

  const [pttPhase, setPttPhase] = useState<
    'idle' | 'listening' | 'transcribing' | 'thinking' | 'speaking'
  >('idle');
  const [audioLevel, setAudioLevel] = useState(0);
  const [transcripts, setTranscripts] = useState<LiveTranscriptItem[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const historyRef = useRef<ChatMessage[]>([]);
  const listRef = useRef<FlatList<LiveTranscriptItem>>(null);

  useEffect(() => {
    if (!supportsLiveCall && mode === 'live') {
      setMode('ptt');
    }
  }, [supportsLiveCall, mode]);

  useEffect(() => {
    const unsubTts = ttsService.onSpeakingChange(speaking => {
      if (!speaking && pttPhase === 'speaking') {
        setPttPhase('idle');
      }
    });
    return () => {
      unsubTts();
      liveVoiceService.stopRealtimeCall().catch(() => {});
      ttsService.stop().catch(() => {});
    };
  }, [pttPhase]);

  const appendTranscript = (role: 'user' | 'assistant', text: string) => {
    setTranscripts(prev => [
      ...prev,
      { id: `${Date.now()}-${Math.random()}`, role, text },
    ]);
    setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 80);
  };

  const handleToggleLiveCall = async () => {
    setErrorMsg(null);
    if (liveState === 'connected' || liveState === 'connecting') {
      await liveVoiceService.stopRealtimeCall();
      setLiveState('idle');
      setAudioLevel(0);
      return;
    }
    try {
      await liveVoiceService.startRealtimeCall(activeProvider, {
        onState: (st, detail) => {
          setLiveState(st);
          if (detail) setLiveDetail(detail);
          if (st === 'error' && detail) setErrorMsg(detail);
        },
        onTranscript: item => {
          setTranscripts(prev => [...prev, item]);
        },
        onLevel: rms => setAudioLevel(rms),
      });
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not start live call.');
      setLiveState('error');
    }
  };

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    liveVoiceService.setMuted(next);
  };

  const handlePttPress = async () => {
    setErrorMsg(null);
    if (pttPhase === 'speaking') {
      await ttsService.stop();
      setPttPhase('idle');
      return;
    }
    if (pttPhase === 'transcribing' || pttPhase === 'thinking') return;

    if (pttPhase === 'idle') {
      try {
        const unsub = audioRecorderService.onAudioLevel(rms => setAudioLevel(rms));
        (handlePttPress as any)._unsubLevel = unsub;
        await localChatEngine.startMicRecording();
        setPttPhase('listening');
      } catch (err: any) {
        setErrorMsg(err?.message || 'Microphone failed to start.');
      }
      return;
    }

    if (pttPhase === 'listening') {
      (handlePttPress as any)._unsubLevel?.();
      setAudioLevel(0);
      setPttPhase('transcribing');
      try {
        let text = '';
        if (localChatEngine.isWhisperInstalled()) {
          text = await localChatEngine.stopAndTranscribe();
        } else {
          const { path } = await audioRecorderService.stopRecording();
          const fallback = await transcribeWithProviderFallback(path, activeProvider);
          if (!fallback) {
            throw new Error(
              'Whisper Tiny is not downloaded. Download Whisper Tiny (74 MB) in Store -> Voice for offline speech-to-text.',
            );
          }
          text = fallback;
        }

        if (!text.trim()) {
          setPttPhase('idle');
          setErrorMsg('No speech detected. Tap the mic and speak clearly.');
          return;
        }

        appendTranscript('user', text);
        historyRef.current = [
          ...historyRef.current,
          { id: `${Date.now()}`, role: 'user', content: text, createdAt: Date.now() },
        ];

        setPttPhase('thinking');
        await generateProviderReply({
          provider: activeProvider,
          model: modelsByProvider[activeProvider],
          localModelId: activeChatModelId,
          history: historyRef.current,
          onToken: () => {},
          onDone: async finalText => {
            const reply = finalText.trim() || '(Empty reply)';
            appendTranscript('assistant', reply);
            historyRef.current = [
              ...historyRef.current,
              {
                id: `${Date.now()}-a`,
                role: 'assistant',
                content: reply,
                createdAt: Date.now(),
              },
            ];
            setPttPhase('speaking');
            try {
              await ttsService.speak(reply);
            } catch {
              setPttPhase('idle');
            }
          },
          onError: err => {
            setErrorMsg(err.message);
            setPttPhase('idle');
          },
        });
      } catch (err: any) {
        setErrorMsg(err?.message || 'Voice turn failed.');
        setPttPhase('idle');
      }
    }
  };

  const providers: VoiceProviderId[] = useMemo(
    () => ['local', 'gemini', 'openrouter', 'groq', 'ollama', 'openai', 'grok'],
    [],
  );

  const normalizedLevel = Math.min(1, audioLevel * 8);

  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]}>
      <ScreenHeader
        title={mode === 'live' ? 'Live Call' : 'Voice Mode'}
        subtitle={`${providerMeta.label} · ${modelsByProvider[activeProvider]}`}
        onBack={() => navigation.goBack()}
        right={
          <AstryxButton
            label="Text"
            icon="chat"
            variant="secondary"
            compact
            onPress={() => navigation.goBack()}
          />
        }
      />

      {/* Provider selector strip */}
      <View style={[styles.providerStrip, { borderBottomColor: colors.border }]}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }}
        >
          {providers.map(pid => {
            const meta = PROVIDER_CATALOG[pid];
            const active = activeProvider === pid;
            const ready = pid === 'local' || pid === 'ollama' || hasKeyByProvider[pid];
            return (
              <TouchableOpacity
                key={pid}
                onPress={() => {
                  if (liveState !== 'idle') liveVoiceService.stopRealtimeCall();
                  setLiveState('idle');
                  setActiveProvider(pid);
                  setMode(meta.supportsRealtimeLiveCall ? 'live' : 'ptt');
                }}
                style={[
                  styles.providerChip,
                  {
                    backgroundColor: active ? colors.accent : colors.surface,
                    borderColor: active ? colors.accent : colors.border,
                  },
                ]}
              >
                <Text
                  style={[
                    type.caption,
                    { color: active ? colors.accentText : colors.textSecondary },
                  ]}
                >
                  {meta.label}
                  {!ready ? ' (No key)' : meta.supportsRealtimeLiveCall ? ' · Live' : ' · PTT'}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* Honest two-tier capability banner */}
      <View style={styles.bannerWrap}>
        <StatusBanner
          variant={supportsLiveCall ? 'info' : 'warning'}
          message={providerMeta.realtimeEndpointNote}
        />
        {supportsLiveCall && (
          <View style={styles.modeSwitchRow}>
            <TouchableOpacity
              onPress={() => setMode('live')}
              style={[
                styles.modeBtn,
                {
                  backgroundColor: mode === 'live' ? colors.accentMuted : colors.surface,
                  borderColor: mode === 'live' ? colors.accent : colors.border,
                },
              ]}
            >
              <Text
                style={[
                  type.caption,
                  { color: mode === 'live' ? colors.accent : colors.textSecondary },
                ]}
              >
                True Live Call (WebSocket)
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => {
                liveVoiceService.stopRealtimeCall().catch(() => {});
                setLiveState('idle');
                setMode('ptt');
              }}
              style={[
                styles.modeBtn,
                {
                  backgroundColor: mode === 'ptt' ? colors.accentMuted : colors.surface,
                  borderColor: mode === 'ptt' ? colors.accent : colors.border,
                },
              ]}
            >
              <Text
                style={[
                  type.caption,
                  { color: mode === 'ptt' ? colors.accent : colors.textSecondary },
                ]}
              >
                Push-to-Talk Mode
              </Text>
            </TouchableOpacity>
          </View>
        )}
        {!hasKeyByProvider[activeProvider] &&
          activeProvider !== 'local' &&
          activeProvider !== 'ollama' && (
            <AstryxButton
              label={`Add ${providerMeta.label} Key`}
              icon="key"
              variant="secondary"
              compact
              onPress={() => navigation.navigate('ProviderKeys')}
            />
          )}
      </View>

      {!!errorMsg && (
        <View style={{ paddingHorizontal: 16, marginBottom: 8 }}>
          <StatusBanner
            message={errorMsg}
            onRetry={() => setErrorMsg(null)}
            retryLabel="Dismiss"
          />
        </View>
      )}

      {/* Waveform + Live Transcript */}
      <View style={styles.waveBox}>
        <View style={styles.barsRow}>
          {BAR_WEIGHTS.map((w, i) => {
            const h =
              12 +
              Math.round(
                w *
                  44 *
                  (liveState === 'connected' || pttPhase === 'listening'
                    ? Math.max(0.2, normalizedLevel)
                    : pttPhase === 'speaking'
                    ? 0.55
                    : 0.08),
              );
            return (
              <View
                key={i}
                style={[
                  styles.waveBar,
                  {
                    height: h,
                    backgroundColor:
                      liveState === 'connected' || pttPhase === 'listening'
                        ? colors.accent
                        : pttPhase === 'speaking'
                        ? colors.success
                        : colors.borderStrong,
                  },
                ]}
              />
            );
          })}
        </View>
        <Text style={[type.caption, { color: colors.textSecondary, marginTop: 10 }]}>
          {mode === 'live'
            ? liveState === 'connected'
              ? `Connected · ${liveDetail || 'Listening live…'}`
              : liveState === 'connecting'
              ? 'Connecting live session…'
              : 'Tap Start Live Call to speak in real time'
            : pttPhase === 'listening'
            ? 'Listening… tap mic to send'
            : pttPhase === 'transcribing'
            ? 'Transcribing on-device with Whisper…'
            : pttPhase === 'thinking'
            ? `Thinking with ${providerMeta.label}…`
            : pttPhase === 'speaking'
            ? 'Reading reply aloud on-device… (tap to stop)'
            : 'Tap mic to speak (Push-to-Talk Voice Mode)'}
        </Text>
      </View>

      <FlatList
        ref={listRef}
        data={transcripts}
        keyExtractor={item => item.id}
        contentContainerStyle={styles.transcriptList}
        renderItem={({ item }) => (
          <View
            style={[
              styles.transcriptBubble,
              {
                alignSelf: item.role === 'user' ? 'flex-end' : 'flex-start',
                backgroundColor:
                  item.role === 'user' ? colors.userBubble : colors.surface,
                borderColor: colors.border,
                borderWidth: item.role === 'user' ? 0 : 1,
              },
            ]}
          >
            <Text
              style={[
                type.secondary,
                { color: item.role === 'user' ? '#FFFFFF' : colors.text },
              ]}
            >
              {item.text}
            </Text>
          </View>
        )}
      />

      {/* Call / PTT Controls */}
      <View
        style={[
          styles.controlsBar,
          {
            paddingBottom: Math.max(insets.bottom, 16),
            borderTopColor: colors.border,
            backgroundColor: colors.surface,
          },
        ]}
      >
        {mode === 'live' && supportsLiveCall ? (
          <>
            <PressableScale
              onPress={handleToggleMute}
              disabled={liveState !== 'connected'}
              style={[
                styles.roundCtrl,
                {
                  backgroundColor: muted ? colors.warningMuted : colors.surfaceElevated,
                  borderColor: colors.border,
                  opacity: liveState === 'connected' ? 1 : 0.45,
                },
              ]}
            >
              <KeylineIcon
                name={muted ? 'mic-off' : 'mic'}
                size={22}
                color={muted ? colors.warning : colors.text}
              />
            </PressableScale>

            <PressableScale
              onPress={handleToggleLiveCall}
              style={[
                styles.primaryCallBtn,
                {
                  backgroundColor:
                    liveState === 'connected' || liveState === 'connecting'
                      ? colors.danger
                      : colors.accent,
                },
              ]}
            >
              <KeylineIcon
                name={
                  liveState === 'connected' || liveState === 'connecting'
                    ? 'phone-off'
                    : 'phone'
                }
                size={24}
                color="#FFFFFF"
              />
              <Text style={[type.bodyMedium, { color: '#FFFFFF' }]}>
                {liveState === 'connected'
                  ? 'End Call'
                  : liveState === 'connecting'
                  ? 'Cancel'
                  : 'Start Live Call'}
              </Text>
            </PressableScale>
          </>
        ) : (
          <PressableScale
            onPress={handlePttPress}
            style={[
              styles.primaryCallBtn,
              {
                backgroundColor:
                  pttPhase === 'listening'
                    ? colors.danger
                    : pttPhase === 'speaking'
                    ? colors.surfaceElevated
                    : colors.accent,
              },
            ]}
          >
            {pttPhase === 'transcribing' || pttPhase === 'thinking' ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <KeylineIcon
                name={
                  pttPhase === 'listening'
                    ? 'stop'
                    : pttPhase === 'speaking'
                    ? 'volume'
                    : 'mic'
                }
                size={22}
                color="#FFFFFF"
              />
            )}
            <Text style={[type.bodyMedium, { color: '#FFFFFF' }]}>
              {pttPhase === 'listening'
                ? 'Tap to Send'
                : pttPhase === 'transcribing'
                ? 'Transcribing…'
                : pttPhase === 'thinking'
                ? 'Generating…'
                : pttPhase === 'speaking'
                ? 'Stop Voice'
                : 'Tap to Speak'}
            </Text>
          </PressableScale>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  providerStrip: {
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  providerChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: ASTRYX_RADIUS.chip,
    borderWidth: 1,
  },
  bannerWrap: {
    paddingHorizontal: ASTRYX_SPACING.page,
    paddingTop: 10,
    gap: 8,
  },
  modeSwitchRow: {
    flexDirection: 'row',
    gap: 8,
  },
  modeBtn: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
    borderRadius: ASTRYX_RADIUS.button,
    borderWidth: 1,
  },
  waveBox: {
    alignItems: 'center',
    paddingVertical: 18,
  },
  barsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 60,
  },
  waveBar: {
    width: 6,
    borderRadius: 999,
  },
  transcriptList: {
    paddingHorizontal: ASTRYX_SPACING.page,
    paddingBottom: 16,
    gap: 8,
  },
  transcriptBubble: {
    maxWidth: '84%',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: ASTRYX_RADIUS.card,
  },
  controlsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
    paddingTop: 14,
    paddingHorizontal: ASTRYX_SPACING.page,
    borderTopWidth: 1,
  },
  roundCtrl: {
    width: 52,
    height: 52,
    borderRadius: 26,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryCallBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingHorizontal: 26,
    height: 52,
    borderRadius: 26,
  },
});
