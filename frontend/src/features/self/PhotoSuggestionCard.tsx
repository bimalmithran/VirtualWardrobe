import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';

import { Button } from '../../components/Button';
import { ModelSetup } from '../../components/ModelSetup';
import { useI18n } from '../../i18n/I18nProvider';
import { colors, ui } from '../../theme';
import type { useBodyEstimate } from './useBodyEstimate';

/** Where the form's photo suggestions come from, and what is still needed to get them. */
export function PhotoSuggestionCard({ body }: { body: ReturnType<typeof useBodyEstimate> }) {
  const { t } = useI18n();
  const { hasPhotos, poseReady, busy, estimate, error } = body;
  const message = !hasPhotos
    ? t('photo.intro')
    : error
      ? error
      : estimate?.problem
        ? t(`photo.problem.${estimate.problem}`)
        : estimate
          ? t('photo.done')
          : null;

  return (
    <View style={styles.wrap}>
      <View style={[ui.card, styles.card]}>
        <Text style={ui.h2}>{t('photo.title')}</Text>
        {busy && (
          <View style={styles.row}>
            <ActivityIndicator color={colors.accent} />
            <Text style={ui.body}>{t('photo.reading')}</Text>
          </View>
        )}
        {message && <Text style={ui.body}>{message}</Text>}
        <Button title={t(hasPhotos ? 'photo.more' : 'photo.add')} variant="secondary" onPress={() => router.push('/me')} />
      </View>
      {hasPhotos && !poseReady && <ModelSetup required={['pose']} />}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 8, marginBottom: 16 },
  card: { gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
});
