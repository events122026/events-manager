import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Event Manager",
  description: "Admin dashboard for Eventbrite events with HubSpot sync",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
