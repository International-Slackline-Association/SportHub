import { MAP_DISCIPLINE_ENUM_TO_NAME } from "@utils/consts";
import { AgeCategory, ContestSize, Discipline, Gender } from "@ui/Badge";
import { ContestJudge, ContestRecord, EventOrganizer } from "@lib/relational-types";
import Link from "next/link";
import { LabelValuePair } from "@ui/LabelValuePair";

const NameLink = (user: (ContestJudge | EventOrganizer) & { isPending?: boolean; id?: string }) => {
  const id = user.id || user.userId || "";
  const { name, isPending } = user;

  if (isPending) {
    return (
      <span className="border-strong bg-status-warning-bg text-status-warning-fg italic">
        {name} (Pending)
      </span>
    );
  }

  if (id) {
    return (
      <Link href={`/athlete/${id}`} className="text-link hover:underline">
        {name}
      </Link>
    );
  }

  return (
    <span className="border-strong">{name}</span>
  );
};

export const ContestAbout = ({ contest }: { contest: ContestRecord }) => {
  const {
    ageCategory,
    contestSize,
    discipline,
    gender,
    judges = [],
    judgingSystem,
    organizers = [],
    prize
  } = contest;
  const disciplineKey = MAP_DISCIPLINE_ENUM_TO_NAME[Number(discipline)];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-row gap-8 flex-wrap">
        <LabelValuePair label="Discipline" value={<Discipline variant={disciplineKey} gender={gender} />} />
        <LabelValuePair label="Gender" value={<Gender value={(gender || "") as ContestGender} />} />
        <LabelValuePair label="Age Category" value={<AgeCategory variant={(ageCategory || "") as AgeCategory} />} />
        <LabelValuePair label="Contest Size" value={<ContestSize value={contestSize as ContestType} />} />
        <LabelValuePair label="Total Prize Value" value={prize ? `${prize} Euro` : "N/A"} />
        <LabelValuePair label="Judging System" value={judgingSystem || "Not Available"} />
      </div>
      <LabelValuePair 
        label="Judges" 
        value={
          <div className="flex flex-row flex-wrap gap-4">
            {judges.map(NameLink)}
          </div>
        }
      />
      <LabelValuePair 
        label="Organizers" 
        value={
          <div className="flex flex-row flex-wrap gap-4">
            {organizers.map(NameLink)}
          </div>
        }
      />
    </div>
  );
};
