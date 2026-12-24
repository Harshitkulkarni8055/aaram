import { useRouter } from 'expo-router';
import { FileQuestionMark } from 'lucide-react-native';
import { copy } from '@/constants/copy';
import { EmptyState, Screen } from './Layout';

export function NotFound() {
  const router = useRouter();
  return (
    <Screen>
      <EmptyState icon={FileQuestionMark} title={copy.notFound} action={{ label: copy.goHome, onPress: () => router.replace('/') }} />
    </Screen>
  );
}
