import { useEffect, useState } from 'react';

import { loadRGBA } from '../../image/pixels';
import { errorMessage } from '../../lib/errors';
import { useModelStatuses } from '../../ml/modelStatus';
import { useServices } from '../../services/ServicesProvider';
import { estimateBody, mostCommon, type BodyEstimate } from '../../style/bodyEstimate';
import { scalePose } from '../../vision/pose';
import { useSelf } from './SelfContext';

const POSE_SIDE = 512;
/** Recent photos are enough, and keep the wait short. */
const MAX_PHOTOS = 5;

/**
 * Body shape and torso length suggested by the user's photos, worked out on the phone.
 * `estimate` is null until there is a photo, the pose model and a finished reading.
 */
export function useBodyEstimate() {
  const { self, models } = useServices();
  const { photos } = useSelf();
  const statuses = useModelStatuses(models.status);
  const poseReady = models.files.isDownloaded('pose') && statuses.pose.state !== 'downloading';
  const [result, setResult] = useState<{ key: string; estimate: BodyEstimate | null; error: string | null } | null>(null);
  const key = photos.map((p) => p.id).join();

  useEffect(() => {
    if (!poseReady || !photos.length) return;
    let cancelled = false;
    (async () => {
      const readings: BodyEstimate[] = [];
      let error: string | null = null;
      for (const photo of photos.slice(-MAX_PHOTOS)) {
        if (cancelled) return;
        try {
          const img = await loadRGBA(photo.imageUri, { width: POSE_SIDE });
          let normalised = await self.photos.getPose(photo.id);
          if (!normalised) {
            normalised = scalePose(await self.pose.estimate(img), 1 / img.width, 1 / img.height);
            await self.photos.savePose(photo.id, normalised);
          }
          readings.push(estimateBody(img, scalePose(normalised, img.width, img.height)));
        } catch (e) {
          error = errorMessage(e);
        }
      }
      const bodyShape = mostCommon(readings.map((r) => r.bodyShape));
      const estimate = readings.length
        ? {
            bodyShape,
            torso: mostCommon(readings.map((r) => r.torso)),
            problem: bodyShape ? null : readings[readings.length - 1].problem,
          }
        : null;
      if (!cancelled) setResult({ key, estimate, error: estimate ? null : error });
    })();
    return () => {
      cancelled = true;
    };
  }, [key, photos, poseReady, self]);

  const current = result?.key === key ? result : null;
  return {
    hasPhotos: photos.length > 0,
    poseReady,
    busy: poseReady && photos.length > 0 && !current,
    estimate: current?.estimate ?? null,
    error: current?.error ?? null,
  };
}
