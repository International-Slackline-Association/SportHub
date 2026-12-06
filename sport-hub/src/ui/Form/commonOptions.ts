import { COUNTRIES } from "@utils/countries"

export const countryCodeOptions: Option[] = COUNTRIES.map(({ name, ioc }) => ({
  label: name,
  value: ioc,
}));

export const userGenderOptions: Option[] = [
  { value: "male", label: "Men" },
  { value: "female", label: "Women" },
];

export const eventGenderOptions: Option[] = [
  { value: "MEN_ONLY", label: "Men" },
  { value: "WOMEN_ONLY", label: "Women" },
  { value: "MIXED", label: "Mixed" },
];

export const disciplineOptions: Option[] = [
  { value: "5", label: "Freestyle Highline" },
  { value: "2", label: "Trickline" },
  { value: "7", label: "Speedline Short" },
  { value: "8", label: "Speed Highline" },
  { value: "11", label: "Rigging" },
];

export const ageCategoryOptions: Option[] = [
  { value: "ALL", label: "All Ages" },
  { value: "YOUTH", label: "Youth" },
  { value: "SENIOR", label: "Senior" },
];

export const judgingSystemOptions: Option[] = [
  { value: "BCS_SPEEDLINE_SYSTEM", label: "BCS Speedline System" },
  { value: "LAAX_SYSTEM", label: "Laax System" },
  { value: "TRANSALP_SPEEDLINE_SYSTEM", label: "Transalp Speedline System" },
  { value: "RIGGING_MASTERS", label: "Rigging Masters" },
  { value: "TJS_V4", label: "TJS v4.0" },
];

export const contestSizeOptions: Option<ContestType>[] = [
  { value: "CHALLENGE", label: "Challenge" },
  { value: "OPEN", label: "Regional" },
  { value: "GRAND_SLAM", label: "National" },
  { value: "MASTERS", label: "Masters" },
  { value: "WORLD_CUP", label: "World Cup" },
  { value: "WORLD_CHAMPIONSHIP", label: "World Championship" },
];
