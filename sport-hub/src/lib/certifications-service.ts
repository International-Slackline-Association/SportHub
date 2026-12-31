import { unstable_cache } from 'next/cache';
import { certificationsToShow, parseCertificationRows, type Certification } from './certifications';
import { getCertificatesSheetValues } from './google-sheets';
import { getIsaUser } from './isa-users-api';

const ONE_DAY = 86400;

const loadCertificationRows = unstable_cache(
  async () => (await Promise.all([
    getCertificatesSheetValues('Instructors'),
    getCertificatesSheetValues('Riggers'),
  ])).flatMap(parseCertificationRows),
  ['isa-certifications'],
  { revalidate: ONE_DAY },
);

const loadIsaAccountEmail = unstable_cache(
  async (isaUsersId: string) => (await getIsaUser(isaUsersId))?.email ?? null,
  ['isa-account-email'],
  { revalidate: ONE_DAY },
);

/**
 * ISA certifications to show on a profile.
 *
 * Takes the ISA id, not the profile's email: people can type any email into their
 * SportHub profile, and the emails of certified people are public, so matching on
 * it would let anyone claim a certification. The email comes from the ISA account.
 */
export async function getCertifications(isaUsersId?: string): Promise<Certification[]> {
  if (!isaUsersId) return [];

  try {
    const [rows, email] = await Promise.all([
      loadCertificationRows(),
      // Without the account email, rows with an ISA id still match.
      loadIsaAccountEmail(isaUsersId).catch((error) => {
        console.error('Error fetching the ISA account email:', error);
        return null;
      }),
    ]);
    return certificationsToShow(rows, { isaId: isaUsersId, email: email ?? undefined });
  } catch (error) {
    console.error('Error fetching ISA certifications:', error);
    return [];
  }
}
