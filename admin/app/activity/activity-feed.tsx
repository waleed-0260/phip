"use client";

import { useEffect, useState } from "react";
import { listActivity, type ActivityPage } from "@/lib/api";

const pageSize = 50;
const dateFormat = new Intl.DateTimeFormat("en-PK", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Karachi",
});

export function ActivityFeed() {
  const [offset, setOffset] = useState(0);
  const [page, setPage] = useState<ActivityPage | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let current = true;
    listActivity(pageSize, offset).then(
      (data) => { if (current) setPage(data); },
      (error: unknown) => {
        if (current) setError(error instanceof Error ? error.message : "Could not load activity.");
      },
    );
    return () => { current = false; };
  }, [offset]);

  function changePage(nextOffset: number) {
    setPage(null);
    setError("");
    setOffset(nextOffset);
  }

  return (
    <section>
      <h1 className="text-2xl font-semibold text-zinc-900">Platform activity</h1>
      <p className="mt-2 text-sm text-zinc-600">Recent actions across the PHIP network. Times are shown in Pakistan time.</p>
      <div className="mt-6 rounded-lg border border-zinc-200 bg-white p-4">
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        {!page && !error && <p role="status" className="text-sm text-zinc-600">Loading activity…</p>}
        {page && (
          <>
            <p className="text-sm text-zinc-600">{page.pagination.total} events recorded.</p>
            {page.logs.length ? (
              <ol className="mt-2 divide-y divide-zinc-200">
                {page.logs.map((event) => (
                  <li key={event.id} className="flex flex-wrap items-start justify-between gap-2 py-3 text-sm">
                    <div>
                      <p className="font-medium text-zinc-900">{event.summary}</p>
                      <p className="mt-1 text-zinc-600">{event.actorName ?? "Actor unavailable"} · {event.hospitalName}</p>
                    </div>
                    <time dateTime={event.createdAt} className="text-zinc-600">
                      {dateFormat.format(new Date(event.createdAt))}
                    </time>
                  </li>
                ))}
              </ol>
            ) : <p className="mt-3 text-sm text-zinc-600">No activity recorded yet.</p>}
            <div className="mt-4 flex justify-between text-sm">
              <button type="button" disabled={offset === 0} onClick={() => changePage(Math.max(0, offset - pageSize))}
                className="font-medium text-zinc-900 underline disabled:opacity-40">Previous</button>
              <button type="button" disabled={offset + page.logs.length >= page.pagination.total} onClick={() => changePage(offset + pageSize)}
                className="font-medium text-zinc-900 underline disabled:opacity-40">Next</button>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
