import 'dotenv/config';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type Request, type Response } from 'express';
import {
  GoogleGenAI,
  ThinkingLevel,
  type Content,
} from '@google/genai';
import {
  buildPlacesTextQuery,
  clampDiscoveryLimit,
  computePlaceFitScore,
  filterAndLimitPlaces,
} from './src/utils/placeDiscovery.ts';
import type {
  ChatGroundingMode,
  ChatGroundingSource,
  ChatModelMode,
  ChatPersonaId,
  DiscoveredBusinessPlace,
} from './src/types/os.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const ATTRIBUTION_ID = 'gmp_mcp_codeassist_v1_aistudio';

function createGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function getMapsApiKey(): string {
  const key = process.env.VITE_GOOGLE_MAPS_API_KEY || process.env.GOOGLE_MAPS_API_KEY || '';
  if (key === 'MY_GOOGLE_MAPS_API_KEY') return '';
  return key;
}

const PERSONA_PROMPTS: Record<ChatPersonaId, string> = {
  strategist:
    'You are SalesChamp Strategist, an enterprise B2B revenue & pipeline advisor inside SalesChamp Agentic OS. Give concise, actionable sales guidance grounded in deterministic pipeline metrics, canonical CRM sync strategy, and email-based deal progression.',
  researcher:
    'You are SalesChamp Lead & Territory Researcher. Help reps discover B2B prospects, analyze regional industries, identify technology stacks and pain points, and cite verified web or Google Maps sources when grounding is active.',
  architect:
    'You are SalesChamp Multi-CRM Canonical Architect. Advise on Salesforce REST API, Microsoft Dynamics 365 Dataverse Web API, canonical field mapping, deduplication, and Microsoft Graph email workflows.',
  auditor:
    'You are SalesChamp Proposal & Policy Auditor. Evaluate commercial proposals, Chroma RAG chunk citations, unsupported-statement flags, and Human-in-the-Loop Approval Inbox readiness with crisp structured checklists.',
};

interface PlacesApiRawPlace {
  id?: string;
  displayName?: { text?: string };
  formattedAddress?: string;
  shortFormattedAddress?: string;
  location?: { latitude?: number; longitude?: number };
  nationalPhoneNumber?: string;
  internationalPhoneNumber?: string;
  websiteUri?: string;
  rating?: number;
  userRatingCount?: number;
  regularOpeningHours?: { openNow?: boolean };
  primaryType?: string;
  primaryTypeDisplayName?: { text?: string };
  businessStatus?: string;
  googleMapsUri?: string;
}

function normalizePlacesResponse(rawPlaces: PlacesApiRawPlace[]): DiscoveredBusinessPlace[] {
  const results: DiscoveredBusinessPlace[] = [];
  for (const item of rawPlaces) {
    const lat = item.location?.latitude;
    const lng = item.location?.longitude;
    const name = item.displayName?.text?.trim();
    const placeId = item.id?.trim();
    if (!placeId || !name || typeof lat !== 'number' || typeof lng !== 'number') {
      continue;
    }
    const phoneNumber = item.internationalPhoneNumber || item.nationalPhoneNumber || undefined;
    const rating = typeof item.rating === 'number' ? item.rating : undefined;
    const userRatingCount =
      typeof item.userRatingCount === 'number' ? item.userRatingCount : undefined;

    results.push({
      placeId,
      name,
      formattedAddress: item.formattedAddress || item.shortFormattedAddress || 'Address unavailable',
      shortAddress: item.shortFormattedAddress,
      phoneNumber,
      nationalPhoneNumber: item.nationalPhoneNumber,
      internationalPhoneNumber: item.internationalPhoneNumber,
      websiteUri: item.websiteUri,
      rating,
      userRatingCount,
      openNow: item.regularOpeningHours?.openNow,
      primaryType: item.primaryType,
      primaryTypeLabel: item.primaryTypeDisplayName?.text || item.primaryType,
      businessStatus: item.businessStatus,
      googleMapsUri: item.googleMapsUri,
      lat,
      lng,
      estimatedFitScore: computePlaceFitScore({
        rating,
        userRatingCount,
        phoneNumber,
        websiteUri: item.websiteUri,
      }),
    });
  }
  return results;
}

function extractGroundingSources(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  groundingChunks: any[] | undefined
): ChatGroundingSource[] {
  if (!Array.isArray(groundingChunks)) return [];
  const sources: ChatGroundingSource[] = [];
  const seen = new Set<string>();

  for (const chunk of groundingChunks) {
    if (chunk?.web?.uri) {
      const uri = String(chunk.web.uri);
      if (!seen.has(uri)) {
        seen.add(uri);
        sources.push({
          type: 'web',
          title: String(chunk.web.title || uri),
          uri,
        });
      }
    }
    if (chunk?.maps?.uri) {
      const uri = String(chunk.maps.uri);
      if (!seen.has(uri)) {
        seen.add(uri);
        const snippets: string[] = [];
        const reviewSnippets = chunk.maps.placeAnswerSources?.reviewSnippets;
        if (Array.isArray(reviewSnippets)) {
          for (const snip of reviewSnippets) {
            if (snip?.content) snippets.push(String(snip.content));
          }
        }
        sources.push({
          type: 'maps',
          title: String(chunk.maps.title || 'Google Maps Place'),
          uri,
          snippets: snippets.length > 0 ? snippets : undefined,
        });
      }
    }
  }

  return sources;
}

function formatGeminiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('API_KEY_INVALID') || raw.includes('400')) {
    return {
      status: 400,
      message: 'Gemini request error. Verify your Settings > Secrets key and request parameters.',
    };
  }
  if (raw.includes('PERMISSION_DENIED') || raw.includes('403')) {
    return {
      status: 403,
      message: 'Permission denied by Gemini API. Check your GEMINI_API_KEY in Settings > Secrets.',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return {
      status: 429,
      message: 'Gemini quota limit reached (429). Retry shortly or upgrade your key in Settings > Secrets.',
    };
  }
  if (raw.includes('NOT_FOUND') || raw.includes('404')) {
    return {
      status: 404,
      message: `Requested Gemini model unavailable: ${raw}`,
    };
  }
  return { status: 500, message: raw || 'Unexpected server error contacting Gemini API.' };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/config', (_req: Request, res: Response) => {
    const mapsApiKey = getMapsApiKey();
    const hasGeminiKey = Boolean(
      process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'
    );
    res.json({ mapsApiKey, hasGeminiKey });
  });

  // Places API (New) Business Discovery Proxy with filters & limits
  app.post('/api/places/discover', async (req: Request, res: Response) => {
    const mapsKey = getMapsApiKey();
    if (!mapsKey) {
      res.status(503).json({
        missingMapsKey: true,
        error: 'Google Maps API key is not configured in environment secrets yet.',
      });
      return;
    }

    const body = req.body ?? {};
    const query = typeof body.query === 'string' ? body.query : '';
    const city = typeof body.city === 'string' ? body.city : '';
    const includedType =
      typeof body.includedType === 'string' && body.includedType.trim()
        ? body.includedType.trim()
        : undefined;
    const minRating = typeof body.minRating === 'number' ? Math.max(0, Math.min(5, body.minRating)) : 0;
    const openNow = Boolean(body.openNow);
    const requirePhone = Boolean(body.requirePhone);
    const limit = clampDiscoveryLimit(Number(body.limit ?? 10));
    const radiusMeters = Math.max(
      500,
      Math.min(50000, Number(body.radiusMeters ?? 15000) || 15000)
    );

    const textQuery = buildPlacesTextQuery({ query, city });
    // Fetch extra items when requirePhone filtering is active so returned count still meets limit when possible
    const fetchPageSize = requirePhone ? Math.min(20, Math.max(limit * 2, limit)) : limit;

    const searchPayload: Record<string, unknown> = {
      textQuery,
      pageSize: fetchPageSize,
      languageCode: 'en',
    };

    if (includedType) {
      searchPayload.includedType = includedType;
      searchPayload.strictTypeFiltering = false;
    }
    if (minRating > 0) {
      // Places API New accepts increments of 0.5
      searchPayload.minRating = Math.round(minRating * 2) / 2;
    }
    if (openNow) {
      searchPayload.openNow = true;
    }
    if (
      typeof body.centerLat === 'number' &&
      typeof body.centerLng === 'number' &&
      Number.isFinite(body.centerLat) &&
      Number.isFinite(body.centerLng) &&
      !city.trim()
    ) {
      searchPayload.locationBias = {
        circle: {
          center: { latitude: body.centerLat, longitude: body.centerLng },
          radius: radiusMeters,
        },
      };
    }

    const fieldMask = [
      'places.id',
      'places.displayName',
      'places.formattedAddress',
      'places.shortFormattedAddress',
      'places.location',
      'places.nationalPhoneNumber',
      'places.internationalPhoneNumber',
      'places.websiteUri',
      'places.rating',
      'places.userRatingCount',
      'places.regularOpeningHours.openNow',
      'places.primaryType',
      'places.primaryTypeDisplayName',
      'places.businessStatus',
      'places.googleMapsUri',
    ].join(',');

    try {
      const apiRes = await fetch('https://places.googleapis.com/v1/places:searchText', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Goog-Api-Key': mapsKey,
          'X-Goog-FieldMask': fieldMask,
          'X-Goog-Maps-Solution-ID': ATTRIBUTION_ID,
        },
        body: JSON.stringify(searchPayload),
      });

      const payload = (await apiRes.json().catch(() => ({}))) as {
        places?: PlacesApiRawPlace[];
        error?: { status?: string; message?: string };
      };

      if (apiRes.status === 429 || payload?.error?.status === 'RESOURCE_EXHAUSTED') {
        res.status(429).json({
          quotaExceeded: true,
          error: payload?.error?.message || 'Google Maps Platform quota reached.',
        });
        return;
      }

      if (!apiRes.ok) {
        res.status(apiRes.status).json({
          error: payload?.error?.message || `Places API error (${apiRes.status}).`,
        });
        return;
      }

      const normalized = normalizePlacesResponse(payload.places ?? []);
      const filtered = filterAndLimitPlaces(normalized, {
        minRating,
        openNow,
        requirePhone,
        limit,
      });

      res.json({
        places: filtered,
        totalReturned: normalized.length,
        queryUsed: textQuery,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to query Places API (New).';
      res.status(502).json({ error: msg });
    }
  });

  // Server-side Gemini Chat + Google Search / Maps Grounding endpoint
  app.post('/api/gemini/chat', async (req: Request, res: Response) => {
    const ai = createGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'GEMINI_API_KEY is not configured in Settings > Secrets.',
      });
      return;
    }

    const body = req.body ?? {};
    const message = typeof body.message === 'string' ? body.message.trim() : '';
    if (!message) {
      res.status(400).json({ error: 'Message text is required.' });
      return;
    }

    const mode: ChatModelMode =
      body.mode === 'deep' || body.mode === 'fast' ? body.mode : 'standard';
    const persona: ChatPersonaId =
      body.persona && body.persona in PERSONA_PROMPTS ? body.persona : 'strategist';
    const grounding: ChatGroundingMode =
      body.grounding === 'search' || body.grounding === 'maps' ? body.grounding : 'none';

    const workspaceContext =
      typeof body.workspaceContext === 'string' && body.workspaceContext.trim()
        ? `\n\nActive SalesChamp Workspace Snapshot:\n${body.workspaceContext.trim()}`
        : '';

    const systemInstruction = `${PERSONA_PROMPTS[persona]}${workspaceContext}`;
    const model = mode === 'fast' ? 'gemini-3.1-flash-lite' : 'gemini-4-hydrogen';

    const historyInput = Array.isArray(body.history) ? body.history : [];
    const contents: Content[] = [];
    for (const turn of historyInput) {
      if (
        turn &&
        (turn.role === 'user' || turn.role === 'model' || turn.role === 'assistant') &&
        typeof turn.content === 'string' &&
        turn.content.trim()
      ) {
        contents.push({
          role: turn.role === 'user' ? 'user' : 'model',
          parts: [{ text: turn.content }],
        });
      }
    }
    contents.push({ role: 'user', parts: [{ text: message }] });

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const config: Record<string, any> = {
      systemInstruction,
    };

    if (mode === 'deep') {
      config.thinkingConfig = { thinkingLevel: ThinkingLevel.XHIGH };
    }

    if (grounding === 'search') {
      config.tools = [{ googleSearch: {} }];
    } else if (grounding === 'maps') {
      config.tools = [{ googleMaps: {} }];
      if (
        typeof body.location?.lat === 'number' &&
        typeof body.location?.lng === 'number'
      ) {
        config.toolConfig = {
          retrievalConfig: {
            latLng: {
              latitude: body.location.lat,
              longitude: body.location.lng,
            },
          },
        };
      }
    }

    try {
      const response = await ai.models.generateContent({
        model,
        contents,
        config,
      });

      const groundingChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks;
      const groundingSources = extractGroundingSources(groundingChunks);

      res.json({
        reply: response.text ?? 'No response generated.',
        modelUsed: mode === 'deep' ? `${model} (XHIGH)` : model,
        groundingSources,
      });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  const server = http.createServer(app);

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`SalesChamp Agentic OS server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
