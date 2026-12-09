import type { Metadata } from "next";
import ContestsTable from "./components/ContestsTable";
import { getContestsData } from "@lib/data-services";
import { ContestRecord } from "@lib/relational-types";
import PageLayout from "@ui/PageLayout";
import { FeaturedEventSection } from "@ui/FeaturedEventCard";
import { randomS3Image } from "@utils/images";

export const metadata: Metadata = {
  title: 'SportHub - Events',
}

export const dynamic = 'force-dynamic'

const getFeaturedEvents = (allEvents: ContestRecord[]) => {
  const featuredEvents = allEvents
    .filter(event => {
        const hasProfileImage = !!event.thumbnailUrl;
        const sixMonths = 180 * 24 * 60 * 60 * 1000;
        const isRecent = (new Date().getTime() - new Date(event.startDate).getTime()) < sixMonths;
        return hasProfileImage && isRecent;
      });

  const randomIndex = () => Math.floor(Math.random() * featuredEvents.length);

  // Avoid selecting the same event
  let selectedEvents: ContestRecord[];
  let hasDuplicateEvent;
  do {
    selectedEvents = [
      featuredEvents[randomIndex()],
      featuredEvents[randomIndex()],
      featuredEvents[randomIndex()],
    ];
    hasDuplicateEvent = selectedEvents.some((comp, index) => {
      return selectedEvents.findIndex(c => c.eventName === comp.eventName) !== index;
    });
  } while (hasDuplicateEvent);

  return selectedEvents;
};

export default async function Page() {
  const contestsData = await getContestsData();
  const featuredEvents = getFeaturedEvents(contestsData);

  return (
    <PageLayout
      title="Competitions"
      description="View the latest events and competitions across all disciplines."
      heroImage={randomS3Image('EVENTS')}
    >
      <section>
        <ContestsTable initialData={contestsData} />
      </section>

      <FeaturedEventSection events={featuredEvents} />
    </PageLayout>
  );
}
