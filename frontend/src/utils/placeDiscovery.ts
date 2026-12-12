import type { DiscoveredBusinessPlace, LeadProspect, PlaceDiscoveryFilter } from '../types/os';

export const MIN_DISCOVERY_LIMIT = 1;
export const MAX_DISCOVERY_LIMIT = 20;

export function clampDiscoveryLimit(limit: number): number {
  if (!Number.isFinite(limit)) return 10;
  return Math.max(MIN_DISCOVERY_LIMIT, Math.min(MAX_DISCOVERY_LIMIT, Math.round(limit)));
}

export function buildPlacesTextQuery(filter: Pick<PlaceDiscoveryFilter, 'query' | 'city'>): string {
  const q = filter.query.trim();
  const c = filter.city.trim();
  if (q && c) {
    if (q.toLowerCase().includes(c.toLowerCase())) return q;
    return `${q} in ${c}`;
  }
  return q || c || 'commercial businesses';
}

export function filterAndLimitPlaces(
  places: DiscoveredBusinessPlace[],
  filter: Pick<PlaceDiscoveryFilter, 'minRating' | 'openNow' | 'requirePhone' | 'limit'>
): DiscoveredBusinessPlace[] {
  const maxItems = clampDiscoveryLimit(filter.limit);
  return places
    .filter((place) => {
      if (filter.minRating > 0 && (place.rating ?? 0) < filter.minRating) return false;
      if (filter.openNow && place.openNow === false) return false;
      if (filter.requirePhone && !place.phoneNumber) return false;
      return true;
    })
    .slice(0, maxItems);
}

export function computePlaceFitScore(place: {
  rating?: number;
  userRatingCount?: number;
  phoneNumber?: string;
  websiteUri?: string;
}): number {
  let score = 62;
  if (place.phoneNumber) score += 12;
  if (place.websiteUri) score += 10;
  if (typeof place.rating === 'number' && place.rating >= 4.0) score += 8;
  else if (typeof place.rating === 'number' && place.rating >= 3.5) score += 4;
  if (typeof place.userRatingCount === 'number' && place.userRatingCount >= 25) score += 6;
  return Math.min(98, score);
}

export function convertPlaceToLeadProspect(
  place: DiscoveredBusinessPlace,
  crmTarget: LeadProspect['crmTarget'] = 'Dual-CRM',
  ownerId = 'user-umer'
): LeadProspect {
  const estimatedK = Math.max(25, Math.min(140, Math.round(place.estimatedFitScore * 0.85)));
  const contactLine = place.phoneNumber ? `Direct phone verified (${place.phoneNumber}). ` : '';
  const ratingLine =
    typeof place.rating === 'number'
      ? `Google rating ${place.rating.toFixed(1)} (${place.userRatingCount ?? 0} reviews). `
      : '';
  const domain = place.websiteUri
    ?.replace(/^https?:\/\//, '')
    .replace(/^www\./, '')
    .split('/')[0];

  return {
    id: `lead-place-${place.placeId}`,
    company: place.name,
    domain,
    industry: place.primaryTypeLabel || 'Commercial Enterprise',
    location: place.shortAddress || place.formattedAddress,
    phone: place.phoneNumber,
    website: place.websiteUri,
    rating: place.rating,
    userRatingCount: place.userRatingCount,
    lat: place.lat,
    lng: place.lng,
    placeId: place.placeId,
    googleMapsUri: place.googleMapsUri,
    openNow: place.openNow,
    source: 'Google Places',
    potentialScore: place.estimatedFitScore,
    rankingFactors: [
      {
        label: 'Google Places Rating',
        points: typeof place.rating === 'number' ? Math.round((place.rating / 5) * 25) : 18,
        maxPoints: 25,
        detail:
          typeof place.rating === 'number'
            ? `${place.rating.toFixed(1)}/5 (${place.userRatingCount ?? 0} reviews)`
            : 'Unrated listing',
      },
      {
        label: 'Contact Reachability',
        points: (place.phoneNumber ? 15 : 0) + (place.websiteUri ? 10 : 0),
        maxPoints: 25,
        detail: [place.phoneNumber ? 'Phone verified' : null, place.websiteUri ? 'Website listed' : null]
          .filter(Boolean)
          .join(' · ') || 'Limited public contact',
      },
      {
        label: 'ICP Category Fit',
        points: 24,
        maxPoints: 30,
        detail: place.primaryTypeLabel || 'Commercial Enterprise',
      },
      {
        label: 'Territory & Activity',
        points: place.openNow === false ? 12 : 17,
        maxPoints: 20,
        detail: place.openNow === false ? 'Currently closed' : 'Active operating business',
      },
    ],
    estimatedValue: `$${(estimatedK * 1000).toLocaleString()}`,
    techStack: [
      place.websiteUri ? 'Public Web Domain' : 'Local Directory Presence',
      crmTarget === 'Dual-CRM' ? 'SFDC / D365 Ready' : crmTarget,
    ],
    painPoints: `${contactLine}${ratingLine}Discovered via Google Places API; queued for Research Agent public-source enrichment & proposal drafting.`,
    competitors: 'Pending Research Agent public-source benchmark',
    crmStatus: 'New Discovery',
    crmTarget,
    ownerId,
    createdDaysAgo: 0,
  };
}

export function mergeLeadFromPlace(
  existingLeads: LeadProspect[],
  newLead: LeadProspect
): { leads: LeadProspect[]; added: boolean } {
  const duplicateIndex = existingLeads.findIndex(
    (item) =>
      (newLead.placeId && item.placeId === newLead.placeId) ||
      item.company.trim().toLowerCase() === newLead.company.trim().toLowerCase()
  );

  if (duplicateIndex >= 0) {
    const existing = existingLeads[duplicateIndex];
    const updated: LeadProspect = {
      ...existing,
      phone: newLead.phone || existing.phone,
      website: newLead.website || existing.website,
      rating: newLead.rating ?? existing.rating,
      userRatingCount: newLead.userRatingCount ?? existing.userRatingCount,
      lat: newLead.lat ?? existing.lat,
      lng: newLead.lng ?? existing.lng,
      placeId: newLead.placeId || existing.placeId,
      googleMapsUri: newLead.googleMapsUri || existing.googleMapsUri,
      openNow: newLead.openNow ?? existing.openNow,
    };
    return {
      leads: existingLeads.map((l, idx) => (idx === duplicateIndex ? updated : l)),
      added: false,
    };
  }

  return {
    leads: [newLead, ...existingLeads],
    added: true,
  };
}
