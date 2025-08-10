import dynamic from "next/dynamic";
const Recoupment = dynamic(() => import("../components/RecoupmentCalculator.jsx"), { ssr: false });

export default function Page() {
  return (
    <main className="min-h-screen">
      <Recoupment />
    </main>
  );
}
