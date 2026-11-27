import { createFileRoute, Link } from "@tanstack/react-router";
import { ExternalLink, Camera, Users, MapPin, Siren, Radar } from "lucide-react";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Ask Kavi about your scooter | RideGuard" },
      {
        name: "description",
        content: "Tap a glowing part or speak in Tamil or English and Kavi explains what is wrong and what to do.",
      },
      { property: "og:title", content: "Ask Kavi about your scooter | RideGuard" },
      {
        property: "og:description",
        content: "A 3D scooter made of light. Tap, speak, and Kavi tells you what to fix.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  staticData: { importedDocument: { html: { "lang": "en" }, body: {  } } },
  component: Index,
});


function Index() {
  return (
    <main className="fixed inset-0 flex flex-col bg-background">
      <nav aria-label="RideGuard apps" className="flex h-12 shrink-0 items-center justify-between gap-1 border-b px-2">
        <span className="text-sm font-semibold">RideGuard</span>
        <div className="flex items-center gap-1">
          <Button asChild variant="ghost" size="icon" className="size-8"><Link to="/tracking" aria-label="Tracking" title="Tracking"><MapPin /></Link></Button>
          <Button asChild variant="ghost" size="icon" className="size-8"><Link to="/cameras" aria-label="Cameras" title="Cameras"><Camera /></Link></Button>
          <Button asChild variant="ghost" size="icon" className="size-8"><Link to="/family" aria-label="Family" title="Family"><Users /></Link></Button>
          <Button asChild variant="ghost" size="icon" className="size-8"><Link to="/nearby" aria-label="Nearby" title="Nearby"><Radar /></Link></Button>
          <Button asChild variant="ghost" size="icon" className="size-8"><Link to="/sos" aria-label="SOS" title="SOS"><Siren /></Link></Button>
          <Button asChild variant="outline" size="sm"><a href="https://project--6716fbd0-8892-41d3-a26b-634ccc084cfc.lovable.app" target="_blank" rel="noopener noreferrer" aria-label="RideGuard Kavi project (opens in a new tab)">Kavi <ExternalLink aria-hidden="true" /></a></Button>
        </div>
      </nav>
      <iframe src="/rideguard/index.html" title="RideGuard Ask Kavi" allow="microphone; camera; autoplay" className="min-h-0 w-full flex-1 border-0 bg-background" />
    </main>
  );
}
