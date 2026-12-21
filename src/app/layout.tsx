import "./globals.css";

export const metadata = {
  title: "Dellivery NDR Rescue",
  description: "WhatsApp NDR rescue agent & ops console",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
