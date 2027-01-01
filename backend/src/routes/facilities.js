import { Router } from 'express';
import { asyncHandler } from '../middleware/error.js';
import { authenticate, requireRoles } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { createFacilitySchema } from '../schemas/facilitySchemas.js';
import { ROLES } from '../models/roles.js';
import * as facilityService from '../services/facilityService.js';

const router = Router();

router.get('/', authenticate, asyncHandler(async (req, res) => {
  const { page, pageSize } = req.query;
  const result = await facilityService.list({ page: Number(page) || 1, pageSize: Number(pageSize) || 50 });
  res.json(result);
}));

// Public, no auth — matches the original. Calls a real external API
// (OpenStreetMap's Overpass API) via Node's built-in fetch, so this
// specific route cannot be exercised inside this sandbox (that domain
// isn't network-reachable here); it's a faithful port of the original's
// query + haversine distance calculation, with the same graceful
// degradation (empty results + an error field) if the external API is
// unreachable. Registered before /:facilityId so "nearby" is never
// parsed as a facility id.
router.get('/nearby', asyncHandler(async (req, res) => {
  const lat = Number(req.query.lat);
  const lon = Number(req.query.lon);
  const radiusM = Number(req.query.radiusM) || 10000;
  if (Number.isNaN(lat) || lat < -90 || lat > 90 || Number.isNaN(lon) || lon < -180 || lon > 180) {
    return res.status(422).json({ detail: 'Valid lat/lon are required.' });
  }

  const overpassQuery = `[out:json][timeout:8];(nwr[amenity=hospital](around:${radiusM},${lat},${lon});nwr[amenity=clinic](around:${radiusM},${lat},${lon});nwr[healthcare=hospital](around:${radiusM},${lat},${lon});nwr[healthcare=clinic](around:${radiusM},${lat},${lon}););out center tags;`;

  try {
    const response = await fetch('https://overpass-api.de/api/interpreter', {
      method: 'POST',
      headers: { 'User-Agent': 'Arovia/1.0 healthcare demo', 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ data: overpassQuery }),
      signal: AbortSignal.timeout(10000),
    });
    const data = await response.json();

    const toRad = d => (d * Math.PI) / 180;
    const results = (data.elements || [])
      .map(el => {
        const tags = el.tags || {};
        const point = el.center || {};
        const plat = el.lat ?? point.lat;
        const plon = el.lon ?? point.lon;
        if (plat == null || plon == null) return null;
        const dlat = toRad(plat - lat);
        const dlon = toRad(plon - lon);
        const a = Math.sin(dlat / 2) ** 2 + Math.cos(toRad(lat)) * Math.cos(toRad(plat)) * Math.sin(dlon / 2) ** 2;
        const km = 6371 * 2 * Math.asin(Math.sqrt(a));
        return {
          id: String(el.id),
          name: tags.name || 'Unnamed healthcare facility',
          facilityType: (tags.amenity || tags.healthcare || 'healthcare').toUpperCase().replace(/-/g, '_'),
          latitude: plat, longitude: plon, distanceKm: Math.round(km * 100) / 100,
          address: [tags['addr:street'], tags['addr:city']].filter(Boolean).join(', '),
          phone: tags.phone || null,
          website: tags.website || tags['contact:website'] || null,
          source: 'OpenStreetMap',
        };
      })
      .filter(Boolean)
      .sort((a, b) => a.distanceKm - b.distanceKm);

    res.json({ items: results.slice(0, 50), total: results.length, source: 'OpenStreetMap' });
  } catch {
    res.json({ items: [], total: 0, source: 'OpenStreetMap', error: 'Nearby map data is temporarily unavailable.' });
  }
}));

router.post('/', authenticate, requireRoles(ROLES.ADMIN), validateBody(createFacilitySchema), asyncHandler(async (req, res) => {
  const facility = await facilityService.create(req.body, req.user);
  res.status(201).json(facility);
}));

// Any authenticated user (including patients) can call this — it only
// ever returns name + id, never contact details or other staff PII.
router.get('/:facilityId/doctors', authenticate, asyncHandler(async (req, res) => {
  const doctors = await facilityService.listFacilityDoctors(req.params.facilityId);
  res.json(doctors);
}));

router.get('/:facilityId', authenticate, asyncHandler(async (req, res) => {
  const facility = await facilityService.getById(req.params.facilityId);
  res.json(facility);
}));

export default router;
