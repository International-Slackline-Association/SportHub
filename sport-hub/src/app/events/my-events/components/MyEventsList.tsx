import { EventStatus } from "../page";
import { formatDate } from "@utils/dates";
import Link from "next/link";
import { Badge, EmptyState } from "@slacklineinternational/onsight/react";
import { Discipline } from "@ui/Badge";
import { MyEventActions, myEventDates, myEventLocation, statusColor } from "./MyEventsTable";

export const MyEventsList = ({ events }: {events: Record<string, unknown>[]}) => {
  if (events.length === 0) {
    return (
      <EmptyState title="No events yet">
        Events you submit show up here.
      </EmptyState>
    );
  }

  return (
    <ul>
      {events.map((event) => {
        const eventId = String(event.eventId ?? "");
        const status = (event.status as EventStatus) ?? "published";
        const disciplines = (event.disciplines as string[] | undefined) ?? [];
        const contests = (event.contests as unknown[] | undefined) ?? [];
        const formattedCreatedAt = event.createdAt
          ? formatDate(new Date(Number(event.createdAt)).toISOString())
          : "—";
        const formattedEventName = String(event.eventName ?? "—");
        const formattedDateRange = myEventDates(event);
        const formattedLocation = myEventLocation(event);

        return (
          <li className="stack gap-1 border border-default p-2" key={eventId}>
            <div className="cluster justify-between">
              <div className="font-bold">
                {status === "published" 
                  ? (
                    <Link href={`/events/${eventId}`} className="text-link hover:underline">
                      {formattedEventName}
                    </Link>
                  ) 
                  : formattedEventName
                }
              </div>
              <div>
                <Badge color={statusColor[status]}>
                  {status}
                </Badge>
              </div>
            </div>
            <div className="cluster justify-between">
              <div>{formattedLocation}</div>
              <div>{formattedDateRange}</div>
            </div>
            <div className="cluster justify-between">
              <div>Contests: {contests.length}</div>
              <div>{disciplines.map(d => <Discipline key={d} variant={d} />)}</div>
            </div>
            <div className="cluster justify-between text-muted">
              <div>Created At: {formattedCreatedAt}</div>
            </div>
            <MyEventActions eventId={eventId} status={status} />
          </li>
        );
      })}
    </ul>
  );
};
