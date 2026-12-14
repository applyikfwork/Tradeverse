export default function AppLoadingSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="h-8 w-56 rounded-xl bg-[#E6EAF0]" />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="h-24 rounded-2xl bg-white border border-[#E6EAF0] p-5 space-y-3"
          >
            <div className="h-3 w-24 rounded bg-[#E6EAF0]" />
            <div className="h-6 w-32 rounded bg-[#F1F4F9]" />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {[1, 2].map((i) => (
          <div
            key={i}
            className="h-64 rounded-2xl bg-white border border-[#E6EAF0] p-5 space-y-4"
          >
            <div className="h-4 w-40 rounded bg-[#E6EAF0]" />
            <div className="space-y-2.5">
              <div className="h-10 w-full rounded-xl bg-[#F1F4F9]" />
              <div className="h-10 w-full rounded-xl bg-[#F1F4F9]" />
              <div className="h-10 w-3/4 rounded-xl bg-[#F1F4F9]" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
