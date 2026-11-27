// Shared full-screen illustrated backdrop for payment / confirmation screens.
export default function PaymentBackdrop({ children }) {
  return (
    <div className="relative flex min-h-[calc(100vh-3rem)] items-center justify-center overflow-hidden bg-[#1b3a5c] p-4">
      <div className="absolute -left-10 top-10 h-48 w-36 rotate-[-18deg] rounded-sm bg-[#b5602f]" />
      <div className="absolute left-1/2 top-0 h-40 w-24 bg-[#2a6b94]" />
      <div className="absolute -right-10 top-4 h-28 w-40 rounded-full bg-[#b5602f]/80" />
      <div className="absolute bottom-6 left-[14%] h-24 w-56 rounded-sm bg-[#2a6b94]" />
      <div className="absolute bottom-6 right-[12%] h-28 w-60 rounded-t-full bg-[#c8774a]" />
      <div className="absolute left-[30%] top-[22%] h-4 w-4 rotate-45 bg-[#b5602f]" />
      <div className="absolute right-[28%] top-[34%] h-4 w-4 rotate-45 bg-[#c8a24a]" />
      <div className="relative z-10 w-full">{children}</div>
    </div>
  );
}
