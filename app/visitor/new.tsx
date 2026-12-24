import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { Redirect, useLocalSearchParams, usePreventRemove, useRouter } from 'expo-router';
import { Camera, Check, Image as ImageIcon } from 'lucide-react-native';
import { useState } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet, TextInput, type TextInputProps, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText, AskSheet, ChoiceChips, NotFound, Press, PrimaryButton, Screen, ScreenHeader, SecondaryButton } from '@/components/ui';
import { copy } from '@/constants/copy';
import type { Patient } from '@/data/types';
import { haptics } from '@/lib/haptics';
import { useLeave } from '@/lib/useLeave';
import { useCurrentNurse } from '@/store/selectors';
import { useAppStore } from '@/store/useAppStore';
import { showToast } from '@/store/useToast';
import { color, radius, space, tap, type } from '@/theme';

const OTHER = 'Other';
const t = copy.visitor;

export default function NewVisitorRoute() {
  const { patientId } = useLocalSearchParams<{ patientId?: string }>();
  const nurse = useCurrentNurse();
  const patient = useAppStore((s) => s.patients.find((p) => p.id === patientId));
  if (!patient) return <NotFound />;
  if (!patient.isDementia || !nurse.assignedPatientIds.includes(patient.id)) {
    return <Redirect href={`/patient/${patient.id}`} />;
  }
  return <VisitorForm patient={patient} />;
}

function VisitorForm({ patient }: { patient: Patient }) {
  const router = useRouter();
  const patientHref = `/patient/${patient.id}?tab=people` as const;
  const leave = useLeave(patientHref);
  const insets = useSafeAreaInsets();
  const [name, setName] = useState('');
  const [choice, setChoice] = useState<string | null>(null);
  const [other, setOther] = useState('');
  const [purpose, setPurpose] = useState('');
  const [consent, setConsent] = useState(false);
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [touched, setTouched] = useState({ name: false, other: false, purpose: false });
  const [finished, setFinished] = useState(false);
  const [ask, setAsk] = useState<{ repeat: () => void } | null>(null);

  const cleanName = name.trim();
  const relationship = (choice === OTHER ? other : choice ?? '').trim();
  const cleanPurpose = purpose.trim().replace(/\.+$/, '').trim();
  const complete = !!cleanName && !!relationship && !!cleanPurpose && consent;
  const dirty = !!(name || choice || purpose || consent);
  const disablePrevention = usePreventRemove(dirty && !finished, ({ repeat }) => setAsk({ repeat }));

  const toggleConsent = () => {
    haptics.select();
    if (consent) setPhotoUri(null);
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
      const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.6 };
      const result = from === 'camera'
        ? await ImagePicker.launchCameraAsync(options)
        : await ImagePicker.launchImageLibraryAsync(options);
      if (!result.canceled) setPhotoUri(result.assets[0].uri);
    } catch {
      setPhotoError(t.photoFailed);
    }
  };

  const save = () => {
    if (!complete || finished) return;
    useAppStore.getState().addVisitor({
      patientId: patient.id, name: cleanName, relationship, visitPurpose: cleanPurpose, consentGiven: consent, photoUri,
    });
    haptics.success();
    setFinished(true);
    disablePrevention();
    showToast(t.saved);
    if (router.canGoBack()) router.back();
    else router.replace(patientHref);
  };

  return (
    <Screen>
      <KeyboardAvoidingView behavior="padding" style={styles.flex}>
        <ScreenHeader title={t.title} subtitle={`${patient.name} · ${patient.bedId}`} icon="close" onBack={leave} />
        <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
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
          <Field
            label={t.purpose}
            prefix={t.purposePrefix}
            help={t.purposeHelp}
            value={purpose}
            onChangeText={setPurpose}
            maxLength={80}
            autoCapitalize="none"
            onBlur={() => setTouched((s) => ({ ...s, purpose: true }))}
            error={touched.purpose && !cleanPurpose ? t.purposeError : undefined}
          />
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
        </ScrollView>
        <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, space.md) }]}>
          <PrimaryButton label={t.save} disabled={!complete} onPress={save} />
        </View>
      </KeyboardAvoidingView>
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

type FieldProps = TextInputProps & { label: string; prefix?: string; help?: string; error?: string };

function Field({ label, prefix, help, error, ...input }: FieldProps) {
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
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  body: { padding: space.lg, gap: space.xxl },
  gap: { gap: space.sm },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  input: {
    ...type.body, lineHeight: undefined, minHeight: 52, paddingHorizontal: space.lg, borderRadius: radius.sm, borderWidth: 1,
    borderColor: color.border, backgroundColor: color.surface, color: color.ink,
  },
  inputError: { borderColor: color.critical },
  consent: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: tap.primary },
  box: {
    width: 32, height: 32, borderRadius: 8, borderWidth: 2, borderColor: color.slate600, backgroundColor: color.surface,
    alignItems: 'center', justifyContent: 'center',
  },
  boxOn: { backgroundColor: color.slate600 },
  photo: { width: 96, height: 96, borderRadius: radius.md },
  footer: { paddingHorizontal: space.lg, paddingTop: space.sm },
});
