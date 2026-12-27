import { MAP_DISCIPLINE_ENUM_TO_NAME } from "@utils/consts";
import { AgeCategory, ContestSize, Discipline, Gender } from "@ui/Badge";
import { ContestJudge, ContestRecord, EventOrganizer } from "@lib/relational-types";
import Link from "next/link";
import { LabelValuePair } from "@ui/LabelValuePair";
import { judgingSystemOptions } from "@ui/Form/commonOptions";

export const NameLink = (user: (ContestJudge | EventOrganizer) & { id?: string }) => {
  const id = user.id || user.userId || "";
  const pending = user.pendingUser;
  const name = pending ? `${pending.name} ${pending.surname}`.trim() : user.name;

  if (id) {
    return (
      <Link className={"text-link hover:underline"} href={`/athlete/${encodeURIComponent(id)}`}>
        {name}
      </Link>
    );
  }

  return (
    <span>{name}</span>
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
    prize
  } = contest;
  const disciplineKey = MAP_DISCIPLINE_ENUM_TO_NAME[Number(discipline)];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-row gap-8 flex-wrap">
        <LabelValuePair label="Discipline" value={<Discipline variant={disciplineKey} gender={gender} />} />
        <LabelValuePair label="Gender" value={<Gender value={(gender || "") as ContestGender} />} />
        <LabelValuePair label="Age Category" value={<AgeCategory variant={(ageCategory || "") as AgeCategory} />} />
        <LabelValuePair label="Contest Size" value={<ContestSize logoVariant="color" value={contestSize as ContestType} />} />
        <LabelValuePair label="Total Prize Value" value={prize ? `${prize} Euro` : "N/A"} />
        <LabelValuePair label="Judging System" value={
          judgingSystemOptions.find(option => option.value === judgingSystem)?.label || "Not Available"}
        />
      </div>
      <LabelValuePair 
        label="Judges" 
        value={
          <div className="flex flex-row flex-wrap gap-4">
            {judges.map(NameLink)}
          </div>
        }
      />
    </div>
  );
};