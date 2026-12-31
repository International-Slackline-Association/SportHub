import { Alert } from '@slacklineinternational/onsight/react';
import { notFound, permanentRedirect } from 'next/navigation';
import { getCertifications } from '@lib/certifications-service';
import { getUserIdByAthleteSlug } from '@lib/user-query-service';
import { AthleteProfileCard } from '../components/AthleteProfileCard';
import AthleteDataTabs from '../components/AthleteDataTabs';
import { getAthletePageData } from './actions';

interface AthleteProfilePageProps {
  params: Promise<{ identifier: string }>;
}

export default async function AthleteProfilePage({ params }: AthleteProfilePageProps) {
  const { identifier } = await params;
  const decoded = decodeURIComponent(identifier);

  // The identifier is either the internal sportHubUserId (SportHubID:xxx —
  // what every existing Link in the app builds) or a human-readable
  // athleteSlug (direct/shared navigation). Resolve to a userId either way.
  const userId = decoded.startsWith('SportHubID:')
    ? decoded
    : await getUserIdByAthleteSlug(decoded);

  if (!userId) {
    notFound();
  }

  // Fetch only profile data server-side for immediate display
  const {
    success,
    profile,
    contests,
    worldRecords,
    worldFirsts,
    judgedContests,
    organizedEvents,
  } = await getAthletePageData(userId) || {};

  if (!profile) {
    notFound();
  }

  if (!success) {
    return (
      <Alert variant="danger">Error fetching athlete data</Alert>
    );
  }

  // Canonicalize the URL bar to the athlete's slug. Every athlete gets one at
  // onboarding/enrichment/creation time, so this should always fire when
  // arriving via the raw ID; a profile can only lack a slug in the rare case
  // it has no name at all yet.
  if (profile.athleteSlug && decoded !== profile.athleteSlug) {
    permanentRedirect(`/athlete/${encodeURIComponent(profile.athleteSlug)}`);
  }

  const certifications = await getCertifications(profile.isaUsersId);
  const disciplines = [...new Set(contests?.map(c => c.discipline as Discipline))].filter(Boolean);

  return (
    <div className="stack gap-4">
      <AthleteProfileCard
        {...profile}
        certifications={certifications}
        disciplines={disciplines}
      />
      <section>
        <AthleteDataTabs
          userId={userId}
          contests={contests}
          worldRecords={worldRecords}
          worldFirsts={worldFirsts}
          judgedContests={judgedContests}
          organizedEvents={organizedEvents}
        />
      </section>
    </div>
  );
}