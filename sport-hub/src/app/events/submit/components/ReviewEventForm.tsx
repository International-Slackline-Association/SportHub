'use client';

import { ReactNode } from "react";
import { useFormikContext } from "formik";
import { ContestFormValues, EventSubmissionFormValues } from "../types";
import { getContestNameFromForm } from "./contest-inputs/TabbedContestForms";
import { snakeCaseToTitleCase, textToTitleCase } from "@utils/strings";
import { disciplineOptions, ageCategoryOptions, judgingSystemOptions, contestSizeOptions, eventGenderOptions } from "@ui/Form/commonOptions";
import { countryDisplayName } from "@utils/countries";
import { networkFor } from "react-social-icons";
import styles from './styles.module.css';
import { ContestResult } from "@lib/relational-types";

const labelOf = (opts: Option[], val: string | undefined) =>
  opts.find(o => o.value === val)?.label ?? (val ? snakeCaseToTitleCase(val) : "—");

const Row = ({ label, value }: { label: string; value: ReactNode }) => (
  value ? (
    <div className="flex gap-2 text-sm">
      <span className="text-muted min-w-32 shrink-0">{label}</span>
      <span>{value}</span>
    </div>
  ) : null
);

const ContestSummary = ({ contest, idx, values }: { contest: ContestFormValues; idx: number; values: EventSubmissionFormValues }) => {
  const name = getContestNameFromForm(values, idx);
  const judges = contest.judges?.filter(j => j.name || j.userId) ?? [];
  const results = contest.results ?? [];

  return (
    <div className="border border-default rounded-lg p-4 stack gap-2">
      <h4 className="font-semibold text-sm">{name || `Contest ${idx + 1}`}</h4>
      <div className="stack gap-1">
        <Row label="Discipline" value={labelOf(disciplineOptions, contest.discipline)} />
        <Row label="Gender" value={labelOf(eventGenderOptions, contest.gender)} />
        <Row label="Age category" value={labelOf(ageCategoryOptions, contest.ageCategory)} />
        <Row label="Contest size" value={labelOf(contestSizeOptions, contest.contestSize)} />
        <Row label="Judging system" value={labelOf(judgingSystemOptions, contest.judgingSystem)} />
        {(contest.startDate || contest.endDate) && (
          <Row
            label="Dates"
            value={[contest.startDate, contest.endDate].filter(Boolean).join(" – ")}
          />
        )}
        {/* {contest.totalPrizeValue ? (
          <Row label="Prize pool" value={`€${contest.totalPrizeValue.toLocaleString()}`} />
        ) : null} */}
        <Row
          label="Judges"
          value={
            judges.length
              ? judges.map(j =>
                  j.pendingUser
                    ? `${j.pendingUser.name} ${j.pendingUser.surname} (new)`
                    : j.name || j.userId
                ).join(", ")
              : <span className="text-muted">None added</span>
          }
        />
        <Row
          label="Results"
          value={
            results.length
              ? `${results.length} athlete${results.length === 1 ? "" : "s"}`
              : <span className="text-muted">None added</span>
          }
        />
        {results.length > 0 && (
          <div className="mt-2 overflow-x-auto">
            <table className="text-xs w-full">
              <thead>
                <tr className="text-muted border-b border-default">
                  <th className="text-left py-1 pr-3 font-medium">Rank</th>
                  <th className="text-left py-1 pr-3 font-medium">Athlete</th>
                  <th className="text-right py-1 font-medium">ISA pts</th>
                </tr>
              </thead>
              <tbody>
                {results.map((r: ContestResult, i: number) => (
                  <tr key={i} className="border-b border-default">
                    <td className="py-1 pr-3">{r.rank}</td>
                    <td className="py-1 pr-3">
                      {r.pendingUser
                        ? <>{r.pendingUser.name} {r.pendingUser.surname}{" "}<span className="text-status-warning-fg font-medium">(new)</span></>
                        : r.name || r.id || "—"}
                    </td>
                    <td className="py-1 text-right">{r.isaPoints}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export const ReviewEventForm = () => {
  const { values } = useFormikContext<EventSubmissionFormValues>();
  const { event, contests = [] } = values;

  const countryName = countryDisplayName(event.country);

  return (
    <div className="stack gap-6">

      {/* Event details */}
      <section className="stack gap-3">
        <h3 className="font-semibold border-b border-default pb-2">Event Details</h3>
        <div className="stack gap-1">
          <div className="text-base font-medium">{event.eventName || "—"}</div>
          <Row label="Dates" value={[event.startDate, event.endDate].filter(Boolean).join(" – ")} />
          <Row label="Location" value={[event.city, countryName].filter(Boolean).join(", ")} />
          <Row label="Website" value={event.website} />
          <Row
            label="Disciplines"
            value={contests.map(c => labelOf(disciplineOptions, c.discipline)).join(", ")}
          />
          <div className={styles.linkGroup}>
            <div>Links</div>
            {event.links?.map((link, i) => (
              <Row
                key={i}
                label={textToTitleCase(networkFor(link))}
                value={link}
              />
            ))}
          </div>
        </div>
      </section>

      {/* Contests */}
      <section className="stack gap-3">
        <h3 className="font-semibold border-b border-default pb-2">
          Contests ({contests.length})
        </h3>
        {contests.length === 0 ? (
          <p className="text-sm text-muted">No contests added.</p>
        ) : (
          <div className="stack gap-3">
            {contests.map((contest, idx) => (
              <ContestSummary key={idx} contest={contest} idx={idx} values={values} />
            ))}
          </div>
        )}
      </section>

      {/* Submission note */}
      <div className="text-sm text-muted border border-default rounded-lg p-3 bg-subtle">
        <strong>Submit for Approval</strong> sends this event to the ISA. An admin must approve it before it appears publicly on the site. A <strong>draft</strong> stays private, so you can finish it later from My Events.
      </div>

    </div>
  );
};
