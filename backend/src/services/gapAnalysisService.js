import { Patient } from '../models/Patient.js';
import { Referral } from '../models/Referral.js';
import { ROLES } from '../models/roles.js';
import { ForbiddenError } from '../utils/errors.js';

// Lean aggregation: for each village/ward on record, how many patients
// are registered there and how many pending referrals originated from
// their home facility — a simple, real signal of where care gaps are
// concentrated, without the heavier scoring model the original had.
export async function villageSummary(currentUser) {
  if (![ROLES.ADMIN, ROLES.FACILITY_ADMIN, ROLES.DOCTOR, ROLES.HEALTH_WORKER].includes(currentUser.role)) {
    throw new ForbiddenError('Not permitted.');
  }
  const facilityFilter = currentUser.role === ROLES.ADMIN ? {} : { homeFacilityId: currentUser.facilityId };

  const byVillage = await Patient.aggregate([
    { $match: { ...facilityFilter, villageOrWard: { $ne: null } } },
    { $group: { _id: '$villageOrWard', patientCount: { $sum: 1 }, facilityIds: { $addToSet: '$homeFacilityId' } } },
    { $sort: { patientCount: -1 } },
  ]);

  const results = [];
  for (const village of byVillage) {
    const pendingReferrals = await Referral.countDocuments({
      status: 'PENDING', referringFacilityId: { $in: village.facilityIds },
    });
    results.push({
      village: village._id,
      patientCount: village.patientCount,
      pendingReferrals,
      gapScore: village.patientCount > 0 ? Math.round((pendingReferrals / village.patientCount) * 100) / 100 : 0,
    });
  }
  return { items: results.sort((a, b) => b.gapScore - a.gapScore) };
}
