import { useEffect } from 'react';
import {
  AdvancedMarker,
  APIProvider,
  InfoWindow,
  Map as GoogleMapCanvas,
  Pin,
  useMap,
} from '@vis.gl/react-google-maps';
import { ExternalLink, MapPin, Phone, Plus, Star } from 'lucide-react';
import type { DiscoveredBusinessPlace, ThemeMode } from '../types/os';

export interface MapMarkerItem {
  id: string;
  name: string;
  address: string;
  phoneNumber?: string;
  websiteUri?: string;
  rating?: number;
  userRatingCount?: number;
  lat: number;
  lng: number;
  googleMapsUri?: string;
  openNow?: boolean;
  isSaved: boolean;
  sourcePlace?: DiscoveredBusinessPlace;
}

interface ViewportControllerProps {
  items: MapMarkerItem[];
  selectedId: string | null;
  fallbackCenter: { lat: number; lng: number };
}

function MapViewportController({ items, selectedId, fallbackCenter }: ViewportControllerProps) {
  const map = useMap();

  useEffect(() => {
    if (!map) return;

    const selected = selectedId ? items.find((i) => i.id === selectedId) : undefined;
    if (selected) {
      map.panTo({ lat: selected.lat, lng: selected.lng });
      if ((map.getZoom() ?? 0) < 13) {
        map.setZoom(13);
      }
      return;
    }

    if (items.length === 1) {
      map.panTo({ lat: items[0].lat, lng: items[0].lng });
      map.setZoom(13);
      return;
    }

    if (items.length > 1) {
      let north = -90;
      let south = 90;
      let east = -180;
      let west = 180;
      for (const item of items) {
        north = Math.max(north, item.lat);
        south = Math.min(south, item.lat);
        east = Math.max(east, item.lng);
        west = Math.min(west, item.lng);
      }
      map.fitBounds({ north, south, east, west }, 48);
      return;
    }

    map.panTo(fallbackCenter);
    map.setZoom(11);
  }, [map, items, selectedId, fallbackCenter]);

  return null;
}

interface BusinessDiscoveryMapProps {
  mapsApiKey: string;
  items: MapMarkerItem[];
  selectedId: string | null;
  fallbackCenter: { lat: number; lng: number };
  theme?: ThemeMode;
  onSelectItem: (id: string | null) => void;
  onAddPlaceToLeads: (place: DiscoveredBusinessPlace) => void;
}

export function BusinessDiscoveryMap({
  mapsApiKey,
  items,
  selectedId,
  fallbackCenter,
  theme = 'dark',
  onSelectItem,
  onAddPlaceToLeads,
}: BusinessDiscoveryMapProps) {
  const selectedItem = selectedId ? items.find((i) => i.id === selectedId) ?? null : null;

  if (!mapsApiKey) {
    return (
      <div className="h-[340px] lg:h-[380px] w-full border border-white/10 bg-[#060607] flex flex-col items-center justify-center p-6 text-center gap-2">
        <MapPin className="w-6 h-6 text-[#EA6A2A]" aria-hidden="true" />
        <div className="text-xs font-mono text-[#EAE7E1]">
          Google Maps API key initializing
        </div>
        <p className="text-[11px] text-[#8E8B84] max-w-sm">
          If the map canvas does not appear immediately after setup, restart the dev server to inject your provisioned Maps key.
        </p>
      </div>
    );
  }

  return (
    <div className="h-[340px] lg:h-[380px] w-full border border-white/10 bg-[#060607] relative overflow-hidden">
      <APIProvider
        apiKey={mapsApiKey}
        libraries={['marker', 'places']}
        language="en"
        region="US"
      >
        <GoogleMapCanvas
          mapId="DEMO_MAP_ID"
          defaultCenter={fallbackCenter}
          defaultZoom={11}
          gestureHandling="greedy"
          clickableIcons={false}
          internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
          {...({ colorScheme: theme === 'dark' ? 'DARK' : 'LIGHT' } as Record<string, unknown>)}
          onClick={() => onSelectItem(null)}
          style={{ width: '100%', height: '100%' }}
        >
          <MapViewportController
            items={items}
            selectedId={selectedId}
            fallbackCenter={fallbackCenter}
          />

          {items.map((item) => {
            const active = selectedId === item.id;
            return (
              <AdvancedMarker
                key={item.id}
                position={{ lat: item.lat, lng: item.lng }}
                title={item.name}
                zIndex={active ? 50 : item.isSaved ? 20 : 10}
                onClick={() => onSelectItem(item.id)}
              >
                <Pin
                  background={item.isSaved ? '#34D399' : '#EA6A2A'}
                  borderColor={active ? '#FFFFFF' : item.isSaved ? '#065F46' : '#7C2D12'}
                  glyphColor="#060607"
                  scale={active ? 1.25 : 1}
                />
              </AdvancedMarker>
            );
          })}

          {selectedItem && (
            <InfoWindow
              position={{ lat: selectedItem.lat, lng: selectedItem.lng }}
              onCloseClick={() => onSelectItem(null)}
            >
              <div className="text-[#111114] max-w-[240px] p-0.5 space-y-1.5 font-sans">
                <div className="font-semibold text-xs leading-snug">{selectedItem.name}</div>
                <div className="text-[11px] text-[#4B5563] leading-snug">
                  {selectedItem.address}
                </div>

                {selectedItem.phoneNumber && (
                  <div className="flex items-center gap-1 text-[11px] font-mono text-[#111114]">
                    <Phone className="w-3 h-3 text-[#C2410C] shrink-0" aria-hidden="true" />
                    <span>{selectedItem.phoneNumber}</span>
                  </div>
                )}

                {typeof selectedItem.rating === 'number' && (
                  <div className="flex items-center gap-1 text-[11px] text-[#374151]">
                    <Star className="w-3 h-3 text-[#D97706] fill-current" aria-hidden="true" />
                    <span>
                      {selectedItem.rating.toFixed(1)} ({selectedItem.userRatingCount ?? 0})
                    </span>
                    {typeof selectedItem.openNow === 'boolean' && (
                      <span className="ml-1 font-mono text-[10px]">
                        · {selectedItem.openNow ? 'Open now' : 'Closed'}
                      </span>
                    )}
                  </div>
                )}

                <div className="flex items-center justify-between gap-2 pt-1 border-t border-gray-200">
                  {selectedItem.googleMapsUri && (
                    <a
                      href={selectedItem.googleMapsUri}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-[#C2410C] hover:underline"
                    >
                      <span>Maps</span>
                      <ExternalLink className="w-3 h-3" aria-hidden="true" />
                    </a>
                  )}

                  {selectedItem.sourcePlace && !selectedItem.isSaved ? (
                    <button
                      type="button"
                      onClick={() => onAddPlaceToLeads(selectedItem.sourcePlace!)}
                      className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold bg-[#EA6A2A] text-[#060607] hover:bg-[#F37B3E] cursor-pointer"
                    >
                      <Plus className="w-3 h-3" aria-hidden="true" />
                      Add to App
                    </button>
                  ) : (
                    <span className="text-[10px] font-mono font-semibold text-[#047857]">
                      Saved in Leads
                    </span>
                  )}
                </div>
              </div>
            </InfoWindow>
          )}
        </GoogleMapCanvas>
      </APIProvider>
    </div>
  );
}
