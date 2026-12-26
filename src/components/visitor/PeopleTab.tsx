import { useRouter } from 'expo-router';
import { Plus, UsersRound } from '@/components/icons';
import { useMemo, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { AppText, Avatar, Card, EmptyState, PrimaryButton, SecondaryButton, SectionTitle, TextButton } from '@/components/ui';
import { copy } from '@/constants/copy';
import type { Patient, Visitor } from '@/data/types';
import { firstName, formatDate } from '@/lib/format';
import { useAppStore } from '@/store/useAppStore';
import { color, radius, space, tap, type } from '@/theme';
import { NursePrompt } from './NursePrompt';
import { VoicePlayer } from './VoicePlayer';

export function PeopleTab({ patient, canEdit }: { patient: Patient; canEdit: boolean }) {
  const router = useRouter();
  const visitors = useAppStore((s) => s.visitors);
  const [query, setQuery] = useState('');
  const [prompt, setPrompt] = useState<Visitor | null>(null);
  const mine = useMemo(
    () => visitors.filter((v) => v.patientId === patient.id).sort((a, b) => b.visitedAt - a.visitedAt),
    [visitors, patient.id],
  );
  const edit = (v: Visitor) => router.push(`/visitor/new?patientId=${patient.id}&visitorId=${v.id}`);
  const q = query.trim().toLowerCase();
  const shown = mine.filter((v) => `${v.name} ${v.relationship}`.toLowerCase().includes(q));

  return (
    <View style={styles.list}>
      <SectionTitle>{copy.people.heading}</SectionTitle>
      {mine.length > 5 ? (
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder={copy.people.search}
          placeholderTextColor={color.muted}
          accessibilityLabel={copy.people.search}
          style={styles.search}
        />
      ) : null}
      {mine.length === 0 ? (
        <EmptyState icon={UsersRound} title={copy.people.empty} body={copy.people.emptyBody(firstName(patient.name))} />
      ) : null}
      {mine.length > 0 && shown.length === 0 ? <AppText tone="muted">{copy.people.noMatch(query.trim())}</AppText> : null}
      {shown.map((v) => (
        <Card key={v.id} style={styles.card}>
          <View style={styles.row}>
            <Avatar
              name={v.name}
              size={96}
              photoUri={v.photoUri}
              a11yLabel={v.photoUri ? copy.people.photo(v.name, v.relationship) : copy.people.noPhoto(v.name)}
            />
            <View style={styles.details}>
              <AppText variant="heading">{v.name}</AppText>
              <AppText>{v.relationship}</AppText>
              <AppText>{copy.people.visitedTo(v.visitPurpose)}</AppText>
              <AppText variant="caption" tone="muted">{formatDate(v.visitedAt)}</AppText>
            </View>
          </View>
          {v.voiceUri ? <VoicePlayer uri={v.voiceUri} ms={v.voiceMs} name={v.name} /> : null}
          <View style={styles.actions}>
            <PrimaryButton
              height={tap.min}
              style={styles.main}
              label={copy.people.prompt(firstName(patient.name))}
              a11yLabel={`${copy.people.prompt(firstName(patient.name))}, ${v.name}`}
              onPress={() => setPrompt(v)}
            />
            {canEdit ? (
              <TextButton
                label={v.photoUri ? copy.people.edit : copy.people.addPhoto}
                a11yLabel={`${v.photoUri ? copy.people.edit : copy.people.addPhoto}, ${v.name}`}
                onPress={() => edit(v)}
              />
            ) : null}
          </View>
        </Card>
      ))}
      {canEdit ? <SecondaryButton label={copy.people.add} icon={Plus} onPress={() => router.push(`/visitor/new?patientId=${patient.id}`)} /> : null}
      <AppText tone="muted">{copy.photoNotice}</AppText>
      <NursePrompt visitor={prompt} onClose={() => setPrompt(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: space.md },
  card: { gap: space.lg },
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.md },
  main: { flexGrow: 1 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  details: { flexGrow: 1, flexShrink: 1, flexBasis: 150 },
  search: {
    ...type.body, minHeight: 52, paddingHorizontal: space.lg, borderRadius: radius.sm, borderWidth: 1,
    borderColor: color.field, backgroundColor: color.surface, color: color.ink,
  },
});
