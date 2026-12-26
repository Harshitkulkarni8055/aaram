import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { AppText, PrimaryButton, SecondaryButton, TextButton } from '@/components/ui';
import { copy } from '@/constants/copy';
import type { Patient } from '@/data/types';
import { useAppStore } from '@/store/useAppStore';
import { showToast } from '@/store/useToast';
import { color, radius, space, tap, type } from '@/theme';

// The room stays empty until a nurse writes it, in whatever words the team uses.
export function PatientHeader({ patient, canEdit }: { patient: Patient; canEdit: boolean }) {
  const [draft, setDraft] = useState<string | null>(null);

  const save = () => {
    useAppStore.getState().setRoom(patient.id, draft ?? '');
    setDraft(null);
    showToast(copy.patient.roomSaved);
  };

  if (!canEdit && !patient.room) return null;
  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        <View style={styles.flex}>
          <AppText tone={patient.room ? 'ink' : 'muted'}>{patient.room ?? copy.patient.room}</AppText>
        </View>
        {draft === null && canEdit ? (
          <TextButton
            label={patient.room ? copy.people.edit : copy.patient.addRoom}
            a11yLabel={patient.room ? copy.patient.changeRoom(patient.room) : copy.patient.addRoom}
            onPress={() => setDraft(patient.room ?? '')}
          />
        ) : null}
      </View>
      {draft !== null && canEdit ? (
        <View style={styles.form}>
          <AppText variant="bodyStrong">{copy.patient.room}</AppText>
          <TextInput
            value={draft}
            onChangeText={setDraft}
            autoFocus
            maxLength={30}
            autoCorrect={false}
            returnKeyType="done"
            onSubmitEditing={save}
            accessibilityLabel={copy.patient.room}
            accessibilityHint={copy.patient.roomHelp}
            style={styles.input}
          />
          <AppText tone="muted">{copy.patient.roomHelp}</AppText>
          <View style={styles.row}>
            <SecondaryButton label={copy.common.cancel} height={tap.min} style={styles.flex} onPress={() => setDraft(null)} />
            <PrimaryButton label={copy.patient.saveRoom} height={tap.min} style={styles.flex} disabled={!draft.trim() && !patient.room} onPress={save} />
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  flex: { flex: 1 },
  form: { gap: space.sm, paddingBottom: space.sm },
  input: {
    ...type.body, lineHeight: undefined, minHeight: 52, paddingHorizontal: space.lg, borderRadius: radius.sm, borderWidth: 1,
    borderColor: color.field, backgroundColor: color.surface, color: color.ink,
  },
});
