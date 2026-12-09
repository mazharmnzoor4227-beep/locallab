import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { launchCamera, launchImageLibrary } from 'react-native-image-picker';
import Svg, { Rect } from 'react-native-svg';
import { ASTRYX_RADIUS, ASTRYX_SPACING, useTheme } from '../theme';
import type { ImageToolTab, StudioResultItem } from '../types';
import { getCatalogModelById } from '../services/catalogService';
import { downloadManagerBridge } from '../services/downloadManagerBridge';
import { imageStudioService } from '../services/imageStudioService';
import { useModelStore } from '../stores/modelStore';
import { useImageStudioStore } from '../stores/imageStudioStore';
import { KeylineIcon } from '../components/icons/KeylineIcon';
import { AstryxButton } from '../components/ui/AstryxButton';
import { StatusBanner } from '../components/ui/StatusBanner';
import { ModelCard } from '../components/store/ModelCard';

const CheckerboardBackground: React.FC<{ width: number; height: number }> = ({
  width,
  height,
}) => {
  const cell = 16;
  const cols = Math.ceil(width / cell);
  const rows = Math.ceil(height / cell);
  const rects: React.ReactNode[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if ((r + c) % 2 === 0) {
        rects.push(
          <Rect
            key={`${r}-${c}`}
            x={c * cell}
            y={r * cell}
            width={cell}
            height={cell}
            fill="rgba(255,255,255,0.08)"
          />,
        );
      }
    }
  }
  return (
    <Svg width={width} height={height} style={StyleSheet.absoluteFillObject}>
      <Rect x={0} y={0} width={width} height={height} fill="#18181D" />
      {rects}
    </Svg>
  );
};

export const ImageStudioScreen: React.FC = () => {
  const insets = useSafeAreaInsets();
  const { colors, type } = useTheme();

  const installedModels = useModelStore(s => s.installedModels);
  const downloads = useModelStore(s => s.downloads);
  const detectedTier = useModelStore(s => s.detectedTier);
  const studioResults = useImageStudioStore(s => s.results);

  const [tab, setTab] = useState<ImageToolTab>('generate');

  // Generate tab state
  const [prompt, setPrompt] = useState('');
  const [negativePrompt, setNegativePrompt] = useState('');
  const [editInstruction, setEditInstruction] = useState('');
  const [genBusy, setGenBusy] = useState(false);
  const [genStep, setGenStep] = useState({ step: 0, total: 20 });
  const [previewPath, setPreviewPath] = useState<string | null>(null);
  const [genResult, setGenResult] = useState<StudioResultItem | null>(null);
  const [genError, setGenError] = useState<string | null>(null);

  // Remove BG tab state
  const [bgSourceUri, setBgSourceUri] = useState<string | null>(null);
  const [bgBusy, setBgBusy] = useState(false);
  const [bgStatus, setBgStatus] = useState('');
  const [bgResult, setBgResult] = useState<StudioResultItem | null>(null);
  const [bgError, setBgError] = useState<string | null>(null);

  // Upscale tab state
  const [upSourceUri, setUpSourceUri] = useState<string | null>(null);
  const [upScale, setUpScale] = useState<2 | 4>(2);
  const [upBusy, setUpBusy] = useState(false);
  const [upStatus, setUpStatus] = useState('');
  const [upResult, setUpResult] = useState<StudioResultItem | null>(null);
  const [upError, setUpError] = useState<string | null>(null);

  const sdInstalled = useMemo(
    () =>
      installedModels['xororz/sd-mnn/AbsoluteReality'] ||
      installedModels['xororz/sd-mnn/AnythingV5'],
    [installedModels],
  );
  const bgInstalled = useMemo(
    () =>
      installedModels['briaai/RMBG-1.4'] || installedModels['AIvocado/u2netp'],
    [installedModels],
  );
  const upInstalled = installedModels['crustythesockk/RealESRGAN-x4plus-dynamic'];

  const sdCatalog = getCatalogModelById('xororz/sd-mnn/AbsoluteReality');
  const rmbgCatalog = getCatalogModelById('briaai/RMBG-1.4');
  const u2netCatalog = getCatalogModelById('AIvocado/u2netp');
  const esrganCatalog = getCatalogModelById('crustythesockk/RealESRGAN-x4plus-dynamic');

  const pickImage = async (
    source: 'gallery' | 'camera',
    onPicked: (uri: string) => void,
  ) => {
    const res =
      source === 'camera'
        ? await launchCamera({ mediaType: 'photo' })
        : await launchImageLibrary({ mediaType: 'photo', selectionLimit: 1 });
    const uri = res.assets?.[0]?.uri;
    if (uri) onPicked(uri);
  };

  const runGenerate = async (promptOverride?: string) => {
    const activePrompt = (promptOverride ?? prompt).trim();
    if (!activePrompt || genBusy) return;
    setGenBusy(true);
    setGenError(null);
    setGenStep({ step: 0, total: 20 });
    setPreviewPath(null);
    try {
      const item = await imageStudioService.generateImage({
        prompt: activePrompt,
        negativePrompt: negativePrompt.trim() || undefined,
        onProgress: (step, total) => setGenStep({ step, total }),
        onPreview: p => setPreviewPath(p),
      });
      setGenResult(item);
      setPreviewPath(item.path);
    } catch (err: any) {
      setGenError(err?.message || 'Image generation failed.');
    } finally {
      setGenBusy(false);
    }
  };

  const handleApplyPromptEdit = () => {
    const delta = editInstruction.trim();
    if (!delta) return;
    const merged = prompt.trim() ? `${prompt.trim()}, ${delta}` : delta;
    setPrompt(merged);
    setEditInstruction('');
    runGenerate(merged);
  };

  const runRemoveBg = async () => {
    if (!bgSourceUri || bgBusy) return;
    setBgBusy(true);
    setBgError(null);
    setBgStatus('Starting…');
    try {
      const item = await imageStudioService.removeBackground({
        imageUri: bgSourceUri,
        onStatus: setBgStatus,
      });
      setBgResult(item);
    } catch (err: any) {
      setBgError(err?.message || 'Background removal failed.');
    } finally {
      setBgBusy(false);
    }
  };

  const runUpscale = async () => {
    if (!upSourceUri || upBusy) return;
    setUpBusy(true);
    setUpError(null);
    setUpStatus('Starting…');
    try {
      const item = await imageStudioService.upscaleImage({
        imageUri: upSourceUri,
        scale: upScale,
        onStatus: setUpStatus,
      });
      setUpResult(item);
    } catch (err: any) {
      setUpError(err?.message || 'Upscaling failed.');
    } finally {
      setUpBusy(false);
    }
  };

  const saveGallery = async (path: string, prefix: string) => {
    try {
      await imageStudioService.saveToGallery(path, prefix);
      Alert.alert('Saved to Gallery', 'Saved to Pictures/LocalLab.');
    } catch (err: any) {
      Alert.alert('Save failed', err?.message || 'Could not save image.');
    }
  };

  const shareFile = async (path: string) => {
    try {
      await imageStudioService.shareImage(path);
    } catch (err: any) {
      Alert.alert('Share failed', err?.message || 'Could not share image.');
    }
  };

  const fileUri = (p: string) => (p.startsWith('file://') || p.startsWith('content://') ? p : `file://${p}`);

  const renderInlineDownload = (model: ReturnType<typeof getCatalogModelById>) => {
    if (!model) return null;
    return (
      <ModelCard
        model={model}
        tier={detectedTier}
        installed={installedModels[model.id]}
        download={downloads[model.id]}
        onPressCard={() => {}}
        onDownload={() => downloadManagerBridge.startModelDownload(model)}
        onPause={() => downloadManagerBridge.pauseDownload(model.id)}
        onResume={() => downloadManagerBridge.resumeDownload(model.id)}
        onCancel={() => downloadManagerBridge.cancelDownload(model.id)}
        onOpenOrLoad={() => {}}
        onDelete={() => downloadManagerBridge.deleteModel(model.id)}
      />
    );
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]}>
      <View
        style={[
          styles.topBar,
          { paddingTop: insets.top + 10, borderBottomColor: colors.border },
        ]}
      >
        <Text style={[type.title, { color: colors.text }]}>Image Studio</Text>
        <View style={styles.tabRow}>
          {(
            [
              { id: 'generate', label: 'Generate' },
              { id: 'rmbg', label: 'Remove BG' },
              { id: 'upscale', label: 'Upscale' },
            ] as const
          ).map(t => {
            const active = tab === t.id;
            return (
              <TouchableOpacity
                key={t.id}
                onPress={() => setTab(t.id)}
                style={[
                  styles.tabChip,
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
                  {t.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollBody}
        keyboardShouldPersistTaps="handled"
      >
        {tab === 'generate' && (
          <View style={styles.sectionGap}>
            {!sdInstalled ? (
              <>
                <StatusBanner
                  variant="info"
                  message="Download an on-device SD 1.5 model to generate 512x512 images offline."
                />
                {renderInlineDownload(sdCatalog)}
              </>
            ) : (
              <>
                <View
                  style={[
                    styles.card,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}
                >
                  <Text style={[type.caption, { color: colors.textSecondary }]}>
                    Prompt (512×512 · 20 steps · about 30–60 seconds on this phone)
                  </Text>
                  <TextInput
                    value={prompt}
                    onChangeText={setPrompt}
                    placeholder="Describe the image you want to create…"
                    placeholderTextColor={colors.textMuted}
                    multiline
                    style={[
                      type.body,
                      styles.inputBox,
                      {
                        color: colors.text,
                        backgroundColor: colors.surfaceElevated,
                        borderColor: colors.border,
                      },
                    ]}
                  />
                  <TextInput
                    value={negativePrompt}
                    onChangeText={setNegativePrompt}
                    placeholder="Negative prompt (optional, e.g. blurry, low quality)"
                    placeholderTextColor={colors.textMuted}
                    style={[
                      type.secondary,
                      styles.negBox,
                      {
                        color: colors.text,
                        backgroundColor: colors.surfaceElevated,
                        borderColor: colors.border,
                      },
                    ]}
                  />
                  {detectedTier <= 4 && (
                    <Text style={[type.caption, { color: colors.warning, marginTop: 8 }]}>
                      Tip: Close other apps before generating on 4 GB phones.
                    </Text>
                  )}
                  <View style={styles.btnRow}>
                    {genBusy ? (
                      <AstryxButton
                        label={`Cancel (Step ${genStep.step}/${genStep.total})`}
                        variant="danger"
                        icon="stop"
                        onPress={() => imageStudioService.cancelGeneration()}
                        style={{ flex: 1 }}
                      />
                    ) : (
                      <AstryxButton
                        label="Generate 512×512"
                        icon="sparkles"
                        disabled={!prompt.trim()}
                        onPress={() => runGenerate()}
                        style={{ flex: 1 }}
                      />
                    )}
                  </View>
                </View>

                {genBusy && (
                  <View
                    style={[
                      styles.progressCard,
                      { backgroundColor: colors.surface, borderColor: colors.border },
                    ]}
                  >
                    <ActivityIndicator color={colors.accent} />
                    <Text style={[type.secondary, { color: colors.text }]}>
                      Step {genStep.step}/{genStep.total} — forming image on-device…
                    </Text>
                  </View>
                )}

                {!!genError && (
                  <StatusBanner message={genError} onRetry={() => runGenerate()} />
                )}

                {previewPath && (
                  <View
                    style={[
                      styles.card,
                      { backgroundColor: colors.surface, borderColor: colors.border },
                    ]}
                  >
                    <Image
                      source={{ uri: fileUri(previewPath) }}
                      style={styles.previewSquare}
                      resizeMode="contain"
                    />
                    {genResult && !genBusy && (
                      <>
                        <View style={styles.btnRow}>
                          <AstryxButton
                            label="Save to Gallery"
                            icon="save"
                            compact
                            onPress={() => saveGallery(genResult.path, 'gen')}
                            style={{ flex: 1 }}
                          />
                          <AstryxButton
                            label="Share"
                            icon="share"
                            variant="secondary"
                            compact
                            onPress={() => shareFile(genResult.path)}
                          />
                        </View>
                        <View style={styles.btnRow}>
                          <AstryxButton
                            label="Remove BG"
                            icon="image"
                            variant="secondary"
                            compact
                            onPress={() => {
                              setBgSourceUri(fileUri(genResult.path));
                              setTab('rmbg');
                            }}
                            style={{ flex: 1 }}
                          />
                          <AstryxButton
                            label="Upscale"
                            icon="sparkles"
                            variant="secondary"
                            compact
                            onPress={() => {
                              setUpSourceUri(fileUri(genResult.path));
                              setTab('upscale');
                            }}
                            style={{ flex: 1 }}
                          />
                        </View>
                        <View style={styles.editChatRow}>
                          <TextInput
                            value={editInstruction}
                            onChangeText={setEditInstruction}
                            placeholder="Image edit chat: e.g. add golden sunset lighting"
                            placeholderTextColor={colors.textMuted}
                            style={[
                              type.secondary,
                              styles.editInput,
                              {
                                color: colors.text,
                                backgroundColor: colors.surfaceElevated,
                                borderColor: colors.border,
                              },
                            ]}
                          />
                          <AstryxButton
                            label="Apply"
                            compact
                            disabled={!editInstruction.trim()}
                            onPress={handleApplyPromptEdit}
                          />
                        </View>
                      </>
                    )}
                  </View>
                )}
              </>
            )}
          </View>
        )}

        {tab === 'rmbg' && (
          <View style={styles.sectionGap}>
            {!bgInstalled ? (
              <>
                <StatusBanner
                  variant="info"
                  message="Download RMBG-1.4 (42 MB primary) or U2-Net-P (4.4 MB light fallback) for offline cutouts."
                />
                {renderInlineDownload(rmbgCatalog)}
                {renderInlineDownload(u2netCatalog)}
              </>
            ) : (
              <>
                <View
                  style={[
                    styles.card,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}
                >
                  <Text style={[type.caption, { color: colors.textSecondary }]}>
                    On-device cutout ({bgInstalled.modelId.includes('RMBG') ? 'RMBG-1.4' : 'U2-Net-P'})
                  </Text>
                  <View style={styles.btnRow}>
                    <AstryxButton
                      label="Pick from Gallery"
                      icon="image"
                      variant="secondary"
                      compact
                      onPress={() =>
                        pickImage('gallery', uri => {
                          setBgSourceUri(uri);
                          setBgResult(null);
                        })
                      }
                      style={{ flex: 1 }}
                    />
                    <AstryxButton
                      label="Camera"
                      icon="camera"
                      variant="secondary"
                      compact
                      onPress={() =>
                        pickImage('camera', uri => {
                          setBgSourceUri(uri);
                          setBgResult(null);
                        })
                      }
                    />
                  </View>
                  {bgSourceUri && (
                    <Image
                      source={{ uri: bgSourceUri }}
                      style={[styles.previewSquare, { marginTop: 12 }]}
                      resizeMode="contain"
                    />
                  )}
                  <View style={styles.btnRow}>
                    <AstryxButton
                      label={bgBusy ? bgStatus || 'Removing…' : 'Remove Background'}
                      icon="sparkles"
                      loading={bgBusy}
                      disabled={!bgSourceUri || bgBusy}
                      onPress={runRemoveBg}
                      style={{ flex: 1 }}
                    />
                  </View>
                </View>

                {!!bgError && <StatusBanner message={bgError} onRetry={runRemoveBg} />}

                {bgResult?.transparentPath && (
                  <View
                    style={[
                      styles.card,
                      { backgroundColor: colors.surface, borderColor: colors.border },
                    ]}
                  >
                    <Text style={[type.caption, { color: colors.textSecondary, marginBottom: 8 }]}>
                      Transparent cutout preview ({bgResult.width}×{bgResult.height})
                    </Text>
                    <View style={styles.checkerWrap}>
                      <CheckerboardBackground width={280} height={280} />
                      <Image
                        source={{ uri: fileUri(bgResult.transparentPath) }}
                        style={styles.checkerImg}
                        resizeMode="contain"
                      />
                    </View>
                    <View style={styles.btnRow}>
                      <AstryxButton
                        label="Save transparent PNG"
                        icon="save"
                        compact
                        onPress={() => saveGallery(bgResult.transparentPath!, 'cutout')}
                        style={{ flex: 1 }}
                      />
                      {bgResult.whiteBgPath && (
                        <AstryxButton
                          label="Save white bg"
                          icon="save"
                          variant="secondary"
                          compact
                          onPress={() => saveGallery(bgResult.whiteBgPath!, 'cutout_white')}
                          style={{ flex: 1 }}
                        />
                      )}
                    </View>
                    <View style={styles.btnRow}>
                      <AstryxButton
                        label="Share PNG"
                        icon="share"
                        variant="ghost"
                        compact
                        onPress={() => shareFile(bgResult.transparentPath!)}
                        style={{ flex: 1 }}
                      />
                    </View>
                  </View>
                )}
              </>
            )}
          </View>
        )}

        {tab === 'upscale' && (
          <View style={styles.sectionGap}>
            {!upInstalled ? (
              <>
                <StatusBanner
                  variant="info"
                  message="Download Real-ESRGAN x4plus (64 MB) to upscale photos 2x or 4x offline."
                />
                {renderInlineDownload(esrganCatalog)}
              </>
            ) : (
              <>
                <View
                  style={[
                    styles.card,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}
                >
                  <Text style={[type.caption, { color: colors.textSecondary }]}>
                    Real-ESRGAN Super-Resolution
                  </Text>
                  <View style={styles.btnRow}>
                    <AstryxButton
                      label="Pick from Gallery"
                      icon="image"
                      variant="secondary"
                      compact
                      onPress={() =>
                        pickImage('gallery', uri => {
                          setUpSourceUri(uri);
                          setUpResult(null);
                        })
                      }
                      style={{ flex: 1 }}
                    />
                    <AstryxButton
                      label="Camera"
                      icon="camera"
                      variant="secondary"
                      compact
                      onPress={() =>
                        pickImage('camera', uri => {
                          setUpSourceUri(uri);
                          setUpResult(null);
                        })
                      }
                    />
                  </View>

                  <View style={[styles.btnRow, { marginTop: 10 }]}>
                    {([2, 4] as const).map(s => (
                      <TouchableOpacity
                        key={s}
                        onPress={() => setUpScale(s)}
                        style={[
                          styles.scalePill,
                          {
                            backgroundColor:
                              upScale === s ? colors.accent : colors.surfaceElevated,
                            borderColor:
                              upScale === s ? colors.accent : colors.border,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            type.caption,
                            {
                              color:
                                upScale === s ? colors.accentText : colors.textSecondary,
                            },
                          ]}
                        >
                          {s}x Upscale
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>

                  {upSourceUri && (
                    <Image
                      source={{ uri: upSourceUri }}
                      style={[styles.previewSquare, { marginTop: 12 }]}
                      resizeMode="contain"
                    />
                  )}
                  <View style={styles.btnRow}>
                    <AstryxButton
                      label={upBusy ? upStatus || 'Upscaling…' : `Run ${upScale}x Upscale`}
                      icon="sparkles"
                      loading={upBusy}
                      disabled={!upSourceUri || upBusy}
                      onPress={runUpscale}
                      style={{ flex: 1 }}
                    />
                  </View>
                </View>

                {!!upError && <StatusBanner message={upError} onRetry={runUpscale} />}

                {upResult && (
                  <View
                    style={[
                      styles.card,
                      { backgroundColor: colors.surface, borderColor: colors.border },
                    ]}
                  >
                    <Text style={[type.caption, { color: colors.textSecondary, marginBottom: 8 }]}>
                      Upscaled result ({upResult.width}×{upResult.height})
                    </Text>
                    <Image
                      source={{ uri: fileUri(upResult.path) }}
                      style={styles.previewSquare}
                      resizeMode="contain"
                    />
                    <View style={styles.btnRow}>
                      <AstryxButton
                        label="Save to Gallery"
                        icon="save"
                        compact
                        onPress={() => saveGallery(upResult.path, `upscale_${upScale}x`)}
                        style={{ flex: 1 }}
                      />
                      <AstryxButton
                        label="Share"
                        icon="share"
                        variant="secondary"
                        compact
                        onPress={() => shareFile(upResult.path)}
                      />
                    </View>
                  </View>
                )}
              </>
            )}
          </View>
        )}

        {/* Last 12 results gallery strip */}
        {studioResults.length > 0 && (
          <View style={styles.stripSection}>
            <Text style={[type.caption, { color: colors.textSecondary, marginBottom: 8 }]}>
              Recent studio results (last {studioResults.length}/12)
            </Text>
            <FlatList
              horizontal
              data={studioResults}
              keyExtractor={item => item.id}
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 8 }}
              renderItem={({ item }) => (
                <TouchableOpacity
                  onPress={() => {
                    if (item.tool === 'generate') {
                      setGenResult(item);
                      setPreviewPath(item.path);
                      setTab('generate');
                    } else if (item.tool === 'rmbg') {
                      setBgResult(item);
                      setTab('rmbg');
                    } else {
                      setUpResult(item);
                      setTab('upscale');
                    }
                  }}
                  style={[
                    styles.stripItem,
                    { borderColor: colors.border, backgroundColor: colors.surface },
                  ]}
                >
                  <Image
                    source={{ uri: fileUri(item.path) }}
                    style={styles.stripThumb}
                    resizeMode="cover"
                  />
                </TouchableOpacity>
              )}
            />
          </View>
        )}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  topBar: {
    paddingHorizontal: ASTRYX_SPACING.page,
    paddingBottom: 12,
    borderBottomWidth: 1,
  },
  tabRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
  },
  tabChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: ASTRYX_RADIUS.chip,
    borderWidth: 1,
  },
  scrollBody: {
    padding: ASTRYX_SPACING.page,
    paddingBottom: 36,
  },
  sectionGap: {
    gap: 12,
  },
  card: {
    borderRadius: ASTRYX_RADIUS.card,
    borderWidth: 1,
    padding: ASTRYX_SPACING.insideLg,
  },
  inputBox: {
    marginTop: 8,
    borderRadius: ASTRYX_RADIUS.button,
    borderWidth: 1,
    padding: 10,
    minHeight: 74,
    textAlignVertical: 'top',
  },
  negBox: {
    marginTop: 8,
    borderRadius: ASTRYX_RADIUS.button,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  btnRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
  },
  progressCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: ASTRYX_RADIUS.button,
    borderWidth: 1,
  },
  previewSquare: {
    width: '100%',
    height: 260,
    borderRadius: 12,
  },
  checkerWrap: {
    width: 280,
    height: 280,
    alignSelf: 'center',
    borderRadius: 12,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkerImg: {
    width: 280,
    height: 280,
  },
  editChatRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
  },
  editInput: {
    flex: 1,
    borderRadius: ASTRYX_RADIUS.button,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  scalePill: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
    borderRadius: ASTRYX_RADIUS.chip,
    borderWidth: 1,
  },
  stripSection: {
    marginTop: 18,
  },
  stripItem: {
    width: 68,
    height: 68,
    borderRadius: 10,
    borderWidth: 1,
    overflow: 'hidden',
  },
  stripThumb: {
    width: '100%',
    height: '100%',
  },
});
