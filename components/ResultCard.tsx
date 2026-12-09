import { BookOpenCheck } from "lucide-react";

type ResultCardProps =
  | {
      state: "empty";
      message: string;
    }
  | {
      state: "result";
      subject: string;
      percentage: number;
    };

export default function ResultCard(props: ResultCardProps) {
  return (
    <section aria-labelledby="attendance-result-title" className="py-5">
      <div className="flex items-center gap-2">
        <BookOpenCheck
          size={17}
          aria-hidden="true"
          className="text-brand"
          strokeWidth={1.8}
        />
        <h3
          id="attendance-result-title"
          className="text-sm font-semibold text-ink"
        >
          Attendance
        </h3>
      </div>

      {props.state === "result" ? (
        <div className="mt-3 rounded-xl border border-line bg-canvas/70 p-4">
          <div className="flex items-center justify-between gap-3">
            <p className="min-w-0 break-words text-sm font-medium text-ink">
              {props.subject}
            </p>
            <p className="shrink-0 text-xl font-semibold tabular-nums text-brand">
              {props.percentage}%
            </p>
          </div>
          <p className="mt-2 text-xs font-medium text-muted">
            Fictional demo data · no real student record
          </p>
        </div>
      ) : (
        <p className="mt-3 rounded-xl bg-canvas/70 p-3.5 text-sm leading-5 text-muted">
          {props.message}
        </p>
      )}
    </section>
  );
}
