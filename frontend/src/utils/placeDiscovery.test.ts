import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildPlacesTextQuery,
  clampDiscoveryLimit,
  computePlaceFitScore,
  convertPlaceToLeadProspect,
  filterAndLimitPlaces,
  mergeLeadFromPlace,
} from './placeDiscovery.ts';
import type { DiscoveredBusinessPlace, LeadProspect } from '../types/os.ts';

test('clampDiscoveryLimit enforces 1..20 bounds', () => {
  assert.equal(clampDiscoveryLimit(-4), 1);
  assert.equal(clampDiscoveryLimit(8.4), 8);
  assert.equal(clampDiscoveryLimit(45), 20);
});

test('buildPlacesTextQuery avoids duplicating city if already inside query', () => {
  assert.equal(
    buildPlacesTextQuery({ query: 'industrial packaging', city: 'Karachi' }),
    'industrial packaging in Karachi'
  );
  assert.equal(
    buildPlacesTextQuery({ query: 'logistics firms in Dubai', city: 'Dubai' }),
    'logistics firms in Dubai'
  );
});

test('filterAndLimitPlaces filters by rating, openNow, phone requirement and respects limit', () => {
  const sample: DiscoveredBusinessPlace[] = [
    {
      placeId: 'p1',
      name: 'Alpha Freight',
      formattedAddress: '10 Port Rd',
      phoneNumber: '+971 4 555 0101',
      rating: 4.6,
      openNow: true,
      lat: 25.0,
      lng: 55.1,
      estimatedFitScore: 90,
    },
    {
      placeId: 'p2',
      name: 'Beta Logistics',
      formattedAddress: '20 Trade Rd',
      phoneNumber: undefined,
      rating: 4.8,
      openNow: true,
      lat: 25.02,
      lng: 55.12,
      estimatedFitScore: 76,
    },
    {
      placeId: 'p3',
      name: 'Gamma Supply',
      formattedAddress: '30 Dock Rd',
      phoneNumber: '+971 4 555 0103',
      rating: 4.2,
      openNow: true,
      lat: 25.04,
      lng: 55.14,
      estimatedFitScore: 84,
    },
  ];

  const filtered = filterAndLimitPlaces(sample, {
    minRating: 4.0,
    openNow: true,
    requirePhone: true,
    limit: 1,
  });

  assert.equal(filtered.length, 1);
  assert.equal(filtered[0]?.placeId, 'p1');
});

test('convertPlaceToLeadProspect preserves phone number, coordinates, and placeId and merges cleanly', () => {
  const place: DiscoveredBusinessPlace = {
    placeId: 'ChIJ-test-123',
    name: 'Meridian Cold Storage',
    formattedAddress: 'Plot 14, JAFZA, Dubai',
    phoneNumber: '+971 4 881 9920',
    websiteUri: 'https://meridiancold.example',
    rating: 4.5,
    userRatingCount: 42,
    lat: 24.985,
    lng: 55.075,
    googleMapsUri: 'https://maps.google.com/?cid=123',
    estimatedFitScore: computePlaceFitScore({
      rating: 4.5,
      userRatingCount: 42,
      phoneNumber: '+971 4 881 9920',
      websiteUri: 'https://meridiancold.example',
    }),
  };

  const lead = convertPlaceToLeadProspect(place, 'Dual-CRM');
  assert.equal(lead.phone, '+971 4 881 9920');
  assert.equal(lead.lat, 24.985);
  assert.equal(lead.lng, 55.075);
  assert.equal(lead.placeId, 'ChIJ-test-123');

  const firstMerge = mergeLeadFromPlace([], lead);
  assert.equal(firstMerge.added, true);
  assert.equal(firstMerge.leads.length, 1);

  const duplicateMerge = mergeLeadFromPlace(firstMerge.leads, {
    ...lead,
    phone: '+971 4 881 9999',
  } as LeadProspect);
  assert.equal(duplicateMerge.added, false);
  assert.equal(duplicateMerge.leads.length, 1);
  assert.equal(duplicateMerge.leads[0]?.phone, '+971 4 881 9999');
});
