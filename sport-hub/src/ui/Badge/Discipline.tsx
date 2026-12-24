import Link from "next/link";
import { Badge, type BadgeCategoryColor } from "@slacklineinternational/onsight/react";
import { DISCIPLINE_DATA, SUPPORTED_DISCIPLINES, MAP_DISCIPLINE_ENUM_TO_NAME } from "@utils/consts";
import { normalizeGender } from "@utils/gender";

const disciplineColor: Partial<Record<Discipline, BadgeCategoryColor>> = {
  TRICKLINE: "red",
  TRICKLINE_AERIAL: "red",
  TRICKLINE_JIB_AND_STATIC: "red",
  TRICKLINE_TRANSFER: "red",
  FREESTYLE: "yellow",
  FREESTYLE_HIGHLINE: "yellow",
  SPEED: "green",
  SPEED_SHORT: "green",
  SPEED_HIGHLINE: "blue",
  RIGGING: "violet",
};

/** Map a stored discipline to a rankings page `discipline` query value, if supported. */
const resolveRankingsDiscipline= (discipline: Discipline): Discipline | undefined => {
  if (discipline === "TRICKLINE") {
    return "TRICKLINE_AERIAL";
  }
  return SUPPORTED_DISCIPLINES.includes(discipline) ? discipline : undefined;
};

const rankingsHref = (
  discipline: Discipline,
  gender?: Gender | ContestGender | string | null,
): string | undefined => {
  const resolvedDiscipline = resolveRankingsDiscipline(discipline);
  if (!resolvedDiscipline) {
    return undefined;
  }

  const params = new URLSearchParams({ discipline: resolvedDiscipline });
  const rankingsGender = normalizeGender(gender);
  if (rankingsGender === "MEN" || rankingsGender === "WOMEN") {
    params.set("gender", rankingsGender);
  }

  return `/rankings?${params.toString()}`;
}

const rankingsLinkClassName =
  "inline-flex rounded-md no-underline transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-focus";

interface DisciplineProps {
  variant: string;
  className?: string;
  /** When set (and maps to MEN or WOMEN), rankings opens with that gender filter. */
  gender?: Gender | ContestGender | string | null;
  /** False shows a plain badge, for example inside a card that is already a link. */
  linked?: boolean;
}

const Discipline = ({ variant, className, gender, linked = true }: DisciplineProps) => {
  const key = Number.isInteger(Number(variant))
    ? MAP_DISCIPLINE_ENUM_TO_NAME[Number(variant)] || variant
    : variant;
  const disciplineKey = key as Discipline;
  const name = DISCIPLINE_DATA[disciplineKey]?.name ?? key;
  const href = linked ? rankingsHref(disciplineKey, gender) : undefined;

  const badge = (
    <Badge color={disciplineColor[disciplineKey] ?? "neutral"} className={className}>
      {name}
    </Badge>
  );

  if (!href) {
    return badge;
  }

  return (
    <Link href={href} className={rankingsLinkClassName}>
      <Badge color={disciplineColor[disciplineKey] ?? "neutral"} className={className}>
        {name}
      </Badge>
    </Link>
  );
};

export default Discipline;