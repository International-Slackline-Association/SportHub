import Image from "next/image";
import { TrophyIcon } from "@ui/Icons";
import { snakeCaseToTitleCase } from "@utils/strings";
import { contestSizeOptions } from "@ui/Form/commonOptions";
import { MAP_CONTEST_TYPE_ENUM_TO_NAME } from "@utils/consts";
import { cn } from "@utils/cn";

const getContestSizeOption = (
  value: number | string | null | undefined,
): Option<ContestType> | undefined => {
  if (value === null || value === undefined) {
    return undefined;
  }

  let contestSize;
  if (Number.isInteger(value)) {
    contestSize = MAP_CONTEST_TYPE_ENUM_TO_NAME[value as number];
  } else {
    contestSize = String(value).trim().toUpperCase().replace(/\s+/g, "_");
  }

  return contestSizeOptions.find(({ value }) => value === contestSize);
};

const getContestSizeTrophyCount = (contestSize: ContestType) =>
  contestSizeOptions.findIndex(({ value }) => value === contestSize) + 1;

const CONTEST_SIZE_LOGOS: Partial<Record<ContestType, { black: string; color: string }>> = {
  MASTERS: {
    black: "/static/images/masters_series_black.svg",
    color: "/static/images/masters_series.svg",
  },
  WORLD_CUP: {
    black: "/static/images/world_cup_series_black.svg",
    color: "/static/images/world_cup_series.svg",
  },
  WORLD_CHAMPIONSHIP: {
    black: "/static/images/world_championship_series_black.svg",
    color: "/static/images/world_championship_series.svg",
  },
};

const CONTEST_SIZE_LOGOS_WIDTH: Partial<Record<ContestType, number>> = {
  MASTERS: 92,
  WORLD_CUP: 106,
  WORLD_CHAMPIONSHIP: 99,
};

const TROPHY_SIZES = { sm: 12, md: 16, lg: 20 };

interface Props {
  className?: string;
  /** Black by default, because the logos often repeat. Use color where a logo shows once. */
  logoVariant?: "black" | "color";
  showIcon?: boolean;
  showLogo?: boolean;
  singleIcon?: boolean;
  size?: "sm" | "md" | "lg";
  variant?: "normal" | "bold" | "outline";
  value: ContestType | string | undefined;
}

const ContestSize = ({
  className,
  logoVariant = "black",
  showIcon = true,
  showLogo = true,
  size = "md",
  singleIcon = false,
  value,
}: Props) => {
  const contestSizeOption = getContestSizeOption(value);
  const contestSize = contestSizeOption?.value;

  if (!contestSizeOption || !contestSize) {
    return null;
  }

  const logoUrl = CONTEST_SIZE_LOGOS[contestSize]?.[logoVariant];
  const logoWidth = CONTEST_SIZE_LOGOS_WIDTH[contestSize];
  if (showLogo && logoUrl) {
    return (
      <Image src={logoUrl} alt={contestSize} width={logoWidth} height={32} />
    )
  };

  const numTrophies = singleIcon ? 1 : getContestSizeTrophyCount(contestSizeOption.value);

  return (
    <span className={cn("cluster items-center gap-2", className)}>
      {showIcon && numTrophies > 0 && (
        <span aria-hidden="true" className="inline-flex shrink-0">
          {Array(numTrophies).fill("").map((_, idx) => (
            <TrophyIcon key={`trophy-${idx}`} size={TROPHY_SIZES[size]} />
          ))}
        </span>
      )}
      <span className="whitespace-nowrap">{snakeCaseToTitleCase(contestSizeOption.label)}</span>
    </span>
  );
};

export default ContestSize;
