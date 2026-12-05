import type { ChannelId, ChannelProfile } from './types';
import { ZONGIRASOL_PROFILE } from './zongirasol';
import { GTA_VI_CURIOSITIES_PROFILE } from './gta-vi-curiosities';
import { GTA_COMPARISONS_PROFILE } from './gta-comparisons';
import { GTA_COMPARISONS_VOICE_PROFILE } from './gta-comparisons-voice';
import { VOID_OF_CURIOSITY_PROFILE } from './void-of-curiosity';

export const CHANNELS: Record<ChannelId, ChannelProfile> = {
  zongirasol: ZONGIRASOL_PROFILE,
  'gta-vi-curiosities': GTA_VI_CURIOSITIES_PROFILE,
  'gta-comparisons': GTA_COMPARISONS_PROFILE,
  'gta-comparisons-voice': GTA_COMPARISONS_VOICE_PROFILE,
  'void-of-curiosity': VOID_OF_CURIOSITY_PROFILE,
};

export function listChannels(): ChannelProfile[] {
  return Object.values(CHANNELS);
}

export function getChannelProfile(id: ChannelId): ChannelProfile {
  return CHANNELS[id];
}

/**
 * Matches a video filename or topic description to the best-fitting channel(s),
 * preventing cross-topic mismatches.
 */
export function matchChannelForContent(
  textHint: string,
  contentType: 'narrated' | 'comparison' | 'gameplay'
): ChannelProfile {
  const lower = textHint.toLowerCase();

  if (lower.includes('pvz') || lower.includes('plants') || lower.includes('zongirasol') || lower.includes('zomb')) {
    return ZONGIRASOL_PROFILE;
  }

  if (lower.includes('gta') && (lower.includes('compar') || lower.includes(' vs '))) {
    return contentType === 'comparison' && !lower.includes('voice')
      ? GTA_COMPARISONS_PROFILE
      : GTA_COMPARISONS_VOICE_PROFILE;
  }

  if (lower.includes('gta') || lower.includes('vice city') || lower.includes('rockstar')) {
    return GTA_VI_CURIOSITIES_PROFILE;
  }

  if (contentType === 'comparison') {
    return GTA_COMPARISONS_PROFILE;
  }

  return VOID_OF_CURIOSITY_PROFILE;
}

export * from './types';
export {
  ZONGIRASOL_PROFILE,
  GTA_VI_CURIOSITIES_PROFILE,
  GTA_COMPARISONS_PROFILE,
  GTA_COMPARISONS_VOICE_PROFILE,
  VOID_OF_CURIOSITY_PROFILE,
};
