export default function Toast({ message }) {
  if (!message) return null
  return (
    <div className="pointer-events-none fixed inset-x-0 top-4 z-[80] flex justify-center px-4">
      <div className="fade-up rounded-full bg-ink px-4 py-2 text-sm text-bg shadow-lg">{message}</div>
    </div>
  )
}
