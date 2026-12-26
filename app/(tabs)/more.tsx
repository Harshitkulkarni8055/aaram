import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { ArrowLeftRight, Check, CloudOff, History, LogOut, type LucideIcon, RotateCcw, UsersRound } from '@/components/icons';
import { type ComponentRef, type ReactNode, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Switch, View } from 'react-native';
import { SERVER } from '@/api/client';
import { useNavInset } from '@/components/nav/useNavInset';
import { AppText, AskSheet, Avatar, BottomSheet, BrandHeader, cardStyle, Chevron, Press, PrimaryButton, Screen, SectionTitle, underHeader } from '@/components/ui';
import { copy, languageNameEnglish } from '@/constants/copy';
import type { Nurse } from '@/data/types';
import { firstName } from '@/lib/format';
import { haptics } from '@/lib/haptics';
import { useCurrentNurse } from '@/store/selectors';
import { useAppStore } from '@/store/useAppStore';
import { useOnTabReselect } from '@/store/useTabReselect';
import { useOrganization, useSession } from '@/store/useSession';
import { showToast } from '@/store/useToast';
import { color, space } from '@/theme';

const spoken = (n: Nurse) => n.languages.map((l) => languageNameEnglish[l]).join(', ');

export default function More() {
  const router = useRouter();
  const nurse = useCurrentNurse();
  const nurses = useAppStore((s) => s.nurses);
  const notes = useAppStore((s) => s.notes);
  const offline = useAppStore((s) => s.offline);
  const { setOffline, switchNurse, resetData } = useAppStore.getState();
  const [picking, setPicking] = useState(false);
  const [resetting, setResetting] = useState(false);
  const home = useOrganization();
  const inset = useNavInset();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  useOnTabReselect('/more', () => scroll.current?.scrollTo({ y: 0 }));
  const local = notes.filter((n) => n.syncStatus === 'local').length;

  const toggleOffline = (on: boolean) => {
    setOffline(on);
    if (!on && local > 0) showToast(copy.more.synced(local));
  };

  return (
    <Screen
      header={(
        <BrandHeader
          big
          eyebrow={copy.more.title}
          title={firstName(nurse.name)}
          subtitle={home.name}
          end={(
            <Press onPress={() => router.push('/profile')} accessibilityLabel={copy.home.openProfile}>
              <Avatar name={nurse.name} size={48} />
            </Press>
          )}
        />
      )}
    >
      <ScrollView ref={scroll} contentContainerStyle={[styles.list, { paddingBottom: inset }]}>
        <PrimaryButton icon={ArrowLeftRight} label={copy.handover.action} onPress={() => router.push('/handover')} />

        {SERVER ? null : (
          <>
        <View style={styles.section}>
          <SectionTitle>{copy.more.sync}</SectionTitle>
          <View style={[cardStyle(), styles.sync]}>
            <View style={styles.row}>
              <CloudOff size={24} strokeWidth={2} color={color.primary} />
              <View style={styles.flex}>
                <AppText variant="bodyStrong">{copy.more.offline}</AppText>
                <AppText tone="muted">{offline ? copy.more.offlineOn : copy.more.offlineOff}</AppText>
              </View>
              <View style={styles.switch}>
                <Switch
                  value={offline}
                  onValueChange={toggleOffline}
                  accessibilityRole="switch"
                  accessibilityLabel={copy.more.offline}
                  accessibilityState={{ checked: offline }}
                  trackColor={{ true: color.primary, false: color.border }}
                  thumbColor={color.surface}
                />
              </View>
            </View>
            <AppText tone="muted">{copy.home.sync(local, notes.length - local)}</AppText>
          </View>
        </View>

        <View style={styles.section}>
          <SectionTitle>{copy.more.tools}</SectionTitle>
          <View style={cardStyle()}>
            <Row icon={UsersRound} label={copy.more.switchNurse} onPress={() => setPicking(true)} end={<Chevron />} />
            <View style={styles.line} />
            <Row icon={History} label={copy.more.audit} onPress={() => router.push('/audit')} end={<Chevron />} />
            <View style={styles.line} />
            <Row icon={RotateCcw} label={copy.more.reset} hint={copy.more.resetHint} tone="critical" onPress={() => setResetting(true)} />
          </View>
        </View>
          </>
        )}
        <View style={styles.section}>
          <SectionTitle>{copy.more.account}</SectionTitle>
          <View style={cardStyle()}>
            <Row icon={LogOut} label={copy.auth.signOut} onPress={() => useSession.getState().signOut()} />
          </View>
        </View>
        <View>
          <AppText variant="caption" tone="muted">{copy.banner}</AppText>
          <AppText variant="caption" tone="muted">{copy.more.version(Constants.expoConfig?.version ?? '')}</AppText>
        </View>
      </ScrollView>

      <BottomSheet visible={picking} title={copy.more.switchNurse} onClose={() => setPicking(false)}>
        {nurses.map((n) => {
          const on = n.id === nurse.id;
          return (
            <Press
              key={n.id}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              accessibilityLabel={`${n.name}, ${spoken(n)}`}
              style={styles.row}
              onPress={() => {
                haptics.select();
                switchNurse(n.id);
                setPicking(false);
                showToast(copy.more.viewing(firstName(n.name)));
              }}
            >
              <Avatar name={n.name} size={48} />
              <View style={styles.flex}>
                <AppText variant="bodyStrong">{n.name}</AppText>
                <AppText tone="muted">{spoken(n)}</AppText>
              </View>
              {on ? <Check size={24} strokeWidth={2} color={color.primary} /> : null}
            </Press>
          );
        })}
      </BottomSheet>
      <AskSheet
        visible={resetting}
        title={copy.more.resetTitle}
        body={copy.more.resetBody}
        keepLabel={copy.common.cancel}
        actionLabel={copy.more.resetConfirm}
        onKeep={() => setResetting(false)}
        onAction={() => { setResetting(false); resetData(); showToast(copy.more.resetDone); }}
      />
    </Screen>
  );
}

type RowProps = { icon: LucideIcon; label: string; onPress: () => void; hint?: string; tone?: 'ink' | 'critical'; end?: ReactNode };

function Row({ icon: Icon, label, onPress, hint, tone = 'ink', end }: RowProps) {
  return (
    <Press onPress={onPress} accessibilityLabel={label} accessibilityHint={hint} style={styles.row}>
      <Icon size={24} strokeWidth={2} color={tone === 'critical' ? color.critical : color.primary} />
      <AppText variant="bodyStrong" tone={tone} style={styles.flex}>{label}</AppText>
      {end}
    </Press>
  );
}

const styles = StyleSheet.create({
  list: { paddingHorizontal: space.lg, paddingTop: underHeader, gap: space.xxxl },
  section: { gap: space.sm },
  sync: { gap: space.sm },
  row: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: space.md },
  flex: { flex: 1 },
  switch: { minHeight: 48, minWidth: 48, alignItems: 'center', justifyContent: 'center' },
  line: { height: 1, backgroundColor: color.border },
});
