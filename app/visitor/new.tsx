import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { Redirect, useLocalSearchParams, usePreventRemove, useRouter } from 'expo-router';
import { Camera, Check, Image as ImageIcon } from '@/components/icons';
import { type ReactNode, useState } from 'react';
import { ScrollView, StyleSheet, TextInput, type TextInputProps, View } from 'react-native';
import { AppText, AskSheet, Card, ChoiceChips, FormFooter, NotFound, Press, PrimaryButton, Screen, ScreenHeader, SecondaryButton, underHeader } from '@/components/ui';
import { copy } from '@/constants/copy';
import type { Patient, Visitor } from '@/data/types';
import { VoiceRecorder, type Voice } from '@/components/visitor/VoiceRecorder';
import { firstName, withRoom } from '@/lib/format';
import { haptics } from '@/lib/haptics';
import { useLeave } from '@/lib/useLeave';
import { cleanPurpose as clean, isVaguePurpose } from '@/lib/visit';
import { useCurrentNurse } from '@/store/selectors';
import { useAppStore } from '@/store/useAppStore';
import { showToast } from '@/store/useToast';
import { color, radius, space, tap, type } from '@/theme';

const OTHER = 'Other';
const SMALLEST = 300; // pixels; below this a face is blurred at full size
const t = copy.visitor;

export default function NewVisitorRoute() {
  const { patientId, visitorId } = useLocalSearchParams<{ patientId?: string; visitorId?: string }>();
  const nurse = useCurrentNurse();
  const patient = useAppStore((s) => s.patients.find((p) => p.id === patientId));
  const visitor = useAppStore((s) => s.visitors.find((v) => v.id === visitorId && v.patientId === patientId));
  if (!patient || (visitorId && !visitor)) return <NotFound />;
  if (!patient.isDementia || !nurse.assignedPatientIds.includes(patient.id)) {
    return <Redirect href={`/patient/${patient.id}`} />;
  }
  return <VisitorForm patient={patient} visitor={visitor} />;
}

function VisitorForm({ patient, visitor }: { patient: Patient; visitor?: Visitor }) {
  const router = useRouter();
  const patientHref = `/patient/${patient.id}?tab=people` as const;
  const leave = useLeave(patientHref);
  const [name, setName] = useState(visitor?.name ?? '');
  const listed = !visitor || t.relationships.includes(visitor.relationship);
  const [choice, setChoice] = useState<string | null>(listed ? visitor?.relationship ?? null : OTHER);
  const [other, setOther] = useState(listed ? '' : visitor?.relationship ?? '');
  const [purpose, setPurpose] = useState(visitor?.visitPurpose ?? '');
  const [consent, setConsent] = useState(!!visitor);
  const [photoUri, setPhotoUri] = useState<string | null>(visitor?.photoUri ?? null);
  const [voice, setVoice] = useState<Voice | null>(visitor?.voiceUri ? { uri: visitor.voiceUri, ms: visitor.voiceMs } : null);
  const [recording, setRecording] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [touched, setTouched] = useState({ name: false, other: false, purpose: false });
  const [finished, setFinished] = useState(false);
  const [ask, setAsk] = useState<{ repeat: () => void } | null>(null);

  const cleanName = name.trim();
  const relationship = (choice === OTHER ? other : choice ?? '').trim();
  const cleanPurpose = clean(purpose);
  const vague = !!cleanPurpose && isVaguePurpose(cleanPurpose);
  const worded = !!cleanName && !!relationship && !!cleanPurpose && !vague;
  const complete = worded && consent && !!photoUri && !recording;
  const now = JSON.stringify([name, choice, other, purpose, consent, photoUri, voice?.uri]);
  const [initial] = useState(now);
  const dirty = now !== initial || recording;
  const disablePrevention = usePreventRemove(dirty && !finished, ({ repeat }) => setAsk({ repeat }));

  const toggleConsent = () => {
    haptics.select();
    if (consent) {
      setPhotoUri(null);
      setVoice(null);
    }
    setConsent(!consent);
  };

  const pick = async (from: 'camera' | 'library') => {
    setPhotoError(null);
    try {
      if (from === 'camera') {
        const { granted } = await ImagePicker.requestCameraPermissionsAsync();
        if (!granted) {
          setPhotoError(t.cameraDenied);
          return;
        }
      }
      const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.8, allowsEditing: true, aspect: [1, 1] };
      const result = from === 'camera'
        ? await ImagePicker.launchCameraAsync(options)
        : await ImagePicker.launchImageLibraryAsync(options);
      if (result.canceled) return;
      const { uri, width, height } = result.assets[0];
      if (Math.min(width, height) < SMALLEST) setPhotoError(t.photoSmall);
      else setPhotoUri(uri);
    } catch {
      setPhotoError(t.photoFailed);
    }
  };

  const save = () => {
    if (!complete || finished) return;
    const input = {
      patientId: patient.id, name: cleanName, relationship, visitPurpose: cleanPurpose, consentGiven: consent, photoUri,
      voiceUri: voice?.uri ?? null, voiceMs: voice?.ms ?? 0,
    };
    if (visitor) useAppStore.getState().updateVisitor(visitor.id, input);
    else useAppStore.getState().addVisitor(input);
    haptics.success();
    setFinished(true);
    disablePrevention();
    showToast(t.saved);
    if (router.canGoBack()) router.back();
    else router.replace(patientHref);
  };

  return (
    <Screen form header={<ScreenHeader title={visitor ? t.editTitle : t.title} subtitle={withRoom(patient)} icon="close" onBack={leave} />}>
        <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
          <Card style={styles.card}>
            <Field
              label={t.name}
              value={name}
              onChangeText={setName}
              maxLength={60}
              autoCapitalize="words"
              onBlur={() => setTouched((s) => ({ ...s, name: true }))}
              error={touched.name && !cleanName ? t.nameError : undefined}
            />
            <View style={styles.gap}>
              <AppText variant="bodyStrong">{t.relationship}</AppText>
              <View style={styles.wrap} accessibilityRole="radiogroup" accessibilityLabel={t.relationship}>
                <ChoiceChips options={t.relationships.map((r) => ({ value: r, label: r }))} value={choice} onChange={setChoice} />
              </View>
              {choice === OTHER ? (
                <Field
                  label={t.relationshipOther}
                  value={other}
                  onChangeText={setOther}
                  maxLength={60}
                  onBlur={() => setTouched((s) => ({ ...s, other: true }))}
                  error={touched.other && !relationship ? t.relationshipError : undefined}
                />
              ) : null}
            </View>
          </Card>
          <Card style={styles.card}>
            <Field
              label={t.purpose}
              prefix={t.purposePrefix}
              help={t.purposeHelp}
              value={purpose}
              onChangeText={setPurpose}
              maxLength={80}
              autoCapitalize="none"
              onBlur={() => setTouched((s) => ({ ...s, purpose: true }))}
              error={touched.purpose && !cleanPurpose ? t.purposeError : touched.purpose && vague ? t.purposeVague : undefined}
            >
              <View style={styles.wrap} accessibilityRole="radiogroup" accessibilityLabel={t.purpose}>
                <ChoiceChips options={t.purposes.map((p) => ({ value: p, label: p }))} value={cleanPurpose} onChange={setPurpose} />
              </View>
            </Field>
            {worded ? (
              <View style={styles.preview} accessibilityLiveRegion="polite">
                <AppText variant="bodyStrong">{t.preview(firstName(patient.name))}</AppText>
                <AppText variant="heading">{copy.people.promptText(cleanName, relationship, cleanPurpose)}</AppText>
                <AppText tone="muted">{t.previewHelp}</AppText>
              </View>
            ) : null}
          </Card>
          <Card style={styles.card}>
            <View style={styles.gap}>
              <Press
                onPress={toggleConsent}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: consent }}
                accessibilityLabel={t.consent}
                style={styles.consent}
              >
                <View style={[styles.box, consent && styles.boxOn]}>
                  {consent ? <Check size={24} strokeWidth={3} color={color.onDark} /> : null}
                </View>
                <AppText style={styles.flex}>{t.consent}</AppText>
              </Press>
              {!consent ? <AppText tone="muted">{t.consentNeeded}</AppText> : null}
            </View>
            <View style={styles.gap}>
              <AppText variant="bodyStrong">{t.photo}</AppText>
              <AppText tone="muted">{t.photoHelp}</AppText>
              {photoUri ? (
                <>
                  <Image
                    source={{ uri: photoUri }}
                    style={styles.photo}
                    contentFit="cover"
                    accessibilityLabel={t.photo}
                    onError={() => { setPhotoUri(null); setPhotoError(t.photoFailed); }}
                  />
                  <View style={styles.wrap}>
                    <SecondaryButton label={t.replace} onPress={() => pick('library')} />
                    <SecondaryButton label={t.remove} onPress={() => setPhotoUri(null)} />
                  </View>
                </>
              ) : (
                <View style={styles.wrap}>
                  <SecondaryButton label={t.takePhoto} icon={Camera} disabled={!consent} onPress={() => pick('camera')} />
                  <SecondaryButton label={t.choosePhoto} icon={ImageIcon} disabled={!consent} onPress={() => pick('library')} />
                </View>
              )}
              {photoError ? <AppText tone="critical" accessibilityLiveRegion="polite">{photoError}</AppText> : null}
              <AppText tone="muted">{copy.photoNotice}</AppText>
            </View>
            <View style={styles.gap}>
              <AppText variant="bodyStrong">{t.voice}</AppText>
              <AppText tone="muted">{t.voiceHelp}</AppText>
              <VoiceRecorder value={voice} name={cleanName} disabled={!consent} onChange={setVoice} onRecording={setRecording} />
            </View>
          </Card>
        </ScrollView>
        <FormFooter hideWhileTyping>
          <PrimaryButton label={t.save} disabled={!complete} onPress={save} />
        </FormFooter>
      <AskSheet
        visible={!!ask}
        title={t.discardTitle}
        body={copy.note.discardBody}
        keepLabel={copy.note.keepEditing}
        actionLabel={t.discard}
        onKeep={() => setAsk(null)}
        onAction={() => { setAsk(null); setFinished(true); ask?.repeat(); }}
      />
    </Screen>
  );
}

type FieldProps = TextInputProps & { label: string; prefix?: string; help?: string; error?: string; children?: ReactNode };

function Field({ label, prefix, help, error, children, ...input }: FieldProps) {
  return (
    <View style={styles.gap}>
      <AppText variant="bodyStrong">{label}</AppText>
      {prefix ? <AppText>{prefix}</AppText> : null}
      <TextInput
        {...input}
        autoCorrect={false}
        accessibilityLabel={prefix ? `${label}. ${prefix}` : label}
        accessibilityHint={error ?? help}
        style={[styles.input, !!error && styles.inputError]}
      />
      {error ? <AppText tone="critical" accessibilityLiveRegion="polite">{error}</AppText> : null}
      {help ? <AppText tone="muted">{help}</AppText> : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  body: { padding: space.lg, paddingTop: underHeader, gap: space.lg },
  card: { gap: space.xl },
  gap: { gap: space.sm },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  input: {
    ...type.body, lineHeight: undefined, minHeight: 52, paddingHorizontal: space.lg, borderRadius: radius.sm, borderWidth: 1,
    borderColor: color.field, backgroundColor: color.surface, color: color.ink,
  },
  inputError: { borderColor: color.critical },
  consent: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: tap.primary },
  box: {
    width: 32, height: 32, borderRadius: 8, borderWidth: 2, borderColor: color.primary, backgroundColor: color.surface,
    alignItems: 'center', justifyContent: 'center',
  },
  boxOn: { backgroundColor: color.primary },
  photo: { width: '100%', maxWidth: 320, aspectRatio: 1, borderRadius: radius.lg, borderWidth: 1, borderColor: color.imageEdge },
  preview: { gap: space.xs, padding: space.lg, borderRadius: radius.md, backgroundColor: color.soft },
});
