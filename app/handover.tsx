import { useLocalSearchParams, useRouter } from 'expo-router';
import { Check, UsersRound } from 'lucide-react-native';
import { useState } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText, Avatar, Chevron, EmptyState, InfoNote, Press, PrimaryButton, Screen, ScreenHeader, SectionTitle } from '@/components/ui';
import { copy, languageNameEnglish } from '@/constants/copy';
import { pendingFacts } from '@/lib/facts';
import { firstName, withRoom } from '@/lib/format';
import { openHandover } from '@/lib/handover';
import { haptics } from '@/lib/haptics';
import { useLeave } from '@/lib/useLeave';
import { useAssignedPatients, useCurrentNurse } from '@/store/selectors';
import { useAppStore } from '@/store/useAppStore';
import { showToast } from '@/store/useToast';
import { color, radius, space, type } from '@/theme';

const t = copy.handover;

export default function HandOver() {
  const params = useLocalSearchParams<{ patientId?: string; to?: string }>();
  const router = useRouter();
  const leave = useLeave();
  const insets = useSafeAreaInsets();
  const nurse = useCurrentNurse();
  const patients = useAssignedPatients();
  const notes = useAppStore((s) => s.notes);
  const handovers = useAppStore((s) => s.handovers);
  const others = useAppStore((s) => s.nurses).filter((n) => n.id !== nurse.id);
  const [picked, setPicked] = useState<string[]>(params.patientId ? [params.patientId] : []);
  const [toId, setToId] = useState<string | null>(params.to ?? null);
  const [message, setMessage] = useState('');

  // A patient whose last handover is still unread cannot be chosen, even from a link.
  const chosen = patients.filter((p) => picked.includes(p.id) && !openHandover(handovers, p.id));
  const to = others.find((n) => n.id === toId);
  const toName = to ? firstName(to.name) : '';

  const toggle = (id: string) => {
    haptics.select();
    setPicked((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));
  };

  const save = () => {
    if (!to || chosen.length === 0) return;
    const { handOver, undoHandOver } = useAppStore.getState();
    const who = chosen.length === 1 ? firstName(chosen[0].name) : t.patients(chosen.length);
    const ids = handOver(chosen.map((p) => p.id), to.id, message);
    if (ids.length === 0) return;
    haptics.success();
    router.dismissTo('/');
    showToast(t.done(who, toName), () => undoHandOver(ids));
  };

  return (
    <Screen>
      <KeyboardAvoidingView behavior="padding" style={styles.flex}>
        <ScreenHeader title={t.title} icon="close" onBack={leave} />
        {patients.length === 0 ? <EmptyState icon={UsersRound} title={t.none} /> : (
          <>
            <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
              <View style={styles.gap}>
                <SectionTitle>{t.who}</SectionTitle>
                {patients.map((p) => {
                  const blocked = !!openHandover(handovers, p.id);
                  const pending = pendingFacts(notes, p.id).length;
                  const on = chosen.includes(p);
                  return (
                    <Option
                      key={p.id}
                      role={blocked ? 'button' : 'checkbox'}
                      on={on}
                      name={p.name}
                      label={withRoom(p)}
                      photoUri={p.photoUri}
                      detail={blocked ? t.reviewFirst : pending > 0 ? t.pending(pending) : p.room ?? ''}
                      tone={blocked ? 'critical' : pending > 0 ? 'pending' : 'muted'}
                      onPress={() => (blocked ? router.push(`/patient/${p.id}?tab=timeline`) : toggle(p.id))}
                    />
                  );
                })}
              </View>
              <View style={styles.gap} accessibilityRole="radiogroup" accessibilityLabel={t.to}>
                <SectionTitle>{t.to}</SectionTitle>
                {others.map((n) => (
                  <Option
                    key={n.id}
                    role="radio"
                    on={n.id === toId}
                    name={n.name}
                    label={n.name}
                    detail={n.languages.map((l) => languageNameEnglish[l]).join(', ')}
                    onPress={() => { haptics.select(); setToId(n.id); }}
                  />
                ))}
              </View>
              <View style={styles.gap}>
                <SectionTitle>{t.message}</SectionTitle>
                <TextInput
                  value={message}
                  onChangeText={setMessage}
                  placeholder={t.messageHint}
                  placeholderTextColor={color.muted}
                  accessibilityLabel={t.message}
                  multiline
                  maxLength={300}
                  textAlignVertical="top"
                  style={styles.input}
                />
              </View>
              {to && chosen.length > 0 ? <InfoNote text={t.effect(toName, chosen.length)} /> : null}
            </ScrollView>
            <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, space.md) }]}>
              <PrimaryButton label={to ? t.saveTo(toName) : t.save} disabled={!to || chosen.length === 0} onPress={save} />
            </View>
          </>
        )}
      </KeyboardAvoidingView>
    </Screen>
  );
}

type OptionProps = {
  role: 'checkbox' | 'radio' | 'button'; on: boolean; name: string; label: string; detail: string; photoUri?: string | null;
  tone?: 'muted' | 'pending' | 'critical'; onPress: () => void;
};

function Option({ role, on, name, label, detail, photoUri, tone = 'muted', onPress }: OptionProps) {
  return (
    <Press
      onPress={onPress}
      accessibilityRole={role}
      accessibilityState={role === 'button' ? undefined : { checked: on }}
      accessibilityLabel={detail ? `${label}, ${detail}` : label}
      style={[styles.option, on && styles.optionOn]}
    >
      <Avatar name={name} size={48} photoUri={photoUri} />
      <View style={styles.flex}>
        <AppText variant="bodyStrong">{name}</AppText>
        {detail ? <AppText tone={tone}>{detail}</AppText> : null}
      </View>
      {role === 'button' ? <Chevron /> : (
        <View style={[styles.mark, role === 'radio' && styles.round, on && styles.markOn]}>
          {on ? <Check size={18} strokeWidth={3} color={color.ink} /> : null}
        </View>
      )}
    </Press>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  body: { padding: space.lg, gap: space.xxl },
  gap: { gap: space.sm },
  option: {
    minHeight: 72, flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, borderRadius: radius.md,
    borderWidth: 2, borderColor: color.border, backgroundColor: color.surface,
  },
  optionOn: { borderColor: color.brand500 },
  mark: {
    width: 28, height: 28, borderRadius: 8, borderWidth: 2, borderColor: color.muted, backgroundColor: color.surface,
    alignItems: 'center', justifyContent: 'center',
  },
  round: { borderRadius: radius.pill },
  markOn: { backgroundColor: color.brand500, borderColor: color.brand500 },
  input: {
    ...type.body, minHeight: 96, padding: space.lg, borderRadius: radius.sm, borderWidth: 1, borderColor: color.border,
    backgroundColor: color.surface, color: color.ink,
  },
  footer: { paddingHorizontal: space.lg, paddingTop: space.sm },
});
