export default function Loading() {
  return (
    <div className="min-h-dvh p-4 sm:p-6 lg:pl-28 xl:pl-72" aria-busy="true" aria-label="กำลังโหลด">
      <div className="mx-auto max-w-[1500px] space-y-5">
        <div className="h-10 w-56 animate-pulse rounded-xl bg-line" />
        <div className="h-40 animate-pulse rounded-3xl bg-line" />
        <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">{[0, 1, 2, 3].map((n) => <div key={n} className="h-32 animate-pulse rounded-2xl bg-line" />)}</div>
      </div>
    </div>
  );
}
